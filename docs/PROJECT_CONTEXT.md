# Stryktipstabellen – verifierad projektkontext

Senast analyserad: **2026-11-23**. Kodbas: commit `8089c55` (arbetsytan var ren före analysen).

Detta är både projektöversikt och teknisk referens för kommande arbete. Endast dokumentation ändras i analysuppdraget. Källkod, migrationsfiler och produktdata är oförändrade.

**Korrigerad designetapp, 2026-11-23:** Den separata `/design-lab`-prototypen har tagits bort. Den befintliga kupongens knappar använder nu små UI-komponenter på samma native knappelement och en lokal gemensam palett. Struktur, produkttexter och befintliga handlers är bevarade; navigation och övriga produktsidor är orörda. Se [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) för jämförelse mot `8089c55`, behållna komponenter och korrigeringens tester. Analysens äldre testresultat nedan avser analystillfället.

Samma UI-grund är även inkopplad i kupongens befintliga omgångs-/resultatväljare, Översikt, Spelarfärger, adminknappar och Visa recap. Översiktens statiska teckenspann är kompakta BetPrediction-element. Inga nya texter, rader, dialogflöden eller dataskrivningar tillkommer.

## 1. Sammanfattning och evidens

Stryktipstabellen är en privat app för Ompen, Sillen, Adrian och Danne. Den samlar lagets Stryktipskupong, spelarnas tips, rättning, ligatabell och historisk statistik. Huvudflödet finns implementerat från kupongimport till historik och resultatpresentation. Själva spelet förs manuellt över till Svenska Spel med hjälp av en fryst översikt.

Projektet har kommit längre än en resultattabell: fria matchval med serverkontroll, automatisk integration, enhetsaktivering, administratörskonto, resultatbilder och en automatisk recap med tre sidor finns i kod. Hall of Fame, rivaliteter, veckodueller och sociala reaktioner är fortfarande idéer.

Arkitekturen passar fyra användare: en Angular-app som talar direkt med Supabase och en Edge Function som hämtar Svenska Spel-data. Ingen separat applikationsserver, generell stateplattform eller modell för flera ligor behövs för dagens produkt. De viktigaste förbättringsområdena är dataintegriteten i manuell registrering, livscykel/felhantering i äldre statistikflöden och gemensamma statistikdefinitioner.

### Vad som faktiskt har verifierats

- Källkod, alla fem migrationsfiler, schematestfixtur, befintlig dokumentation, konfiguration och testimplementationer har granskats. Ingen `AGENTS.md` hittades i repositoryt eller direkt över projektroten.
- Lokala kontroller och testresultat redovisas i avsnitt 9. Tester använder lokal PGlite eller simulerade Supabase-svar.
- **Ingen aktiv databas har inspekterats.** Antal riktiga historikomgångar, datakvalitet och täckning i livearkivet är okända. Schemat i `tests/fixtures/legacy-schema.json` är en versionshanterad testfixtur, inte ett bevis på dagens produktionsschema.
- Att kod och migrationer finns innebär inte att de är driftsatta. Supabase Auth-inställningar, körda migrationer, Realtime-publicering, Edge-deployment, cron och senaste lyckade produktionssynk är inte verifierade.
- Inga produktionsskrivningar, migreringar, återställningar, utskick eller deployment har utförts.

### Befintlig dokumentation

[Installationsguide](live-tipping.md), [recapens beteende](round-recap.md) och [kupongens UI](coupon-ui-review.md) ger detaljer inom respektive område. De två textfilerna daterade 2026-09-19 är tidigare produktbakgrund. Den här analysen kontrollerar deras centrala påståenden mot aktuell kod; äldre text ska inte betraktas som driftintyg.

## 2. Arkitektur och kodkarta

### Stack och konfiguration

Versionerna nedan kommer från `package-lock.json`; `package.json` tillåter i flera fall uppgraderingar via `^` eller `~`.

| Del | Verifierad version/lösning |
| --- | --- |
| Frontend | Angular core 20.3.0, standalone-komponenter, TypeScript 5.9.2, HTML, SCSS |
| UI | Angular Material/CDK 20.2.3, Material-temat indigo-pink |
| Asynkronitet | RxJS 7.8-serien, BehaviorSubjects, lokala signals och Promise-baserade tjänster |
| Diagram | Chart.js 4.5.1, ng2-charts 8.0.0 |
| Klient/backend | supabase-js 2.57.4, PostgreSQL, Auth, PostgREST/RPC, Realtime |
| Integration | Supabase Edge Function/Deno; entrypoint importerar supabase-js exakt 2.57.4 |
| Tester | Jasmine/Karma, Node test runner, PGlite 0.5.8, Playwright 1.63.0 |
| Frontenddrift | Vercel-konfiguration, SPA-rewrites och Vercel Analytics i produktionsläge |
| Typkontroll | TypeScript strict och Angular strictTemplates; ingen lint-/CI-konfiguration hittades |

```mermaid
flowchart LR
  U[Spelarens webbläsare] --> A[Angular på Vercel]
  A --> AU[Supabase Auth]
  A --> DB[PostgREST och PostgreSQL RPC med RLS]
  DB --> RT[Supabase Realtime]
  RT --> A
  A --> EF[stryktipset-sync]
  CR[pg_cron + pg_net + Vault] --> EF
  EF --> SS[Svenska Spel draw API]
  EF -->|service role och import-RPC| DB
  DB --> HI[rounds + round_players]
  HI --> ST[Statistik, PNG och recap i Angular]
```

### Struktur och ansvar

| Plats | Ansvar |
| --- | --- |
| `src/main.ts`, `app.config.ts` | Bootstrap, router, zonbaserad change detection, HTTP och animationer; Analytics filtrerar bort `/join` |
| `src/app/app.ts` / `app.html` | Navigation, sessionsreaktioner och global recapvärd |
| `src/app/app.routes.ts`, `guards/auth.guard.ts` | Lazy routes, medlems-/adminguards; behörighet måste även upprätthållas av databasen |
| `services/supabase.client.ts` | Injicerbar klient; beständig session i localStorage, automatisk tokenförnyelse och projektspecifik lagringsnyckel |
| `services/auth.service.ts` | Auth + `live_identity`, medlemskap, admininloggning, invite redemption, polling var 30:e sekund och vid fokus |
| `services/live.service.ts` | Läser livekupong, anropar skyddade RPC:er och Edge Function, hanterar Realtime-kanal |
| `components/match-component/` | Kupongens state, val, skrivkö, lokala utkast, kvoter, rätt/fel, omladdning och adminkorrigeringar |
| `services/api.service.ts` | Historiska säsonger, poängvyer, omgångar och artiklar; äldre Realtime-cache och manuell registrering |
| `components/home-component/` | Värd för tabell och omgångslista på `/tabell` |
| `components/table-component/`, `player-history-dialog/` | Ligaställning, säsongsjämförelse och spelarprofil |
| `components/data-component/`, `total-score-data/` | Spelarkort, fullpotter, lag-, spelar- och placeringsdiagram |
| `utils/standings.ts`, `player-performance.ts`, `round-recap.ts` | Delad deterministisk domänlogik för statistik och historisk recap |
| `components/round-recap-dialog/` | Två lokalt genererade PNG-bilder; namnet ska inte förväxlas med storyrecapen |
| `services/round-recap.service.ts`, `components/round-recap-story/` | Automatisk och återöppnad recap, tre slides, kvittens och modal presentation |
| `components/coupon-overview/`, `player-colors/`, `coupon-settled/` | Fryst avläsningsöversikt, lokala färger och vänteläge efter rättning |
| `components/live-admin/`, `admin-login/`, `join-component/` | Rotation, inbjudningar, manuell synk och enhetsaktivering |
| `supabase/functions/_shared/` | Separata moduler för HTTP/auth, synkorkestrering och leverantörens format |
| `supabase/migrations/` | Schema, behörigheter, import, rättning, rotation och recap-RPC:er |
| `tests/`, `src/**/*.spec.ts` | Server-, databas-, domän-, komponent- och simulerade browsertester |
| `src/app/dev/coupon-preview.component.ts` | Lokal minnesbaserad kupongpreview; route endast i utvecklingsläge |
| `api/ping.js` | Kvarvarande Vercel-API som enbart svarar `pong`; används inte för kupongsynk |

