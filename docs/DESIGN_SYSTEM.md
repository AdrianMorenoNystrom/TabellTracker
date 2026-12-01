# Stryktipstabellen – korrigerad UI-grund

Uppdaterad **2026-11-23**. Princip: **behåll appen och förbättra elementen**. Detta dokument ersätter den tidigare designlab-planen.

## Referens och faktiska ändringar

Referensen är commit `8089c55`, som var utcheckad före UI-arbetet och granskades/testades under projektanalysen. Det är en identifierbar kodreferens, inte ett påstående om senast deployad version.

Den tidigare etappen lade till en separat prototyp. Den ordinarie appens sidor hade inte ersatts. Korrigeringen tar bort den extra produkttolkningen och använder små UI-delar i den befintliga kupongen i stället. Ingen blind Git-reset har gjorts.

### Borttaget

- `/design-lab`, mockkupong, komponentgalleri, alternativ header, stora rubriker och sidopaneler.
- Slogan och tillagda texter, bland annat ”Fyra vänner. Ett system.”, ”Veckans kupong”, ”Vårt lag” och ”Ett gemensamt system”.
- Prototypens systemsammanfattning och nya översiktsflöde. Produktens ursprungliga Översikt är kvar.
- `main.dev.ts`, lab-bootstrap, `tsconfig.prod.json` och deras undantag i byggkonfigurationen. `angular.json` och `package.json` matchar referensen igen.
- Testscripten för den borttagna sidan och den alternativa hela matchradskomponenten med dess fem specifika tester. Inga ursprungliga testfall har tagits bort.
- Inter-fontfil och dess tillhörande licensfil. Kupongens befintliga systemfont behålls.

Analysdokumentet PROJECT_CONTEXT och övrigt tidigare arbete är bevarade.

## Bevaranderegler

- Behåll struktur, navigation, rubriker, texter, information, ordning och placering.
- Inför ingen ny synlig produktcopy. Nödvändiga skärmläsaretiketter är tillåtna.
- Byt presentationselement på plats. Ändra inte spelregler eller flytta domänlogik till UI-komponenter.
- Behåll autosave, ägarskap, fria val, kvoter, deadlines, auth, Realtime, rättning, statistik och adminbehörigheter.
- Bevara fungerande grid, dialoger och mobilflöden; inför inga nya sammanfattningar, hjälprutor eller dashboardsektioner.

## Behållna komponenter

| Del | Kontrakt och användning |
| --- | --- |
| `button[stBetButton]` | Standalone på befintligt native button-element. sign/selected/disabled/readOnly, aria-pressed, hover/pressed/fokus och choose-output. Ingen ny wrapper eller kvotlogik. Kupongen behåller sin ursprungliga click-handler |
| `button[stButton]` | Native button-host med primary/outline/quiet. Används på befintliga kupong-/adminknappar, i Översikt och Spelarfärger samt för Visa recap, med samma texter och åtgärder |
| `span[stBetPrediction]` | Icke-interaktiv presentation av unselected/selected/correct/incorrect. Inkopplad på befintliga teckenspann i Översikt med kompakt 28 px höjd; samma tecken/streck och tabellstruktur bevaras |
| `src/styles/_tokens.scss` | Central palett som Sass-värden och en lokalt applicerad CSS-tokenmixin |
| `src/styles/_components.scss` | Gemensamma kontrollmått, focus-visible och sr-only |
| `src/styles/_typography.scss` | Opt-in systemfontshjälpare; inga fontfiler eller globala resets |

Komponenterna är OnPush och fristående från Supabase, AuthService och LiveService. Befintliga aria-labels, valda tecken och disabled-beslut behålls. Valda tips förblir tydligt blå även när knapparna är inaktiverade.

### Inkoppling i livekupongen

`match-component.component.html` har endast fått UI-attribut på befintliga knappar. Överdel, omgångsväljare, spelstopp, Lagets rader, färger, ägarnamn, samtliga 13 matcher, procent, odds, statusrader, Rensa, adminfält och dialogöppningar ligger kvar.

