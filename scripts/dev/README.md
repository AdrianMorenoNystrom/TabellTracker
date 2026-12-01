# Öppen DEV-kupong för manuellt Realtime-test

Kör från repositoryroten, med Supabase CLI 3.4 eller senare inloggad:

```powershell
node scripts/dev/create-open-test-round.mjs
```

Skriptet accepterar endast projektet `ywamyalehanpsnvskgfl`, samma som Angular-/React-utvecklingsmiljön. Det verifierar projektåtkomst och anger projektet uttryckligen med `--remote`, så repositoryts eventuella produktionslänk inte används eller ändras. Körningen bekräftar skapandet av dessa testdata med `--yes`; slutkontrollen använder `--read-only`.

På Windows används den globala npm-installationens JavaScript-startfil. Variabeln `SUPABASE_DEV_CLI_LAUNCHER` kan ange en annan `supabase/dist/supabase.js`, exempelvis från en separat npm-cacheinstallation. CLI 2.104 kunde skapa en inloggning men inte läsa den i sina andra kommandon. Version 3.4.0 kunde återanvända samma inloggning utan att ersätta den globala installationen.

Testdata importeras genom befintlig `live_import_draw` i en transaktion med samma lås som normal kupongimport. Nästa omgångsnummer och fyraläggare kommer från den befintliga serverlogiken. Inget schema, funktion, behörighet, identitet eller tidigare kupong ändras.

Resultatet är en ny öppen omgång med 13 lediga matcher märkta `TEST`, giltig i två dygn. Ett nytt körförsök återanvänder en befintlig öppen testkupong och bevarar dess tips. Slutkontrollen läser tillbaka omgång, matcher, ägarskap och Realtime-publicering.

Öppna `http://127.0.0.1:5173/` i två separata webbläsare som olika spelare och ladda om sidan efter skapandet. Om en annan kupong är vald, välj testomgångens nummer i Omgång. `/dev/kupong` har separata minnesdata och används inte för detta test.

Testkupongen är syntetisk: använd teckenval och Rensa för testet, inte Hämta kupong och resultat från Svenska Spel. Automatisk marknadshämtning är inte förfallen under testkupongens giltighetstid. Efter testperioden ska eventuell städning hantera enbart den märkta testkupongen; detta skript raderar ingenting.

Det isolerade testet använder PGlite i minnet och inga fjärranslutningar:

```powershell
node --test scripts/dev/create-open-test-round.test.mjs
```

Verifierad körning 2026-12-01: omgång **10**, kupong `901796111568`, status `open`, 13 matcher och 0 reserverade matcher vid skapandet. Stänger 2026-12-03 kl. **08.52 svensk tid**. Realtime-publiceringen innehåller `live_draws`, `live_events`, `live_picks` och `live_results`. Den tidigare kupongen `4971` finns kvar med 13 matcher. Detta verifierar skapandet och publiceringen; ett manuellt test mellan två inloggade klienter återstår.

## Spara varje tecken

Efterföljande ändring 2026-12-01: React-pickern sparar varje tecken genom samma skrivkö och RPC. Ett ensamt tecken sparas också när den slutliga spikkvoten redan är fylld. Första tecknet reserverar matchen; när alla tecken tas bort frigörs den. Tre/fyra matcher per spelare och högst två halvor gäller fortfarande, och `live_status`/`live_settle` kräver fortfarande exakt två halvor för en komplett rad.

`supabase/migrations/202612010001_incremental_live_picks.sql` ersätter enbart `live_save_pick` och behåller medlemskontroll, behörigheter, revisionskontroll, transaktionslås, historik och spelstopp. Migrationen är applicerad på DEV-projektet `ywamyalehanpsnvskgfl`; produktionsprojektet är inte ändrat. Den kan köras igen utan att tips ändras. Den äldre Angular-klienten är orörd och använder fortfarande lokala mellanlägen.

Verifiering: 31 React-enhetstester, produktionsbygge, kuponglayout i sju bredder, lokal förhandsvisning, två mockade webbläsarklienter med första-tecken-reservation/omladdning/frigörande samt fyra databastester i PGlite. `verify-incremental-live-picks.sql` körde också den verkliga DEV-funktionen med två befintliga medlemmar på en tillfällig kupong, inklusive spikkvot, ägarskapskonflikt, färdig rad, minskad halv och frigörande. Hela verifieringstransaktionen rullades tillbaka och testomgångens befintliga tips bevarades.

```powershell
node --test scripts/dev/incremental-live-picks.test.mjs
```