Ingen central store som NgRx eller gemensam SharedModule finns. Komponenterna importerar sina beroenden direkt. Nya liveflöden städar timers, lyssnare och kanaler via DestroyRef; flera äldre historikkomponenter gör inte motsvarande städning.

### Routes och nåbarhet

- `/` och `/matches`: livekupong, medlemskap krävs.
- `/tabell`: tabell och aktuell säsongs omgångar, medlemskap krävs.
- `/data`: statistik och jämförelser, medlemskap krävs.
- `/admin`: administrationsvy, admin krävs.
- `/admin/login`, `/join`, `/join/:token`: tillgängliga före aktivering.
- `/kronikor/:id`: aktiv skyddad artikeldetaljroute. Ingen `/kronikor`-listroute finns.
- `/dev/kupong`: endast i utvecklingsroutningen. Previewkomponentens egna tjänster använder minnesdata; appens globala AuthService finns fortfarande vid bootstrap och kan läsa en redan sparad session.
- Okända adresser omdirigeras till startsidan.

`ArticleListComponent` och dess skapandedialog är inte inkopplade i nuvarande huvudvy/navigation. Artikelns tillbaka-knapp går till den saknade listrouten. `SnapshotDialogComponent` är äldre och saknar användning utanför sitt test; den aktiva översikten är `CouponOverviewComponent`. `AvatarChipComponent`, `MatchRow`, `MyPick` och `TipStatus` saknar aktiv användning i granskad appkod. Äldre `stryktipset_*`-tabeller och RPC:er förekommer i schemafixturen, men används inte av dagens liveklient.

### UI och mobil

Kupongen följer de angivna designprinciperna i kod: `#00427A`, vita/ljusgrå ytor, raka teckenknappar, kompakt grid och CSS subgrid för odds/procent. Under 600 px får matchnamnet en egen rad. Teckenknappar har minst 44 px höjd. Ägarskap visas med namn och färgat sidostreck; matchraderna använder inte texter som ”Tagen av”. Spelaren med fyra matcher har ett separat märke.

Designen är inte helt globalt enhetlig: kupongen använder Arial medan resten av sajten i huvudsak använder Phudu, ljusrosa sidbakgrund och Material/kort. Spelarfärger har fasta standarder och lokala ändringar via `utils/avatar-color.ts`; placeringsdiagrammet har en separat HSL-beräkning som inte följer dessa val. Recapen använder native `<dialog>`, tangentbordsnavigation, fokusåterställning, swipe och reduced-motion-stöd. Mobilbeteende testas med simulerad backend, inte på riktiga telefoner i detta uppdrag.

## 3. Domänregler och funktionsinventering

### Regler som måste bevaras

1. **Alla 13 matchplatser är fria från början.** Rotation bestämmer endast vem som får fyra matcher.
2. Tre spelare: tre matcher, en spik och två halvor. Fyraläggaren: fyra matcher, två spikar och två halvor. Det ger fem spikar, åtta halvor och matematiskt 256 kombinationer; ingen automatisk inlämning finns.
3. Tillåtna sparade tips är tom sträng, `1`, `X`, `2`, `1X`, `12`, `X2`. Tre tecken nekas.
4. Matchen får ägare när ett icke-tomt tips sparas. Tomt tips släpper ägarskapet före spelstopp för vanliga spelare.
5. Servern kontrollerar aktiv identitet, ägare, kvot, matchidentitet, revision och öppning/spelstopp. Frontendkontroller är stöd för användaren.
6. En match ger ett rätt om officiellt tecken ingår i valet, oavsett spik/halva.
7. Ligaranking: flest rätt, därefter färre tippade matcher. Lika rätt och lika antal matcher ger delad placering, exempelvis 1, 1, 3. Namn ger bara stabil visningsordning.
8. Omgångsvinnare utses efter flest rätt den omgången, utan ligatabellens kvottiebreak. Delad seger räknas som en vinst för varje vinnare; totalen delas upp i solo/shared.
9. `draw_number` är Svenska Spels id. `round_number`/`roundnumber` är ligans säsongsbundna omgångsnummer. `event_number` är kupongplats 1–13, `match_id` verifierar vilken faktisk match som ligger där.
10. Historiska presentationer ska avgränsas till målomgångens säsong och tidpunkt. Korrigeringar kan ändra senare återberäkningar; appen har ingen oföränderlig historisk statistikversion.

### Rotation

`live_rotation` initieras Ompen → Sillen → Adrian → Danne. `live_next_round()` hittar senaste fyraläggaren i aktuell säsongs historik och reserverade livekuponger, går till nästa position i sparad ordning och använder högsta reserverade/registrerade omgångsnummer + 1. Saknas tidigare fyraläggare börjar position 1. Ändrad ordning påverkar nya kuponger; redan importerad kupong behåller `four_player_id`. Rotationens antal är uttryckligen fyra; appen är inte generell för valfritt antal spelare.

### Funktioner

Status avser repositoryt, inte drift.

| Funktion | Status | Var i koden | Kommentar |
| --- | --- | --- | --- |
| Import av aktuell 13-matcherskupong | Implementerad i kod | `_shared/svenska-spel.mjs`, `sync.mjs`, `live_import_draw` | Validerar produkt, datum, platser och matchidentiteter |
| Svenska folkets procent och odds | Implementerad i kod | Samma moduler, `live_events`, kupongen | Ogiltiga värden blir null; tidigare giltiga värden kan behållas |
| Fria matchval och ägarskap | Implementerad i kod | migration `202609160003`, `live_save_pick` | Gamla fasta platser har avvecklats |
| Autosave, konflikter och kvoter | Implementerad i kod | `match-component`, `LiveService`, `live_save_pick` | Skrivkö, revisionskontroll och serverlås |
| Realtime och reservhämtning | Implementerad i kod | `LiveService.subscribe`, kupongens `reload` | Reserv var 15:e sekund; verklig Supabase-anslutning ej verifierad |
| Spelstopp | Implementerad i kod | Kupongens `locked`, `live_save_pick` | Serverns klocka avgör skrivrätt; admin har avsiktliga undantag |
| Fryst gemensam översikt | Implementerad i kod | `openOverview`, `coupon-overview` | Kopia av klientens senast inlästa sparade data; inte ett nytt atomiskt DB-snapshot |
| Automatisk resultathämtning/rättning | Implementerad i kod | `sync.mjs`, `live_import_result`, `live_settle` | Kräver kompletta rader och 13 matchande resultat |
| Schemalagd drift | Ej verifierad | `schedule-sync.sql`, `config.toml` | Femminutersjobb finns som installations-SQL; faktisk körning okänd |
| Tabell, placeringsförändring, vinster | Implementerad i kod | `standings.ts`, `table-component`, profil | Beräknas från säsongens historik |
| Spelarprofil och säsongshistorik | Implementerad i kod | `player-history-dialog` | Flera säsonger läses; fullpottsmarkering per rad, ingen separat fullpottsräknare i profilen |
| Data-sida och jämförelsediagram | Implementerad i kod | `data-component`, `total-score-data` | Aktuell/föregående säsong; inte fullständig valfri historikbläddrare |
| Två nedladdningsbara resultatbilder | Implementerad i kod | `round-recap-dialog` | Canvas 1080 × 1350; omgång och historiskt säsongsläge |
| Automatisk recap med tre slides | Implementerad i kod | `round-recap.service`, `round-recap-story`, recap-migration | Stabil spelaranknuten kvittens; endast senaste kompletta omgången |
| Återöppna recap efter rättning | Implementerad i kod | Kupongens `openRecap`, tjänstens `reopen` | Synlig på rättad livekupong med `round_id` |
| Rotation och inbjudningar | Implementerad i kod | `live-admin`, skyddade RPC:er | Sju dagars engångslänk, ny enhet ersätter föregående |
| Separat permanent adminkonto | Implementerad i kod | migration `202609160002`, `AuthService` | Vanlig spelarenhet ärver inte adminrollen |
| Återkalla enhet manuellt i admin-UI | Delvis implementerad | `live_members.active`, identitetsfunktioner | Serverstöd för inaktivitet/ersättning finns; ingen separat UI-knapp/RPC för revokering hittades |
| Administrativa korrigeringar | Implementerad i kod | `live_admin_picks`, `live_correct_result` | Tipsaudit och resultatmotivering; inte generell audit av alla adminskrivningar |
| Lokal färgväljare | Implementerad i kod | `avatar-color.ts`, `player-colors` | Endast lokal webbläsarinställning |
| Artiklar/krönikor | Delvis implementerad | Artikelkomponenter, `ApiService` | Detaljroute finns; listan och normalt skapandeflöde är inte inkopplade |
| Äldre snapshot och fast fördelning | Äldre/oanvänd | `snapshot-dialog`, `live_allocation` | Tabellen finns kvar, gamla allocation-RPC:n tas bort av migration 003 |
| Hall of Fame, rivaliteter, dueller, pokalskåp, Wrapped | Endast dokumenterad/planerad | Produktbakgrund | Ingen motsvarande featureimplementation hittad |
| Matchdagen med löpande matchhändelser | Endast dokumenterad/planerad | Ingen separat implementation hittad | Dagens resultatimport är inte ett verifierat liveflöde för matchminut/händelser |
| Kaxighet, reaktioner, kopiera resultat, Snapchat-utskick | Endast dokumenterad/planerad | Tidigare produktanteckningar | Ingen lagring/automation hittad; befintlig PNG kan delas manuellt |

