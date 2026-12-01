# Matchanalys: odds och Svenska folket

## Aktuell funktion

Matchanalysen visar endast jämförelsen mellan oddsmarknaden och Svenska folkets streck för 1/X/2, inklusive odds och skillnad i procentenheter. Form, Fördjupning och System är borttagna. Den neutrala bakgrundsdimningen behålls, och beräkningsförklaringen går att fälla ut.

All data kommer från kupongens befintliga Svenska Spel-fält. Ingen ytterligare data hämtas när panelen öppnas. Klienten för `match-analysis`-API:t är borttagen och Vites fotbolls-middleware är frånkopplad. **Ingen fotbollsnyckel, cachemigration eller ny Edge-funktion behövs för den nuvarande vyn.**

Marknadens sannolikhet räknas som `(1/odds)/sum(1/odds)`. Ogiltiga odds eller saknad tid ger ingen sannolikhet; strecken finns kvar om de är giltiga. Odds efter avspark används inte som förhandsmodell. Procentenheter och källans uppdateringstider visas som tidigare. Tips, resultat och ägarskap ändras inte.

`node tests/match-analysis.cjs` verifierar sex bredder, exakta procenttal och skillnader, reducerad rörelse, tangentbord/fokus, saknade odds/tider samt noll anrop till fotbolls-API:t och noll databasskrivningar.

## Historiskt API-utkast – inte aktivt i appen

Beskrivningen nedan dokumenterar det tidigare football-data.org-utkastet och dess tester. Serverfiler, verifieringsskript och den odriftsatta cachemigrationen finns kvar som ett inaktivt utkast. Deployinstruktionerna nedan ska **inte** följas för nuvarande matchanalys. Form- och Fördjupningsvyerna som beskrivs nedan finns inte längre i användargränssnittet.

## Verifierad funktion och täckning

Matchnamnen i React-kupongen öppnar en separat, sent inläst dialog med Streck, Form och Fördjupning. Streck använder endast befintlig Svenska Spel-data. Form och Fördjupning använder football-data.org via en autentiserad serveradapter. Ingen annan statistikleverantör används.

Alla tre flikar visas även när matchstatistik inte kan hämtas. Form och Fördjupning visar då ett uttryckligt besked om testmatch, saknad täckning, kopplingsfel eller API-status. Den öppna DEV-omgången 901796111568 är en syntetisk live-testkupong med tävlingen `TEST · liveuppdatering`; dess `dev-test-`-matcher får ingen extern fotbollsstatistik och utlöser inga analysanrop. De ska inte förväxlas med den verkliga kupongen i täckningsrapporten. Tidigare doldes Form vid okänd tävling och Fördjupning innan verifierad matchkoppling, vilket gjorde att bara Streck syntes här.

Matchanalysens bakgrundsdimning är neutral mörkgrå med 45 % opacitet och lätt oskärpa, avgränsad till denna dialog. Form visar två lag bredvid varandra även på mobil, med mål per match, V/O/F och kompakta formrader. Full matchhistorik och metodförklaring kan fällas ut. Fördjupning jämför dagavstånd och matchantal i samma tabell; datum, motståndare och tävlingstäckning ligger i en utfällbar del. Källa, hämtningstid, urvalsstorlek och samtliga tidigare uppgifter finns kvar. Inga beräkningsdefinitioner har ändrats. Layouten kontrolleras på 320, 375, 390, 430, 768 och 1440 px, inklusive tangentbord för utfällningarna och återspelning av verkliga analyssvar.

[Täckningsrapporten](MATCH_ANALYSIS_COVERAGE.md) redovisar varje match på verkliga kupongen 4982. Nio riktiga API-anrop verifierade tävlingar, pågående säsong 2026/27, matcharkiv, tabeller, cupmatcher och lagkalendrar. 12/13 matcher matchas säkert och har fem tidigare ligamatcher per lag. League One-matchen saknar tillgänglig statistik. League Two och FA Cup saknas också i det verifierade gratisurvalet. API:t listar 13 tävlingar, varav 12 med TIER_ONE; den återstående betaltävlingen används inte. Champions League 2026 testades separat med 144 matcher.

Verifierade resurser:

- `GET /v4/competitions`
- `GET /v4/competitions/{code}/matches?season=2026`
- `GET /v4/competitions/{code}/standings?season=2026`
- `GET /v4/teams/{id}/matches?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD&limit=100`

Form, mål och hemma-/bortastatistik räknas lokalt från avslutade matcher. Betalda trend-, odds- och statistikresurser används inte. xG, skador och avstängningar visas inte eftersom en verifierad kostnadsfri källa saknas i integrationen.

## Identitet och tidsanknytning

