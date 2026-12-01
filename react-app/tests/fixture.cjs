const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const names = ['Ompen', 'Sillen', 'Adrian', 'Danne'];
const players = names.map((name, i) => ({ id: i + 1, name }));
const makeRounds = (season = 2) =>
  Array.from({ length: 6 }, (_, i) => ({
    id: season * 100 + i + 1,
    roundNumber: i + 1,
    week: 31 + i,
    totalScore: 0,
    seasonId: season,
    seasonName: season === 2 ? '2026/27' : '2025/26',
    players: players.map((p, j) => ({
      ...p,
      score: (i + j + (season === 2 ? 1 : 0)) % 4,
      matchesPicked: i % 4 === j ? 4 : 3,
      total_matches: 0,
      avg_score_per_round: 0,
    })),
  })).map((r) => ({ ...r, totalScore: r.players.reduce((s, p) => s + p.score, 0) }));
const current = makeRounds(),
  previous = makeRounds(1);
const rawRound = (r) => ({
  id: r.id,
  roundnumber: r.roundNumber,
  week: r.week,
  totalscore: r.totalScore,
  season_id: r.seasonId,
  season: { id: r.seasonId, name: r.seasonName, is_current: r.seasonId === 2 },
  round_players: r.players.map((p) => ({
    score: p.score,
    matches_picked: p.matchesPicked,
    player: { id: p.id, name: p.name },
  })),
});
function stats(rounds = current) {
  return players
    .map((p) => {
      const rows = rounds.flatMap((r) => r.players.filter((x) => x.id === p.id)),
        score = rows.reduce((s, x) => s + x.score, 0),
        total_matches = rows.reduce((s, x) => s + x.matchesPicked, 0);
      return {
        ...p,
        season_id: 2,
        season_name: '2026/27',
        is_current: true,
        score,
        total_matches,
        rounds_played: rows.length,
        avg_score_per_round: score / rows.length,
      };
    })
    .sort((a, b) => b.score - a.score || a.total_matches - b.total_matches);
}
const fakeSession = (uid = 'migration-user') => ({
  access_token:
    [
      { alg: 'HS256', typ: 'JWT' },
      { sub: uid, exp: Math.floor(Date.now() / 1000) + 864000 },
    ]
      .map((x) => Buffer.from(JSON.stringify(x)).toString('base64url'))
      .join('.') + '.mock',
  refresh_token: 'isolated-fixture-only',
  expires_at: Math.floor(Date.now() / 1000) + 864000,
  expires_in: 864000,
  token_type: 'bearer',
  user: {
    id: uid,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'fixture@example.invalid',
    app_metadata: {},
    user_metadata: {},
  },
});
async function browser() {
  return chromium.launch({
    executablePath: process.env.CHROME_BIN || chromium.executablePath(),
    headless: true,
  });
}
async function device(
  browser,
  {
    admin = true,
    seed = true,
    viewport = { width: 1440, height: 1000 },
    origin,
    playerId = 3,
    timezoneId,
  } = {},
) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, timezoneId });
  const requests = [],
    unexpected = [],
    errors = [],
    state = {
      admin,
      member: true,
      rounds: structuredClone(current),
      rotation: [1, 2, 3, 4],
      fail: null,
      slow: 0,
      session: fakeSession(),
      nextRound: 7,
    };
  if (seed)
    await context.addInitScript(
      ({ session }) => {
        for (const host of [
          'ywamyalehanpsnvskgfl.supabase.co',
          'tzhfrbqfekqpklcmpmhu.supabase.co',
        ]) {
          const key = `sb-stryktipstabellen-${host}-auth`;
          if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(session));
        }
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.__copied = text;
            },
          },
        });
      },
      { session: state.session },
    );
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (['127.0.0.1', 'localhost'].includes(url.hostname)) return route.continue();
    if (origin && url.origin === origin) return route.fallback();
    if (!url.hostname.endsWith('.supabase.co')) return route.abort();
    const endpoint = url.pathname.split('/').pop(),
      method = route.request().method(),
      body = route.request().postDataJSON();
    requests.push({ host: url.hostname, endpoint, method, body });
    if (state.fail === endpoint)
      return route.fulfill({ status: 500, json: { message: 'offline' } });
    if (state.slow) await new Promise((resolve) => setTimeout(resolve, state.slow));
    let data;
    if (endpoint === 'live_identity')
      data = state.member
        ? { player_id: playerId, name: names[playerId - 1], is_admin: state.admin }
        : null;
    else if (endpoint === 'round_recap_pending' || endpoint === 'round_recap_acknowledge')
      data = null;
    else if (endpoint === 'player_stats_by_season') data = stats(state.rounds);
    else if (endpoint === 'seasons')
      data =
        url.searchParams.get('select') === 'id'
          ? { id: 2 }
          : [
              { id: 2, name: '2026/27', start_year: 2026, end_year: 2027, is_current: true },
              { id: 1, name: '2025/26', start_year: 2025, end_year: 2026, is_current: false },
            ];
    else if (endpoint === 'players') data = players;
    else if (endpoint === 'rounds') {
      if (method === 'DELETE') {
        state.rounds = state.rounds.filter((r) => 'eq.' + r.id !== url.searchParams.get('id'));
        data = null;
      } else if (method === 'POST') {
        state.created = {
          id: 207,
          roundNumber: body.roundnumber,
          week: body.week,
          seasonId: body.season_id,
          seasonName: '2026/27',
          totalScore: 0,
          players: [],
        };
        data = { id: 207 };
      } else if (url.searchParams.get('select') === 'season_id') data = { season_id: 2 };
      else if (url.searchParams.get('select') === 'totalscore')
        data = { totalscore: state.created?.totalScore ?? 0 };
      else
        data = (
          url.searchParams.get('season_id') === 'eq.1'
            ? previous
            : url.searchParams.has('season_id') || url.searchParams.has('season.is_current')
              ? state.rounds
              : [...previous, ...state.rounds]
        ).map(rawRound);
    } else if (endpoint === 'round_players') {
      state.created.players = body.map((p) => ({
        ...players.find((x) => x.id === p.player_id),
        score: p.score,
        matchesPicked: p.matches_picked,
        total_matches: p.matches_picked,
        avg_score_per_round: p.score,
      }));
      state.created.totalScore = body.reduce((s, p) => s + p.score, 0);
      state.rounds = [state.created, ...state.rounds.filter((r) => r.id !== 207)];
      data = null;
    } else if (endpoint === 'live_next_round')
      data = { round_number: state.nextRound, four_player_name: 'Sillen' };
    else if (endpoint === 'live_rotation')
      data = state.rotation.map((player_id, i) => ({ position: i + 1, player_id }));
    else if (endpoint === 'live_configure_rotation') {
      state.rotation = body.p_players;
      data = null;
    } else if (endpoint === 'live_create_invite') data = 'mock-invite-token';
    else if (endpoint === 'live_redeem_invite') {
      state.member = true;
      data = null;
    } else if (endpoint === 'stryktipset-sync') data = { ok: true, message: 'Kupongen uppdaterad' };
    else if (endpoint === 'live_draws') data = [];
    else if (endpoint === 'articles')
      data = {
        id: 1,
        title: 'Testvy',
        content: 'Bakom recapen',
        created_at: '2026-09-19T12:00:00Z',
      };
    else if (endpoint === 'token' || endpoint === 'signup') data = state.session;
    else if (endpoint === 'logout') data = {};
    else {
      unexpected.push(url.pathname);
      return route.abort();
    }
    await route.fulfill({ status: 200, json: data });
  });
  await context.routeWebSocket('**/*', (ws) => {
    ws.onMessage((message) => {
      const r = JSON.parse(message);
      ws.send(
        JSON.stringify({
          event: 'phx_reply',
          topic: r.topic,
          ref: r.ref,
          payload: { status: 'ok', response: { postgres_changes: [] } },
        }),
      );
    });
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  return {
    context,
    page,
    state,
    requests,
    unexpected,
    errors,
    assertClean: () => {
      assert.deepEqual(unexpected, []);
      assert.deepEqual(errors, []);
    },
  };
}
module.exports = { browser, device, players, current, previous, stats, fakeSession };