## 4. Datamodell och auktoritativa källor

### Relationer

```mermaid
erDiagram
  seasons ||--o{ rounds : innehaller
  players ||--o{ round_players : har_resultat
  rounds ||--o{ round_players : summerar
  players ||--o| live_members : medlemskap
  live_members ||--o{ live_invites : aktiveras_via
  players ||--o| live_rotation : rotationsplats
  seasons ||--o{ live_draws : reserverar_omgang
  rounds o|--o| live_draws : round_id
  live_draws ||--o{ live_events : kupongplatser
  live_members o|--o{ live_events : ager
  live_events ||--o| live_picks : sparat_tips
  live_events ||--o| live_results : utfall
  live_draws ||--o{ live_observations : kallunderlag
  rounds ||--o{ round_recap_views : kvittenser
  live_members ||--o{ round_recap_views : sedd_av
```

Diagrammet visar logiska relationer. `live_pick_audit` har identifieringsfält men inga motsvarande deklarerade foreign keys i migration 001. Auth-kopplingar går separat till `auth.users`.

| Tabell/vy | Ansvar och nycklar | Auktoritet/begränsning |
| --- | --- | --- |
| `players` | `id`, unikt namn | Stabil spelaridentitet. Statistikhelpers grupperar ändå ofta på namn |
| `seasons` | `id`, namn, start-/slutår, `is_current` | Unikt partiellt index tillåter högst en aktuell säsong, inte krav på minst en |
| `rounds` | `id`, `season_id`, `roundnumber`, vecka, `totalscore` | Historikomgång; unikt säsong + omgångsnummer. Saknar generell slutstatus och riktigt speldatum |
| `round_players` | `id`, `round_id`, `player_id`, rätt, `matches_picked` | Auktoritativ aggregerad historik per spelare/omgång. Fixturen saknar unik `(round_id,player_id)` och poäng-/kvot-checks |
| `player_stats_by_season` | Vy med säsong × spelare och summeringar | Härledd statistik, inte en egen poängkälla; security_invoker |
| `player_stats` | Äldre totalvy över alla säsonger | Finns i fixturen, inte aktuell källa för huvudtabellen |
| `live_members` | PK `player_id`; aktiv, adminflagga, två separata auth-id:n | Auktoritet för åtkomst; `auth_user_id` är ersättbar spelarenhet, `admin_auth_user_id` permanent adminkonto |
| `live_invites` | Hashat token, utgång, användning, skapare | Endast hash lagras, engångsförbrukning under lås; vanliga klienter får inte läsa tabellen |
| `live_rotation` | Spelare + unik position 1–4 | Auktoritet för kommande fyraläggare |
| `live_allocation` | Fyraläggare + kupongplats → spelare | Kvarlämnad äldre malltabell; styr inte fria val efter migration 003 |
| `live_draws` | PK `draw_number`, säsong, internt nummer, fyraläggare, deadline, status, `round_id` | Kopplar leverantörskupong till högst en historikomgång; unik säsong + internt nummer |
| `live_events` | PK `(draw_number,event_number)`, `match_id`, lag, ägare, odds, crowd och tider | Auktoritet för nuvarande matchidentitet och matchägare. Odds/crowd är nullable JSON-tripplar |
| `live_picks` | Samma sammansatta PK/FK, `match_id`, tecken, revision, aktör, adminflagga | Senast sparat tips; tomma tips finns kvar med högre revision efter släpp |
| `live_results` | Samma sammansatta PK/FK, `match_id`, sluttecken, resultat, `manual` | Gällande rättningsutfall. Manuell rättelse skyddas från senare automatisk överskrivning |
| `live_pick_audit` | Före/efter-tecken, match, aktör, adminkälla, tid | Tipsändringar och matchersättningar; inte komplett tidslinje för ägare/medlemskap |
| `live_observations` | Draw/result/manual_result, rådata, normaliserat underlag, hämt-/lagringstid | Källhistorik och motiveringar; ingen automatisk gallring hittades |
| `live_sync_state` | En singleton med lease/token, upptäcktstid och senaste fel | Synkkoordination och global manuell cooldown; inte läsbar för vanlig klient |
| `round_recap_views` | PK `(round_id,member_id)`, `seen_at` | Sedd-status per stabil spelare; `member_id` refererar `live_members.player_id`, inte auth-id |
| `articles` | Titel, text, tidsstämpel och författarfält i fixturen | Separat redaktionellt innehåll; inget dedikerat stöd för omgångskommentarer/reaktioner |

### Historik och grundschema

Säsongsmigrationen `202608170001_add_seasons.sql` flyttar då befintliga omgångar till 2025/26 och väljer 2026/27 som aktuell. Den ska inte återköras för att ”uppdatera året”. Live-migrationerna förutsätter redan existerande grundtabeller och fyra spelare. Repositoryt har ingen komplett grundmigration för en helt tom Supabase-installation; testerna rekonstruerar grundschemat ur JSON-fixturen. Även `recompute_round_total`-triggerns koppling kommer från grundschemat/testuppsättningen, inte en ny `CREATE TRIGGER` i live-migrationen.

Historiska totalsiffror finns i `rounds`/`round_players`; fullständiga matchtips finns endast där motsvarande livearkiv eller äldre kupongdata faktiskt har sparats. Ingen automatisk historisk återfyllning eller koppling mellan äldre `stryktipset_*` och manuella historikomgångar hittades. Det går därför inte att lova matchbaserad statistik för hela historiken.

## 5. Kritiska dataflöden

### Kupongimport och uppdateringsintervall

