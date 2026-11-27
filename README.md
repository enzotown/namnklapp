# Namnklapp

En vuxen skriver ett barns namn (eller trycker på en av namnbrickorna) — appen delar namnet i
slag och visar varje del som en **färgad bricka**. Först klappar Kotten: namnet sägs och ett slag
per bricka tänds i takt. Sedan klappar barnet självt på trumman: varje slag tänds nästa bricka,
och när alla lyser står det kvar bara stjärna, konfetti och en röst som säger *"Två slag!"*. Det
finns ingen tid, inga missade slag och inget fel — tappar barnet bort sig väntar brickorna bara.
Tre namn → fest, där varje namn kan tryckas på och höras igen.

Tränar **stavelsemedvetenhet i barnets eget namn** — mövningen "Beats in My Name" (Victoria Gov
toolkit): klappa stavserna i ditt eget namn. Namnet är det första ordet barnet äger, och därför
är det just det som ska klappas. Hittills har serien bara haft ord valda av spelet (Ramsa i takt).

## Så delas namnen

En vokal är en kärna. Mellan två kärnor läggs gränsen där det som blir nästa syvllabes inledning
är ett möjligt svenskt inledningsljud — konkret: `el|sa` ("ls" går inte som inledning),
`mar|tin` ("rt" går inte), `lu|cy` (ensamt "c" går alltid), två likadana delas på mitten
(`mar|re`, `kot|te`), och inledande/avslutande konsonanter hänger kvar vid sin vokal.

| namn | slag |
| --- | --- |
| Marre | Mar · re — 2 |
| Elsa | El · sa — 2 |
| Mira | Mi · ra — 2 |
| Noah | No · ah — 2 |
| Elias | E · li · as — 3 |
| Kotten | Kot · te — 2 |
| katt | katt — 1 |

Gemenast i gemener: namn utan vokal (`Bryn`) klappas som ett enda slag — hellre det än att
hitta på. Alfanumeriska tecken, bindestreck och blanksteg stryks innan delningen.

## Filer

- `index.html` — skal, iPad-metataggar, manifest, og-bild, textfältet för namnet
- `app.js` — allt spel: canvas, WebAudio, röst, staveledelning, testkrok `window.__nk`
- `kotten.js` — figuren (KOTTEN.drawAtFeet, fjällklipningen följer med)
- `ljud/` — röstfiler från Shipholm + `lines.js` (mening → fil); namnet självt talar
  webbläsarens röst (sv-SE) eftersom det är fritt text
- `sma-ljud.js` — ett tyst pet när barnet trycker på något som inte svarar
- `sw.js` — cache-first, `kotten-namnklapp-v1`
- `larare.html` — lärarsida (Lgr22, vad barnet tränar) och "Bra att veta"
- `icon-180.png` / `icon-512.png` — två färgade brickor som klappas ihop (`verktyg/ikon-namnklapp.py`)

## Testkrok

```js
__nk.state()        // screen, fase, namn, stav[], hits[], stars[], bricks[], errs
__nk.syll('Elias')  // ['E','li','as'] — snabbast sätt att provhängla delningen
__nk.start('Vilma') // börja med ett namn
__nk.hoppa()        // hoppa över lyssnafasen (otålmodigt barn)
__nk.slag()         // ett klapp från barnet
__nk.allaklappa()   // klappa klart namnet på riktigt
__nk.vidare()       // hoppa vidare från fest/klart
__nk.fest()         // rakt till festskärmen
```

## AI

Innehållet (stavadelenningens tabeller, repliker, språket, lärartexten) är skrivet av AI när
spelet byggdes och ligger färdigt i `app.js`/`ljud/roster.txt`. Inget skickas till AI när barnet
spelar, inget barns data lämnar enheten och barnet kan inte få ett oväntat svar. Ingen mikrofon
används. Det barnet skriver i textfältet lämnar aldrig enheten — det delas i brickor lokalt.