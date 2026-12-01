import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileStore, serverEnv } from '../../react-app/server/football-plugin.mjs';
import { FootballProvider } from '../../supabase/functions/_shared/football/provider.mjs';
import { analyseMatch } from '../../supabase/functions/_shared/football/analysis.mjs';
const root = resolve('.'),
  directory = resolve('react-app/test-results/football-data-audit');
const key = serverEnv(root, 'FOOTBALL_DATA_API_KEY');
if (!key) throw new Error('FOOTBALL_DATA_API_KEY saknas.');
const store = fileStore(resolve('react-app/test-results/football-server-cache'));
for (const name of readdirSync(directory).filter((f) => f.endsWith('.json'))) {
  const cached = JSON.parse(readFileSync(resolve(directory, name), 'utf8'));
  if (cached.status === 200)
    await store.seed(
      decodeURIComponent(name.slice(0, -5)).replace(/^\//, ''),
      { at: cached.at, data: cached.body },
      21600,
    );
}
let requests = 0;
const fetcher = async (url, options) => {
  requests++;
  const response = await fetch(url, options);
  const path = new URL(url).pathname.replace(/^\/v4/, '') + new URL(url).search;
  const result = {
    at: new Date().toISOString(),
    status: response.status,
    remaining: response.headers.get('x-requests-available-minute'),
    body: await response.clone().json(),
  };
  writeFileSync(
    resolve(directory, encodeURIComponent(path) + '.json'),
    JSON.stringify(result).replaceAll(key, '[redacted]'),
  );
  return response;
};
const provider = new FootballProvider({ key, store, fetcher });
const draw = JSON.parse(readFileSync(resolve(directory, 'svenska-spel-current.json'), 'utf8'))
  .draws[0];
const events = draw.drawEvents.map((e) => ({
  match_id: String(e.match.matchId),
  home_team: e.match.participants.find((p) => p.type === 'home').name,
  away_team: e.match.participants.find((p) => p.type === 'away').name,
  kickoff: e.match.matchStart,
  league: e.match.league.name,
}));
const results = [];
for (const e of events) results.push(await analyseMatch(e, provider));
const detail = await analyseMatch(events[0], provider, { detail: true });
if (results.filter((r) => r.state === 'matched').length !== 12 || detail.state !== 'matched')
  throw new Error('Täckningen ändrades. Läs revisionsunderlaget.');
console.log(
  JSON.stringify({
    verifiedMatches: 12,
    couponMatches: 13,
    realServerData: true,
    newApiRequests: requests,
    deepSchedule: detail.home?.schedule.competitions,
    source: 'football-data.org',
  }),
);