1. Supabase cron eller en aktiverad medlem anropar `stryktipset-sync` med POST. Plattformens `verify_jwt=false` ersätts med explicit JWT-verifiering/medlemskontroll i `edge-handler.mjs`; cron använder separat `x-cron-secret`.
2. `live_claim_sync` tar en tio minuters lease med token. Manuella anrop har dessutom global cooldown på 60 sekunder. Passerade kuponger markeras låsta. En pågående/nyligen gjord synk returnerar ett lyckat skip-svar.
3. `syncCoupons` läser sparade kuponger och singletonstate. Discovery sker manuellt, när framtida kupong behöver uppdateras, eller högst varje timme när ingen framtida kupong finns.
4. `/draws` parsas; tidigaste öppna framtida kupong prioriteras, annars tidigaste giltiga framtida planerade kupong. En vald kupong importeras; andra redan kända framtida kuponger kan läsas via `/draws/{drawNumber}`. Det är inte en generell import av alla framtida dragningar i svaret.
5. `parseDraw` kräver rätt produkt, positivt id/radpris, giltig deadline och exakt 13 unika platser med giltiga hemma-/bortalag och match-id:n. Tider normaliseras till ISO med tidszon. Odds accepterar decimalpunkt/-komma, måste vara >1 och ≤10000. Crowd kräver tre tal 0–100 med summa 99–101 och lagras som andelar med summa 1.
6. `live_import_draw` kör transaktionellt under samma advisory lock som tips/rättning. Första importen reserverar internt omgångsnummer och fyraläggare. Rådata och normaliserad observation sparas.
7. På samma match behålls tidigare giltiga odds/procent när nya saknas; tidsstämplar följer faktiska giltiga uppgifter. Bytt `match_id` rensar tips/ägare och gamla marknadsvärden; tipset arkiveras i audit. Efter ursprungligt spelstopp ändras inte matchidentiteter/förhandsdata av kupongimporten.
8. Nästa hämtning beror på tid till stopp: >48 h: 6 h; >24 h: 2 h; >6 h: 1 h; >30 min: 30 min; annars 5 min. Femminuters-cron avgör när en förfallen hämtning kan utföras.

Leverantörsklienten serialiserar anrop med minst en sekund mellan försök. Högst tre försök görs vid nätfel eller HTTP 429/500/502/503/504, med begränsad backoff och numeriskt Retry-After. Timeout är högst 20 sekunder per leverantörsanrop; Edge ger leverantören cirka 100 sekunders total tidsbudget. Supabase-anrop har 10 sekunders timeout. Lease frigörs med villkor på token i `finally`; en avbruten instans tappar annars lease efter tio minuter.

### Ett tips sparas

1. Knapptrycket bildar en kanonisk sträng i ordningen 1/X/2. Frontend räknar egna kvoter inklusive optimistiska val och köade skrivningar.
2. Om spikkvoten är full hålls första tecknet till en ny halva som **lokalt osparat utkast**. Ingen match reserveras på servern innan ett giltigt val sparas. Detta är avsiktligt men kan överraska användaren.
3. En Promise-kö serialiserar klientens sparningar. `LiveService.save` skickar draw, plats, match-id, senaste kvitterade revision och eventuell adminvald spelare.
4. `live_save_pick` i migration 003 låser, verifierar medlemskap, ägarskap, match-id, tidsgränser och kvoter. Föråldrad revision nekas med `40001`; fel ägare/åtkomst nekas. Ägarskap och tips sparas atomiskt, revision ökas och audit skrivs.
5. RPC-svaret innehåller sparat tips, ägare och revision. UI visar ”Sparar…”, ”Sparat” eller fel och rullar tillbaka optimistiska val. Ett fel avbryter beroende köade ändringar och utkast.
6. `live_settle` kan köras i samma transaktion efter en adminändring. En redan rättad omgång får inte göras ofullständig genom ett enskilt tipsbyte; byte av halv/spikfördelning sker genom samlad admin-RPC.

### Realtime

Livekupongen lyssnar på `live_draws`, `live_events`, `live_picks`, `live_results`. En händelse debouncas 120 ms och leder till omläsning, inte direkt mutation med eventpayload. Omläsningen består av flera frågor och är ingen gemensam SQL-snapshot. Revisions- och generationskontroller skyddar mot äldre svar; reservhämtning var 15:e sekund och fönsterfokus hjälper vid avbrott. Status visar Live eller återanslutning. Kanalen och timers stängs när komponenten försvinner.

Historiktjänstens `watchPlayers`/`watchRounds` använder egna beständiga BehaviorSubjects och kanaler på framför allt `rounds`/`round_players`. De saknar livekupongens polling, kanalstatushantering och livscykelstädning. `players` läggs inte till i Realtime-publicationen av live-migrationen; faktisk äldre publicering är okänd. Säsongsbyte är inte en lyssnad händelse i dessa watchers.

### Resultat och rättning

Efter spelstopp hämtas `/draws/{drawNumber}/result`. Högst tre väntande kuponger bearbetas per synk, äldst kontrollerad först. Orättade kontrolleras normalt var femte minut; rättade kontrolleras varje timme under sju dygn efter stopp för officiella korrigeringar. En ännu orättad kupong har ingen motsvarande sjudygnsgräns.

`parseResult` godtar bara 1/X/2 och giltig matchidentitet, behåller nullable mål/utdelning och kan returnera partiella resultat. Importen lagrar observation, tar bara resultat med matchande plats **och** match-id och skyddar `manual=true` från överskrivning. Utdelning sparas som JSON i kupongen men används inte som en verifierad ekonomisk funktion i UI.

`live_settle` kräver passerad deadline, 13 ägda matchplatser med matchande resultat och fyra kompletta spelarrader. Inställd match ger inte automatiskt poäng; ett godkänt officiellt eller manuellt tecken krävs. Saknas tips/resultat skapas ingen historikomgång. Något särskilt schema för lottning/void hittades inte.

Rättning skapar en ny historikomgång och sparar dess id i kupongen, eller räknar om den redan länkade omgången. Den räknar poäng från grunden och uppdaterar spelarnas rader; totalen summeras och kupongen blir `settled`. Unik länk, lås och återberäkning gör upprepade importer idempotenta under normal dataintegritet. Finns redan en manuell omgång med samma säsong/nummer avbryts operationen i stället för att skriva över den. Feltexten kräver adminlänkning, men något särskilt UI/RPC för den länkningen hittades inte.

Admin kan korrigera resultat efter stopp med minst fem teckens motivering. Resultatet markeras manuellt och observation sparas. Tipspostning loggar aktör/adminflagga men kräver inte samma motivering. Det finns ingen granskad UI-funktion för att återgå från manuell override till automatisk rättning.

### Tabell, historiska bilder och recap

`round_players` ligger till grund för `player_stats_by_season`; `rounds.totalscore` uppdateras av grundschemats trigger och explicit vid liverättning. Tabellen kombinerar totalsiffrorna med helpers för placeringar och säsongsjämförelse. Data-sidan/profilerna hämtar delar av underlaget separat och har inte samma automatiska uppdatering som kupongen.

`RoundRecapDialogComponent.roundsThroughSelected()` tar omgångar från sin caller, deduplicerar på id, sorterar på omgång/vecka/id och klipper efter målomgången. Bilden använder alltså inte dagens tabell. Nuvarande caller skickar aktuell säsongs lista; helpern filtrerar inte själv på säsong. Båda PNG-bilderna ritas med canvas och laddas ner lokalt. Detta är en annan funktion än kupongens frysta översikt och storyrecapen.

Den automatiska recapen fungerar så här:

1. `App` startar `RoundRecapService`. Tjänsten väntar på auth och färdig skyddad navigering, och kontrollerar även vid fokus/synlig flik. Den prenumererar inte på färdigrättning via Realtime.
2. `round_recap_pending()` väljer **senaste kompletta** omgången först och kontrollerar sedan egen kvittens. Ingen kö av gamla osedda omgångar visas. En manuell omgång måste ha fyra unika spelare, 3+3+3+4 matcher, giltiga poäng och korrekt lagtotal; länkad livekupong måste vara settled.
3. SQL returnerar målomgång och enbart komplett historik i samma säsong fram till målet i en SQL-snapshot. `buildRoundRecap` avgränsar på nytt och klonar underlaget. Senare omgångar och realtime ändrar inte en öppen recap.
4. Exakt tre sidor visar omgångens resultat, tabell före/efter och säsongsmått. Delad ledning/seger hanteras. En första fullpott av aktuell typ kan lyftas fram.
5. X, Escape eller sista sidans Stäng anropar `round_recap_acknowledge`. Omladdning, öppning och förstörd komponent kvitterar inte. Vid skrivfel ligger recapen kvar med felmeddelande.
6. Servern härleder spelaridentiteten och markerar målomgången samt äldre kompletta omgångar som passerade, idempotent. Nyare resultat som anländer under visningen förblir osedda. Kvittensen följer spelaren efter enhetsbyte.
7. Återöppning från kupongen läser omgångens säsong och hela dess `getRounds`-historik före klippning. Den filtrerar inte på samma kompletthetsvillkor som automatisk RPC, vilket kan ge andra underlag om manuella ofullständiga omgångar finns.

