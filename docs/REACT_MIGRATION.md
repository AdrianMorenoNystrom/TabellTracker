# Stryktipstabellen: Angular → React

Datum: 2026-11-23. Branch: `codex/react-migration`. Utgångspunkt: HEAD `8089c55` på `react-test`, inklusive de befintliga okommitterade UI-ändringarna.

React är implementerat separat i `react-app/`. Angular kan fortsatt köras och byggas från repositoryroten. **Inget produktionsbyte, inga produktionsskrivningar och inga backendändringar har genomförts.** Leveransen är avsedd för granskning före ett framtida byte. Sessionsformatet är testat isolerat på repositoryts angivna produktionsorigin; skarp Auth/RLS och externa driftinställningar är inte fullt verifierade.

## 1. Inventering och skyddad utgångspunkt

README, Angular-konfiguration, miljöfiler, samtliga tjänster, routes, komponenter, domänhelpers, Supabase-konfiguration/migrationer, dokumentation och relevanta tester granskades före implementation. Ingen tillämplig `AGENTS.md` hittades i repositoryt eller dess direkta förälder.

Den tidigare projektanalysen finns i [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md). Den faktiska koden användes som facit. Nuvarande UI-version användes som visuell referens; migrationen återställer inte appen till en äldre design.

`react-app/tests/angular-baseline.json` innehåller SHA-256 för **147 befintliga käll-, backend-, dokumentations- och konfigurationsfiler**. `protected-sources.cjs` verifierar att dessa är oförändrade från migreringens början. Detta inkluderar de redan okommitterade UI-filerna. Manifestet ska inte automatiskt uppdateras vid en avvikelse.

Rootens `package.json`, `package-lock.json`, `angular.json`, `vercel.json`, startup, routes, miljöfiler och hela `supabase/` är kvar. Angular-kod har inte tagits bort, ersatts av en iframe eller inkluderats som runtime i React.

## 2. Tidigare och ny arkitektur

Tidigare: Angular 20 standalone, Angular Material, RxJS-tjänster och Chart.js via ng2-charts. Tjänsterna talar direkt med Supabase Auth/PostgREST/RPC/Realtime och `stryktipset-sync`. Vercel levererar en SPA.

Ny stack, låst i React-appens egna lockfil:

| Del | Version/lösning |
| --- | --- |
| React / React DOM | 19.3.1 |
| TypeScript | 5.9.2, strict |
| Vite | 8.3.8 |
| React Router DOM | 7.18.6, BrowserRouter |
| Supabase JS | **2.57.4**, samma SDK-version som Angular |
| Svenska Spels UI | **4.5.0**, direktimporterade komponenter |
| Tailwind | 4.2 eller senare enligt paketets peerkrav; exakt installation i lockfilen |
| Diagram | Samma Chart.js 4.5.1, utan ng2-charts |
| Reaktiv tjänsteinterop | RxJS 7.8.2, små presentationsmodeller och `useSyncExternalStore` |
| Tester | Vitest och Playwright; inga tester kräver en skarp inloggning |

Ingen ny server, datamodell, databas, API-proxy eller fullstacklösning har lagts till. Befintliga externa kontrakt är kvar.

## 3. Komponent- och kodstruktur

```text
react-app/
  src/App.tsx                  navigation, routeguards, global recap
  src/main.tsx                 bootstrap, klient och analyticsfilter
  src/core/                    services-context, store/livscykel, dialogport
  src/services/                Auth, livekupong, historik och recap
  src/models/                  kupong, tabell, profil, diagram och bildexport
  src/views/                   React-vyer med befintliga texter/struktur
  src/pages/                   aktivering, admininloggning, admin, artikel, preview
  src/components/              UI-paketadaptrar, native dialog, formulär, Chart.js
  tests/                       mockade browserflöden och enhetstester
  vite.config.ts               separata chunks, statiska tillgångar, licensnotis
  vercel.json                  separat, framtida React-konfiguration
```

Presentationsmodellerna behåller den befintliga beräknings-/kölogiken och använder vanliga konstruktorargument. Angular-injektion, dekoratorer, Material-instansobjekt och Angular-livscykler har ersatts. React prenumererar via en liten extern store med stabil versionssnapshot och städar modeller vid avmontering. Användaråtgärder, inte renderingar, startar skrivningar.

