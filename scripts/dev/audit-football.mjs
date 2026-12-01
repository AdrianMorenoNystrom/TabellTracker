import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
let key = process.env.FOOTBALL_DATA_API_KEY;
for (const name of ['supabase/functions/.env', '.env', '.env.local']) {
  if (key || !existsSync(name)) continue;
  const line = readFileSync(name, 'utf8').match(
    /^\s*(?:export\s+)?FOOTBALL_DATA_API_KEY\s*=\s*(.*?)\s*$/m,
  );
  if (line) key = line[1].replace(/^(['"])(.*)\1$/, '$2');
}
if (!key) throw new Error('FOOTBALL_DATA_API_KEY saknas på serversidan.');
const path = process.argv[2] ?? '/competitions';
if (path === '--coupon') {
  const response = await fetch('https://api.spela.svenskaspel.se/draw/1/stryktipset/draws', {
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('Svenska Spel-kupongen kunde inte läsas.');
  const data = await response.json();
  const directory = resolve('react-app/test-results/football-data-audit');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'svenska-spel-current.json'), JSON.stringify(data));
  console.log(
    JSON.stringify({
      source: 'Svenska Spel',
      draws: data.draws?.map((d) => ({ draw: d.drawNumber, close: d.regCloseTime })),
    }),
  );
  process.exit(0);
}
if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Ogiltig API-sökväg.');
const url = new URL('/v4' + path, 'https://api.football-data.org');
if (url.origin !== 'https://api.football-data.org') throw new Error('Ogiltig API-värd.');
const dir = resolve('react-app/test-results/football-data-audit');
mkdirSync(dir, { recursive: true });
const file = resolve(dir, encodeURIComponent(path) + '.json');
let result;
if (existsSync(file)) result = JSON.parse(readFileSync(file, 'utf8'));
else {
  const response = await fetch(url, {
    headers: { 'X-Auth-Token': key },
    signal: AbortSignal.timeout(20000),
  });
  result = {
    at: new Date().toISOString(),
    status: response.status,
    remaining: response.headers.get('x-requests-available-minute'),
    reset: response.headers.get('x-requestcounter-reset'),
    body: await response.json(),
  };
  writeFileSync(file, JSON.stringify(result).replaceAll(key, '[redacted]'));
}
console.log(
  JSON.stringify({
    path,
    at: result.at,
    status: result.status,
    remaining: result.remaining,
    reset: result.reset,
    error: result.body.errorCode ?? null,
    count: result.body.count ?? result.body.resultSet?.count,
  }),
);
if (result.body.competitions)
  console.log(
    JSON.stringify(
      result.body.competitions.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        type: c.type,
        plan: c.plan,
        currentSeason: c.currentSeason,
      })),
    ),
  );
if (result.body.matches)
  console.log(
    JSON.stringify(
      result.body.matches
        .slice(0, 2)
        .map((m) => ({
          id: m.id,
          date: m.utcDate,
          status: m.status,
          competition: m.competition,
          home: m.homeTeam,
          away: m.awayTeam,
          score: m.score,
        })),
    ),
  );