En rättad kupong visar ”Väntar på nya rader” och en nedtonad matchlista. När nästa öppna kupong finns växlar vyn via Realtime/reservhämtning, efter att sparande, utkast och adminkorrigeringar är avslutade. Explicit vald historik ligger kvar.

## 6. Statistikdefinitioner och återanvändning

| Mått | Implementation/underlag | Definition och historiskt stöd |
| --- | --- | --- |
| Rätt, tippade matcher, spelade omgångar | `player_stats_by_season` | SUM score, SUM matches_picked, COUNT spelarresultat; säsongsfiltrerat, ingen kompletthetsfiltrering |
| Snitt per omgång | SQL-vy och profil | Rätt / registrerade spelaromgångar; SQL avrundar till två decimaler |
| Träffsäkerhet | `calculatePlayerPerformance`, profil, PNG | Summa rätt / summa faktiskt tippade matcher; olika presentationsavrundning |
| Placering och förändring | `calculatePlacementHistory`, `calculatePlacementSummaries` | Kronologisk kumulering; tiebreak färre matcher; tidigare placering minus ny placering |
| Omgångsseger | `getRoundWinners`, `calculateRoundWins` | Högsta råa antal rätt; total/solo/shared; återanvänds av lista, profil, PNG och recap |
| Huvudform | `calculatePlayerPerformance` | Viktad träffsäkerhet över spelarens fem senaste registrerade resultat, eller färre; en decimal |
| Jämförelse föregående säsong | Samma helper | Föregående säsong avgränsas till aktuellt högsta omgångsnummer; form jämför senaste motsvarande antal tillgängliga spelarresultat |
| Tabellen ”Säsong mot …” | `TableComponent.withPlayerInsights` | Använder **seasonDifference**, inte femomgångsform, trots fältnamnet seasonFormDifference |
| Profilens form | `PlayerHistoryDialogComponent.accuracy(entries.slice(0,5))` | Samma viktade femresultatprincip men egen beräkningskod och senare visningsavrundning |
| Data-kortens ”Formstarkast” | `DataComponent.computePlayerCards` | Genomsnittligt antal rätt senaste fem; inte kvotnormaliserat och gynnar fler matcher |
| PNG-bildens form | `RoundRecapDialogComponent.buildSeasonStandings` | Senaste tre lagomgångarnas träffsäkerhet minus säsongsträff; heltalsprocent |
| Fullpotter | Data-kort, profilrader och recap | score === matchesPicked; Data-kort räknar totalt och 3/3 respektive 4/4; recap hittar första förekomsten per typ |
| Lagets snitt i recap | `buildRoundRecap` | Medel av avgränsade `round.totalScore`; före/efter-skillnad jämförs med historik utan sista omgången |
| Placeringsdiagram | `TotalScoreDataComponent` + standings-helper | Kan räknas från valfri säsongshistorik; en syntetisk ”Start”-position läggs till |

**Form är inte standardiserad.** Huvudhelpern och recapen är kvotnormaliserade över fem resultat; Data-kort och PNG har andra definitioner. En procentdifferens är procentenheter, men flera UI-texter skriver `%` även för differensen. Ändra inte omgångsvinnarens råpoängsregel för att införa normaliserade framtida dueller; det är två separata produktmått.

Återanvändningen av standings/performance är redan bra nog för nya historikfunktioner. Dubbleringen av fullpott, accuracy, fönster och färger är begränsad men verklig. En gemensam ren statistikmodul är mer motiverad än en stor ombyggnad av state management.

Helpers antar att caller skickar rätt säsong, rimliga resultat och en post per spelare/omgång. Namn är gruppnyckel på många håll trots att id finns. De är inte generella datakvalitetsfilter. Saknat/falskt matchantal ersätts ofta med tre (`|| 3`), vilket kan dölja felaktig historik. Historisk återberäkning går bra från avgränsade resultat; det är inte en oföränderlig kopia av vad tabellen visade före en senare adminrättelse.

## 7. Auth, säkerhet och drift

### Verifierad säkerhetsmodell i kod

- Vanlig sidöppning skapar inte anonym användare. `redeem()` skapar anonym Supabase-session endast om session saknas och försöker sedan lösa in länken. Auth utan medlemskap räcker inte.
- `live_redeem_invite` kräver 64 hextecken, hashmatch, ej använd och ej utgången länk. Advisory lock och radlås gör förbrukningen atomisk. Samma auth-id får inte aktivera en annan spelares medlemskap.
- Ny aktivering ersätter `auth_user_id`; gamla enheten får inte längre läsa/skriva genom RLS/RPC. En ny inbjudan gör tidigare oanvända länkar ogiltiga. Skapande av länk ersätter inte i sig den gamla aktiva enheten.
- `live_set_admin_login` är service-only och kräver ett befintligt icke-anonymt konto med e-post. Adminrollen kommer inte från redigerbara profilfält. Ett separat spelarenhets-id för samma person får inte den permanenta adminbehörigheten.
- Migration 001 aktiverar RLS på alla dåvarande publika tabeller, tar bort tidigare policies, återkallar gamla funktionsrättigheter och gör vyer security_invoker. Medlemmar kan läsa ligadata; endast admin får direkt skriva historik/artiklar/säsonger/spelare. Live-data skrivs via tillåtna RPC:er.
- `live_invites` och `live_sync_state` undantas från vanlig läsrätt. Recapkvittens har särskild RLS för egna rader och skrivs endast genom skyddad RPC.
- `live_save_pick` kan inte kringgås av en vanlig spelare genom direkt tabellskrivning. Deadline och kvoter kontrolleras i PostgreSQL med serverns klocka.
- Import, settlement, bootstrap, synklease och administratörskoppling är inte exponerade som klientprivilegier. SECURITY DEFINER-funktioner använder tom search_path och kvalificerade tabellnamn.
- Edge Function använder serverns service-role-nyckel. Manuella anrop verifieras med `auth.getUser` och aktivt medlemskap; alla aktiva medlemmar kan uppdatera, inte endast admin. Cronhemligheten jämförs via hashad konstant arbetsmängd. CORS `*` är inte själva behörighetskontrollen.
- `vercel.json` sätter no-referrer och `main.ts` filtrerar join-adresser från Analytics. Det skyddar inte i sig från okänd hostingloggning av token i URL; sådan drift har inte inspekterats.

Det finns inget verifierat obehörigt API-genombrott i denna granskning. Större osäkerheten är vilka policies som faktiskt är aktiva i miljöerna. Admin har avsiktligt bredare rättigheter; direkt historikskrivning kringgår flera domäninvarianter och ger ingen generell audit. Det är en integritets-/underhållsrisk även för ett litet betrott sällskap.

### Miljöer och deployment

`environment.ts` och `environment.prod.ts` pekar på **olika fjärrhostade Supabase-projekt**. `ng serve` använder utvecklingskonfigurationen, men databasåtkomst är fortfarande fjärråtkomst. Ett produktionsbygge byter miljöfil och kan även köras lokalt mot produktionsprojektet. Projektens public klientnycklar ska inte förväxlas med service-role-secrets; inga nyckelvärden återges här.

`.env.example` beskriver `CRON_SECRET`; Edge läser också serverns `SUPABASE_URL` och `SUPABASE_SERVICE_ROLE_KEY`. Angular använder miljöfiler, inte automatiskt Vercels `.env`. Vaultnamnen är `live_project_url` och `live_cron_secret`. Lokala `.env*` och `.vercel` ignoreras av Git och har inte dumpats i rapporten.

`supabase/config.toml` har endast projektnamn och funktionsinställning; ingen komplett lokal Supabase-stack finns konfigurerad där. Installationsguiden beskriver manuellt SQL Editor-flöde och separat Edge-deployment. `schedule-sync.sql` kräver pg_cron, pg_net och färdiga Vault-hemligheter, och registrerar ett namngivet femminutersjobb. Ingen Vercel-cron finns. Rewrites stödjer Angulars routes; `api/ping.js` är kvar som enkel endpoint.

