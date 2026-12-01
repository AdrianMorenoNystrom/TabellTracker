# Ligakampen

Ligakampen är en egen medlemsskyddad sida med länk i headern direkt till höger om Kupong. Direktlänk i utvecklingsmiljön: `http://127.0.0.1:5173/ligakampen`. Den tidigare sektionen har flyttats från Datasidan; övriga kapitel och statistik ligger kvar. Gamla länkar till `/data#ligakampen` omdirigeras till den nya sidan.

## Komponenter och dataflöde

- `react-app/src/data-experience/league-battle/LeagueBattle.tsx`: återanvändbar sektion, heatmap, Ligaduellen, matchhistorik (`MatchRow`) och animerade procenttal (`AnimatedRate`).
- `react-app/src/pages/LeagueBattlePage.tsx` och `.scss`: separat lazy-laddad sida med laddnings-/feltillstånd, återförsök, sidfokus och entréanimation.
- `league-battle/statistics.ts`: tävlingsidentitet, avdubblering, gemensamt filterunderlag och exakta kvalificeringsjämförelser.
- `league-battle/league-battle.scss`: avgränsad layout med Svenska Spels befintliga tematokens och profilfärger.

Sidan återanvänder Datasidans `useExperience`, paginerade repository och `ExperienceData`. Sektionen gör inga egna nätverksanrop. Endast den öppna sidans hook hämtar underlaget; navigation mellan filtren, duellen och matchlistan utlöser inga nya läsningar. Arkivfrågan läser land, tipsrevision, uppdateringstider och adminflagga från redan befintliga kolumner. Samma realtimekanal lyssnar på match-, tips- och resultatändringar, med debounce och avregistrering när sidan lämnas.

Spelare hämtas från `players` och kopplas med faktiska spelar-ID:n. Färger hämtas genom appens befintliga `avatarColor`, inklusive lokalt valda profilfärger. Varken namn, spelar-ID:n eller antal spelare är hårdkodade i funktionen.

## Beräkning och spårbarhet

Ett matchtips räknas när kupongen är sluträttad, eller stängd/låst efter spelstopp med ett redan sparat giltigt sluttecken. Hela kupongen behöver alltså inte vara komplett för att en redan avgjord match ska kunna räknas. Detta är ett uttryckligt tillval till den befintliga `matchFacts`-funktionen; Tipp-DNA behåller sin tidigare definition med sluträttade kuponger.

Tips måste vara `1`, `X`, `2`, `1X`, `12` eller `X2`. Ägare måste finnas bland hämtade spelare, och både tips och resultat måste avse samma aktuella match-ID. Öppna kuponger, syntetiska `dev-test-`-kuponger, annullerade matcher, framtida matchstarter och ofullständigt underlag räknas inte. Aktuellt `live_results.outcome` används, inklusive administrativa korrigeringar. Ett rätt ges när `pick.includes(outcome)`, samma regel som kupongens och databasens rättning. En korrekt halva ger ett rätt.

Arkivrader samordnas per kupong och matchplats. Tipsrevision och resultatets korrigeringstid hanteras oberoende. Samma match-ID och ägare på flera platser i samma kupong räknas en gång. Motstridiga poster utan entydig revision/tid hålls utanför och redovisas. Databasens aktuella tipstabell läses; auditloggen räknas aldrig som extra tips. Separata kuponger behåller sin egen spelhistorik.

Alla spelare visas, även med noll matcher (`–`, `0/0`). Officiell högst-markering kräver minst tio matchtips per spelare i det aktiva urvalet. Endast kvalificerade spelare jämförs för markeringen. Exakt bråk jämförs genom korsmultiplikation; lika värden delar markeringen. Den visuella sorteringen är stabil vid lika resultat.

Matris, staplar och matchlista bygger på samma filtrerade matchfakta. Listan visar säsong/omgång/matchplats, sparat datum när det finns, lag, tips, sluttecken, spik/halva samt rätt/fel och eventuell adminrättning.

## Tävlingsidentitet och faktisk täckning

Ett uttryckligt verifierat tävlings-ID prioriteras när sådant följer med arkivdata. Den nuvarande databasen har **ingen kolumn för tävlings-ID eller liga-ID i `live_events`**. Frågan begär därför inte en sådan kolumn. Nuvarande gruppering använder lagrat tävlingsnamn och land med försiktig normalisering av blanksteg, skiftläge och kända alias. Okänt land hålls åtskilt från känt land; olika länder och cup/liganamn slås inte ihop. Saknade namn och kända okänd-markörer utesluts. Tävling gissas aldrig från klubbar.

