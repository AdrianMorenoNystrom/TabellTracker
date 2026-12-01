const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { browser, device, players } = require('./fixture.cjs');
const base = (process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const directory = path.resolve('test-results/league-battle');
fs.mkdirSync(directory, { recursive: true });
// Isolated browser fixtures only: every network read is intercepted below.
const draws = Array.from({ length: 8 }, (_, j) => ({
  draw_number: 800 + j,
  season_id: j < 4 ? 1 : 2,
  round_number: (j % 4) + 1,
  round_id: null,
  status: j === 7 ? 'locked' : 'settled',
  reg_close_time: '2026-09-01T12:00:00Z',
  live_events: Array.from({ length: 13 }, (_, i) => {
    const match_id = `isolated-battle-${j}-${i}`;
    const owner = i % 4;
    const isCorrect =
      i < 8
        ? owner === 1
          ? j >= 2
          : owner === 2
            ? j < 4 || j >= 6
            : j % 4 !== 0
        : j < [6, 4, 2, 8][owner];
    return {
      event_number: i + 1,
      match_id,
      home_team: `Hemmalag ${j + 1}.${i + 1}`,
      away_team: 'Bortalag med ett långt namn',
      league: i < 8 ? (j % 2 ? 'English Premier League' : 'Premier League') : 'FA Cup',
      country: 'ENG',
      kickoff: '2026-09-01T12:00:00Z',
      player_id: (i % 4) + 1,
      cancelled: false,
      live_picks: { pick: i % 2 ? '1X' : '1', match_id, revision: 1 },
      live_results: { outcome: isCorrect ? '1' : '2', match_id, manual: j === 2 },
    };
  }),
}));
function expected(competition, playerId, season = 'all', kind = 'all') {
  return draws
    .filter((d) => season === 'all' || d.season_id === Number(season))
    .flatMap((d) => d.live_events)
    .filter(
      (e) =>
        (competition === 'Premier League' ? e.event_number <= 8 : e.event_number > 8) &&
        e.player_id === playerId &&
        (kind === 'all' || e.live_picks.pick.length === (kind === 'singles' ? 1 : 2)),
    );
}
const correct = (events) =>
  events.filter((e) => e.live_picks.pick.includes(e.live_results.outcome)).length;
(async () => {
  const b = await browser();
  try {
    const d = await device(b);
    const { page } = d;
    const reads = [],
      writes = [];
    let mode = 'full';
    await d.context.route('**/rest/v1/**', async (route) => {
      const request = route.request(),
        endpoint = new URL(request.url()).pathname.split('/').pop();
      if (request.method() === 'GET') reads.push(endpoint);
      else if (!['live_identity', 'round_recap_pending'].includes(endpoint)) {
        writes.push(endpoint);
        return route.abort();
      }
      if (endpoint === 'rounds' && mode === 'load-error')
        return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
      if (endpoint === 'live_draws') {
        if (mode === 'archive-error')
          return route.fulfill({ status: 403, json: { message: 'Archive unavailable' } });
        return route.fulfill({ status: 200, json: mode === 'empty' ? [] : draws });
      }
      return route.fallback();
    });
    await page.goto(base + '/data');
    await page.locator('.experience-board').waitFor();
    assert.equal(await page.locator('#ligakampen').count(), 0);
    const navigation = page.locator('.navbar .actions');
    assert.deepEqual((await navigation.locator('a').allTextContents()).slice(0, 3), [
      'Kupong',
      'Ligakampen',
      'Data',
    ]);
    await navigation.getByRole('link', { name: 'Ligakampen', exact: true }).click();
    const section = page.locator('#ligakampen');
    await section.locator('.battle-cell').first().waitFor();
    assert.ok(page.url().endsWith('/ligakampen'));
    assert.equal(
      await navigation
        .getByRole('link', { name: 'Ligakampen', exact: true })
        .getAttribute('aria-current'),
      'page',
    );
    assert.equal(
      await page
        .getByRole('heading', { name: 'Ligakampen', level: 1 })
        .evaluate((e) => e === document.activeElement),
      true,
    );
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(
      await section.locator('.battle-heading').evaluate((e) => getComputedStyle(e).animationName),
      'league-battle-enter',
    );
    assert.equal(
      await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).inputValue(),
      '2',
    );
    await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).selectOption('all');
    assert.equal(await section.locator('thead th').count(), 5);
    assert.equal(await section.locator('tbody tr').count(), 2);
    assert.equal(await section.locator('.battle-cell').count(), 8);
    assert.equal(
      await section
        .getByRole('combobox', { name: 'Säsong för Ligakampen' })
        .locator('option')
        .count(),
      3,
    );
    const readCount = reads.length;
    const row = section.locator('tbody tr').filter({ hasText: 'Premier League' });
    for (const [i, p] of players.entries()) {
      const events = expected('Premier League', p.id);
      assert.equal(
        await row.locator('.battle-cell > span').nth(i).innerText(),
        `${correct(events)}/${events.length}`,
      );
    }
    // Keyboard activation and focus restoration.
    const opener = section.getByRole('button', {
      name: 'Öppna Ligaduellen för Premier League',
      exact: true,
    });
    await opener.focus();
    await page.keyboard.press('Enter');
    await section.locator('.battle-duel-title').waitFor();
    assert.equal(
      await section.locator('.battle-duel-title').evaluate((e) => e === document.activeElement),
      true,
    );
    assert.equal(await section.locator('.battle-runner').count(), 4);
    assert.equal(await section.getByText('Delat högst · minst 10', { exact: true }).count(), 4);
    await section.getByRole('button', { name: 'Visa matcher för Adrian i Premier League' }).focus();
    await page.keyboard.press('Enter');
    await section.locator('.battle-match').first().waitFor();
    const assertHistory = async (competition, playerId, season = 'all', kind = 'all') => {
      const events = expected(competition, playerId, season, kind);
      assert.equal(await section.locator('.battle-match').count(), events.length);
      assert.ok(
        (await section.locator('.battle-history header > div > span').innerText()).startsWith(
          `${correct(events)}/${events.length} rätt`,
        ),
      );
      assert.equal(
        await section
          .locator('.battle-match-result')
          .filter({ hasText: /^Rätt$/ })
          .count(),
        correct(events),
      );
      if (events.length)
        assert.ok((await section.locator('.battle-match').first().innerText()).includes('Slut'));
    };
    await assertHistory('Premier League', 3);
    await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).selectOption('2');
    await assertHistory('Premier League', 3, '2');
    assert.deepEqual(
      await section.locator('.battle-runner-name strong').allTextContents(),
      ['Sillen', 'Ompen', 'Danne', 'Adrian'],
      'season filter reorders bars by exact accuracy with stable ties',
    );
    await section.getByRole('button', { name: 'Spikar', exact: true }).click();
    await assertHistory('Premier League', 3, '2', 'singles');
    await section
      .getByRole('combobox', { name: 'Spelare i Ligakampens matchhistorik' })
      .selectOption('4');
    await assertHistory('Premier League', 4, '2', 'singles');
    assert.ok(
      (await section.locator('.battle-history').innerText()).includes('Inga matcher i urvalet.'),
    );
    await section.getByRole('button', { name: '← Tävlingar', exact: true }).click();
    assert.equal(await opener.evaluate((e) => e === document.activeElement), true);
    assert.equal(
      await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).inputValue(),
      '2',
    );
    assert.equal(
      await section
        .getByRole('button', { name: 'Spikar', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
    assert.equal(await row.locator('.battle-cell > span').nth(3).innerText(), '0/0');
    assert.equal(await row.locator('.battle-cell strong').nth(3).innerText(), '–');
    await section.getByRole('button', { name: 'Alla', exact: true }).click();
    await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).selectOption('all');
    // Every required viewport: all players visible together, matrix, duel and history.
    for (const width of [320, 375, 390, 430, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await section.locator('.battle-matrix').evaluate(async (el) => {
        await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished));
      });
      assert.equal(
        await section
          .locator('.battle-matrix tbody tr')
          .last()
          .evaluate((el) => getComputedStyle(el).opacity),
        '1',
      );
      assert.ok(
        await navigation
          .locator('a')
          .evaluateAll((links) => links.every((el) => el.scrollWidth <= el.clientWidth)),
        `header labels fit at ${width}`,
      );
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: path.join(directory, `page-${width}.png`) });
      await section.scrollIntoViewIfNeeded();
      await section.screenshot({ path: path.join(directory, `matrix-${width}.png`) });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `page overflow ${width}`,
      );
      assert.equal(
        await section.locator('.battle-matrix').evaluate((e) => e.scrollWidth <= e.clientWidth),
        true,
        `matrix four players ${width}`,
      );
      await opener.click();
      await page.waitForTimeout(500);
      await section.screenshot({ path: path.join(directory, `duel-${width}.png`) });
      await section
        .getByRole('button', { name: 'Visa matcher för Adrian i Premier League' })
        .click();
      await assertHistory('Premier League', 3);
      await section
        .locator('.battle-history')
        .screenshot({ path: path.join(directory, `history-${width}.png`) });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `history overflow ${width}`,
      );
      await section
        .getByRole('combobox', { name: 'Välj tävling i Ligaduellen' })
        .selectOption('name:GB:fa cup');
      assert.equal(await section.locator('.battle-history').count(), 0);
      await section.getByRole('button', { name: 'Visa matcher för Ompen i FA Cup' }).click();
      await assertHistory('FA Cup', 1);
      await section.getByRole('button', { name: '← Tävlingar', exact: true }).click();
    }
    await opener.click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const selector of ['.battle-heading', '.battle-filters'])
      assert.equal(
        await section.locator(selector).evaluate((e) => getComputedStyle(e).animationName),
        'none',
      );
    for (const selector of ['.battle-runner', '.battle-runner-track i'])
      assert.equal(
        await section
          .locator(selector)
          .first()
          .evaluate((e) => getComputedStyle(e).transitionDuration),
        '0s',
      );
    await section.getByRole('button', { name: 'Halvor', exact: true }).click();
    await section.getByRole('button', { name: 'Visa matcher för Danne i Premier League' }).click();
    await assertHistory('Premier League', 4, 'all', 'halves');
    assert.equal(await section.getByText('Delat högst · minst 10', { exact: true }).count(), 2);
    assert.equal(
      reads.length,
      readCount,
      'navigation, filters and animations reuse the loaded archive',
    );
    assert.deepEqual(writes, [], 'Ligakampen must never mutate data');
    await page.reload();
    await section.locator('.battle-cell').first().waitFor();
    assert.equal(
      await section.getByRole('combobox', { name: 'Säsong för Ligakampen' }).inputValue(),
      '2',
    );
    await navigation.getByRole('link', { name: 'Data', exact: true }).click();
    await page.locator('.experience-board').waitFor();
    assert.equal(await section.count(), 0);
    await page.goBack();
    await section.locator('.battle-cell').first().waitFor();
    assert.ok(page.url().endsWith('/ligakampen'));
    await page.goto(base + '/data#ligakampen');
    await section.locator('.battle-cell').first().waitFor();
    assert.ok(page.url().endsWith('/ligakampen'), 'old chapter links redirect to the page');
    mode = 'empty';
    await page.reload();
    await page.getByRole('heading', { name: 'Inget matchunderlag för Ligakampen' }).waitFor();
    mode = 'archive-error';
    await page.reload();
    await page.getByRole('status').filter({ hasText: 'Ligakampen kunde inte laddas' }).waitFor();
    mode = 'load-error';
    await page.reload();
    await page.getByRole('alert').waitFor();
    mode = 'full';
    await page.getByRole('button', { name: 'Försök igen', exact: true }).click();
    await section.locator('.battle-cell').first().waitFor();
    assert.deepEqual(writes, [], 'route changes, failures and retry must never mutate data');
    d.assertClean();
    await d.context.close();
    console.log(
      'Ligakampen passed: header order/active link, dedicated route, reload/back/old links, 5 widths × matrix/duel/history, entrance/reduced motion, shared filters, exact denominators, ties/minimum sample, keyboard focus, failures/retry and zero writes.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
