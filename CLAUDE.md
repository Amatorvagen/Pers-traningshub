# Friggan (tidigare Pers Träningshub)

Appen heter Friggan, efter friggeboden där Per tränar. Repo, filnamn och adress har kvar det gamla namnet.

React och supabase-js ligger i `lib/` med låst version, Supabase-projekt `amtzgpiddevnuoxpvevj`. Deployas av Vercel vid push av `index.html`.

## Bygget
- **`traningshub.html` är källan.** Där ligger JSX i `<script type="text/babel">` plus inloggningslagret i egna block längst ner.
- **`index.html` är byggd output. Redigera den aldrig för hand.** Den skrivs över nästa gång någon kör bygget, och handändringar försvinner spårlöst.
- Bygg med `npm install && node build.js`. Skriptet kompilerar med Babel (`runtime: "classic"` – `automatic` ger import-satser som spräcker filen), minifierar med Terser (`mangle:false` bevarar funktionsnamn), tar bort Babel-CDN:en och kontrollerar att inloggningen finns kvar.
- Biblioteken i `lib/` byts för hand: hämta ny fil från npm, ge den versionen i namnet och uppdatera `<script>`-raderna. Lägg inte tillbaka CDN-länkar utan låst version.
- Använd bara `/* */`-kommentarer i JSX. En `//`-kommentar som hamnar på en minifierad rad kommenterar bort resten av filen.
- Filer flyttas som filer (git eller filuppladdning), aldrig via urklipp – urklipp förstör radbrytningar.

## Utseende
Stilen är släkt med Gläntan och beskrivs i `DESIGN.md`. Färger (`C`), typsnitt (`F`) och textstorlekar (`FS`) bestäms på ett ställe överst i JSX-blocket. Skriv aldrig hexfärger, typsnittsnamn eller rem-storlekar direkt i komponenterna.

- Färgerna i `C` är css-variabler från `lib/sasong.js`, som byter dem efter årstid. De går inte att sätta ihop med tillägg (`C.accent + "22"`).
- Passfärgerna används som prick eller linje, inte som text eller stora ytor. Minst 13 px text.
- `Friggan` är bilden på förstasidan. `arstid()` väljer årstid, och ett ljus tänds per pass i veckan: lampan, fönstret, sedan en lykta i taget. Rutinerna ger högst en fågel per dag, alltså sju i veckan: den är i luften (`FLYGER`) när någon av dagens rutiner är gjord och landar (`FAGLAR`) när alla är det (`fagelFor`). Arten följer årstiden. Fåglarna förklaras medvetet inte i text (Pers val: subtilt). Trädet är Pers äppelträd (`Appeltrad`), beskuret som ett paraply. Bildens färger ligger i `SCEN`. Bilden rör sig aldrig. På vintern faller snö över sidorna (`Snofall`), glesare i Logga, och inte alls om telefonen har minskad rörelse på.
- Lexend, ikonerna och manifesten ligger i `lib/`. Det finns en ikon per årstid (`ikon-<årstid>.svg` är källan till png-filerna, `vinter`, `var`, `sommar`, `host`), och skriptet i `<head>` väljer efter datum med `window.arstid()`.

## Regler som skyddar datan
- `dbLoadState` returnerar null bara när nyckeln saknas och kastar vid fel. Fånga aldrig felet och fortsätt med tomt värde: nästa sparning skriver då över riktig data. Går inläsningen inte visas en felskärm utan vyer.
- Redigering av ett gammalt pass går via `startEdit`/`endEdit`, och alla vybyten via `go()`. Ett formulär med `id` sparas aldrig som utkast.
- Rutiner läses om ur databasen före varje skrivning.
- Datum räknas alltid lokalt med `todayStr()`, aldrig `toISOString()`.
- Backupen (`dbBackup`) tar alla pass och alla nycklar i `app_state` utom utkastet. Nya nycklar följer med av sig själva.
- WW går inte längre att logga, men det pass som finns ska fortsätta att visas. `pass-index` och `pass-outcomes` är rester från det borttagna schemat och används inte.

## Planen bor i databasen, inte i koden

Årsplanen och veckoplanen är redigerbara av Per i appen och av en Claude-chatt direkt mot Supabase. `PROGRAM_PLAN` i källan är bara utgångsläget – det som står i `app_state` vinner. Ändra alltså planer i databasen, inte i koden.

`app_state` är `(key, value)` där value är en JSON-sträng.

**`week-plan`** – visas som "Veckans pass" på förstasidan:
```json
{"week":"2026-W46","text":"Tis: ABC 20 kg · 18 set @ 1:40\nTor: Press · 7 clean + 3 press @ 24 kg\nLör: ABC 24 kg · 19 set @ 1:35","updated":"2026-11-09"}
```
En rad per pass. Text före ett kolon blir etikett. Rader som börjar med en veckodag (Mån, Tis …) visas som dagar; övriga rader samlas under "Anteckningar" längst ner i kortet. Appen bockar av dagarna själv utifrån loggade pass (`planStatus`), så skriv inga ✓ i texten. Rader vars text börjar med Vila, Bortrest, Ledig, Resa eller Sjuk får ingen ring. `week` är ISO-vecka – kortet visas bara under den veckan och går sedan tomt igen, vilket är avsikten: det tomma kortet är påminnelsen om att summera veckan. Skriv aldrig en plan för en vecka som redan passerat.

