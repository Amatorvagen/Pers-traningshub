# Gläntans design

Sammanfattning för andra appar i samma stil, i första hand träningshubben. Värdena är hämtade ur Gläntans `style.css` den 29 december 2026. Inga hemligheter här: filen får ligga i ett publikt repo.

## Känslan

En glänta i skogen: lugn, luftig, varm sand och mjuk skogsgrönt. Stor text, mycket luft, få linjer. Allt som inte behövs är borta.

- En rubrikyta i grönt överst, sandfärgad botten, vita eller ljusa ytor bara där något är öppet eller hör ihop.
- En enda stark färg (skogsgrön). Den betyder vald, klar eller huvudknapp.
- Runda former: pillerknappar, runda kryssrutor, kort med 18–22 px hörn.
- Djup med mjuk grönskiftande skugga, bara på det som ligger ovanpå. Vanliga kort har ingen skugga och ingen kantlinje.
- Alltid ljust tema, även när telefonen kör mörkt.
- Svenska, korta ord, inga instruktioner i gränssnittet. En tom lista säger bara "Tom."

## Färger

Utseendet följer årstiderna. Det är alltid samma variabelnamn; värdena byts efter datum. Skriv därför `var(--bg)`, `var(--forest)` och så vidare i koden, aldrig hexvärdet.

Källan är `shared/sasonger.json` i Amatorvagen/pers-lista, publicerad på https://glantan.vercel.app/sasonger.json. Grunden nedan är våren och gäller också sommar och höst tills de är ritade.

```css
:root {
  --bg: #EDE6D9;      /* sand, sidans botten */
  --band: #D3E0D2;    /* mjuk grön, toppytan, vald flik på telefonen, sidospalten på datorn */
  --card: #F6F1E8;    /* kort och stilla knappar */
  --white: #FFFFFF;   /* fält, öppen rad, viktiga kort */
  --soft: #DCE7D8;    /* svagt grön markering */
  --ink: #26332B;     /* text */
  --ink2: #3E5A48;    /* rubriker för avsnitt, sekundära knappar */
  --mut: #5C665F;     /* liten text, metadata */
  --faint: #5F6962;   /* platshållare */
  --line: #DCD3C2;    /* tunna linjer, fältkanter */
  --ring: #A9BBAA;    /* fält i fokus, understrykning av länkar */
  --ringk: #778C78;   /* kanten på kryssrutor */
  --forest: #2F4A3A;  /* accent: vald, klar, huvudknapp */
  --onforest: #FFFFFF;
  --warn: #8A4B2A;    /* varning och ta bort (rostbrun, inte röd) */
  --shadow: rgba(47, 74, 58, .14);
}
```

Kategorifärger (små prickar, linjer i diagram, aldrig stora ytor):
`#5B7FA0` blå, `#B08A4A` ockra, `#8A6A9A` plommon, `#4F8A86` petrol, `#B06A6A` rosenröd, `#7A7F3E` oliv, `#6A7FB0` blåviolett, `#4E7A5C` grön.

## Typografi

Lexend till allt (`@fontsource-variable/lexend`, eller Google Fonts). Inga versaler med spärrning som rubrikstil.

| Användning | Storlek | Vikt |
|---|---|---|
| Sidrubrik (h1 i toppytan) | 36 px, spärrning -0,025em, radhöjd 1,05 | 650 |
| Rubrik i blad/kort | 26 px, spärrning -0,02em | 650 |
| Rad i lista | 18 px | 420 |
| Brödtext | 17 px, radhöjd 1,35 (löptext 1,55) | 400 |
| Knapp, avsnittsrubrik | 14 px | 500–600 |
| Metadata | 13 px, `--mut` | 500 |

Minst 13 px. Siffror som jämförs får `font-variant-numeric: tabular-nums`. Biblioteket använder en serif (Fraunces) för bokkänslan; den hör inte till grundstilen.

## Mått

- Telefon: en spalt, högst 560 px, 20 px marginal på sidorna.
- 18 px mellan avsnitt, 8–14 px inom dem.
- Tryckytor minst 44 px. Rader minst 52 px.
- Hörn: 999 px (knappar, chips), 30 px (toppytans nederkant), 26 px (blad, skrivfältet), 18–22 px (kort), 12–14 px (fält, öppen rad).
- `env(safe-area-inset-*)` överst och längst ner.

## Byggstenar

```css
/* Toppyta */
.band { background: var(--band); padding: calc(env(safe-area-inset-top, 0px) + 30px) 22px 20px; border-radius: 0 0 30px 30px; display: flex; flex-direction: column; gap: 14px; }
.kick { font-size: 14px; font-weight: 500; color: var(--ink2); }   /* liten rad över rubriken, t.ex. datum */

/* Knappar */
.primary { border: 0; border-radius: 999px; background: var(--forest); color: var(--onforest); padding: 11px 16px; font-size: 14px; font-weight: 600; min-height: 44px; }
.quiet   { border: 0; border-radius: 999px; background: var(--card); color: var(--ink); padding: 8px 14px; font-size: 14px; font-weight: 500; min-height: 42px; }
.chip    { border: 0; border-radius: 999px; padding: 8px 13px; background: rgba(255,255,255,.55); color: var(--ink2); font-size: 14px; font-weight: 500; min-height: 40px; }
.chip.on, .quiet.on { background: var(--forest); color: var(--onforest); }

/* Kort och fält */
.kort { background: var(--white); border-radius: 18px; padding: 12px 16px; }
.kort.idag { box-shadow: inset 0 0 0 2px var(--forest); }
.field { border: 1.5px solid var(--line); border-radius: 12px; background: var(--white); padding: 10px 12px; font-size: 17px; }
.field:focus { border-color: var(--ring); outline: none; }

/* Kryssruta */
.ck { appearance: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--ringk); background: var(--white); }
.ck:checked { background: var(--forest); border-color: var(--forest); }

/* Blad nerifrån (telefon) */
.rov { position: fixed; inset: 0; background: rgba(38,51,43,.38); display: flex; align-items: flex-end; justify-content: center; }
.rpanel { background: var(--bg); width: 100%; max-height: 92vh; overflow-y: auto; border-radius: 26px 26px 0 0; padding: 22px 22px calc(env(safe-area-inset-bottom, 0px) + 28px); }

/* Notis */
#toast { background: var(--forest); color: var(--onforest); padding: 11px 18px; border-radius: 999px; font-size: 15px; font-weight: 500; }

:focus-visible { outline: 2px solid var(--forest); outline-offset: 2px; }
```