TypeScript-ändringen består av UI-importer, tillägg i imports-listan och samma tre tecken som typad konstant. Befintliga metoder och initialvärden är oförändrade. Det gäller bland annat `toggle`, `disabled`, `reload`, skrivkön och adminmetoderna.

### Inkoppling i befintliga väljare och dialoger

Omgångs-/resultatväljarna och textfältet i kupongen har gemensam kant-/fokusfärg och raka kanter, med native select/input och oförändrade bindings. Spelarfärger behåller samma färginputs, lokala lagring och återställning; knappar och fält delar nu paletten. Översiktens gamla teckenspann använder BetPrediction utan nya wrappers, tecken, klick eller rader. Visa recap och samtliga befintliga adminknappar använder AppButton. Visningens loading-/disabled-villkor, stängning och eventhandlers är bevarade.

## Visuell grund

Tidigare kontrollerade referenser: [Bet Button](https://www.svenskaspel.design/components/bet-button), [Bet Prediction](https://www.svenskaspel.design/components/bet-prediction), [Button](https://www.svenskaspel.design/components/button) och [Stryktipsets färger](https://www.svenskaspel.design/brand-portal/sport-casino/stryktipset/colours). Table, Tabs och Navigation studerades också, men ger inget skäl att ersätta appens befintliga strukturer.

Produktsidan dokumenterar **#004077** som Stryktipsets primärfärg, något mörkare än appens tidigare #00427A. Kupongens lokala palett och de nya kontrollerna använder #004077. Det senare visuella försöket använder samma blå i befintlig navigation, med plana länkar och understruken aktiv sida. Navigationens innehåll och funktion är oförändrade. Inget globalt tema har bytts.

| Roll | Värde | Ursprung |
| --- | --- | --- |
| Primär | #004077 | Verifierad offentlig referens, använd som eget designval |
| Hover / pressed | #003562 / #002A50 | Egna föreslagna tillstånd |
| Yta / alternativ yta | #FFFFFF / #F3F6F9 | Egen semantisk användning |
| Separator / kontrollkant | #D6DFE7 / #7C8D9E | Egna värden; starkare kontrollkant |
| Text / sekundärtext | #152B40 / #526576 | Egna värden |
| Disabled / disabled-text | #E8EDF2 / #5C6D7C | Egna värden |
| Rätt / fel | #12633C / #A12C30 | Egna statusfärger |
| Ljus felyta / fokus | #FFF1F1 / #0057B8 | Egna värden |

Livekupongen behåller Arial/Helvetica/system-sans. Det visuella försöket har 18 px tecken, 4 px mellanrum mellan teckenfälten, vita matchrader, ljusa procent-/oddsfält och en grå remsa för befintlig omgångsinformation. Kupongen ligger på vit yta med neutral grå omgivning. Dessa mått och behandlingar är egna designval med [den publika kupongen](https://spela.svenskaspel.se/stryktipset) som visuell referens, inte kopierad layoutkod. Spelarfärger och lokala färgval fungerar som tidigare. Knapparna har minst 44 px höjd, raka kanter och tydligt focus-visible. Ingen animation eller synlig produktcopy har lagts till.

Paletten definieras centralt och appliceras lokalt i kontrollerna. Kupongens befintliga CSS-variabler får värden från samma Sass-palett, utan att hela tokenuppsättningen behöver dupliceras i dess stylesheet. Inga budgetgränser har höjts.

[Användarvillkoren](https://www.svenskaspel.design/getting-started/terms-of-use) är restriktiva om sajtmaterial, medan [utvecklingssidan](https://www.svenskaspel.design/getting-started/developing) beskriver ett publikt React-paket. Någon generell återanvändningsrätt har inte verifierats. Vi använder egen Angular-kod/CSS och inga kopierade logotyper, originalbilder, Svenska Spel-fontfiler eller komponentpaket. Inget React har installerats.

## Kontrolltabell mot referensen

| Område | Struktur bevarad | Text bevarad | Visuell förbättring i korrigeringen |
| --- | --- | --- | --- |
| Livekupong | Ja | Ja | Nya native tecken-/åtgärdsknappar på samma plats, tydligare tillstånd och gemensam lokal palett |
| Översikt / Spelarfärger / vänteläge | Ja | Ja | Gemensamma knappar, tecken, fältkanter och fokus i de befintliga dialogerna/sektionerna |
| Navigation/app-shell | Ja | Ja | Befintliga knappar har plan presentation och aktiv understrykning; samma ordning, länkar, varumärke och kontoåtgärder |
| Tabell | Ja | Ja | Orörd; kolumner, mobilkort och interaktioner bevarade |
| Omgångshistorik | Ja | Ja | Orörd; listordning, detaljer och PNG-flöde bevarade |
| Data | Ja | Ja | Orörd; diagram, filter och mått bevarade |
| Spelarprofil | Ja | Ja | Orörd; historik och jämförelser bevarade |
| Recap | Ja | Ja | Orörd; tre slides, innehåll, navigation och kvittens bevarade |
| Admin | Ja | Ja | Kupongens befintliga teckenkontroller delar knappstil. Funktioner, fält och placering oförändrade; separat adminvy orörd |

## Verifiering

Läsande jämförelse mot `8089c55` bekräftar:

1. HTML för kupongen, Översikt, Spelarfärger och vänteläget är identisk efter att endast tillagda presentationsattribut räknats bort och whitespace normaliserats. Text, ordning, befintliga villkor/bindings och click-handlers omfattas.
2. Kupongens TypeScript är identisk efter att UI-importer/imports-lista och den typade teckenkonstanten räknats bort.
3. Navigationens HTML/TypeScript, routes, startup, global CSS, övriga produktsidor, tjänster, guards, statistikhelpers, Supabase samt bygg-/paketkonfiguration matchar referensen. Navigationens stylesheet har presentationsändringar i det senare visuella försöket.

Kontroller under korrigeringen:

- **Typecheck godkänd.**
- **87/87 Angular-tester godkända:** 82 befintliga plus fem testfall för behållna UI-kontroller. Native-host-testet kontrollerar även att den ursprungliga click-handlern varken tappas eller dubbleras. Ett nytt kompaktfall bevarar översiktens streck och avsaknad av tabstopp. En processlokal Chromium-launcher används på denna dator; inga assertions stängs av.
- **Produktionsbygge godkänt utan budgetvarningar** efter den sista stiljusteringen.
- Befintligt kupongtest granskar 320, 375, 390, 430, 768 och 1440 px, 13 matchrader, linjering, 44 px tryckytor, färger, tangentbord, sparande/kvoter, simulerad Realtime, resultat, saknade data, admin och loading. Det har även kompletterats med native knappstruktur, hover/pressed, fokus och läsbara inaktiverade val.
- Befintliga preview- och recap-browsertester är godkända. Inga ursprungliga testfall har tagits bort.
- Förebilder finns lokalt i `tmp/ui-correction-before`, efterbilder i `tmp/coupon-review`. Båda kommer från simulerade backendflöden och har jämförts visuellt på mobil/desktop. Datumen skiljer sig eftersom fixturedata använder körningens tid.

Inga produktionsskrivningar, backendändringar, migrationer eller deployment har gjorts. Kodlikhet och lokala tester är inte ett driftintyg.

## Öppna och fortsätt

Ordinarie app: http://127.0.0.1:4200/. Befintligt lokalt kupongexempel: http://127.0.0.1:4200/dev/kupong. Ingen ny sida eller nytt flöde ingår i korrigeringen.

Fortsatta ändringar ska utgå från varje befintlig vy och byta minsta möjliga element på plats. Den tidigare breda redesign-roadmapen är inte längre en instruktion att bygga om sidor. BetPrediction används nu i Översikt och kan återanvändas vid behov utan att tillföra ny information.

Begränsningar: verklig Supabase/Auth/Realtime-drift och riktiga mobila enheter har inte nyverifierats. Andra sidor har avsiktligt inte fått en ny visuell behandling. Deras texter och beteenden ska även fortsättningsvis bevaras.
