const assert = require('node:assert/strict');
const { browser, device, players } = require('./fixture.cjs');
(async () => {
  const b = await browser();
  try {
    const devices = await Promise.all([
      device(b, { admin: false, playerId: 3 }),
      device(b, { admin: false, playerId: 1 }),
    ]);
    const stamp = new Date().toISOString(),
      draw = {
        draw_number: 1,
        round_number: 1,
        four_player_id: 1,
        status: 'open',
        round_id: null,
        reg_close_time: new Date(Date.now() + 86400000).toISOString(),
        reg_open_time: null,
        retrieved_at: stamp,
        next_fetch_at: new Date(Date.now() + 3600000).toISOString(),
        last_error: null,
      };
    const events = Array.from({ length: 13 }, (_, i) => ({
      event_number: i + 1,
      match_id: String(i + 101),
      home_team: 'Home ' + i,
      away_team: 'Away ' + i,
      player_id: null,
      kickoff: null,
      league: null,
      cancelled: false,
      odds: [2, 3, 4],
      crowd: [0.5, 0.3, 0.2],
      odds_retrieved_at: stamp,
      crowd_retrieved_at: stamp,
    }));
    const picks = new Map(),
      calls = [],
      channels = [];
    let failNext = false,
      leaves = 0;
    const notify = (table = 'live_picks') => {
      for (const c of channels)
        if (c.topic)
          c.ws.send(
            JSON.stringify({
              topic: c.topic,
              event: 'postgres_changes',
              payload: {
                ids: [
                  ['live_draws', 'live_events', 'live_picks', 'live_results'].indexOf(table) + 1,
                ],
                data: {
                  schema: 'public',
                  table,
                  type: 'UPDATE',
                  columns: [],
                  record: {},
                  old_record: {},
                },
              },
            }),
          );
    };
    for (const d of devices) {
      await d.context.route('**/rest/v1/**', async (route) => {
        const endpoint = new URL(route.request().url()).pathname.split('/').pop();
        let data;
        if (endpoint === 'live_draws') data = [draw];
        else if (endpoint === 'live_events') data = events;
        else if (endpoint === 'live_picks')
          data = [...picks.values()].map((p) => ({ ...p, owner: { player_id: p.player_id } }));
        else if (endpoint === 'live_results') data = [];
        else if (endpoint === 'players') data = players;
        else if (endpoint === 'live_save_pick') {
          const body = route.request().postDataJSON();
          calls.push(body);
          await new Promise((resolve) => setTimeout(resolve, 200));
          if (failNext) {
            failNext = false;
            return route.fulfill({ status: 500, json: { message: 'offline' } });
          }
          const old = picks.get(body.p_event_number);
          if (old?.player_id && old.player_id !== body.p_player_id)
            return route.fulfill({
              status: 409,
              json: { message: 'Matchen ägs redan av en annan spelare', code: 'P0001' },
            });
          if ((old?.revision ?? 0) !== body.p_revision)
            return route.fulfill({
              status: 409,
              json: { message: 'Tipset ändrades av en annan enhet', code: 'P0001' },
            });
          data = {
            event_number: body.p_event_number,
            match_id: body.p_match_id,
            pick: body.p_pick,
            revision: body.p_revision + 1,
            player_id: body.p_pick ? body.p_player_id : null,
          };
          picks.set(body.p_event_number, data);
          events[body.p_event_number - 1].player_id = data.player_id;
          await route.fulfill({ status: 200, json: data });
          notify();
          return;
        } else return route.fallback();
        await route.fulfill({ status: 200, json: data });
      });
      await d.context.routeWebSocket('**/realtime/**', (ws) => {
        const channel = { ws, topic: null };
        channels.push(channel);
        ws.onMessage((message) => {
          const r = JSON.parse(message);
          if (r.event === 'phx_join') channel.topic = r.topic;
          if (r.event === 'phx_leave') {
            channel.topic = null;
            leaves++;
          }
          ws.send(
            JSON.stringify({
              event: 'phx_reply',
              topic: r.topic,
              ref: r.ref,
              payload: {
                status: 'ok',
                response: {
                  postgres_changes: (r.payload?.config?.postgres_changes ?? []).map((p, i) => ({
                    ...p,
                    id: i + 1,
                  })),
                },
              },
            }),
          );
        });
      });
    }
    const [first, second] = devices.map((d) => d.page),
      base = process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173/';
    await Promise.all(
      devices.map(async ({ page }) => {
        await page.goto(base);
        await page.locator('article.match').nth(12).waitFor();
      }),
    );
    await first.getByRole('checkbox', { name: 'Match 1, tecken 1', exact: true }).click();
    await second.getByRole('checkbox', { name: 'Match 1, tecken 2', exact: true }).click();
    await first.getByRole('checkbox', { name: 'Match 1, tecken X', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    await second.getByRole('alert').waitFor();
    assert.ok((await second.getByRole('alert').innerText()).includes('Tipset sparades inte'));
    await second.waitForFunction(() =>
      document.querySelector('article.match .owner')?.textContent.includes('Adrian'),
    );
    assert.equal(picks.get(1).pick, '1X');
    assert.equal(picks.get(1).player_id, 3);
    assert.deepEqual(
      calls.filter((c) => c.p_player_id === 3).map((c) => [c.p_pick, c.p_revision]),
      [
        ['1', 0],
        ['1X', 1],
      ],
    );
    assert.ok(
      await second.getByRole('checkbox', { name: 'Match 1, tecken X', exact: true }).isDisabled(),
    );
    failNext = true;
    await first.getByRole('checkbox', { name: 'Match 2, tecken 1', exact: true }).click();
    await first.getByRole('alert').waitFor();
    assert.equal(picks.has(2), false);
    await first.waitForFunction(
      () =>
        !document
          .querySelectorAll('article.match')[1]
          .querySelector('.tips button')
          .getAttribute('aria-checked')
          .includes('true'),
    );
    await first.getByRole('checkbox', { name: 'Match 2, tecken 1', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    await first.getByRole('checkbox', { name: 'Match 3, tecken 1', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    assert.equal(picks.get(3).pick, '1', 'first sign is persisted despite the full single quota');
    await second.waitForFunction(() =>
      document
        .querySelectorAll('article.match')[2]
        .querySelector('.owner')
        .textContent.includes('Adrian'),
    );
    assert.equal(
      await second
        .getByRole('checkbox', { name: 'Match 3, tecken 1', exact: true })
        .getAttribute('aria-checked'),
      'true',
    );
    assert.ok(
      await second.getByRole('checkbox', { name: 'Match 3, tecken X', exact: true }).isDisabled(),
      'first sign reserves the match for the other client',
    );
    await second.reload();
    await second.locator('article.match').nth(12).waitFor();
    assert.equal(
      await second
        .getByRole('checkbox', { name: 'Match 3, tecken 1', exact: true })
        .getAttribute('aria-checked'),
      'true',
      'partial pick survives a reload',
    );
    events[5].player_id = 2;
    picks.set(6, {
      event_number: 6,
      match_id: events[5].match_id,
      pick: '1X',
      revision: 1,
      player_id: 2,
    });
    notify();
    await first.waitForFunction(() =>
      document
        .querySelectorAll('article.match')[5]
        .querySelector('.owner')
        .textContent.includes('Sillen'),
    );
    assert.equal(
      await first
        .getByRole('checkbox', { name: 'Match 3, tecken 1', exact: true })
        .getAttribute('aria-checked'),
      'true',
    );
    assert.ok((await first.locator('.save-status').innerText()).includes('Sparat'));
    await first.getByRole('checkbox', { name: 'Match 3, tecken X', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    assert.equal(picks.get(3).pick, '1X');
    await second.waitForFunction(
      () =>
        document
          .querySelectorAll('article.match')[2]
          .querySelectorAll('.tips button')[1]
          .getAttribute('aria-checked') === 'true',
    );
    await first.getByRole('checkbox', { name: 'Match 3, tecken X', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    assert.equal(picks.get(3).pick, '1', 'removing one sign also persists the partial selection');
    await second.waitForFunction(
      () =>
        document
          .querySelectorAll('article.match')[2]
          .querySelectorAll('.tips button')[1]
          .getAttribute('aria-checked') === 'false',
    );
    await first.getByRole('button', { name: 'Rensa tips för match 3', exact: true }).click();
    await first.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    await second.waitForFunction(
      () => !document.querySelectorAll('article.match')[2].querySelector('.tips button').disabled,
    );
    await second.getByRole('checkbox', { name: 'Match 3, tecken 2', exact: true }).click();
    await second.waitForFunction(() =>
      document.querySelector('.save-status')?.textContent.includes('Sparat'),
    );
    assert.equal(
      picks.get(3).player_id,
      1,
      'clearing all signs releases the reservation for another player',
    );
    draw.status = 'locked';
    notify('live_draws');
    await first.getByText('Spelstopp · inväntar rättning', { exact: true }).waitFor();
    assert.ok(
      await first
        .locator('article.match .tips button')
        .evaluateAll((buttons) => buttons.every((b) => b.disabled)),
    );
    const writeCount = calls.length;
    await first.getByRole('link', { name: 'Data', exact: true }).click();
    await first.getByRole('heading', { name: 'Statistik', exact: true }).waitFor();
    assert.equal(calls.length, writeCount);
    assert.ok(leaves > 0, 'leaving coupon removes the realtime channel');
    for (const d of devices) {
      d.assertClean();
      await d.context.close();
    }
    console.log(
      'Two clients passed: concurrent claim conflict, sequential rapid writes, offline rollback, every sign shared despite full single quota, reload persistence, release/reclaim, deadline, channel cleanup, no writes on rendering/navigation.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