Ingen `.github/workflows`-pipeline, automatiserad migration/deployment eller fullständig bootstrapkedja hittades. Driftinstruktionerna bygger på att rätt projekt väljs och saknade migrationer körs i ordning. Migrationsfilerna är inte generellt avsedda för godtycklig återkörning; 001 gör dessutom en bred behörighetsomläggning av hela public-schemat. Det motiverar en enkel dokumenterad driftverifiering, inte enterprise-infrastruktur.

## 8. Prioriterade risker och teknisk skuld

P1 = prioritera före större utbyggnad; P2 = tydlig förbättring med konkret konsekvens; P3 = lägre prioritet. Ingen kod har ändrats för dessa fynd.

| Prioritet | Fynd och kodreferens | Konsekvens | Rekommenderad åtgärd |
| --- | --- | --- | --- |
| P1 | Manuell historikregistrering är flera separata anrop: `services/api.service.ts:271` (`addRoundSupabase`); svag formulärvalidering i `add-round-dialog.component.ts`. Fixturen saknar unik spelarpost och resultatchecks | Skapad omgång kan bli kvar om spelarradsinsert misslyckas. Felaktiga/duplicerade resultat kan räknas i tabell och statistik trots att recap filtrerar bort dem | Samla manuell registrering i en transaktionell admin-RPC med servervalidering. Inventera befintlig data innan framtida constraints införs. Lägg relevanta fel-/rollbacktester |
| P1 | Samma länkade historik kan ändras både direkt av admin och via `live_settle`; `rounds`/`round_players` har bred adminpolicy | Direkt korrigering kan bli överskriven av nästa resultatsynk. Extra spelarresultat kan förstöra totalsumman. Huvudtabell och recap kan använda olika underlag | Gör korrigeringsvägen för länkade liveresultat tydlig och skydda invarianterna i backend. Ge manuell historik en uttrycklig validerad slutpunkt |
| P1, verifieringslucka | Körda migrationer, grundschema, trigger, Realtime och cron är okända i drift | Komplett frontend garanterar inte medlemskontroll eller automatisk rättning i rätt miljö | Läsbehörig jämförelse av verkligt schema/rättigheter/migrationshistorik och senaste synk. Kör därefter ett kontrollerat integrationstest i isolerad miljö |
| P2 | `TableComponent` och `RoundlistComponent` prenumererar på långlivade watchers utan unsubscribe; `ApiService` behåller kanaler och cache utan sessionsreset | Upprepad navigation behåller komponentinstanser och utlöser onödiga beräkningar. Säsongs-/sessionsbyte och nätfel kan lämna gammal data | `takeUntilDestroyed` i konsumenterna, tydlig kanal-/cachelivscykel och felhantering. Prioritera konkret uppdateringsbeteende framför ny stateplattform |
| P2 | Form har tre definitioner: `player-performance.ts`, `data.component.ts:91`, `round-recap-dialog.component.ts:333` | Olika vyer kan utse olika formstarkaste spelare; råpoängssnitt påverkas av fyramatchskvoten | Besluta vilka mått som ska finnas, namnge dem tydligt och dela rena beräkningar. Ändra inte befintliga spelregler av misstag |
| P2 | `Roundlist` visar tre poster men knappen ”Visa alla” har villkoret `rounds.length > 5` i HTML | Vid exakt fyra eller fem omgångar kan äldre omgångar inte nås från listan | Låt knappen visas när poster döljs; liten avgränsad UI-fix med enkel kontroll |
| P2 | `DataComponent.ngOnInit` saknar error-handler; flera äldre tabell-/dialoganrop visar inget användarfel. `AuthService.readIdentity` nollställer medlemsstatus även vid tillfälligt läsfel | Data-sidan kan fastna i loading; manuell lagring kan misslyckas utan begriplig återkoppling. Nätfel i identitetsläsningen kan skicka en tidigare aktiverad spelare till join-vyn | Avsluta loading även vid fel och visa fel/retry i respektive verkligt flöde. Skilj i presentationen mellan verifierat återkallad åtkomst och misslyckad nätkontroll utan att försvaga serverbehörigheten |
| P2 | Automatisk recap får komplett filtrerad historik, `RoundRecapService.reopen` använder vanliga `getRounds` | Återöppnad och automatisk recap kan ge olika säsongsmått när ofullständig manuell historik finns | Återanvänd samma serveravgränsning för båda vägarna; testa ofullständiga tidigare omgångar |
| P2 | Recapens kontroll triggas vid start/fokus, inte settlement; `round-recap.service.ts:31` | Omgången kan färdigrättas medan appen är aktiv utan att automatisk recap öppnas direkt | Bestäm avsedd upplevelse och utlös en skyddad kontroll när relevant omgång blir settled; behåll fryst öppen presentation |
| P2 | Discoveryfel i `sync.mjs` hamnar i `live_sync_state.last_error`, som klienten inte läser; `stale` tittar på kupongens fel/tid och undantar låsta kupongers ålder | Resultatimportproblem eller att nästa kupong inte hittats kan vara svåra att se; manuell synk kan visa generiskt fel | Exponera en liten medlemsläsbar driftstatus med senaste lyckade hämtning/rättning och tydlig väntorsak |
| P2 | Settlementkollision med manuell omgång kräver länkning men saknar dedikerat UI/RPC | Automatisk rättning stannar och kräver databasadministration | Visa åtgärdbart adminfel och definiera validerad länkning; skriv inte automatiskt över historiken |
| P2, testlucka | PGlite kör sekventiella konkurrerande försök; ingen riktig fleranslutningstestning eller verklig Supabase/Auth/Realtime | Låslogiken är rimlig men samtidiga transaktioner, JWT-livscykel och reconnect är inte verifierade i driftmiljön | Ett litet integrationstest mot separat lokal/test-Supabase med två sessioner och riktiga transaktioner |
| P3 | `round-recap-dialog.component.ts:372` antar säsongsfiltrerat underlag; bildtestet kontrollerar canvasmått, inte historiska tabellvärden | Framtida återanvändning över säsonger kan ge fel statistik utan att testet märker det | Gör säsongsavgränsningen explicit och testa modellvärden före bildritning |
| P3 | Namn används som statistiknyckel, `Player` används för både aggregat och omgångsrader med casts/`any` | Framtida namnbyte/utökning blir skörare; ofullständiga DTO:er döljs | Använd stabilt spelar-id och separata smala typer när dessa flöden ändå ändras |
| P3 | Stor kupongkomponent, duplicerade fullpotts-/accuracy-/färghjälpare, övergiven artikel-/snapshotkod | Svårare att hitta rätt ändringspunkt; onödig underhållsyta | Extrahera endast logik som en kommande konkret feature behöver. Ta bort oanvänd kod först efter beroendekontroll |
| P3 | `live_observations` växer vid varje hämtning; alla kuponger och säsongshistorik läses utan pagination | Begränsad betydelse för fyra personer idag; långsiktigt större payload/lagring | Mät faktisk mängd först. Behåll källhistorik som behövs för framtida statistik och inför enkel avgränsning vid behov |

Låsen är globala för ligans liveändringar och kan serialisera flera kuponger samtidigt. Det är en rimlig enkelhet för fyra användare, inte ett aktuellt skalningsproblem. Standalone-struktur, Supabase-RPC och delade rena statistikhelpers är också rimliga befintliga val. Det finns inget underlag för att rekommendera mikroservices, multitenancy eller total frontendomskrivning.

## 9. Tester och säkra kontroller

### Utfört 2026-11-23

Den befintliga `node_modules` var inte i synk med låsfilen och saknade PGlite. `npm ci --ignore-scripts --no-audit --no-fund` återställde lokala beroenden utan ändring av manifest/låsfil. Resultat ska bedömas från körningarna efter detta. Inga tester eller produktionsfunktioner har lagts till.

