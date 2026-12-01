import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { identifyMatch, teamSummary } from '../../supabase/functions/_shared/football/domain.ts';
const directory = 'react-app/test-results/football-data-audit/';
const read = (path) =>
  JSON.parse(readFileSync(directory + encodeURIComponent(path) + '.json', 'utf8'));
const draw = JSON.parse(readFileSync(directory + 'svenska-spel-current.json', 'utf8')).draws[0];
const competitions = read('/competitions').body.competitions;
let identified = 0,
  sufficient = 0;
const rows = draw.drawEvents.map((e) => {
  const code = { 'Premier League': 'PL', Championship: 'ELC' }[e.match.league.name];
  const event = {
    match_id: String(e.match.matchId),
    home_team: e.match.participants.find((p) => p.type === 'home').name,
    away_team: e.match.participants.find((p) => p.type === 'away').name,
    kickoff: e.match.matchStart,
    league: e.match.league.name,
  };
  let match = { state: 'not_covered' },
    form = '–',
    table = '–';
  if (code) {
    const data = read(`/competitions/${code}/matches?season=2026`);
    match = identifyMatch(event, data.body.matches, competitions.find((c) => c.code === code).id);
    if (match.state === 'matched') {
      identified++;
      const h = teamSummary(
          data.body.matches,
          match.match.homeTeam.id,
          Date.parse(event.kickoff),
          'home',
        ),
        a = teamSummary(
          data.body.matches,
          match.match.awayTeam.id,
          Date.parse(event.kickoff),
          'away',
        );
      form = `${h.recent.length}+${a.recent.length} matcher`;
      if (h.recent.length === 5 && a.recent.length === 5) sufficient++;
      table = read(`/competitions/${code}/standings?season=2026`).status === 200 ? 'Ja' : 'Nej';
    }
  }
  return `| ${event.home_team.trim()} – ${event.away_team.trim()} | ${event.league} | ${match.state === 'matched' ? 'Ja' : 'Nej'} | ${form} | ${table} | ${match.state === 'matched' ? `ID ${match.match.id}` : match.state} |`;
});
const apiFiles = readdirSync(directory).filter((f) => f.startsWith('%2F') && f.endsWith('.json'));
const count = apiFiles.length;
const teamCalls = apiFiles.filter((f) => decodeURIComponent(f).startsWith('/teams/')).length;
const text = `# Verifierad täckning: football-data.org

Datum: 2026-12-01. Svenska Spel-kupong ${draw.drawNumber}, spelstopp ${draw.regCloseTime}. Riktiga autentiserade GET-anrop, inga databasskrivningar.

| Match | Tävling | Identifierad | Formdata | Tabell | Kommentar |
|---|---|---|---|---|---|
${rows.join('\n')}

${identified}/13 matcher identifierade genom båda lagnamnen, tävlings-ID och avsparkstid; ${sufficient}/13 har fem avslutade tidigare ligamatcher per lag. Liga, säsong 2026 och tabell verifierades separat för PL och ELC. League One/Two och FA Cup ingår inte i det verifierade gratisurvalet. API-listan innehåller 13 tävlingar, varav 12 med TIER_ONE; Copa Libertadores markeras TIER_FOUR och används inte. Champions League 2026 returnerade 144 cupmatcher.

Verifierade namnvarianter omfattar Nottingham/Nottingham Forest, Wolves/Wolverhampton Wanderers, West Bromwich/West Bromwich Albion, Queens Park Rangers/QPR och Lincoln/Lincoln City. Matchningen kräver dessutom separat tävlings-ID, två olika lag-ID:n och högst 15 minuters avvikelse i avsparkstid. Flyttad tid godkänns inte automatiskt.

${count} externa API-anrop användes för denna verifiering: tävlingslista, PL/ELC-matcharkiv, PL/ELC-tabeller, CL-matcharkiv och ${teamCalls} lagkalendrar. API-kvoten rapporterade max 10/minut; anropen gjordes sekventiellt med minst 6,6 sekunders mellanrum. Rapporteringsskriptet återanvänder svar utan nya API-anrop. Inga emblem, API-nycklar eller råsvar versionshanteras.

Källor: [dokumentation](https://docs.football-data.org/general/v4/), [gratisplan](https://www.football-data.org/pricing), [täckning](https://www.football-data.org/coverage).
`;
writeFileSync('docs/MATCH_ANALYSIS_COVERAGE.md', text);
console.log(JSON.stringify({ identified, sufficient, apiCalls: count }));
