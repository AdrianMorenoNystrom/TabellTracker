const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { browser, device } = require('./fixture.cjs');
const base = (process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
(async () => {
  const b = await browser();
  try {
    const d = await device(b);
    const page = d.page;
    const directory = path.resolve('test-results/match-analysis');
    fs.mkdirSync(directory, { recursive: true });
    const stamp = new Date(Date.now() - 60000).toISOString();
    const kickoff = new Date(Date.now() + 4 * 86400000).toISOString();
    const draw = {
      draw_number: 987654,
      round_number: 20,
      four_player_id: 1,
      status: 'open',
      reg_open_time: null,
      reg_close_time: kickoff,
      retrieved_at: stamp,
      next_fetch_at: new Date(Date.now() + 3600000).toISOString(),
      last_error: null,
      round_id: null,
    };
    const events = Array.from({ length: 13 }, (_, i) => ({
      event_number: i + 1,
      match_id: i === 11 ? 'dev-test-panel' : `analysis-test-${i + 1}`,
      home_team: i === 0 ? 'Brentford' : `Hemmalag ${i + 1}`,
      away_team: i === 0 ? 'Manchester City' : `Bortalag ${i + 1}`,
      kickoff,
      league: i === 12 ? 'League One' : i === 11 ? 'TEST · liveuppdatering' : 'Premier League',
      player_id: i < 4 ? 1 : i < 7 ? 2 : i < 10 ? 3 : 4,
      cancelled: false,
      odds: [2, 4, 4],
      crowd: [0.6, 0.2, 0.2],
      odds_retrieved_at: stamp,
      crowd_retrieved_at: stamp,
    }));
    const picks = events.map((e, i) => ({
      event_number: e.event_number,
      match_id: e.match_id,
      pick: [0, 1, 4, 7, 10].includes(i) ? '1' : i % 2 ? '1X' : 'X2',
      revision: 1,
      owner: { player_id: e.player_id },
    }));
    const writes = [];
    let externalReads = 0;
    await d.context.route('**/rest/v1/**', async (route) => {
      const request = route.request(),
        endpoint = new URL(request.url()).pathname.split('/').pop();
      if (
        request.method() !== 'GET' &&
        !['live_identity', 'round_recap_pending'].includes(endpoint)
      ) {
        writes.push(endpoint);
        return route.abort();
      }
      const data = { live_draws: [draw], live_events: events, live_picks: picks, live_results: [] }[
        endpoint
      ];
      return data ? route.fulfill({ status: 200, json: data }) : route.fallback();
    });
    for (const url of ['**/api/match-analysis', '**/functions/v1/match-analysis'])
      await d.context.route(url, (route) => {
        externalReads++;
        return route.abort();
      });
    await page.goto(base + '/');
    const trigger = page.getByRole('button', {
      name: 'Analysera Brentford – Manchester City',
      exact: true,
    });
    await trigger.waitFor();
    const saved = JSON.stringify(picks),
      y = await page.evaluate(() => scrollY);
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', {
      name: 'Matchanalys: Brentford – Manchester City',
      exact: true,
    });
    await dialog.waitFor();
    assert.ok(await dialog.evaluate((el) => el.clientWidth >= 800));
    assert.equal(
      await dialog.evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor),
      'rgba(17, 24, 32, 0.45)',
    );
    for (const label of ['System', 'Form', 'Fördjupning'])
      assert.equal(await dialog.getByRole('button', { name: label, exact: true }).count(), 0);
    assert.equal(await dialog.locator('.analysis-market-row').count(), 3);
    assert.deepEqual(await dialog.locator('.analysis-market-bars strong').allTextContents(), [
      '50%',
      '60%',
      '25%',
      '20%',
      '25%',
      '20%',
    ]);
    assert.deepEqual(
      (await dialog.locator('.analysis-market-numbers strong').allTextContents()).map((text) =>
        text.trim(),
      ),
      ['2', '−10 pp', '4', '+5 pp', '4', '+5 pp'],
    );
    assert.ok((await dialog.locator('.analysis-source').innerText()).includes('Svenska Spel'));
    assert.equal(
      await dialog.getByText('Football data provided by the Football-Data.org API').count(),
      0,
    );
    await dialog.getByText('Så räknas strecken', { exact: true }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await dialog.locator('.analysis-disclosure').getAttribute('open'), '');
    await dialog.getByText('Så räknas strecken', { exact: true }).click();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate((el) => document.activeElement === el), true);
    assert.equal(await page.evaluate(() => scrollY), y);
    await trigger.click();
    for (const width of [320, 375, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
        `overflow at ${width}`,
      );
      await dialog.screenshot({ path: path.join(directory, `Streck-${width}.png`) });
      await page.screenshot({ path: path.join(directory, `backdrop-${width}.png`) });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(
      await dialog
        .locator('.analysis-market-bars i')
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration),
      '0s',
    );
    await page.keyboard.press('Escape');
    for (const n of [12, 13]) {
      await page
        .getByRole('button', { name: `Analysera Hemmalag ${n} – Bortalag ${n}`, exact: true })
        .click();
      assert.equal(await page.getByRole('dialog').locator('.analysis-market-row').count(), 3);
      await page.keyboard.press('Escape');
    }
    events[0].odds = null;
    await page.reload();
    await trigger.click();
    await page.getByRole('status').filter({ hasText: 'Giltiga odds saknas.' }).waitFor();
    assert.deepEqual(await dialog.locator('.analysis-market-bars strong').allTextContents(), [
      '–',
      '60%',
      '–',
      '20%',
      '–',
      '20%',
    ]);
    await page.keyboard.press('Escape');
    events[0].odds = [2, 4, 4];
    events[0].odds_retrieved_at = null;
    await page.reload();
    await trigger.click();
    await page.getByRole('status').filter({ hasText: 'Oddsens uppdateringstid saknas.' }).waitFor();
    assert.equal(JSON.stringify(picks), saved);
    assert.equal(externalReads, 0, 'opening analysis never calls the football API');
    assert.deepEqual(writes, []);
    d.assertClean();
    await d.context.close();
    console.log(
      'Match analysis passed: odds/Swedish crowd only, 6 widths, muted backdrop, exact percentages/differences, no Form/Deepening/System, keyboard/Escape/focus/scroll, missing odds/timestamp, synthetic/unsupported leagues and zero external reads/writes.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