| Kontroll | Resultat | Avgränsning |
| --- | --- | --- |
| `npm run test:server` | **33/33 godkända** | 16 lokala databastester + 17 Edge-/provider-/synktester. Ingen aktiv Supabase-anslutning |
| `npm run typecheck` | **Godkänd** | Aktuell app med strict-konfiguration |
| `npm run build` | **Godkänd** | Efter ren beroendeinstallation: initialt cirka 952 kB råstorlek / 221 kB uppskattad överföring, inom budget |
| Angular/Karma | **82/82 godkända med tillfällig lokal launcherkonfiguration** | Ordinarie ChromeHeadless fick capture-timeout. Samma tester passerade med Playwrights Chromium och processlokal Karma-override; inga test-/konfigurationsfiler ändrades |
| `npm run test:ui` | **Godkänd** | Sex viewportbredder, kupong/översikt/färger/sparande/simulerad Realtime/fel/admin/loading |
| `npm run test:recap-ui` | **Godkänd** | Sex viewportbredder och tre slides, fokus/swipe/tangentbord, kvittens/omladdning/enhet/retry/fryst underlag |
| `npm run test:preview-ui` | **Godkänd** | Vänteläge, recap, automatisk nästa kupong, minnestips och reset utan Supabase-anrop |

Playwright kördes mot lokalt `ng serve` med externa HTTP-/WebSocket-anrop simulerade/blockerade enligt testscripten. Skärmbilder ligger i ignorerade `tmp/coupon-review` och `tmp/recap-review`. Kupong på 390 px och recapens sista slide på 320 px inspekterades även visuellt; text, kolumner och navigation var läsbara utan synlig överlappning.

För Angular-körningen sattes `CHROME_BIN` till `require('playwright').chromium.executablePath()`. Den godkända körningen satte Karma hostname/listenAddress till `127.0.0.1` och en tillfällig ChromeHeadless-launcher med `--no-sandbox`, `--no-proxy-server`, `--remote-debugging-port=0` före konfigurationsparsning i processen. Det är en lokal körmiljöanpassning, inte bevis på att standardkommandot fungerar på denna dator. Vilken enskild inställning som löste capture-problemet har inte isolerats.

### Täckning och luckor

| Område | Vad som täcks | Vad som återstår |
| --- | --- | --- |
| Tippningsregler/ägare | Serverkvoter, fria val, släpp, föråldrad revision, fel ägare, frontendkö/utkast/rollback | Samtidiga riktiga databassessioner och nätavbrott efter commit men före kvittens |
| Auth/RLS | Outsiders, gamla RPC:er/profileskalering, engångs-/utgångna invites, ersatt enhet, permanent admin, recapens egna rader | Verklig Supabase Auth-konfiguration, tokenförnyelse och riktiga webbläsarsessioner |
| Provider/synk | Produkt/13 platser, odds/crowd, tidszoner, resultatidentitet, retries, intervall, lease och fortsatt rättning när nästa kupong öppnar | Levande API-kontrakt, faktiskt cronutfall, långa avbrott och vissa säsongs-/kollisionskanter |
| Rättning | Upprepade importer utan dubbla resultat, spik/halva, partiella resultat, matchersättning och manuella overrides | Ofullständig/korrupt manuell historik, extra spelarresultat, vissa specialutfall |
| Statistik | Placering/tiebreak/delade vinster, säsongsjämförelse, kvotviktad form | Flera äldre komponenttester är bara skapandetester; ingen djup testning av hela Data-/profilflödet |
| Historisk recap | Omgång 28 påverkar inte 27, annan säsong utesluts, klonat underlag, delad ledning, kvittens och säsongsbyte | Likvärdighet mellan automatisk och återöppnad recap vid ofullständig historik |
| PNG | Två canvas med rätt dimensioner | Faktiska historiska värden, långa namn, nedladdning och visuell exportkvalitet |
| Mobil/realtime | Script för 320/375/390/430/768/1440 px, teckenkolumner, fokus, fryst översikt, simulerade händelser | Riktiga mobiler, verklig reconnect/publication och fullständigt E2E i avskild Supabase |
| Manuell historik/admin | Vissa RPC-behörigheter/rotation i DB | Transaktionellt tillägg, användarfel, borttagning och historikvalidering saknar motsvarande flödestester |

PGlite-testerna använder schemafixtur och återskapar triggern själva. De kör live-/recapmigrationerna, inte hela bootstrap från tom Supabase eller verifiering av pg_cron/pg_net/Vault/publication. Det finns ingen uppmätt täckningsprocent i denna analys.

## 10. Produktresa och fem värdefulla förbättringar

### Befintlig resa och friktion

| Steg | Befintligt beteende | Konsekvens/friktion som följer av koden |
| --- | --- | --- |
| Ny kupong | Synk väljer aktuell och reserverar nummer/rotation | Automatiken beror helt på korrekt separat backenddrift |
| Spelaren öppnar | Beständig aktivering, annars join/admininloggning | Ny vanlig enhet ersätter den gamla; rensad webbläsarlagring kräver ny invite |
| Väljer matcher | Fria lediga matcher, autosave, namn/färg visar ägare | Första tecken till halva kan vara lokalt och lämnar matchen tillgänglig för andra |
| Någon annan hinner före | Servern nekar, klienten visar fel och läser om | Ingen tyst överskrivning; felmeddelandet kan kräva nytt val |
| Systemet blir komplett | Varje spelare får ”Rad klar”; översikt kan även visa saknade tips | Ingen lagrad inlämningskvittens och ingen automatisk kontroll att Svenska Spel fått systemet |
| Överföring | Fryst översikt går att läsa av utan förändring | Den är klientens senaste läsning; andra kan ändra i bakgrunden och versionen måste jämföras manuellt |
| Spelstopp | Vanlig tippning låses, ofärdiga lokala utkast tas bort med feltext | Tidigare giltigt sparat val gäller; admin kan komplettera efter stopp |
| Matcherna/rättning | Delresultat/rätt/fel visas; komplett rad krävs för historik | Ofullständiga rader kan hålla omgången orättad; någon tydlig samlad väntorsak saknas |
| Resultat konsumeras | Tabell, profiler, bilder och recap finns | Recap kontrolleras vid start/återkomst, inte automatiskt av settlement-event i aktiv flik |
| Nästa omgång | Rättad kupong visar vänteläge och växlar till nästa öppna | Historisk explicit selektion ligger kvar; ingen separat notifiering utanför appen |

### Fem förslag – ännu inte implementerade

| Förbättring | Storlek | Värde | Underlag/beroenden |
| --- | --- | --- | --- |
| 1. Tydlig gemensam status från komplett system till färdig rättning, plus liten resultattext att kopiera | Liten UI-del; medel om en inlämningskvittens ska lagras | Lägre mobilfriktion och enkel återkomst via gruppens manuella delning | Kompletthet/resultat finns redan; verklig kvittens kräver ny data om vem/när/vilken version. Ingen automatisk Snapchat-integration förutsätts |
| 2. Hall of Fame och ”rekord att slå” | Medel | Gör gamla resultat relevanta varje vecka och ger enkel intern tävlan | Aggregerad historik räcker för säsongsrekord, fullpotter och bästa femperiod. Definiera minsta underlag och delade rekord |
| 3. Rivaliteter mellan två spelare | Medel | Social jämförelse utan omfattande ny infrastruktur | Rätt/kvot per gemensam omgång räcker; jämför träffsäkerhet och håll detta skilt från officiella omgångssegrar |
| 4. Tidsmaskinen som interaktiv tabell genom säsongen | Medel | Konkret återanvändning av historik och ett roligt sätt att återse ledarbyten | `calculatePlacementHistory` och placeringsdiagrammet är redan en bra grund; ingen ny grunddata behövs |
| 5. Säsongens Wrapped med enkelt pokalskåp | Medel–stor | Ger personlig återblick och anledning att dela/återvända efter säsongen | Poänghistorik räcker för flera utmärkelser. Beständigt utdelade pokaler, versionsregler och delningskvittens kräver produktbeslut/ev. ny lagring |

