const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { browser, device } = require('./fixture.cjs');
const base = (process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const directory = path.resolve('test-results/data-experience');
fs.mkdirSync(directory, { recursive: true });

const archivedDraw = {
  draw_number: 501,
  season_id: 2,
  round_number: 5,
  round_id: null,
  status: 'settled',
  reg_close_time: '2026-09-01T12:00:00Z',
  live_events: Array.from({ length: 13 }, (_, i) => ({
    event_number: i + 1,
    match_id: `archive-${i + 1}`,
    home_team: i === 0 ? 'Ett mycket långt officiellt klubbnamn med flera ord' : 'Arsenal',
    away_team: 'Chelsea',
    league: i === 1 ? null : i % 2 ? 'Championship' : 'Premier League',
    kickoff: null,
    player_id: i < 4 ? 1 : i < 7 ? 2 : i < 10 ? 3 : 4,
    cancelled: false,
    live_picks: {
      pick: i % 3 === 0 ? '1X' : i % 3 === 1 ? '2' : 'X',
      match_id: `archive-${i + 1}`,
    },
    live_results: i === 12 ? null : { outcome: i % 2 ? '2' : '1', match_id: `archive-${i + 1}` },
  })),
};

(async () => {
  const b = await browser();
  try {
    const d = await device(b);
    const { page } = d;
    let mode = 'full';
    let historyFails = false;
    const writes = [],
      reads = [];
    await d.context.route('**/rest/v1/**', async (route) => {
      const request = route.request(),
        url = new URL(request.url()),
        endpoint = url.pathname.split('/').pop();
      if (request.method() === 'GET') reads.push(endpoint);
      else if (!['live_identity', 'round_recap_pending'].includes(endpoint)) {
        writes.push(endpoint);
        return route.abort();
      }
      if (endpoint === 'live_draws') {
        if (mode === 'error')
          return route.fulfill({ status: 403, json: { message: 'Archive denied' } });
        return route.fulfill({
          status: 200,
          json:
            mode === 'empty'
              ? []
              : [archivedDraw, { ...archivedDraw, draw_number: 502, status: 'open' }],
        });
      }
      if (endpoint === 'rounds' && historyFails)
        return route.fulfill({ status: 503, json: { message: 'History unavailable' } });
      return route.fallback();
    });
    await page.goto(base + '/data');
    await page.getByRole('heading', { name: 'Statistik', exact: true }).waitFor();
    await page.locator('.experience-board').waitFor();
    assert.equal(await page.locator('.board-player').count(), 4);
    for (const label of [
      'Period för statistikboarden',
      'Säsong för historiken',
      'Period för rivaliteter',
    ])
      assert.equal(
        await page.getByRole('combobox', { name: label, exact: true }).inputValue(),
        '2',
        `${label} defaults to latest season`,
      );
    assert.ok(
      (await page.locator('.board-player-heading').innerText()).includes('6 registrerade omgångar'),
    );
    assert.equal(await page.locator('#ligakampen').count(), 0, 'Ligakampen has its own page');
    assert.equal(await page.getByText('Fördjupning', { exact: true }).count(), 0);
    assert.equal(await page.locator('.league-details[open]').count(), 0);
    const requestsAfterLoad = reads.length;
    await page.getByRole('combobox', { name: 'Period för statistikboarden' }).selectOption('1');
    assert.ok(
      (await page.locator('.board-player-heading').innerText()).includes('6 registrerade omgångar'),
    );
    await page.getByRole('combobox', { name: 'Period för statistikboarden' }).selectOption('all');
    assert.ok(
      (await page.locator('.board-player-heading').innerText()).includes(
        '12 registrerade omgångar',
      ),
    );
    const history = page.locator('#historik');
    await history.scrollIntoViewIfNeeded();
    const before = await page.locator('.race').getAttribute('data-round-id');
    await page.evaluate(() => {
      const el = document.querySelector('#historik');
      window.scrollTo(
        0,
        el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight + 72) * 0.75,
      );
    });
    await page.waitForFunction(
      (old) => document.querySelector('.race').dataset.roundId !== old,
      before,
    );
    const after = await page.locator('.race').getAttribute('data-round-id');
    await page.evaluate(() => {
      const el = document.querySelector('#historik');
      window.scrollTo(0, el.getBoundingClientRect().top + scrollY);
    });
    await page.waitForFunction(
      (old) => document.querySelector('.race').dataset.roundId !== old,
      after,
    );
    await page.getByRole('combobox', { name: 'Säsong för historiken' }).selectOption('1');
    await page.getByRole('combobox', { name: 'Välj historikomgång' }).selectOption('103');
    assert.equal(await page.locator('.race').getAttribute('data-round-id'), '103');
    await page.getByRole('combobox', { name: 'Säsong för historiken' }).selectOption('2');
    await page.getByRole('combobox', { name: 'Välj historikomgång' }).selectOption('206');
    assert.equal(await page.locator('.race').getAttribute('data-round-id'), '206');
    assert.ok((await page.locator('.dna-player').innerText()).includes('Laget'));
    assert.ok((await page.locator('.dna-player').innerText()).includes('12 rättade matcher'));
    await page.getByRole('combobox', { name: 'Urval för Tipp-DNA' }).selectOption('1');
    await page.getByRole('button', { name: 'Träffsäkerhet', exact: true }).click();
    assert.ok((await page.locator('.distribution').innerText()).includes('rättade matcher'));
    await page.setViewportSize({ width: 375, height: 1000 });
    await page.waitForTimeout(500);
    await page.locator('#tipp-dna').screenshot({ path: path.join(directory, 'ligor-375.png') });
    await page.getByRole('button', { name: 'Klubbar', exact: true }).click();
    assert.ok(
      (await page.locator('.distribution').innerText()).includes(
        'Ett mycket långt officiellt klubbnamn',
      ),
    );
    await page.getByRole('button', { name: 'Seger ingår', exact: true }).click();
    await page.waitForTimeout(500);
    await page.locator('#tipp-dna').screenshot({ path: path.join(directory, 'klubbar-375.png') });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.waitForTimeout(500);
    await page.locator('#tipp-dna').screenshot({ path: path.join(directory, 'klubbar-1440.png') });
    await page.locator('#tipp-dna').getByRole('button', { name: 'Spikar', exact: true }).click();
    assert.equal(await page.locator('.single-signs > div').count(), 3);
    assert.ok((await page.locator('.halves-profile').innerText()).includes('Halvgarderingar'));
    await page.getByRole('combobox', { name: 'Urval för Tipp-DNA' }).selectOption('team');
    assert.equal(
      await page
        .locator('.single-signs > div > strong')
        .evaluateAll((nodes) => nodes.reduce((sum, node) => sum + Number(node.textContent), 0)),
      8,
      'team singles include every valid member pick once',
    );
    assert.equal(await page.locator('.halves-profile > strong').innerText(), '4');
    await page.getByRole('combobox', { name: 'Rival spelare 1' }).selectOption('3');
    await page.getByRole('combobox', { name: 'Period för rivaliteter' }).selectOption('1');
    const slider = page.getByRole('slider', { name: 'Utforska rivalernas omgångar' });
    await slider.focus();
    await page.keyboard.press('Home');
    assert.equal(await slider.getAttribute('aria-valuenow'), '0');
    assert.equal(
      reads.length,
      requestsAfterLoad,
      'filters, scroll and animation must not query again',
    );
    assert.deepEqual(writes, [], 'new page must never write data');
    for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(directory, `board-viewport-${width}.png`) });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `overflow ${width}`,
      );
      for (const id of ['ligan', 'historik', 'tipp-dna', 'rivaliteter']) {
        const section = page.locator('#' + id);
        await section.scrollIntoViewIfNeeded();
        assert.ok(
          await section.evaluate((el) => el.scrollWidth <= el.clientWidth),
          `${id} overflows at ${width}`,
        );
        await section.screenshot({ path: path.join(directory, `${id}-${width}.png`) });
      }
    }
    await page.setViewportSize({ width: 1024, height: 640 });
    assert.equal(
      await page.locator('.history-stage').evaluate((el) => getComputedStyle(el).position),
      'relative',
      'short screens must not trap a pinned chart',
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(
      await page
        .locator('.race-player')
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration),
      '0s',
    );
    await page.getByText('Ligan i siffror', { exact: true }).click();
    await page.waitForTimeout(700);
    assert.equal(
      (await page.locator('.hero-metric').first().innerText()).replace(/\s/g, ''),
      '1212Registreradeomgångar',
    );
    await page.getByText('Jämför säsonger', { exact: true }).waitFor();
    await page.getByText('Senaste 4-läggaren', { exact: true }).waitFor();
    mode = 'empty';
    await page.reload();
    await page
      .getByRole('heading', { name: 'Inga slutligt rättade matchkuponger', exact: true })
      .waitFor();
    assert.equal(await page.locator('.distribution-row').count(), 0);
    mode = 'error';
    await page.reload();
    await page
      .getByRole('heading', { name: 'Matcharkivet kunde inte läsas', exact: true })
      .waitFor();
    assert.equal(
      await page.locator('.board-player').count(),
      4,
      'archive denial must not hide result history',
    );
    historyFails = true;
    await page.reload();
    await page.getByRole('alert').waitFor();
    historyFails = false;
    mode = 'empty';
    await page.getByRole('button', { name: 'Försök igen', exact: true }).click();
    await page.locator('.experience-board').waitFor();
    const beforeLeaving = writes.length;
    await page.getByRole('link', { name: 'Tabell', exact: true }).click();
    await page.getByRole('heading', { name: 'Stryktipstabellen 2026/27', exact: true }).waitFor();
    assert.equal(writes.length, beforeLeaving);
    d.assertClean();
    await d.context.close();
    console.log(
      'Data Experience passed: 7 widths × 4 chapters, forward/reverse scroll, season/round filters, long clubs, DNA denominators, rivals slider, reduced motion, legacy deepening, archive failure/absence and zero writes.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