Svenska Spels match-ID och leverantörens match-ID hålls isär. Matchningen kräver tävlings-ID, två olika externa lag-ID:n, verifierade namn/namnaliaser, datum och avsparkstid inom 15 minuter. Fuzzy matching används inte. Tvetydiga, uppskjutna och tidsmässigt avvikande matcher får ingen extern statistik. Kopplingen sparas i cache med källidentitet, lagnamn, tävling och avspark som fingerprint. Ändrad källidentitet återanvänder inte den gamla analysen.

Endast FINISHED med giltigt 90-minutersresultat används. Vid förlängning krävs separat regularTime. Fyra timmars konservativ marginal efter matchstart utesluter tidigare matcher som ännu kan ha pågått vid analyserad avspark. Ligaform innehåller endast den identifierade tävlingens matcher. Hemma- och bortaurval har egna nämnare. Aktuell tabell hämtas bara för framtida matcher; dagens tabell används aldrig för historiska matcher.

Fördjupning utökar schemat med lagets faktiskt tillgängliga tävlingar, som namnges. Föregående avslutade match, nästa schemalagda match och belastning senaste 7/14 dagar knyts till analyserad avspark. Saknade tävlingar kan påverka schemat; frånvaro av en match tolkas inte som verifierad vila.

## Odds och streck

Decimaler med punkt/komma valideras. Odds måste vara tre ändliga värden större än 1; sannolikheter normaliseras som `(1/odds)/sum(1/odds)`. Streckskillnad är marknad minus folkets andel i procentenheter. Strecken visas även när odds saknas. Okänd/felaktig uppdateringstid och odds hämtade efter avspark ger ingen förhandsmodell. Äldre odds får en aktualitetsmarkering.

Matchanalysen tar inte emot eller ändrar sparade tips. Kupongens teckenval och spelregler hanteras fortsatt av den befintliga kupongmodellen.

## Server, cache och nyckel

Nyckeln heter `FOOTBALL_DATA_API_KEY` och skickas endast som `X-Auth-Token` till `https://api.football-data.org/v4`. Lokalt läses den på serversidan från processmiljön eller den ignorerade `supabase/functions/.env`. Vites utvecklingsmiddleware använder samma leverantörskod som Edge-funktionen. Inga VITE-variabler används för hemligheten.

Alla användare delar ligans matcharkiv och tabell. Standard-TTL är sex timmar, tävlingskatalogen sju dagar och färdig matchanalys tio minuter. `FOOTBALL_CACHE_TTL_SECONDS` kan ändra grund-TTL. Verifierad koppling ingår i färdig analyscache. Cache värms vid första analysläsningen; hela ligaarkivet återanvänds sedan mellan kupongens matcher. Verifieringsskriptet kan också värma lokal cache från redan autentiserat hämtade, verkliga svar.

Globala leases och sju sekunders avstånd mellan API-anrop begränsar samtidig hämtning till en och takten till högst cirka 8,6/minut. Lås samordnar fyra användare och olika Edge-instanser. 429 ger minst 60 sekunders gemensam backoff. Äldre cache återanvänds högst sju dagar och märks som äldre. Fel, kvotstatus och saknad täckning påverkar inte kupongens sparning. Loggar innehåller anropsantal och återstående minutkvot, aldrig nycklar eller authheaders.

En kall kupong med PL och ELC kostar ungefär fem anrop: katalog, två matcharkiv och två tabeller. Fördjupning kan lägga till två lagkalendrar per match, återanvända från cache. Alla tolv stödda matchers fulla fördjupning blir högst cirka 29 första anrop med olika lag; färsk cache ger noll nya leverantörsanrop. Datakälla, period, urvalsstorlek och uppdatering visas i panelen. Obligatorisk Football-Data.org-attribution finns i externa vyer. Inga klubbemblem används.

## Databas och produktionsdrift

`202612010002_football_analysis_cache.sql` skapar två separata servercache-/budgettabeller och tre server-RPC:er. RLS är aktiverat och anon/authenticated saknar rättigheter till dem. Bara service_role kan använda cache och API-budget. Befintliga tabeller och funktioner för tips, resultat, historik och medlemskap ändras inte.

Migrationen har bara körts i isolerad PGlite. Ingen fjärrmigration eller deployment är utförd. Före produktion behöver migrationen granskas/appliceras, `FOOTBALL_DATA_API_KEY` läggas i Supabase Edge Secrets och den nya funktionen `match-analysis` driftsättas. Funktionen validerar själv token med Auth och medlemskap via befintlig live_identity; deployas med `--no-verify-jwt` för samma kompatibilitet som befintlig Edge-integration. Supabase service role-nyckeln används enbart internt till cache. En verklig inloggad Edge-läsning återstår att verifiera efter DEV-deployment. Produktionsklienten anropar `functions.invoke('match-analysis')`; utvecklingsklienten använder `/api/match-analysis`.

