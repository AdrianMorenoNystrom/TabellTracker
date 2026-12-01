import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { PGlite } from '@electric-sql/pglite';
import { fileStore } from '../react-app/server/football-plugin.mjs';
import { FootballProvider } from '../supabase/functions/_shared/football/provider.mjs';
import { analyseMatch } from '../supabase/functions/_shared/football/analysis.mjs';
import { handleAnalysis } from '../supabase/functions/_shared/football/handler.mjs';
const silence = () => {};
test('shared file cache coalesces users, observes backoff and retains stale data', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'football-analysis-'));
  let now = Date.now(),
    calls = 0;
  try {
    const store = fileStore(dir, { clock: () => now });
    const provider = () =>
      new FootballProvider({
        key: 'isolated-test-key',
        store,
        clock: () => now,
        delay: async (ms) => {
          now += ms;
          await new Promise((r) => setTimeout(r, 5));
        },
        fetcher: async () => {
          calls++;
          return new Response(JSON.stringify({ matches: [] }), {
            headers: { 'x-requests-available-minute': '8' },
          });
        },
      });
    const [a, b] = await Promise.all([
      provider().get('competitions'),
      provider().get('competitions'),
    ]);
    assert.deepEqual(a, b);
    assert.equal(calls, 1);
    await provider().get('competitions');
    assert.equal(calls, 1);
    now += 21601000;
    const stale = new FootballProvider({
      key: 'test',
      store,
      clock: () => now,
      fetcher: async () => new Response('{}', { status: 429, headers: { 'Retry-After': '60' } }),
    });
    assert.deepEqual(await stale.get('competitions'), { matches: [] });
    assert.equal(stale.stale, true);
    const before = calls;
    await provider().get('competitions');
    assert.equal(calls, before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('missing and invalid keys, uncovered resources and malformed replies are safe states', async () => {
  for (const [status, code] of [
    [401, 'invalid_key'],
    [403, 'not_covered'],
    [500, 'unavailable'],
  ]) {
    const dir = mkdtempSync(join(tmpdir(), 'football-analysis-'));
    try {
      const p = new FootballProvider({
        key: 'test',
        store: fileStore(dir),
        fetcher: async () => new Response('{}', { status }),
      });
      await assert.rejects(p.get('competitions'), (e) => e.code === code);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  await assert.rejects(
    new FootballProvider({ key: null, store: {} }).get('competitions'),
    (e) => e.code === 'missing_provider',
  );
});
test('analysis never uses a current table for historical games and keeps cup data separate', async () => {
  const event = {
    match_id: 'ss',
    home_team: 'Arsenal',
    away_team: 'Chelsea',
    league: 'Premier League',
    kickoff: '2026-09-10T12:00:00Z',
  };
  const m = {
    id: 1,
    utcDate: event.kickoff,
    status: 'FINISHED',
    competition: { id: 2021, code: 'PL', name: 'Premier League', type: 'LEAGUE' },
    homeTeam: { id: 1, name: 'Arsenal' },
    awayTeam: { id: 2, name: 'Chelsea' },
    score: { duration: 'REGULAR', fullTime: { home: 2, away: 0 } },
  };
  const calls = [];
  const provider = {
    fetchedAt: '2026-12-01T12:00:00Z',
    stale: false,
    get: async (path) => {
      calls.push(path);
      return path === 'competitions'
        ? {
            competitions: [
              { id: 2021, code: 'PL', plan: 'TIER_ONE', type: 'LEAGUE', name: 'Premier League' },
            ],
          }
        : {
            matches: [
              m,
              {
                ...m,
                id: 2,
                utcDate: '2026-09-01T12:00:00Z',
                competition: { id: 2001, code: 'CL', name: 'CL', type: 'CUP' },
              },
            ],
          };
    },
  };
  const result = await analyseMatch(event, provider, { now: Date.parse('2026-12-01T12:00:00Z') });
  assert.equal(result.state, 'matched');
  assert.equal(result.standings, null);
  assert.equal(result.home.totals.count, 0);
  assert.equal(
    calls.some((p) => p.includes('standings')),
    false,
  );
});
test('handler authenticates members and reads identity from storage, never accepts supplied fixture IDs', async () => {
  let fetched = false;
  const deps = {
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'member' } }, error: null }) },
      rpc: async () => ({ data: { player_id: 1 }, error: null }),
      from: () => ({
        select() {
          return this;
        },
        eq() {
          return this;
        },
        maybeSingle: async () => ({ data: { match_id: 'dev-test-1' }, error: null }),
      }),
    }),
    url: 'https://test.invalid',
    anonKey: 'public',
    key: 'test',
    store: {
      claim: () => {
        fetched = true;
      },
    },
  };
  const req = (body) =>
    new Request('https://test.invalid', {
      method: 'POST',
      headers: { Authorization: 'Bearer isolated-test-session' },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await handleAnalysis(new Request('https://test.invalid', { method: 'POST' }), deps)).status,
    401,
  );
  assert.equal(
    (await handleAnalysis(req({ draw: 1, event: 99, detail: false, fixture: 999 }), deps)).status,
    400,
  );
  assert.equal(
    (await (await handleAnalysis(req({ draw: 1, event: 1, detail: false }), deps)).json()).state,
    'unmatched',
  );
  assert.equal(fetched, false);
});
test('cache migration is additive, server-only and coordinates leases and rate slots', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      'create role anon; create role authenticated; create role service_role bypassrls;',
    );
    await db.exec(
      readFileSync(
        new URL('../supabase/migrations/202612010002_football_analysis_cache.sql', import.meta.url),
        'utf8',
      ),
    );
    await db.exec('set role anon;');
    await assert.rejects(db.query("select public.football_cache_claim('x')"), /permission denied/);
    await assert.rejects(db.query('select * from football_analysis_cache'), /permission denied/);
    await db.exec('reset role; set role service_role;');
    const a = (await db.query("select football_cache_claim('competitions') value")).rows[0].value;
    assert.equal(a.state, 'fetch');
    const b = (await db.query("select football_cache_claim('competitions') value")).rows[0].value;
    assert.equal(b.state, 'wait');
    await db.query('select football_cache_finish($1,$2,$3,60)', [
      'competitions',
      a.token,
      JSON.stringify({ at: new Date().toISOString(), data: { competitions: [] } }),
    ]);
    const cached = (await db.query("select football_cache_claim('competitions') value")).rows[0]
      .value;
    assert.deepEqual(cached.cached.data, { competitions: [] });
    const c = (await db.query("select football_cache_claim('another') value")).rows[0].value;
    assert.equal(c.state, 'wait');
  } finally {
    await db.close();
  }
});