Dialogerna använder native `<dialog>` med fokusåterställning, Escape och modal presentation. Recapens befintliga fokusfälla, swipe, tangenter, tre slides och kvittenslogik är portade. Chart.js-instanser förstörs när deras React-vy avmonteras. Statistik, profil, admin och bildexport laddas separat; React/Router och Supabase har egna chunks.

## 4. Återanvänd TypeScript och statistik

React importerar direkt från befintliga `src/app/interfaces/` och följande filer i `src/app/utils/`:

- `standings.ts`: tabellsnapshots, tiebreak, delade placeringar, rörelser och omgångsvinster.
- `player-performance.ts`: träffsäkerhet, säsong vid motsvarande tidpunkt, formfönster och trösklar.
- `round-recap.ts`: historiskt avgränsad, fryst recapmodell.
- `avatar.ts` och `avatar-color.ts`: spelaridentifiering, standardfärger och samma lokala lagringsnyckel.

Dessa funktioner har inte kopierats till alternativa statistiska definitioner. Samma tre befintliga domäntestfiler körs även av Vitest. Profilens, diagrammens och PNG-bildernas övriga beräkningsmetoder är portade från respektive Angular-komponent.

Ett paritetstest kör Angular och React mot **identiska dataset med sex omgångar i vardera två säsonger** och jämför samtliga textvärden i tabell, spelarprofil och datasida, inklusive spelarform. Ikonglyfer exkluderas ur textjämförelsen. PNG-flödet verifierar två nedladdningar med 1080 × 1350 pixlar.

## 5. Supabase-kontrakt och datasäkerhet

`services/live.service.ts` behåller samma tabeller, `select`-uttryck, filter, sorteringar och argument:

| Kontrakt | Användning |
| --- | --- |
| `live_identity` | identitet och adminflagga |
| `live_redeem_invite(p_token)` | aktivera en personlig enhetslänk |
| `live_draws/events/picks/results`, `players` | kupong, ägare, revisioner, resultat |
| `live_save_pick` | draw/event/match/revision/player/pick, med samma argumentnamn |
| `live_admin_picks`, `live_correct_result` | administrativa korrigeringar |
| `live_rotation`, `live_configure_rotation`, `live_next_round` | lagrad ordning och nästa fyraläggare |
| `live_create_invite` | personlig engångslänk på aktuell origin |
| `round_recap_pending`, `round_recap_acknowledge` | samma spelaranknutna kvittens |
| `player_stats_by_season`, `seasons`, `rounds`, `round_players` | historik, tabell, statistik och manuell registrering |
| `articles` | befintlig artikelvisning och komponenter för skapande/radering |
| Edge Function `stryktipset-sync` | uppdatera kupong/resultat, samma SDK-anrop |

Utvecklingsprojekt: `ywamyalehanpsnvskgfl.supabase.co`. Produktionsprojekt: `tzhfrbqfekqpklcmpmhu.supabase.co`. **Båda är fjärrprojekt**, inte lokala testdatabaser. Inga automatiserade skrivtester har körts mot dem. Browserfixturerna fångar alla externa HTTP- och WebSocket-anrop; oväntade Supabase-anrop ger testfel, övrig extern trafik blockeras.

Ingen Supabase-CLI, migrering, seedning, RLS-/SQL-/Edge-/cron-ändring eller service-role-nyckel har använts. Lokal preview använder minnesdata och verifieras separat mot oavsiktliga Supabase-anrop.

## 6. Auth och sessionskontinuitet

Klienten behåller:

```text
persistSession: true
autoRefreshToken: true
storage: window.localStorage
storageKey: sb-stryktipstabellen-<Supabase-hostname>-auth
```

Den exakta produktionsnyckeln är `sb-stryktipstabellen-tzhfrbqfekqpklcmpmhu.supabase.co-auth`. Standardbeteendet för sessionsdetektion i URL och tokenförnyelse behålls genom samma SDK-version. Ingen tokenkonvertering, ny lagringsnyckel, automatisk anonym registrering eller ersättningsidentitet införs.