**Meny på telefonen:** textflikar längst ner utan ikoner, vald flik i ett grönt piller (`--band`). Botten tonar från `--bg` till genomskinligt.

**Dator (minst 900 px):** menyn flyttar till en 272 px bred spalt till vänster i `--band`, vald flik vit med 12 px hörn. Innehållet blir högst 1180 px brett och toppytan ett kort med 28 px hörn.

## Beteende

- Ta bort ger en notis med Ångra, inte en bekräftelseruta.
- Rörelse är sparsam och korta övergångar är nog (0,15 s). Respektera `prefers-reduced-motion`.
- Inställningar som sällan används ligger undan, under Mer eller Inställningar.

## Årstiderna

| Årstid | Datum | Läge |
|---|---|---|
| Vinter | 1 december till sista februari | klar |
| Vår | 1 mars till 31 maj | grunden ovan, kan göras om före 1 mars |
| Sommar | 1 juni till 31 augusti | inte ritad, grunden gäller |
| Höst | 1 september till 30 november | inte ritad, grunden gäller |

- **Gemensamt för apparna:** färger, datum och känsla.
- **Eget i varje app:** bilder och detaljer. Snö, granar och ljusslingor hör till Gläntan. Träningshubben (Friggan) har den gula friggeboden på förstasidan, med snö, knoppar, rosor och syren eller höstlöv efter årstid, och samma snöfall som Gläntan på vintern. I Logga är snön glesare.

Vinterns värden (en säsong anger bara det som skiljer från grunden):

```css
--bg: #DCE6EB; --band: #C2D5DE; --card: #F0F5F7; --ink: #1E2F35; --ink2: #2F4F55; --mut: #44565D; --faint: #51646B; --line: #C6D3D9; --forest: #1F4B45; --soft: #CFE0E4; --ring: #9DB4BD; --ringk: #64808A; --shadow: rgba(28, 58, 70, .16);
```

## Till träningshubben

**Gjort den 29 december 2026.** Hubben heter nu Friggan. Avsnittet finns kvar som förklaring till hur färgerna hänger ihop.

Hubben har redan alla färger samlade i objektet `C` i `traningshub.html`. Byt hexvärdena mot Gläntans variabler och låt namnen stå, så följer nästan hela appen med utan att logiken rörs, och årstiderna byts av sig själva.

**1. Ladda säsongen.** `lib/sasong.js` ligger färdig i hubbens repo men är inte inkopplad. Den hämtar färgerna från Gläntan, minns de senaste och har egna i reserv om filen inte går att nå. Lägg den i `<head>` i `traningshub.html`, före `<style>`, så att färgerna finns från första bilden:

```html
<meta name="theme-color" content="#D3E0D2">
<script src="lib/sasong.js"></script>
```

Byt också `body { background: #F0E8DE }` mot `var(--bg)`.

**2. Byt värdena i `C`:**

```js
bg:"var(--bg)", surface:"var(--white)", surfaceAlt:"var(--card)",
border:"var(--line)", border2:"var(--ring)", text:"var(--ink)", muted:"var(--mut)", faint:"var(--faint)",
accent:"var(--forest)", accentLight:"var(--soft)", accentMid:"#4E7A5C",
shadow:"var(--shadow)", navText:"var(--ink2)", navActive:"var(--forest)",
```

Variablerna fungerar i `style` och i SVG:ens `fill`, `stroke` och `stopColor`, men inte om en färg sätts ihop med ett tillägg (`C.accent + "22"`) eller ritas på en canvas.

Därefter, i den här ordningen:

1. **Typsnitt:** Syne och DM Mono byts mot Lexend. Siffror får `tabular-nums` i stället för en egen monospace. Versala, spärrade rubriker blir vanliga (14 px, 600, `--ink2`).
2. **Storlekar:** hubben har mycket text på 0,62–0,75 rem (10–12 px). Höj till minst 13 px; det märks mest på känslan.
3. **Ytor:** toppyta i `--band` på varje sida, kort utan kantlinje med 18 px hörn, pillerknappar.
4. **Passfärgerna** (press, ABC, Giant, puls): behåll att de skiljer sig åt, men dämpa dem till kategorifärgerna ovan och använd dem som prick eller linje i stället för fyllda rutor med kant.
5. **Timern och pågående pass:** behåll stora siffror och stora knappar. Läsbarhet på avstånd går före det luftiga.

Kontrollera kontrasten när färgerna är bytta (minst 4,5:1 för text), både i vinter och i grunden, och titta på diagrammen särskilt. Datorns datum avgör årstiden: ställ om det, eller sätt variablerna för hand, för att se den andra.
