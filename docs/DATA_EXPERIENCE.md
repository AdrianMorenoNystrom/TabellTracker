# Data Experience 2.0

## Audit, 2026-12-01

Arbetet gäller React-routen `/data`. Befintlig klient, medlemsbehörighet, designsystem och diagram finns kvar. Inga schema-, RLS-, auth-, Edge-, regel- eller produktionsändringar ingår.

Läsning av DEV `ywamyalehanpsnvskgfl` visade 24 registrerade historikomgångar: 17 i 2025/26 och 7 i 2026/27. Äldre omgångar har tre registrerade spelarrader; i flera omgångar avviker lagrad lagsumma från de registrerade spelarnas summa. Nollresultat har ingen separat väntestatus och får inte gissas vara ofärdigrättade omgångar. Produktionsdatans täckning är inte verifierad. Sidan beräknar sin faktiska täckning vid varje hämtning.

Spelare identifieras av `players.id`, säsonger av `seasons.id`, omgångar av `rounds.id`. Befintliga namnnycklade domänfunktioner anropas via ID-aliaser så att visningsnamn inte blir tekniska nycklar. Spelarfärger kommer från befintlig `avatarColor`.

`rounds.totalscore` beskriver registrerad lagsumma. `round_players.score/matches_picked` beskriver dokumenterade spelarresultat. Dessa mått hålls isär; saknade spelarresultat fylls inte med noll. Officiell tabell använder samma `calculatePlacementHistory`: flest rätt, sedan färre tippade matcher, delad placering vid lika båda. Historik beräknas per säsong och omgång, inte från dagens tabell.

Livearkivet har vid audit en låst kupong med 13 resultat men endast 5 sparade tips, och en öppen syntetisk testkupong. Ingen kupong har status `settled`. DNA använder endast slutligt rättade, icke-syntetiska kuponger och matchande match-ID:n. Saknade tävlingsnamn gissas inte. Den öppna testkupongen undantas via dess explicita `dev-test-`-matchidentiteter.

Odds/streck finns på matchposterna och observationer finns, men inget verifierat kontrakt binder dem till tipptillfället. Favorit-/skrällanalys utelämnas därför. Klubb-/ligastatistik begränsas till faktiskt rättade arkivmatcher; detta är en annan täckningsperiod än äldre resultatdata.

## Genomförande

Data hämtas med paginerade, ordnade läsningar av players, seasons, rounds med round_players och live_draws med match/pick/result-relationer. Inga läsningar per enskild omgång. Arkivfel isoleras från den äldre statistiken. Alla nya läsningar använder samma Supabase-klient och kan avbrytas.

De faktiska främmande nycklarna mellan kupong, match, tips och resultat verifierades med skrivskyddad DEV-SQL. En SDK-läsning med enbart publik nyckel nekades av befintlig medlemsbehörighet. Ingen ny identitet skapades och inga behörigheter ändrades. Det inloggade webbflödet verifieras med isolerade medlemsfixtures; en faktisk inloggad läsning av den nya arkivfrågan återstår att bekräfta i användarens session.

## Presentation och rörelse

Fyra kapitel: en statistikboard, historisk animerad tabell, liga-/klubbfördelning och spikprofil, samt rivalgraf och rekord. Svenska Spels installerade komponenter och semantiska Stryktipset-färger används tillsammans med befintliga spelarfärger. Kapitel 01 visar bästa registrerade lagomgång, lagsnitt, fem senaste registrerade lagresultat och spelarprofiler med träffsäkerhet, fullpotter, delade omgångsvinster och form. Periodfiltret väljer alla säsonger eller en säsong utan nya läsningar. Spelarform är viktad träffsäkerhet över spelarens högst fem senaste registrerade resultat i urvalet; den kräver inte fem sammanhängande omgångsnummer som rekordet för femomgångsperiod gör. Saknade spelarresultat hoppas över.

Ligan i siffror är en utfällbar del i kapitel 01 med totalsiffror för hela historiken samt alla tidigare statistikvyer och filter. Den separata delen Fördjupning är borttagen.

Inga nya animations- eller diagrambibliotek har installerats. Nya diagram använder SVG och CSS; räknare och scrollavläsning använder requestAnimationFrame. Befintlig Chart.js används fortsatt i Ligan i siffror. Scrollen är passiv och uppdaterar React först när omgången ändras. Lyssnare, observer, timer, prenumeration och RAF städas vid avmontering.

