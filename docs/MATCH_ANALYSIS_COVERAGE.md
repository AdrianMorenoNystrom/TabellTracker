# Verifierad täckning: football-data.org

Historisk rapport för ett tidigare API-utkast. Nuvarande matchanalys visar bara odds och Svenska folkets streck och anropar inte football-data.org.

Datum: 2026-12-01. Svenska Spel-kupong 4982, spelstopp 2026-12-05T15:59:00+01:00. Riktiga autentiserade GET-anrop, inga databasskrivningar.

| Match | Tävling | Identifierad | Formdata | Tabell | Kommentar |
|---|---|---|---|---|---|
| Brentford – Manchester City | Premier League | Ja | 5+5 matcher | Ja | ID 560677 |
| Manchester United – Coventry | Premier League | Ja | 5+5 matcher | Ja | ID 560673 |
| Aston Villa – Crystal Palace | Premier League | Ja | 5+5 matcher | Ja | ID 560679 |
| Leeds – Ipswich | Premier League | Ja | 5+5 matcher | Ja | ID 560674 |
| Nottingham – Brighton | Premier League | Ja | 5+5 matcher | Ja | ID 560680 |
| Bournemouth – Hull | Premier League | Ja | 5+5 matcher | Ja | ID 560678 |
| Cardiff – Lincoln | Championship | Ja | 5+5 matcher | Ja | ID 561978 |
| Charlton – Birmingham | Championship | Ja | 5+5 matcher | Ja | ID 561981 |
| Norwich – Wrexham | Championship | Ja | 5+5 matcher | Ja | ID 561980 |
| Portsmouth – West Bromwich | Championship | Ja | 5+5 matcher | Ja | ID 561985 |
| Stoke – Queens Park Rangers | Championship | Ja | 5+5 matcher | Ja | ID 561986 |
| Wolverhampton – Southampton | Championship | Ja | 5+5 matcher | Ja | ID 561982 |
| Peterborough – Oxford | League One | Nej | – | – | not_covered |

12/13 matcher identifierade genom båda lagnamnen, tävlings-ID och avsparkstid; 12/13 har fem avslutade tidigare ligamatcher per lag. Liga, säsong 2026 och tabell verifierades separat för PL och ELC. League One/Two och FA Cup ingår inte i det verifierade gratisurvalet. API-listan innehåller 13 tävlingar, varav 12 med TIER_ONE; Copa Libertadores markeras TIER_FOUR och används inte. Champions League 2026 returnerade 144 cupmatcher.

Verifierade namnvarianter omfattar Nottingham/Nottingham Forest, Wolves/Wolverhampton Wanderers, West Bromwich/West Bromwich Albion, Queens Park Rangers/QPR och Lincoln/Lincoln City. Matchningen kräver dessutom separat tävlings-ID, två olika lag-ID:n och högst 15 minuters avvikelse i avsparkstid. Flyttad tid godkänns inte automatiskt.

9 externa API-anrop användes för denna verifiering: tävlingslista, PL/ELC-matcharkiv, PL/ELC-tabeller, CL-matcharkiv och 3 lagkalendrar. API-kvoten rapporterade max 10/minut; anropen gjordes sekventiellt med minst 6,6 sekunders mellanrum. Rapporteringsskriptet återanvänder svar utan nya API-anrop. Inga emblem, API-nycklar eller råsvar versionshanteras.

Källor: [dokumentation](https://docs.football-data.org/general/v4/), [gratisplan](https://www.football-data.org/pricing), [täckning](https://www.football-data.org/coverage).
