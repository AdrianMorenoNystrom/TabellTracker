# Stryktipstabellen – React

Separat frontend på migrationsbranchen. Angular finns kvar. Efter migreringen har teckenvis sparning lagts till i React och DEV-backend; produktionen är inte ändrad.

UI använder officiella komponenter från `@svenskaspel/ui` 4.5.0: Button/IconButton, BetButton/BetPrediction, NativeSelect, ToggleGroup, Table, Card/CardContent, Badge, Avatar, Input, Textarea, Checkbox och SVG-ikoner. De egna valkontrollerna är ersatta. 1/X/2 använder paketets egna checkboxroller och valtillstånd.

`theme-stryktipset-light` ligger även på body så portaler ärver temat. Kontomenyn använder dark-temat på den mörka headern. Appens äldre CSS ligger under designsystemets komponentlager, så det officiella utseendet och dess interaktionstillstånd får företräde. `controls.scss` innehåller layout, inte egna komponentfärger eller former. Spelarfärger, funktioner, rubriklinjering och minst 44 px klickytor behålls. Native färgfält finns kvar där paketet saknar motsvarighet. Skyddade varumärkesbilder och typsnitt importeras fortfarande inte utan klarlagd rätt enligt migrationsuppdraget.

```powershell
cd D:\TabellTracker\react-app
npm ci
npm run dev
```

App: http://127.0.0.1:5173/. Lokal kupong utan databasskrivningar: http://127.0.0.1:5173/dev/kupong.

```powershell
npm run typecheck
npm test
npm run build
npm run test:ui
```

Browsertesterna kräver även Angular på `http://127.0.0.1:4200/` och båda produktionsbyggena. Kör `npm run build` i repositoryroten för Angular. Testerna mockar all extern trafik och skriver bara till lokala fixturer. Installera Chromium med `npx playwright install chromium` om det saknas.

Utvecklingsläget använder samma fjärrprojekt som Angular-utveckling. Produktionsbygget använder Angular-produktionens projekt. Ingen databas seedas eller ändras av installations-/byggkommandona. `.env.example` visar valfria parade overrides.

Fullständig inventering, verifieringsgränser och manuella release-/rollbacksteg finns i [migrationsrapporten](../docs/REACT_MIGRATION.md). Ingen deployment ingår.