På breda skärmar med minst 850 px höjd följer historiken scrollen framåt och bakåt inom en avgränsad sticky-sekvens, cirka två skärmar lång. Manuellt säsongs-/omgångsval pausar scrollföljningen. Mobil och korta laptopskärmar har vanligt dokumentflöde och direkta kontroller. Reducerad rörelse ger omedelbara värden utan övergångar; alla data och kontroller finns kvar.

## Statistikdefinitioner

Tipp-DNA har urvalet Laget som standard samt varje enskild spelare. Lagläget använder alla giltiga matchtips en gång vardera i ligor, klubbar och spikprofil. Andelar och träffsäkerhet beräknas från lagets sammanlagda antal matcher och rätt, aldrig som ett medelvärde av spelarnas procenttal. Spikar och halvgarderingar hålls fortfarande isär. Samma urval finns i den lokala mocken på `/dev/tipp-dna`.

- Historik: registrerade resultat per säsong, kumulerade efter respektive omgång med appens befintliga placeringsfunktion. Rätt, matchantal, träffsäkerhet och placering visas som separata mått.
- Matchurval: endast slutligt rättade kuponger med giltig ägare, tecken, resultat och överensstämmande match-ID. Inställda, syntetiska och ofullständiga matchposter undantas. Period och antal visas; saknad liga blir Okänd tävling.
- Ligandel: spelarens matcher i ligan / samtliga giltiga ägda matcher. Träffsäkerhet: rätta matchtips / rättade matchtips, med täljare och nämnare.
- Klubbansvar: båda klubbarnas deltagande räknas. Andel av spelarens matcher kan därför summera till mer än 100%. Seger ingår räknar 1 för hemmaklubben och 2 för bortaklubben, även i halvgarderingar. Klubbnamn grupperas efter lagrad text; separat klubb-ID saknas.
- Spikprofil: 1/X/2 som enda val; andel bland spelarens spikar samt rätt/antal per tecken. Halvgarderingar redovisas separat.
- Rivalitet: endast gemensamma omgångar. Omgångens vinnare jämförs med exakta bråk, även vid tre respektive fyra matcher. Total träffsäkerhet är summan rätt / summan matcher i det gemensamma urvalet. Lika, luckor, saknade spelarresultat och säsongsbyte bryter vinstföljder.
- Rekord: individuella 3/3 eller 4/4; viktad träffsäkerhet över fem på varandra följande omgångsnummer inom samma säsong; raka omgångsvinster enligt befintlig regel om flest rätt inklusive delade segrar; registrerade omgångar som serieledare per säsong. Delade rekord bevaras.

## Verifiering och gränser

Enhetstester täcker historik, delade placeringar, olika matchantal, stabila ID:n, saknade/ogiltiga rader, matchstatus och matchidentiteter, spikar/halvor, ligor/klubbar, rivaliteter, rekord, säsongsgränser och paginering inklusive lägre servergräns. Webbläsartester täcker de fyra kapitlen vid 320, 375, 390, 430, 768, 1024 och 1440 px, scroll i båda riktningar, direktval, tangentbord, kort skärm, reducerad rörelse, laddfel/återförsök och arkivfel. Läsningar räknas och oväntade skrivförfrågningar blockeras; filter och animationer ska inte orsaka nya queries.

Skärmbilder ligger i `react-app/test-results/data-experience/`. Regression jämför även bevarad statistik med Angular samt kontrollerar kupong, översikt, tabell, admin, åtkomst, samtidighet och sessioner. Skyddskontrollen omfattar 147 befintliga Angular-/backend-/konfigurationsfiler.

Slutkörning 2026-12-01: `npm test` passerade 56 tester i 6 filer, inklusive lagurval och statistikboardens säsongsurval, viktade form, saknade resultat, delade vinster och lagrekord. `npm run build` och hela `npm run test:ui` passerade, inklusive statistikparitet mot Angular och noll produktionsförfrågningar i det isolerade sessionstestet. `git diff --check` passerade. Bildgranskningen omfattade samtliga sju bredder, med extra bilder för liga- och klubblistor på mobil samt statistikboardens första skärm.

DEV saknar ännu slutligt rättad matchkupong. Matchvisualiseringarna är därför implementerade och verifierade med lokala testdata, men visar ett sakligt tomläge med nuvarande DEV-underlag. Historiska nollresultat saknar separat färdigstatus och behålls. Äldre ofullständiga spelarrader kan inte återställas från lagsummor. Favorit-/skrällanalys kräver verifierad historisk koppling till tipptillfället. Produktionsdata, verkliga telefoner och prestanda med mycket stora arkiv är inte verifierade. Ingen produktionsdeployment ingår.