Ingen cacheinstallation eller saknad funktion får ersättas med mockdata i användarvyn. Den lokalt lagrade DEV-kupongens täckning kan skilja sig från den aktuella Svenska Spel-kupongen i rapporten.

## Karta och verifiering

- `react-app/src/match-analysis/`: panel, ren oddsmatematik och klientcache.
- `CouponView.tsx`: öppningsknapp; sparningsmodell, kvoter och Realtime är oförändrade.
- `react-app/server/football-plugin.mjs`: säker lokal server och processdelad filcache.
- `supabase/functions/_shared/football/`: leverantör, identitet, ren TypeScript-statistik, HTTP-handler och databasadapter.
- `supabase/functions/match-analysis/index.ts`: ny Edge-funktion.
- `scripts/dev/*football*.mjs`: reproducerbar, skrivskyddad API-verifiering och rapport. Kräver Node 24 lokalt. Råsvar och cache ligger under ignorerade test-results.

`npm test` i react-app omfattar marknadsnormalisering, saknade odds, matchidentitet, tidszoner, framtidsfilter och urval. `node --test tests/football-analysis.test.mjs` från repositoryroten testar autentisering, nyckelfel, cache, samtidiga hämtningar, 429 och PGlite-behörigheter. Från react-app körs `node tests/match-analysis.cjs`; den isolerade webbläsaren kontrollerar fyra bredder och tre vyer, tangentbord, Escape, fokus/scroll, oförändrade tips och noll skrivningar. Deno check och produktionsbygge används också. Byggartefakterna har skannats efter den verkliga nyckeln; den finns inte där och miljöfilen är inte versionshanterad.

Slutkörning 2026-12-01 efter borttagning av System: 69 enhetstester, matchpanelens webbläsartest och `npm run build` passerade. Hela appregressionen, fem backendtester och Deno-kontrollen passerade före den borttagningen; backend är oförändrad. De 147 skyddade Angular-/backend-/konfigurationsfilerna är oförändrade. Webbläsarbilder finns under `react-app/test-results/match-analysis/`. Verifiering mot riktiga API-svar gav 12 identifierade matcher och nio leverantörsanrop. Backendens lokala endpoint avvisar oinloggade anrop med 401. Verklig JWT/RLS-läsning av den driftsatta nya Edge-funktionen är fortfarande ej verifierad.

API-verifiering från repositoryroten: `node scripts/dev/audit-football.mjs --coupon`, följt av uttryckliga `/competitions/...`-anrop med 7 sekunders mellanrum, sedan `node scripts/dev/report-football-coverage.mjs` och `node scripts/dev/verify-football-analysis.mjs`. De två senare återanvänder redan hämtade svar; verifieraren kan hämta saknade lagkalendrar via den gemensamma cacheadaptern.

## Verklig sparad DEV-match, 2026-12-01

Skrivskyddad export av omgång 7 (kupong 4971), match 2: Brighton–Arsenal, avspark 2026-09-19 14:00 UTC. Svenska Spels ID 93432 kopplades till football-data.org-ID 560586 genom den befintliga serverkoden. `scripts/dev/test-real-football-match.mjs` verifierar Form och Fördjupning från en sådan export, med samma nyckelläsning, cache, provider och analysfunktion som utvecklingsservern. Rapporten sparas i ignorerade `react-app/test-results/football-data-audit/real-match-verification.json`.

Fyra tidigare ligamatcher fanns per lag: Brighton 2 V/1 O/1 F och 13–5 i mål; Arsenal 4 V och 8–1. Föregående avslutade match och belastning senaste 7/14 dagar gick att läsa. Nästa schemalagda match saknades i det historiska urvalet. Aktuell tabell utelämnades korrekt för den historiska matchen.

Två nya autentiserade GET-anrop hämtade lagkalendrar, med serverns anropsbegränsning. Ligaarkivet kom från riktig cache. Upprepningen krävde noll nya leverantörsanrop. Inga databasskrivningar gjordes.

De verkliga analyssvaren återspelades också i en isolerad testwebbläsare på 390 och 1440 px: åtta formrader och två lag i spelschemat visades utan fel. Detta är ett renderingstest med verkliga fotbollsdata och isolerad testautentisering, inte verifiering av den verkliga användarsessionen. Datorverktyget kunde inte starta (`failed to write kernel assets`), så hela HTTP-/Auth-flödet i användarens öppna webbläsare är fortfarande inte verifierat.