Auth-tjänsten behåller generationer för överlappande identitetsläsningar, väntan på senaste refresh under admininloggning, polling var 30:e sekund och refresh vid fokus. Auth-callbacken schemalägger vidare läsning utanför Supabases auth-lås. En anonym identitet skapas endast vid uttrycklig inbjudningsaktivering om session saknas. Separat admininloggning verifierar `live_identity.is_admin`; vanlig spelarsession blir inte admin genom namn eller UI-state.

`tests/sessions.cjs` laddar först **Angular-produktionsbygget**, därefter **React-produktionsbygget**, i samma browser context på samma HTTPS-origin. Alla filer levereras lokalt av testet och alla Supabase-svar är mockade. Testet kontrollerar samma sparade UID, access token och refresh token efter bytet, rätt spelarinitial, samma produktionsprojekt samt lyckad förnyelse av en utgången token utan ny identitet/inbjudan.

Genomfört först på `https://session-continuity.invalid` och därefter på **`https://stryktipstabellen.vercel.app`**, adressen i [repositoryts About-fält](https://github.com/AdrianMorenoNystrom/TabellTracker). Båda körningarna passerade med **0 produktionsanrop och 0 ersättningsidentiteter**. Även artikelns lokala datum/tid jämförs mellan ramverken i tidszonen Europe/Stockholm. Appfilerna levereras av Playwrights interceptors; inga användartokens eller filer hämtas från den verkliga webbplatsen. Ett godkänt mocktest på relevant origin behöver följas av manuell kontroll vid ett senare godkänt produktionsbyte; det bevisar inte verklig Auth/RLS-drift.

## 7. Realtime och autosave

Kupongens skrivkö portades med samma regler. Efter användarens ändringsönskemål 2026-12-01 sparas även mellanlägen direkt i React och DEV:

- Fria matchval, serverägt matchägarskap och revisionskontroll.
- Samma ordning på `1/X/2`; varje valt eller borttaget tecken sparas även när raden ännu inte har exakt två halvor.
- Första tecknet reserverar matchen och sista borttagna tecknet frigör den. Kvoten tre/fyra matcher och högst två halvor gäller; komplett rad kräver fortfarande exakt två halvor.
- Optimistiska val ligger kvar under pågående läsningar. Lokala osparade halvutkast används inte längre i React.
- En äldre läsning får inte skriva över en nyare kvitterad revision.
- Köade revisioner hämtas efter föregående svar; inte från en inaktuell renderclosure.
- Konflikt/nätverksfel ogiltigförklarar efterföljande köade skrivningar och återställer optimistisk presentation.
- Samma deadline-/adminundantag, 15-sekunders reservläsning och 120 ms debounce för Realtime.
- Prenumerationer, timers, fokus-/beforeunload-lyssnare och dialoger städas vid avmontering.

Två isolerade browserklienter testas samtidigt mot en delad, mockad kupong: konkurrerande anspråk, snabba 1→1X-val med sekventiella revisioner, offlineåterställning, synlig reservation vid första tecknet även när spikkvoten är fylld, omladdning, frigörande och nytt anspråk, spelstopp och avregistrering av kanal när kupongen lämnas. Ingen render-/navigationsstyrd skrivning accepteras i testet.

Den ursprungliga migreringen ändrade inte backend. Den efterföljande migrationen `202612010001_incremental_live_picks.sql` har applicerats enbart i DEV och tillåter ensamma tecken som sparade mellanlägen. Ett verkligt DEV-RPC-test med befintliga medlemmar och tillfälliga data passerade i en helt återställd transaktion. Se `scripts/dev/README.md` för verifiering och driftstatus. Den gamla Angular-klienten och produktionsprojektet är orörda av denna efterföljande ändring.

RLS och serverreglerna är fortsatt auktoritativa. Testet ersätter inte en verifiering av verklig Realtime-publicering, låsning i PostgreSQL eller Edge-drift.

## 8. Routes

| Befintlig URL | React-motsvarighet | Guard/test |
| --- | --- | --- |
| `/` | `CouponView` / `CouponModel` | medlem; kupong-/tvåklienttest |
| `/matches` | samma kupong | samma medlemsguard |
| `/tabell` | `TableView` + `RoundsView` | medlem; paritetstest mot Angular |
| `/data` | `DataView` + `TotalScoreView` | medlem; jämförelser/diagram/filter |
| `/admin` | `pages/Admin.tsx` | admin; guard, rotation, invite, synk |
| `/admin/login` | `pages/Access.tsx` | publik; misslyckad/lyckad admininloggning |
| `/join`, `/join/:token` | `pages/Access.tsx` | publik; token bevaras före aktivering |
| `/kronikor/:id` | `pages/Articles.tsx` | medlem; direktlänk/omladdning och recap |
| `/dev/kupong` | `pages/Preview.tsx` | enbart utveckling; minnesdata |
| okänd URL | omdirigering till `/` | samma fallback |

Ingen ny produktionsroute, navigation eller informationssektion har lagts till. `/kronikor` saknar listroute även i originalet; detta befintliga fel döljs inte genom att lägga till en ny produktupplevelse.

## 9. Funktionsmatris

”Testad” nedan betyder lokalt mot fixturer, inte verifierad produktion.

| Funktion | Angular | React | Paritet och verifiering |
| --- | --- | --- | --- |
| 13 matcher, lag/nummer/odds/procent | match-component | CouponView | testad, 7 bredder och långa lagnamn |
| Omgångsväljare och spelstopp | match-component | CouponView/CouponModel | samma bindings; preview testar manuellt byte och automatiskt nästa |
| Matchanspråk, spik, halv, ändra/släppa | match-component + LiveService | CouponModel + LiveService | enhets-/browser-/tvåklienttest |
| Kvoter 3/4 matcher | match-component | CouponModel | samma algoritm; utkast/kvotgränser testade |
| Annans match / samtidiga anspråk | samma | samma | två klienter; konflikt och rollback |
| Autosave/slow network/Realtimesynk | samma | samma | kö, gamla läsningar, inga dubbla writes, offline |
| Ägare, namn, fyramatchersmärke | match-component | CouponView | samma data/text; kupongtest |
| Lokala spelarfärger | avatar-color + player-colors | samma helper + ColorsView | välj, persist/reload, reset; kupongtest |
| Fryst översikt, ofullständig rad | coupon-overview | OverviewView | 39 tecken, saknade matcher, fryst under Realtime, Escape/fokus |
| Resultat/rätt/fel och vänteläge | match-component/coupon-settled | CouponView/SettledView | resultat flyttar inte rader; tidigare/nya kuponger |
| Admin korrigera tips/resultat | match-component | CouponView/CouponModel | samma RPC/payload och kontroller; korrigeringsvy testad, skarpa writes ej körda |
| Uppdatera/cooldown/fel/loading | match-component | CouponView | samma Edge-anrop och status; kupongtest |
| Tabell/rank/tiebreak/placering | table + standings | StandingsModel + samma helper | identiska värden, delade placeringar, sortering |
| Spelarprofil | player-history-dialog | ProfileView/PlayerProfileModel | hela profilens text/beräkningar jämförs |
| Säsongshistorik/all-time/snittsiffror | samma | samma | identiska profilvärden över två säsonger |
| Omgångslista/sort/visa alla | roundlist | RoundsView/RoundsModel | samma 3-radersläge, sorteringsmetoder och villkor |
| Omgångsdetaljer/vinnare/fullpott | round-details + standings | Dialogs + samma helper | samma fält och definitioner |
| Resultat- och säsongsbild | round-recap-dialog | ImagesView/ResultImagesModel | två PNG-filer, 1080×1350; samma canvasberäkningar |
| Manuell omgång | add-round + ApiService | Forms + ApiService | nästa nummer/fyraläggare, formulär och hela anropsföljden testade |
| Spelartillägg/radering | add-player + table | Forms + StandingsModel | bibehållna API-metoder och behörighetsstyrd radering; tilläggsdialog fortsatt utan ny ingång |
| Lag-/säsongsdiagram | total-score-data | TotalScoreView/SeasonComparisonModel | samma Chart.js-data, fixtures och säsongsgräns |
| Spelarform/filter/status | total-score-data | samma | alla/ingen/valda spelare; identiska mått/text |
| Placering över tid, båda säsonger | total-score-data + standings | samma helper + ChartView | samma Start-värde, delade platser, omvänd y-axel |
| Senaste fyraläggare/fullpotter/spelarkort | data-component | DataView/PlayerStatsModel | hela datasidans textvärden jämförs |
| Rotation och engångsinbjudningar | live-admin | Admin | flytta/spara, create invite, kopiera och RPC-argument testade |
| Separat admin- och enhetsauth | AuthService/guards | AuthService/Protected | guards, fel/success, invite/retry, logout och session removal |
| Automatisk recap/replay/kvittens | RoundRecapService/story | samma servicekontrakt + StoryView | 3 slides, keyboard/swipe, retry, reload, flera enheter, fryst data |
| Artikel och äldre artikelkomponenter | article-detail/list/add | Articles/ArticleDetail/Forms | samma detaljroute; listkomponent ej ny route; detalj ingår i browser-/sessionstest |
| Äldre snapshot/avatar utan inkoppling | snapshot-dialog/avatar-chip | Legacy/SnapshotModel | portade som exporter utan nya routes; fortsatt ej använda i huvudflödet |
| Lokal preview | dev/coupon-preview | Preview/preview-data | inga DB-anrop; rättad kupong, replay, nästa kupong, minnesval, reset |
| Analytics/referrer/inviteskydd | main.ts/vercel.json | main.tsx/React-vercel/meta | `/join` filtreras; no-referrer; källkod granskad, analytics blockeras i tester |

## 10. Svenska Spels UI och användningsrätt

[Utvecklingsdokumentationen](https://www.svenskaspel.design/getting-started/developing) beskriver det publika paketet för externa tjänster, React 18/19 och Tailwind ≥4.2. Den faktiskt installerade versionen 4.5.0 innehåller en **MIT LICENSE** med Svenska Spel AB som copyrightinnehavare. Notisen är bevarad i `react-app/THIRD_PARTY_NOTICES.txt` och kopieras till produktionsutdata.

Installerade TypeScript-deklarationer och implementationer granskades, inte bara dokumentationens exempel:

- `BetButton`: kontrollerat `state="checked"/"unchecked"`, `onStateChange`, `value`, `disabled`, `allowUSign={false}`. Adaptern anropar den befintliga toggle-handlingen en gång och lämnar alla kvoter till kupongmodellen/servern.
- `Button`: faktiska `primary`, `outline` och `ghost`-varianter används; submit anges uttryckligen i formulär.
- `BetPrediction`: `selected/unselected`, statisk visning; översiktens streck och 28 px kompakta storlek bevaras.

Publika basstilar och Stryktipset-temat importeras med Tailwinds `@source` för paketet. Befintliga mått och läsbara låsta val får lokala kompatibilitetsstilar. Ingen React-komponent återskapas för att kringgå ett kompatibelt publikt paket.

Inga Svenska Spel-logotyper, bilder, fontfiler eller `font.css` har kopierats. Sajtens [webbplatsvillkor](https://www.svenskaspel.design/getting-started/terms-of-use) ska inte tolkas som en generell tillgångslicens. Appens befintliga Phudu/Murecho-referens till Google Fonts behålls separat; kupongen använder fortsatt Arial. Produktsynliga texter och sektioner har inte uppfunnits.

## 11. Tester och visuella jämförelser

Körda kontroller:

- Angular: `npm run typecheck` och `npm run build`, godkända med oförändrade källor/konfiguration.
- React: `npm run typecheck`, `npm test` (**30/30**) och `npm run build`, godkända. Bygget delar upp runtime, SDK och diagram utan att höja varningsgränser.
- `npm run test:ui`: skyddade källhashar, kuponglayout, lokal preview, recap, historik/statistik/admin, access, två klienter och sessionskontinuitet.
- React-kupong, historik/statistik/admin jämförs vid **320, 375, 390, 430, 768, 1024 och 1440 px**.
- Recaptesterna kontrollerar samtliga tre slides, swipe/tangentbord, fokus, kvittensförsök vid fel, reload, delad ledning och reduced motion.
- Inga testsvar har hämtats från eller skrivits till den riktiga ligan.

Efterbilder och parade Angular-/Reactbilder finns i `react-app/test-results/`. `history/parity.json` innehåller text-/värdejämförelserna, och `history/` innehåller båda ramverkens PNG-exporter. Testartefakterna är ignorerade i Git. Browsern testar Chromium med blockerat externt font-/analyticsnätverk; inga riktiga telefoner eller verkliga användarsessioner har använts.

Angular-datasidans placeringsvy hade horisontell overflow på 320 px i referenskörningen. Reacts native togglepresentation av samma val håller sig inom bredden. Innehåll och mått jämförs fortfarande mot Angular; Angularfelet har inte ändrats i källan.

En lokal parallell verifieringskörning fick ett Node-minnesfel. Sekventiell typkontroll och byggtypkontroll har därefter passerat; inga assertions eller budgetgränser sänktes för att hantera det.

## 12. Lokalt köra och testa separat

Från repositoryroten, för Angular:

```powershell
npm ci
npm start -- --host 127.0.0.1 --port 4200
```

I separat terminal, för React:

```powershell
cd react-app
npm ci
npx playwright install chromium
npm run dev
```

React: `http://127.0.0.1:5173/`. Befintlig minnespreview: `http://127.0.0.1:5173/dev/kupong`. Lokala origins/portar har separata localStorage; en tom session på 5173 betyder inte att sessionen på 4200 har försvunnit.

Testning, med båda devservrarna igång:

```powershell
# Repositoryroten: bygg Angular för det isolerade produktionstestet.
npm run build

cd react-app
npm run typecheck
npm test
npm run build
npm run test:ui

# Repositoryts angivna produktionsorigin; samtliga requests förblir mockade:
$env:SESSION_TEST_ORIGIN='https://stryktipstabellen.vercel.app'
node tests/sessions.cjs
```

`COUPON_TEST_URL` respektive `ANGULAR_TEST_URL` kan ange andra lokala portar. Reacts `npm run preview` kör det färdiga bygget på 5174. Produktionsbyggets standardprojekt är det befintliga produktionsprojektet; skarpa manuella skrivningar ingår inte i det beskrivna testflödet.

## 13. Vercel-förberedelser

Rootens Angular-konfiguration har inte ändrats. Reacts separata `vercel.json` anger Vite, `npm run build`, `dist`, samma SPA-rewrite och `Referrer-Policy: no-referrer`. [Vercels Vite-guide](https://vercel.com/docs/frameworks/frontend/vite) beskriver SPA-routing; samtliga befintliga djuplänkar ska nå samma indexfil.

Rekommenderad separat granskningskonfiguration behåller **repositoryroten som Root Directory**, eftersom React delar domänhelpers, miljöfiler och statiska tillgångar med Angular:

| Inställning för ett separat React-granskningsprojekt | Värde |
| --- | --- |
| Root Directory | repositoryroten, `.` |
| Framework Preset | Vite |
| Install Command | `npm --prefix react-app ci` |
| Build Command | `npm --prefix react-app run build` |
| Output Directory | `react-app/dist` |
| Routing/headers | oförändrad rot-`vercel.json` |

Om Root Directory i stället sätts till `react-app`, måste Vercels inkludering av filer utanför rotkatalogen vara på, eftersom importerna till `../src` och `../public` är avsiktliga. Den separata React-konfigurationen kan då användas. Gör inte denna ändring i det befintliga Angular-produktionsprojektet under granskningen.

Ingen ny miljövariabel behövs för paritet: defaultvärden hämtas från de befintliga Angular-miljöfilerna. För ett separat isolerat Supabase-projekt finns parade `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`; bara en av dem nekas. Produktionsbytet ska behålla det befintliga projektet och får inte introducera en service-role-nyckel.

Repositoryts offentliga hemsideadress har identifierats, men aktuella Vercel-projektinställningar, domänbindningar, deployment-id, CSP, Supabase Auth URL-allowlist och externa CORS-/originregler har inte inspekterats i driften. Följaktligen är verkliga authredirects/CORS ännu inte verifierade; inga backend-/produktionsinställningar ändras för att dölja detta.

## 14. Kända problem och verifieringsgränser

1. **Ingen skarp releaseacceptans:** origin-testet passerar på repositoryts angivna produktionsadress, men verklig sessionskontinuitet ska kontrolleras vid ett senare, manuellt godkänt byte. Mocktestet bevisar format-/origin-/SDK-kompatibilitet, inte giltigheten hos riktiga tokens eller RLS-drift.
2. Ingen separat isolerad Supabase-instans tillhandahölls. PostgREST/RPC/Realtime/Edge verifieras mot källkontrakt och mockar, inte en live testbackend. Serverregler har inte ändrats eller återimplementerats som ett nytt system.
3. Vercels skarpa inställningar och faktiska redirect-/CORS-regler behöver kontrolleras före release. Ingen deployment har genomförts.
4. Manuell omgångsregistrering behåller originalets flera, icke-atomiska databasoperationer. Ett avbrott kan lämna ett delvis registrerat resultat; någon ny backendtransaktion införs inte här.
5. Artikelns tillbaka-länk leder till den redan saknade `/kronikor`-listrouten. List-/skapandekomponenterna är portade men inga nya ingångar uppfinns.
6. Äldre snapshot/avatar och den oanvända spelartilläggsingången är exporterade för kodparitet men är fortfarande inte kopplade till nya användarflöden. De är inte fullt E2E-verifierade som nya flöden, eftersom sådana flöden inte finns i Angular.
7. Verkliga mobila enheter, externa fontleveranser och skarpa produktionsdata är inte visuellt verifierade. Den avancerade framtida scrollytelling-datasidan är inte byggd.

## 15. Framtida produktionsbyte – manuellt

Följande steg är en releaseinstruktion, **inte genomförda åtgärder**:

1. Granska React-ändringarna och rapportens återstående punkter. Fastställ faktisk produktionsorigin, Vercel-projekt, nuvarande produktionsdeployment-id och sparade Angular-buildinställningar. Spara dessa före varje inställningsändring.
2. Bygg/testa båda apparna enligt avsnitt 12. Kör sessionsmocktestet med exakt produktionsorigin. Testa därefter serverkontrakt i en separat isolerad backend om sådan finns. Ändra inte Supabase-produktionen för att göra frontendmigreringen möjlig.
3. Bygg React med samma befintliga Supabase-produktionsprojekt, SDK-version och storage key. Granska buildartefakten och en separat preview. En previewsession bevisar inte att en session på produktionsdomänen överlever.
4. Behåll exakt samma produktionsorigin: protokoll, hostname och port. Rensa inte användarnas localStorage, återkalla inte tokens och skapa inte ersättningsidentiteter. Ändra inte Auth-/RLS-/Edge-inställningar som del av bytet.
5. Efter separat godkänd release ändras enbart frontendens Vercel-buildinställningar till React-värdena i avsnitt 13, eller ett granskat React-bygge promoveras genom den befintliga projektets releaseprocess. Behåll samma domän, SPA-rewrites, API och referrerpolicy. Inga sådana åtgärder är utförda här.
6. På en befintlig användares vanliga webbläsare: kontrollera att rätt spelare/adminstatus finns efter omladdning utan aktivering/inloggning. Kontrollera direktlänkar, tabell, historik, read-only kupong och recap. Logga inte ut användaren för att ”testa” sessionskontinuitet. Skrivtester görs fortsatt isolerat.
7. Dokumentera faktisk releaseacceptans och behåll Angular-deploymenten tillgänglig för omedelbar återgång. Ta inte bort Angular-källan innan granskning och releaseacceptans är klara.

Ingen datamigrering behövs: samma Supabase-kontrakt och browserlagring används. Det är oförändrad origin/projekt/SDK/storage key, inte en frontendkonvertering av tokens, som möjliggör fortsatt session.

## 16. Rollback till Angular

Om ett framtida React-byte behöver återtas:

1. Promovera/återställ den sparade tidigare Angular-deploymenten i samma Vercel-projekt och på samma produktionsorigin. Återställ även de sparade Angular-buildinställningarna så nästa bygge inte oavsiktligt blir React igen.
2. Om ett ombygge behövs: använd den sparade Angular-versionen, Root Directory `.`, `npm ci`, `npm run build`, Output Directory `dist/tabelltracker/browser` och befintlig rot-`vercel.json`. Dessa källor/konfigurationer finns kvar och bygger lokalt.
3. Rör inte Supabase, historik, tokens, användaridentiteter, RLS eller browserlagring. Samma SDK och storage key gör att sessionen kan läsas även efter återgången; skriver användaren giltiga data under React ligger de i samma befintliga backend.
4. Kontrollera befintlig session, skyddade direktlänkar, kupong och historik i Angular. Dokumentera felet och åtgärda React på migrationsbranchen innan nytt byte övervägs.

Lokal återgång kräver ingen Git-reset eller radering: kör Angular från roten på 4200 och använd dess befintliga produktionsbygge. De tidigare okommitterade UI-ändringarna ska inte städas bort som del av rollback.
