import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileStore, serverEnv } from '../../react-app/server/football-plugin.mjs';
import { FootballProvider } from '../../supabase/functions/_shared/football/provider.mjs';
import { analyseMatch } from '../../supabase/functions/_shared/football/analysis.mjs';

// Node/server only. Input must come from a read-only real-event export, never a fixture.
const directory = resolve('react-app/test-results/football-data-audit');
const input = JSON.parse(
  readFileSync(resolve(process.argv[2] || directory + '/stored-real-event.json'), 'utf8').replace(
    /^\uFEFF/,
    '',
  ),
);
const event = input.rows?.[0] ?? input;
assert.ok(
  event.match_id && event.home_team && event.away_team && event.kickoff && event.league,
  'A complete real match is required',
);
assert.ok(
  !event.match_id.startsWith('dev-test-'),
  'Synthetic events cannot be verified against the provider',
);
const key = serverEnv(resolve('.'), 'FOOTBALL_DATA_API_KEY');
assert.ok(key, 'FOOTBALL_DATA_API_KEY is missing from the server environment');
const store = fileStore(resolve('react-app/test-results/football-server-cache'));
for (const name of readdirSync(directory).filter(
  (name) => name.startsWith('%2F') && name.endsWith('.json'),
)) {
  const cached = JSON.parse(readFileSync(resolve(directory, name), 'utf8'));
  if (cached.status === 200)
    await store.seed(
      decodeURIComponent(name.slice(0, -5)).replace(/^\//, ''),
      { at: cached.at, data: cached.body },
      21600,
    );
}
const calls = [];
const provider = new FootballProvider({
  key,
  store,
  fetcher: async (url, options) => {
    assert.ok(calls.length < 6, 'Request budget reached; inspect the saved report');
    const response = await fetch(url, options);
    const path = new URL(url).pathname.replace(/^\/v4/, '') + new URL(url).search;
    const body = await response.clone().json();
    calls.push({ path, status: response.status });
    const saved = { at: new Date().toISOString(), status: response.status, body };
    writeFileSync(
      resolve(directory, encodeURIComponent(path) + '.json'),
      JSON.stringify(saved).replaceAll(key, '[redacted]'),
    );
    return response;
  },
});
const form = await analyseMatch(event, provider);
const detail =
  form.state === 'matched' ? await analyseMatch(event, provider, { detail: true }) : null;
const report = {
  testedAt: new Date().toISOString(),
  event,
  form,
  detail,
  calls,
  authenticatedBrowserFlowTested: false,
};
writeFileSync(
  resolve(directory, 'real-match-verification.json'),
  JSON.stringify(report, null, 2).replaceAll(key, '[redacted]'),
);
assert.equal(form.state, 'matched', `Real match was not identified: ${form.state}`);
assert.equal(detail?.state, 'matched');
assert.equal(detail.detailState, null, 'Deep schedule was incomplete');
for (const team of [form.home, form.away]) {
  assert.ok(team.totals.count > 0);
  assert.ok(team.recent.length > 0 && team.recent.length <= 5);
  assert.ok(team.recent.every((game) => Date.parse(game.date) < Date.parse(event.kickoff)));
  assert.equal(team.totals.wins + team.totals.draws + team.totals.losses, team.totals.count);
}
for (const team of [detail.home, detail.away]) {
  assert.ok(team.schedule.competitions.length > 0);
  if (team.schedule.previous)
    assert.ok(Date.parse(team.schedule.previous.date) < Date.parse(event.kickoff));
  if (team.schedule.next)
    assert.ok(Date.parse(team.schedule.next.date) >= Date.parse(event.kickoff));
}
const callsBeforeRepeat = calls.length;
const repeat = await analyseMatch(event, provider, { detail: true });
assert.equal(repeat.state, 'matched');
assert.equal(calls.length, callsBeforeRepeat, 'A repeated analysis should reuse provider cache');
report.verified = true;
report.repeatApiRequests = calls.length - callsBeforeRepeat;
writeFileSync(
  resolve(directory, 'real-match-verification.json'),
  JSON.stringify(report, null, 2).replaceAll(key, '[redacted]'),
);
console.log(
  JSON.stringify(
    {
      event,
      providerMatchId: form.matchId,
      source: form.source,
      stale: form.stale,
      form: [form.home, form.away].map((t) => ({
        teamId: t.teamId,
        sample: t.totals.count,
        recent: t.recent.map((g) => ({
          opponent: g.opponent,
          date: g.date,
          result: g.result,
          scored: g.scored,
          conceded: g.conceded,
        })),
      })),
      historicalTableOmitted: form.standings === null,
      schedules: [detail.home, detail.away].map((t) => t.schedule),
      calls,
      realProviderData: true,
      authenticatedBrowserFlowTested: false,
    },
    null,
    2,
  ),
);