Skrivskyddad kontroll av **DEV** den 1 december 2026:

| Underlag | Antal |
| --- | ---: |
| Registrerade historiska omgångar | 24 |
| Matcharkiv, riktig låst kupong 4971 | 13 matchposter |
| Giltiga avgjorda ägda matchtips med tävling | 5 |
| Championship | 3 |
| League One | 1 |
| Premier League | 1 |
| Ingående tips utan lagrat tävlings-ID | 5 av 5 |
| Ingående giltiga tips utan tävlingsnamn | 0 |
| Spelare kvalificerade till högst-markering | 0 |

Underlaget hör till 2026/27. En öppen syntetisk testkupong ingår inte. De äldre summerade omgångarna kan inte användas för att återskapa ligor eller enskilda matcher. Ingen produktionsdatabas har skrivits till eller verifierats i detta uppdrag. DEV-siffrorna är en ögonblicksbild, inte ett påstående om produktionens historik.

För robust tävlingsidentitet över framtida namnbyten behövs verifierad källmetadata som kopplar matchens tävling till ett beständigt ID och en uttrycklig källa. Inga externa metadataanrop, återfyllningar, migrationer, RLS-/Auth-ändringar eller databasändringar ingår här. Datatäckningspanelen i vyn visar löpande inkluderade, saknade, ogiltiga och tvetydiga poster samt namnidentifierat underlag.

## Filter, rörelse och mobil

Säsongsfiltret väljer automatiskt den senaste tillgängliga säsongen med ingående matchunderlag. Alla tillgängliga säsonger kan också väljas. Tipstyp är Alla, Spikar eller Halvor. Båda bevaras vid navigation mellan matris, duell och matchlista. Tävling och spelare kan bytas direkt i detaljvyn.

Staplar och spelarpositioner övergår under 420 ms. Procenttal räknar mjukt till sina nya värden; exakta antal visas direkt. Animationerna kräver inga nya bibliotek och avbryts vid avmontering. `prefers-reduced-motion` ger omedelbara värden och avstängda övergångar. Tangentbordsaktivering fungerar, duellrubriken får fokus vid öppning och tävlingsknappen får tillbaka fokus efter återgång.

Vid sidöppning tonar rubrik och filter in med en kort förflyttning uppåt. Tävlingsrader följer med 35 ms mellanrum och en begränsad fördröjning. Allt går att använda under animationen. Reducerad rörelse stänger av också entrén. Sidans huvudrubrik får fokus utan hopp i scrollposition. Mobilheadern anpassar länkbredderna efter innehållet så att Ligakampen ryms bredvid Kupong.

Alla fyra spelare ryms samtidigt i matrisen vid 320 px. Eventuell scroll är lokal till matrisen och tävlingskolumnen är fixerad. Siffror och antal kompletterar färgskalan; färg är inte ensam informationsbärare.

## Verifiering

- `npm test`: 78 godkända tester i åtta filer. Ligakampens nio beräkningstester omfattar tipsformer, fel och kryss, nämnare, säsonger, saknad tävling, exakta delningar, tiomatchersgräns, saknade sluttecken, dubbletter, revisioner, oberoende adminrättning och filter.
- `npm run build`: TypeScript och produktionsbygge.
- Separat browsermätning av faktisk text/bakgrund, inklusive alfakomposition: samtliga sex färgnivåer och tomma celler klarar 4,5:1. Lägsta kontrast bland de färgade nivåerna var 5,55:1.
- `node tests/league-battle.cjs`: headerordning/aktiv länk, separat sida, direktlänk/omladdning/bakåt/gammal länk, 320, 375, 390, 430 och 1440 px, läsbara headerlänkar, entré och reducerad rörelse, matris/duell/historik, tävlings- och spelarbyte, exakt jämförelse mellan cell och matchlista, omordning vid filterbyte, filterbevarande, tangentbord/fokus, fel/tomt underlag/återförsök och inga extra läsningar eller skrivningar vid interaktion.
- `npm run test:ui`: befintliga kupong-, design-, Data-, recap-, historik-, åtkomst-, samtidighets- och sessionstester samt Ligakampen. Skyddskontrollen omfattar 147 oförändrade Angular-, backend- och konfigurationsfiler.

Browserfixturer är isolerade nätverksmockar enbart i testerna. De används aldrig av den riktiga Datasidan. Skärmbilder sparas under den ignorerade katalogen `react-app/test-results/league-battle/`.

Ingen automatisk deployment har gjorts. Ligakampen kräver ingen ny databasmigration.