**`goals`** – mål plus överstyrningar per program under `prog_<id>` (`abf1`, `giant`, `host`, `hyper`, `goal`):
```json
{"prog_goal":{"period":"...","dateEnd":"2027-03-31","status":"Nu 26 set · 30 EMOM mars 2027","structure":"...","dateRange":"2027-07-01","duration":"...","startGoal":"...","endGoal":"...","progression":"...","notes":"..."}}
```
Alla fält är frivilliga; de som saknas faller tillbaka på `PROGRAM_PLAN`. Tom sträng betyder medvetet tomt. `status` visas som parentes på förstasidan och är rätt ställe för "var vi faktiskt står nu". `dateRange` är startdatum, `dateEnd` slutdatum; de styr om programmet visas som pågående eller avklarat.

**`routines`** – rutinerna, med bockarna per dag och id i `daily-habits`:
```json
{"list":[{"id":"carry","name":"Bottoms-up carry","dose":"4 × 60 s","goal":3,"start":"2026-12-29","end":null}]}
```
Högst två utan `end` åt gången. `goal` är gånger per vecka. Byt rutin genom att sätta `end` på den gamla och lägga till en ny med nytt `id`; ta aldrig bort gamla, då tappar bockarna sitt namn. `start` och `end` avgör vilka rutiner som krävs för dagens fågel; tas en gammal rutin fram igen sätts `igen` till dagens datum, så att tidigare dagar inte ändras.

**`cycling`** – cykelturerna, äldst först: `{"rides":[["2026-12-17 15:27",29.5,7.84,122,"F"]],"updated":"2026-12-29"}` = start, minuter, km, snittpuls (eller null), källa (F Fitness, S Strava, G genvägen). Turerna till 17 december 2026 är inlästa ur Apples hälsoexport; nya kommer från genvägen "Cykling till Friggan" på Pers iPhone via edge-funktionen `cykling` (källa i `supabase/functions/`, tabell i `supabase/cykling.sql`). Nyckel och turer känns igen på innehållet, inte på fältens namn. Genvägen skickar råa bitar av cykeldistans och puls, funktionen bygger turerna. Nyckeln skapas i Friggan under Mer, kan bara lägga till turer och sparas bara som kontrollsumma. Rådata sparas; orimliga tider rättas vid visning (`rideMin`). Pendlingens form jämförs bara mellan år, aldrig mellan årstider.

## Design
Appen ska ha samma stil som Gläntan (Pers privata lista). Läs `DESIGN.md` innan du ändrar något i utseendet och följ den: färger, typsnitt, mått, byggstenar. Friggan är en egen, besläktad app: den gula boden är dess, granar och ljusslingor hör till Gläntan. Originalet ligger i Amatorvagen/pers-lista, `glantan/DESIGN.md`.

Färgerna följer årstiderna och delas med Gläntan. Använd Gläntans variabler i `C` (`var(--bg)`, `var(--forest)` …), aldrig hexvärden för dem. `lib/sasong.js` hämtar dem från https://glantan.vercel.app/sasonger.json och har en reserv i filen. Årstidernas färger ändras i Gläntan, inte här. I Logga är snön glesare (Pers val); lägg inte till annat som rör sig där.

## Polar
Pulsen hämtas från Polar Flow via AccessLink. Edge-funktionen `polar-callback` (källa i `supabase/functions/`, tabeller i `supabase/polar.sql`) sköter anslutning, webbhook och hämtning och lägger passen i `polar_pass`. Appen lägger pulsen på rätt loggat pass (`polarAttach`) och räknar med samma `buildHR` som filimporten.

- Funktionen driftsätts med `verify_jwt = false`, eftersom Polar anropar den utan inloggning. Den kontrollerar själv: `state` vid anslutning, HMAC-signatur på webbhooken, Pers inloggning för allt annat. Ta inte bort någon av kontrollerna.
- `POLAR_CLIENT_ID` och `POLAR_CLIENT_SECRET` ligger som hemligheter i Supabase. `polar_auth` (token) får aldrig bli läsbar från appen.
- Polar lämnar bara ut pass som laddats upp efter anslutningen, högst 30 dagar bakåt. Äldre pass importeras som TCX-fil.

Kom pulsbandet på för sent sparas `hrStartSet` på passet (vilket set mätningen började på, saknas = från start). Det sätts i Logga eller på det öppna passet (`StartSet`, `saveHrStart`), bara för ABC och Giant. Pulsvärdena räknas om vid visning; rådata ändras aldrig.

## Säkerhet
- Inloggning krävs (formuläret längst ner i `traningshub.html` startar appen via `window.__startHub`). Samma konto som Gläntan.
- training_logs och app_state har kolumnen owner (default auth.uid()). Begränsande policy `hub_only_owner` släpper bara igenom ägarens rader; anon har inga rättigheter. Ändra aldrig så att något blir läsbart för anon.
- Trigger `hub_claim` på auth.users ger rader utan ägare till Pers konto när det bekräftas.
- Repot är publikt: lägg aldrig hemliga nycklar här. Den publika anon-nyckeln är okej.
