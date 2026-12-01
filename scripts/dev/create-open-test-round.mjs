import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV = 'ywamyalehanpsnvskgfl';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sql = join(root, 'scripts/dev/create-open-test-round.sql');
const environment = readFileSync(join(root, 'src/environments/environment.ts'), 'utf8');
if (!environment.includes(`https://${DEV}.supabase.co`)) {
  throw new Error('Utvecklingsprojektet stämmer inte. Inga databasändringar utförs.');
}
// The installed npm CLI launcher is invoked directly, without a shell or logged credentials.
const launcher = process.env.SUPABASE_DEV_CLI_LAUNCHER ?? (process.platform === 'win32'
  ? join(process.env.APPDATA, 'npm/node_modules/supabase/dist/supabase.js') : null);
if (launcher && !existsSync(launcher)) throw new Error('Den globala Supabase CLI-installationen saknas.');
function cli(args) {
  const result = execFileSync(launcher ? process.execPath : 'supabase',
    launcher ? [launcher, ...args] : args,
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  return result;
}

const version = cli(['--version']).trim();
const versionParts = /^(\d+)\.(\d+)\./.exec(version);
if (!versionParts || Number(versionParts[1]) < 3 || (Number(versionParts[1]) === 3 && Number(versionParts[2]) < 4)) {
  throw new Error('Supabase CLI 3.4 eller senare krävs. Äldre Windows-versioner kan inte läsa CLI-inloggningen korrekt.');
}

const metadata = JSON.parse(cli(['projects', 'list', '--output', 'json']));
const projects = Array.isArray(metadata) ? metadata : metadata.projects ?? metadata.data;
const project = projects?.find(project => (project.id ?? project.ref) === DEV);
if (!project) throw new Error('Ingen inloggad åtkomst till det förväntade DEV-projektet.');

// Explicit target prevents a pre-existing production link being used.
// Creating this DEV test data is the purpose of this opt-in script.
console.log(`Skapar eller återanvänder en öppen testkupong i DEV (${DEV}).`);
cli(['db', 'query', `--remote=${DEV}`, '--yes', '--file', sql, '--output', 'json']);
const verification = `select d.draw_number,d.round_number,d.status,d.reg_close_time,
  (select count(*) from public.live_events e where e.draw_number=d.draw_number) as matches,
  (select count(*) from public.live_events e where e.draw_number=d.draw_number and e.player_id is not null) as claimed_matches,
  (select json_agg(tablename order by tablename) from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public'
      and tablename in ('live_draws','live_events','live_picks','live_results')) as realtime_tables
from public.live_draws d where d.status='open' and d.reg_close_time>clock_timestamp()
  and exists(select 1 from public.live_observations o where o.draw_number=d.draw_number
    and o.raw->>'fixture'='dev-realtime-test-v1') order by d.reg_close_time limit 1`;
console.log(cli(['db', 'query', `--remote=${DEV}`, '--read-only', '--output', 'json', verification]));