Små förbättringar av felstatus, ”Visa alla” och terminologi bör göras före större features. Veckans kaxighet/reaktioner är ett separat socialt alternativ men behöver ny datamodell och modererings-/redigeringsregler. Matchdagen bör vänta tills leverantörens faktiska uppdateringstakt och tillgängliga livehändelser verifierats.

## 11. Vad den historiska datan kan användas till

Detta beskriver **vad schemat stödjer**, inte bekräftad mängd lagrade produktionsdata.

### Kan byggas med `rounds` + `round_players` + `players` + `seasons`

- Säsongs- och all time-rekord i antal rätt, fullpotter, träffsäkerhet och snitt. Träffsäkerhetsrekord bör ha minsta antal matcher/omgångar så att 1/1 eller korta säsonger inte får missvisande vikt.
- Längsta svit av omgångssegrar, med uttryckligt val om delade vinster räknas; separata solo-/delade topplistor.
- Bästa sammanhängande femomgångsperiod med summa rätt / summa matchkvot. Definiera om ”sammanhängande” betyder registrerade resultat eller obrutna interna omgångsnummer.
- Mest tid i serieledning **räknat i registrerade omgångar**, ledarbyten, största upphämtning och historiskt placeringsförlopp. Exakt antal kalenderdagar som ledare kan inte räknas säkert ur enbart veckonummer/säsongsår.
- Rivalitet: vinst/oavgjort/förlust på gemensamt spelade omgångar, skillnad i träffsäkerhet, inbördes sviter och utveckling per säsong.
- Lagets bästa/sämsta perioder, stabilitet och rekordjakt; personligt Wrapped och härlett pokalskåp.
- Rekonstruerade historiska veckodueller, om man tydligt anger att parning/regler är efterhandsberäkningar. För riktiga schemalagda dueller saknas lagrad parning och regler/version.

### Kräver bekräftad täckning i livearkivet

- Spik-/halvträff, fördelning 1/X/2, favorit-/skrällval och prestation mot crowd/odds kan beräknas där picks, ägare, match-id och resultat finns.
- `live_observations` möjliggör analyser av odds/procent över tid och uppgifter före stopp. Välj snapshot och tidpunkt uttryckligt; använd inte dagens eller efterhandskorrigerade underlag som om det var spelarens ursprungliga informationsläge.
- Kupongrekonstruktion är möjlig för arkiverade livekuponger. Audit har inte komplett historik av medlemskap/ägare och samtliga adminhistorikskrivningar, så exakta ”vem gjorde vad när”-berättelser kan vara begränsade.

### Kräver ny insamling eller ny lagring

| Idé | Saknat underlag |
| --- | --- |
| Verklig ekonomisk vinst/ROI och insatsfördelning | Bekräftad inlämning, faktisk insats, reducering/rader och betalningar; officiell distribution ensam räcker inte |
| Matchdag med matchminut, målnotiser och löpande prognos | Verifierat aktuellt liveflöde och tidsstämplade matchhändelser; officiellt slutresultat räcker inte |
| Kaxighet/reaktioner/chat | Spelar-/omgångskopplade inlägg, reaktioner och regler för ändring efter deadline |
| Beständiga veckodueller | Parningar, regler och avgörandestatus; befintliga poäng kan avgöra utfallet |
| Exakt kalenderbaserad ledartid och ”minnen från detta datum” för manuell historik | Riktigt omgångsdatum; vecka och säsong identifierar inte säkert datumet |
| Flera kompisgäng/lag | Liga-/lagmedlemskap och isolering genom samtliga frågor/policies; dagens app har en liga |
| Bevis på inlämnad kupong eller delat resultat | Inlämnings-/delningskvittens och aktuell systemversion |

## 12. Rekommenderad ordning för fortsatt arbete

Insatser är relativa: liten = avgränsad vy/helper, medel = flera lager/flöden, stor = ny produktdel. De är inga tidslöften.

| Ordning | Nästa steg | Nytta | Insats | Risk/beroenden |
| --- | --- | --- | --- | --- |
| 1 | Verifiera aktuellt schema, policies, trigger, migrationer, Edge och cron läsande i rätt test-/produktionsprojekt | Mycket hög: skiljer driftsatt produkt från färdig kod | Liten–medel | Kräver rätt läsåtkomst; inga produktionsskrivningar behövs för inventeringen |
| 2 | Säkra manuell historik atomiskt och definiera korrektionsväg för länkade liveomgångar | Hög: skyddar all framtida statistik | Medel | Kartlägg faktisk datakvalitet och ta backup före framtida constraints; inga sådana ändringar gjorda nu |
| 3 | Täta UI-luckor: fyra/fem omgångar, fel/loading, begriplig spar-/rättningsstatus | Hög i vardagsflödet | Liten–medel | Kan genomföras utan ändrade spelregler |
| 4 | Gemensamma namngivna statistikmått och stabilare historikprenumerationer | Hög: konsekventa vyer och färre dolda uppdateringsfel | Medel | Formdefinition är produktbeslut; behåll historisk avgränsning |
| 5 | Tvåsessionsintegrationstest i isolerad Supabase och historiska modelltester för PNG/reopen | Hög säkerhet inför ändringar i central logik | Medel | Kräver avskild miljö och fixtur; PGlite behålls för snabba tester |
| 6 | Bygg Hall of Fame/rekordjakt som första större engagemangsfunktion | Hög återanvändning av befintlig data | Medel | Steg 1–2 visar vilka omgångar som är tillförlitliga; definiera rekord/ties/minimiunderlag |
| 7 | Därefter rivaliteter eller tidsmaskin, senare Wrapped | Socialt och historiskt värde | Medel–stor | Återanvänd standings/performance; ingen generell ligaplattform krävs |

## 13. Öppna frågor och arbetsregler för nästa uppdrag

### Ej verifierat

1. Vilka av de fem migrationerna är körda i respektive fjärrprojekt? Matchar policies, trigger och funktioner repositoryt?
2. Är anonymous sign-ins aktiverat, permanent admin rätt kopplad och gamla behörigheter verkligen återkallade?
3. Är Edge Function i rätt version, rätt hemligheter/Vault satta och cron framgångsrikt aktivt? När lyckades sista import/rättning?
4. Är Realtime-publication och faktisk JWT-/kanalförnyelse korrekt, även efter enhetsbyte och nätavbrott?
5. Hur många riktiga säsonger/omgångar finns, finns dubbletter/ofullständiga resultat och hur stor del har kompletta matchdata?
6. Är det levande Svenska Spel-API:ts format/uppdateringstakt fortfarande kompatibelt, särskilt specialutfall och resultatpublicering? Ingen extern API-kontraktskontroll utfördes.
7. Hur ska manuell historik och livekoppling administreras när samma interna omgångsnummer redan finns?
8. Ska ”form” alltid betyda viktad femomgångsträff, eller ska separata namngivna mått behållas?
9. Ska automatisk recap öppnas omedelbart när aktiv flik ser settlement, eller endast vid återkomst? Nuvarande kod gör det senare.
10. Ska flera aktiva vanliga enheter per spelare stödjas? Nuvarande avsikt och implementation är en ersättbar enhet plus separat permanent admin.

### Beständig kontext för framtida Codex-arbete

- Använd repositoryt som teknisk källa; kontrollera drift separat och återanvänd inte historiska testresultat som aktuellt driftintyg.
- Bevara fria matchval, 3/4-kvoter, serverägarskap, deadlines, revisioner och skillnaden mellan draw-id och internt omgångsnummer.
- Skilj på **fryst kupongöversikt**, **två PNG-resultatbilder** och **trestegsrecap**. De har olika syfte, dataflöde och historikgarantier.
- Hall of Fame/rivalitet/tidsmaskin bör först återanvända `Round`-historik och rena helpers. Inspektera datakvalitet och använd gärna spelar-id innan mer logik bygger på namn.
- Frontend på localhost är inte isolerad databas. Starta inte synk, aktivering, adminändringar eller migrations mot fjärrprojekt för att testa en UI-förändring.
- Uppdatera denna fil när regler, schema, centrala flöden eller verifieringsstatus ändras. Håll idéer separata från implementerat och driftsatt.
