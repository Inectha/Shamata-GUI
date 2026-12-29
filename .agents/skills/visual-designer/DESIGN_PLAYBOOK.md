# Shamata Visual Designer — Geleerde Visuele Defectklassen & Ontwerp-Playbook

Dit playbook legt bewezen visuele valkuilen, materiaaleisen en CSS-contracten in de **Shamata Chess App** vast als herbruikbare auditregels. Elke nieuwe visuele regressie of esthetische les uit een screenshot-audit wordt hier gedistilleerd.

---

## 1. CSSOM `background` Shorthand Reset-Valkuil (`ChessPieces.tsx`)
- **Defectklasse:** Het combineren of achteraf overschrijven van de CSS-shorthand `background` in inline styles reset impliciet `backgroundPosition`, `backgroundSize` en `backgroundRepeat`. Daardoor verdwijnt de per-veld tile-variatie (`offX`, `offY`) en lijken hout- of marmervelden identiek gestempeld.
- **Ontwerpregel:** Gebruik bij gelaagde bordtexturen altijd uitsluitend de gesplitste longhands:
  `backgroundImage`, `backgroundSize`, `backgroundPosition`, `backgroundRepeat`. Controleer na elke wijziging in `getSquareSurfaceStyle()` via een screenshot van een leeg bord of aangrenzende velden unieke nerf/adering tonen.

## 2. Ongemapte `/opacity` Hex-Klassen Breken Light Theme (`src/lightTheme.css`)
- **Defectklasse:** `src/lightTheme.css` remapt alleen exacte Tailwind-utilityklassen (zoals `.bg-\[\#1B1A18\]`). Nieuwe hex-waarden of achtergrondklassen met opacity-suffix (zoals `bg-[#1B1A18]/98` of `bg-[#161514]/90`) worden niet geraakt en blijven als pikzwarte vlekken staan in `light`, `light_cool` en `light_sage`.
- **Ontwerpregel:**
  1. Hergebruik bestaande Warm Studio hex-tokens uit `src/lightTheme.css` en vermijd willekeurige `/85`, `/90`, `/98` suffixes op achtergronden.
  2. Voeg voor elke nieuwe niet-vermijdbare hex-utility (of `/opacity` variant) direct een Light-mapping toe in `src/lightTheme.css` én tone-overrides (`cool`, `forest`, `burgundy`, `oled`, `sage`) in `src/index.css` indien nodig.
  3. Inspecteer elk nieuw paneel of modal verplicht in `light` én `light_sage` via echte screenshots.

## 3. Custom Accent Specificity-Hiërarchie (`src/index.css`)
- **Defectklasse:** Een selector op `html[data-custom-accent="true"]` (specificity `(0,1,1)`) verliest van thema-selectors als `html[data-theme="dark"][data-tone="forest"]` (`(0,2,1)`). Daardoor werkt een gekozen custom accentkleur maar in een deel van de 8 thema's.
- **Ontwerpregel:** Gebruik voor universele accent-overrides altijd minstens `html[data-theme][data-tone][data-custom-accent="true"]` (`(0,3,1)`) en meng transparante accentlagen met `color-mix(in srgb, var(--shamata-accent) 16%, transparent)` in plaats van hardcoded `#C99A5B`-rgba's.

## 4. Organische Bordmaterialen vs. "Goedkope CSS-Strepen" (`ChessPieces.tsx`)
- **Defectklasse:** Rechte `repeating-linear-gradient`-strepen ogen digitaal en kunstmatig op een schaakbord.
- **Ontwerpregel:** Elk organisch materiaal (`wood`, `marble`, `slate`, `linen`, `newspaper`) gebruikt 100% offline SVG data-URI's (`320px–360px` tegels) met `feTurbulence` + `feDisplacementMap` + meervoudige Bezier-nerven/kathedraalringen/calcietaders, gecombineerd met een subtiele richtinggebonden glans (`sheen`/`polish`) en een per-veld seed-offset (`(seed * 73) % tileSize`, `(seed * 137) % tileSize`).

## 5. Staunton-Contrast, Coördinaten & Eval-Bar Immuniteit
- **Ontwerpregel:**
  - Witte en zwarte stukken uit elke set (`atelier`, `staunty`, `tournament`, `royal_wood`, `obsidian_gold`, `nordic_frost`, `ink_print`, `custom_tint`) moeten direct op oogopslag scheiden van zowel het lichtste als het donkerste bordveld (`walnut` t/m `obsidian` en `newspaper`).
  - Bordcoördinaten gebruiken dynamische luminantie-contrastberekening (`getContrastCoordColor`).
  - `[data-eval-bar="true"]` behoudt in alle Light-thema's zijn echte zwart-wit polariteit (`#23201D` / `#E5DDD0`) zodat de evaluatiebalk nooit wegvalt tegen perkament-achtergronden.

## 6. Move Tree "Zero Wall of Data" & Zero PGN-Tag Lekkage (`MoveTreePanel.tsx`)
- **Defectklasse:** Doorlopende inline notatietekst met rauwe `{ [%eval 0.35] [%clk 0:04:55] }` blokken maakt lange partijen onleesbaar en overprikkelt het oog.
- **Ontwerpregel:**
  - Standaardweergave is een strak 2-koloms GM-scoresheet (`tabular-nums`, vaste wit/zwart-uitlijning) met snelle switch naar Boomweergave.
  - Evals, Klokken, Commentaar en Variaties zijn on-demand schakelbaar (`movetree-toggle-*`).
  - Commentaar rendert in rustige `.move-note` blokken, variaties inspringen met dieptekleur (`DEPTH_BORDER_COLORS`) en inklapbare drawers, en ruwe `[%eval ...]` / `[%clk ...]` / `[%cal ...]` tags worden voor UI en PDF altijd gescrubd terwijl kopiëren/opslaan 100% round-trip behoudt.

## 7. `1280×720` & `1400×900` Layout-Dichtheid & Zero Clipping
- **Defectklasse:** Flex- en grid-kaarten (zoals 2-koloms toernooikaarten in `LiveBroadcastsModal` of smalle `dockview`-panelen) drukken tekst of knoppen uit hun container zodra `min-w-0` ontbreekt.
- **Ontwerpregel:**
  - Elk tekstdragend flex/grid-kind krijgt `min-w-0` met `truncate` of nette `flex-wrap`.
  - Geen enkele knop, `.dv-tab` of `[role="tab"]` mag `scrollWidth > clientWidth + 2` hebben in `auditLayoutOverflow()`, en `move-tree-scroll` blijft horizontaal overflow-vrij (`<= 2px`).
  - Controleer `StudioTopBar` en alle modals altijd op `1280×720` (minimum desktop-referentie) én `1400×900` (studio-referentie).

## 8. Native Windows Chrome (`titleBarOverlay`) Synchronisatie
- **Ontwerpregel:** Bij wisselen tussen de 8 thema's of het inschakelen van `data-custom-accent` moet `win:setTitleBarOverlay` naadloos aansluiten op de header-kleur en het symboolcontrast van Windows 11 caption-buttons bewaren.

## 9. Inline `style={{ color }}` Semantics & Light-Theme Contrast Parity (`MoveTreePanel.tsx`, `EvalGraphPanel.tsx`, `WelcomeModal.tsx`)
- **Defectklasse:** Componenten die donkere semantische hex-kleuren via inline `style={{ color: def.color }}` (zoals NAG-glyphs `+−` `#ECE7DF`, `⩱` `#BEB6A9`, `!!` `#5EC2B7`, `∞` `#C99A5B`, `!` `#78A989`) of ongemapte Tailwind-utilities (`text-[#8F877D]/85`, `bg-[#1C1915]`, `bg-[#22201D]`, `bg-[#292219]`, `text-[#B8B0A4]`) zetten, omzeilen `src/lightTheme.css` en zakken in Light-thema's onder `3.0:1` (zelfs tot `1.05:1` wit-op-perkament of donker-op-donker in `WelcomeModal`).
- **Ontwerpregel:**
  1. Geef inline-gekleurde semantische glyphs altijd een stabiel data-attribuut + klasse (zoals `className="nag-glyph"` + `data-nag-code={code}`) en definieer kleurblind-veilige Light-overrides (`>= 4.5:1`) in `src/lightTheme.css`.
  2. Elke nieuwe `bg-[#...]`, `text-[#...]`, `hover:bg-[#...]`, `hover:border-[#...]` of `/opacity` utility in een modal of dataviz moet exact worden opgenomen in `src/lightTheme.css` én in de tone-overrides (`cool`, `forest`, `burgundy`, `oled`, `sage`) van `src/index.css`.
  3. Verifieer alle 8 thema's (`dark`..`light_sage`) + `data-custom-accent="true"` én open modals (`WelcomeModal`) via `09-visual-themes-and-contrast.spec.ts` en `read_file` PNG-inspectie op `1280×720`.

## 10. R1.2 Crown Brand Seal Decision (Universal Dark Espresso Emblem + Adaptive Vector Topbar Crown)
- **Evaluatie (5 contexten):**
  1. **Windows Desktop / Taakbalk / `.pgn`-bestand (`resources/icon.ico`):** Eén OS-binair pictogram; donker espresso (`#1E1A15`) + antiek goud (`#C99A5B`) behoudt `16.1:1` randcontrast op zowel lichte Windows 11-taakbalken als donkere thema's en witte Explorer-achtergronden, waar een licht perkament-icoon bij `16×16`/`32×32` zou vervagen.
  2. **`StudioTopBar` 20×20 Badge:** Maakt al gebruik van Lucide vector `<Crown>` met dynamische CSS-remapping (`#8A5D1F` op `#EEE8E1` in Warm Parchment, `#235D96` in Cool Porcelain, `#2B6242` in Botanical Sage, plus `data-custom-accent`).
  3. **`WelcomeModal` Hero (`64×64`):** Donker espresso zegel (`shamata-logo.png`) omlijst met `border-[#C99A5B]/55` levert `~12.6:1` silhouetcontrast op Warm Parchment (`#EAE5DD`) en verankert de merkstandaard (`comms-memory.json`).
  4. **A4 PDF Briefhoofd (`pdfExport.ts`):** Op `#FFFDF9` printpapier behoudt donker espresso + goud `~16.2:1` contrast (ook in zwart-witprint), terwijl een `#FAF7F1` variant op wit papier zou zakken naar `1.04:1`.
  5. **GitHub `README.md`:** Eén asset werkt zonder dual-raster onderhoudsschuld op zowel GitHub Light als GitHub Dark.
- **Besluit (`REJECT` aparte raster Warm Parchment PNG):** Behoud `public/shamata-logo.png` / `resources/icon.png` / `resources/icon.ico` als het universele donkere merkzegel en gebruik de vector `<Crown>` in `StudioTopBar` voor automatische 8-thema- en custom-accent-adaptatie.

## 11. Smalle Kaart-Badges, Promotion Overlay Tokens & EN/NL Pariteit (`v1.5.3` L3-audit)
- **Defectklassen uit echte PNG-inspecties (`read_file`):**
  1. **Badge-collisie in smalle Dockview-kaarten (`ShamataStudioPanel.tsx`):** Een `flex justify-between` rij zonder `flex-wrap gap-1.5` en `whitespace-nowrap` op de status-pill drukte `"Balanced (25/100)"` direct tegen `"SHARPNESS"` op `1280×720`.
  2. **Hardcoded overlays (`ChessBoardPanel.tsx`):** De promotiekiezer gebruikte `bg-[#1E1D1B]` / `bg-[#262421]` zonder `role="dialog"` of piece `aria-label`s.
  3. **Bilingual string leakage in EN-modus:** PNG-inspectie van `LichessBotPanel` (`D0 · wacht`, `Polyglot Boek`) en `BroadcastAnalysisModal` (`ms/zet`, `1 plies`) onthulde vergeten NL-literals die enkel in echte screenshots zichtbaar werden.
- **Ontwerpregel:** Voorzie elke kaart-header met badge van `flex-wrap gap-1.5` (`whitespace-nowrap` op badges), migreer elke board-overlay naar `--sh-bg-*` + ARIA dialog/labels, en verifieer Engelse schermafdrukken actief op Nederlandse restlabels en enkelvoud/meervoud (`1 ply` vs `plies`).

## 12. Thema-Harmonie op Actieknoppen, Status-Badges & Afgesneden Turn-Rings (`v2.0` Review)
- **Defectklassen:**
  1. **Kleuraccent-eilanden:** Actieknoppen en badges (zoals blauwe `--sh-status-info-*` op `+ Add to Repertoire` en `Shamata-NNUE` badge, of vaste groene/rode/amber `Your turn` / `Resign` / `Hint`-knoppen in `PlaySparPanel.tsx`) botsten visueel tegen het gekozen studio-thema (bijv. blauw in bruin Warm Studio, of warm amber in koel blauw Cool Porcelain).
  2. **Afgesneden `ring-2` in `overflow-hidden`:** Het actieve beurtrondje in `ChessBoardPanel.tsx` kreeg zijn `ring-2` links/boven/onder afgeknipt door `overflow-hidden` zonder `pl-1 py-0.5`.
- **Ontwerpregel (standaard in de workflow voor alle 8 thema's):**
  1. Reserveer `--sh-status-info-*` / `danger` / `success` uitsluitend voor echte **semantische statussignalen of hover-waarschuwingen** — nooit als vaste felle kleur op ruststaat-actieknoppen.
  2. Gebruik voor actieknoppen en eigen merkbadges (`Shamata-NNUE`, `Your turn`, `Hint`) altijd `--sh-bg-elevated`, `--sh-border-strong`, `--sh-text-primary` en `var(--shamata-accent)` met `color-mix`, zodat alles in **alle 8 thema's** én `data-custom-accent="true"` volledig homogeen meebeweegt.
  3. **Strakkere desktop-knopgeometrie & tactiele diepte:** Omrande actieknoppen gebruiken de centrale tokens `--sh-btn-radius: 3px` (scherper dan ronde `6–8px` web-pills, behalve echte ronde iconen/badges), `--sh-btn-shadow`, `--sh-btn-shadow-hover` en `--sh-btn-shadow-active` voor subtiele diepte over alle 8 thema's.
  4. Geef elke `overflow-hidden` flex-rij met `ring-*` indicators minimaal `pl-1 py-0.5` zodat de buitenring nooit wordt afgesneden.
  5. **Design QA Gate-eis:** Bij elke screenshot-audit over alle thema's actief scannen op losse kleuraccent-eilanden, te ronde/platte knopstijlen en afgesneden `ring-*` randen — contrast alleen is nooit voldoende voor een **Design GO**.

## 13. Offline-First Typografie & Zakelijke Studio-Klasse (`index.html`, `src/index.css`)
- **Defectklasse:** Hoewel `SHAMATA_CONCEPT.md` drie merklettertypes voorschrijft (`Inter`, `Cormorant Garamond`, `JetBrains Mono`), stonden er in `public/` en `src/` **nul lokale fontbestanden (`.woff2`)** — alles hing af van Google Fonts CDN in `index.html`. Offline of bij trage start valt de app terug op `Segoe UI` / `Georgia` / `Consolas`. Daarnaast werd `font-display` (`Cormorant Garamond`) maar op 4 plekken gebruikt (`StudioTopBar`, `WelcomeModal`, `HelpManualModal`, `ErrorBoundary`).
- **Ontwerpregel:**
  1. Bundel `Inter`, `Cormorant Garamond` en `JetBrains Mono` lokaal als `.woff2` (via `public/fonts` of `@fontsource`) met `font-display: swap`, zodat de studio ook 100% offline exact dezelfde verfijnde klasse uitstraalt.
  2. Bewaak de 3-stemmige hiërarchie voor een zakelijke desktop-look: **`Cormorant Garamond`** voor merk/titels/redactionele `Move Story`-koppen, **`Inter`** voor strakke UI/navigatie, en **`JetBrains Mono` (`tabular-nums`)** voor alle zetten, evaluaties, Elo's en klokken.

## 14. `prep` / `live` Multi-Tab Dockview Breedte-Budget (`1080×700` & `1280×720`)
- **Defectklasse:** Pijler-layouts waarvan het middenpaneel meerdere tabbladen naast elkaar toont — zoals `prep` (`DB & Repertoire` + `Repertoire`) en `live` (`Bot` + `Account` + `Bot Settings` + `Logs`) — knippen `.dv-tab` titels af of veroorzaken horizontale paneel-overflow zodra `boardW` puur als vast percentage van `vw` wordt berekend zonder ondergrens voor het middenpaneel.
- **Ontwerpregel:**
  1. Reserveer in `useDockviewWorkspace.ts` bij multi-tab pijlers expliciet minimale middenpaneel-breedte in de `boardW`-berekening (`dockInnerW - treeW - 340` voor `prep`, `dockInnerW - treeW - 364` voor `live`).
  2. Hanteer korte tabtitels (`Bot`, `Bot Settings` / `Bot-Instellingen`, `Scout`) en verifieer `auditLayoutOverflow()` verplicht in `prep` én `live` op zowel `1080×700` als `1280×720`.

## 15. `--sh-accent-text` Fallback-Lekkage in Light-Thema's (`useCustomAccent === false`)
- **Defectklasse:** Componenten die `text-[var(--sh-accent-text,#E8BF84)]` (zoals filter-chips in `OpeningExplorerStrip.tsx` of actieve menu-items in `StudioTopBar.tsx`) gebruiken, lekken lichtgoud (`#E8BF84`) op licht perkament/porselein (`< 2.0:1` contrast) zodra een van de 8 themablokken `--sh-accent-text` mist óf wanneer `applyCustomThemeCssVars()` `--sh-accent-text` laat hangen na het uitschakelen van custom accent.
- **Ontwerpregel:**
  1. Alle 8 canonieke themablokken in `src/index.css` moeten expliciet een op het eigen paneel (`>= 4.5:1`) gekalibreerd `--sh-accent-text` token definiëren (bijv. `#7A5218` in `light`, `#1D4F85` in `light_cool`, `#1F5A38` in `light_sage`).
  2. `applyCustomThemeCssVars()` in `src/core/themePresets.ts` zet bij `useCustomAccent === true` altijd `validateAndClampAccent(accentHex, uiTheme).safeTextHex` op `--sh-accent-text` en roept bij `useCustomAccent === false` expliciet `root.style.removeProperty('--sh-accent-text')` aan zodat het thema-eigen Light/Dark token onmiddellijk herstelt.
  3. Verifieer alle 8 thema's mét én zonder `data-custom-accent="true"` via `themeContrastAndTokens.test.ts` en `09-visual-themes-and-contrast.spec.ts`.

## 16. Executive Desktop Workbench & Tactile Depth (Canonieke Vormgevingsfilosofie `v2.0`)
- **Kernprincipe:** Shamata moet aanvoelen als een **zakelijke, luxe, tastbare desktop-schaakwerkbank** (Warm Parchment Light als lichte hoofdstandaard + Espresso Dark als donkere tegenhanger) — **nooit** als een ronde, bonte web-/social-app.
- **5 Harde Ontwerpwetten (unlayered afgedwongen in `src/index.css`):**
  1. **Strakke Hoekgeometrie (`2px` / `3px` / `4px`):** Knoppen, tabs en invoervelden gebruiken `2px` (`--sh-radius-btn` / `--sh-radius-input`), kaarten en menu's `3px` (`--sh-radius-card` / `--sh-radius-menu`), en modals `4px` (`--sh-radius-modal`). Alleen echte statusdots, bord-/stukmarkers en radio's blijven rond.
  2. **Machined Diepte & Inverted Pressed States:** Rustknoppen hebben een subtiele bovenrand-bevel en lichte onder-schaduw (`--sh-btn-bevel` + `--sh-btn-shadow`); actieve tabs en ingedrukte toggle-knoppen (`[aria-selected="true"]`, `[aria-pressed="true"]`) krijgen een **verdiepte inset-schaduw (`--sh-btn-shadow-pressed`)** zodat ingedrukt ook fysiek ingedrukt oogt.
  3. **Geen Felle Kleurblokken of Kleurenfestijn:** Vermijd massieve oranje/blauwe/groene/rode knoppen en badges in ruststaat. Primaire knoppen en geselecteerde tabs gebruiken subtiele getinte bronzen/neutrale lagen (`--sh-primary-bg`, `--sh-bg-elevated`) met strakke `1px` randen; destructieve iconen/knoppen (`Trash2`, `Remove Engine`) blijven rustig neutraal totdat de gebruiker hovert.
  4. **Monochrome Iconen & Rustige Checkboxes:** Gebruik nooit social-media/emoji-iconen (`🎓`, `🏆`) in de UI — uitsluitend strakke monochrome Lucide vectoriconen. Checkboxes gebruiken een eigen subtiele `14×14px` `2px` desktop-stijl (`--sh-bg-input` / `--sh-bg-elevated` + rustig vinkje) i.p.v. felle OS-kleurblokken.
  5. **Rustige Modals & Command Palette:** Ook `Ctrl+K`, `WelcomeModal`, `UCI Engine Manager` en `Download Hub` volgen exact dezelfde rust, zonder blauwe web-focusringen of felle linkkleuren.

## 17. Shamata Canonical Theme, Control & Analysis Charter (`v2.0.2` Overhaul)
- **Formele Themavisie (Design Charter):** Shamata is een **zakelijke, elegante, autoritaire desktop-schaakwerkbank** — géén bonte web- of SaaS-applicatie. Elke tab, slider, knop, tag, toast, notatiecel, live-strip en PDF-uitdraai moet rust, precisie en thematische eenheid uitstralen over alle **8 studio-omgevingen** (inclusief `Cool Midnight`, `Forest`, `Burgundy`, `OLED` en alle 3 `Light`-varianten).
- **Verplichte Uitvoeringsregels:**
  1. **Gedeeld `<Button variant size>`-Primitief (`src/components/ui/Button.tsx`):** Gebruik één centrale knopstandaard (`primary`, `secondary`, `ghost`, `danger`; `xs` `h-6`, `sm` `h-7`, `md` `h-8`) uitsluitend op `--sh-*` tokens, met subtiele `2px` desktop-geometrie en uitgebalanceerde bevel/schaduw-diepte.
  2. **Nul Verkeerslicht-Knoppen:** Normale actie-, navigatie- en annuleerknoppen (`Cancel Analysis`, `Stop`, `Critical Point`, `Why not X?`, `Best line`, `Clear Refutation`) zijn **nooit** volrood of volgroen. Houd het knopvlak rustig neutraal (`secondary`/`ghost`) en plaats een eventuele statusindicatie hooguit op een subtiele `6px` dot (`statusDot`) of een `12px` icoon; `danger` toont pas bij hover/focus een subtiele rode tint.
  3. **Nul Bruin- of Web-App-Kleurlekken:** Schrijf nooit meer losse Warm Espresso hex-waarden (`#241F18`, `#181512`, `#231D15`, `#B38446`, `#1D2D22`, `#2E1A19`, `#2D2314`) in componenten. Alle oppervlakken, randen en teksten gebruiken `var(--sh-bg-*)`, `var(--sh-border-*)` en `var(--sh-text-*)`, en waarschuwingstokens in koele thema's (`Cool Midnight`) gebruiken koele leisteentinten i.p.v. warm bruin.
  4. **Verplaatsbare Werkbank-Strips & Actuele PDF-Branding:** Hulppanelen zoals `LiveBroadcastStrip` mogen de gebruiker nooit opsluiten in een onverplaatsbare balk, maar zijn vrij naar Boven / Rechts / Onder / Links te plaatsen met een directe, rechts uitgelijnde sluitknop. PDF-dossiers dragen altijd de actuele **Shamata**-merknaam en het actuele merkzegel (zonder verouderde `Shamata Chess Studio`-koptekst).
  5. **Analyseproza op GM-Secondantniveau:** Automatisch commentaar (`broadcastAnalysis.ts` en `shamataStory.ts`) herhaalt nooit statische sjabloonzinnen en injecteert geen ruwe `(78/100)`-getallen in lopende zinnen, maar baseert zich op echte `(EvalBefore → EvalAfter)`-toestandsovergangen, `winLoss`-ranking, concrete 3–5 ply SAN-varianten en deterministische `positionTelemetry` / `gmMetrics`-schaakmotieven.
  6. **Spoilervrije Trainingsbalken & `1280×720` Bordbreedte-Budget (`v2.1`):**
     - Inline actiebalken onder het schaakbord (`FirstYourPlanBar`: `40px`, `FsrsOverrideBar`: `32px`) reserveren hun exacte hoogte via `extraBottomBarHeight` in `computeResponsiveBoardSize` (`boardLayout.ts`), zodat het bord nooit onder het paneel clipt op `1280×720`.
     - Koppel responsieve labels binnen een bordbalk altijd aan de gemeten **bordbreedte** (`width < 520`), nooit aan een `window`-mediaquery (`min-[760px]:`), en houd de zetreferentie (`2. f3?`) `shrink-0` zodat denk-tags de prompt niet naar `0px` drukken.
     - Tijdens `evalSpoilerLocked` draagt `[data-eval-bar="true"]` `data-spoiler-locked="true"` + `aria-hidden="true"` en bevat de DOM **nul** numerieke `cp`-scores; *360 Decision Drill* toont altijd een uniforme neutrale header (`360 Decision Drill · Stelling k/N`) zonder *"Tactiek"*/*"Rustig"*-spoiler.
  7. **APCA Dual Contrast Gate, Stephen Few Bullet Charts & Editorial FAN PDF (`v2.2`):**
     - **APCA-W3 `0.0.98G-4g` + WCAG AA:** Handhaaf naast WCAG `>= 4.5:1` ook APCA `|Lc| >= 75` voor primaire tekst (`--sh-text-primary` op panel/surface) en `|Lc| >= 60` voor secundaire, accent- en statustekst (`--sh-accent-text`, `--sh-status-*`). Kalibreerde `dark_cool --sh-accent-text` naar `#8CC0F0` (van `Lc 58.6`).
     - **Geen Radar Charts (`StyleErrorReportPanel.tsx`):** Gebruik horizontale Stephen Few Bullet Charts (`0..100%`) met Wilson 95%-whiskers, peer-referentiestreepje en 3-traps dimming; optionele *Jij vs. Tegenstander* vergelijking gebruikt Okabe-Ito (`#E69F00` volle staaf vs. `#0072B2` open ruit-marker) zodat kleur én vorm redundant coderen. Elke `3×2` Fase×Klok heatmap-cel toont een expliciete `Accuracy%` tekstwaarde (`>= 4.5:1`).
     - **Chromium 136 Route B A4-PDF (`electron/pdfOptions.ts`, `pdfPrintTheme.ts`):** Combineer `displayHeaderFooter: true` en `preferCSSPageSize: false` met alle 16 `@page` margin-boxes op `content: none !important;` voor exact `Pagina X / Y` zonder spook-voetteksten; inline `<symbol>`/`<use>` SVG-FAN krijgt altijd een verborgen `.fan-copy` span (`width: 0.01px; opacity: 0`) zodat `Ctrl+F` gewone SAN (`Nf3`) vindt.

## 18. E-Board Overlays, `--sh-accent-text` vs `--sh-accent`, `data-board-square` Bypass & Modal-on-Modal Regels (`v2.3.0-rc.1`)
- **Canonieke Bord-Overlay Matrix (`<svg data-testid="eboard-overlay-layer">` op `z-[18]`):**
  - Verlaag `isDragHoverTarget` naar `z-[5]`, houd `board-arrows-layer` / `refutation-arrows-layer` op `z-10`, en plaats `<svg data-testid="eboard-overlay-layer">` op `z-[18]` (onder Promotion Chooser `z-30` en zwevende pills `z-40`).
  - Gebruik Okabe-Ito-kleuren met `#141312` contrast-halo over alle 10 bordthema's en houd top-right badges (`+`, `×`, `⇄`) vrij van `inside` coördinaten: `missing` (`#E69F00`, gestreept + bestaand stuk gedimd `opacity: 0.42`, `saturate(0.22)` — nooit dubbel stuk), `extra` (`#D55E00`, doorgetrokken + diagonale arcering), `wrongPiece` (`#CC79A7`, gestippeld + stuk `0.50`), `engineMove` (`#0072B2`/`#56B4E9`, L-haakjes + dubbel-omlijnde ring + pijl). Verberg zowel `eboard-overlay-layer` als `EBoardActionBar` in **Broadcast Presentation Mode**.
- **`--sh-accent-text` vs. `--shamata-accent` / `--sh-accent` & APCA `|Lc| >= 62`:**
  - Gebruik `--sh-accent-text` (`>= 4.55:1` WCAG én `|Lc| >= 62` APCA in `validateAndClampAccent()`) strikt voor accenttekst, iconen en borders op paneelachtergronden (`ChessBoardPanel` Promotion Overlay `border-[color:var(--sh-accent-text,...)]`); reserveer `--shamata-accent` voor non-text indicatoren (zoals held-square ringen en statusdots). Voeg **0** nieuwe regels toe aan `src/lightTheme.css`.
- **`data-board-square="true"` CSS-Bypass in `EBoardDockPanel` (`src/index.css:121-142`):**
  - De unlayered desktop-buttonregel in `src/index.css` overschrijft knop-padding/achtergrond tenzij de knop `[data-board-square]` draagt. Alle 64 simulatorcellen in `EBoardDockPanel.tsx` moeten `data-board-square="true"` hebben binnen ARIA `role="grid"` (`role="gridcell"` + roving `tabindex`: exact `1× tabIndex={0}`, `63× tabIndex={-1}`), zonder `MiniPreviewBoard.tsx` te hergebruiken.
- **Geen Modal-on-Modal & `0px` Disconnected Chrome:**
  - Render één gedeelde `<EBoardDeviceChooser />`: inline in `EBoardSetupModal` wanneer geopend, en in standalone `EBoardDevicePickerDialog` uitsluitend wanneer `pendingDevicePickerRequest && !isEBoardSetupModalOpen`. `Escape`/Cancel/unmount/window-close roept idempotent `eboardResolveDevicePicker(requestId, "")` aan (`USER_CANCELLED`, `severity: 'info'`).
  - Stapel nooit twee onderste actiebalken: gebruik de exclusieve single-slot multiplexer `EBoardActionBar` (P1, `34 px`, `0 px` bij idle) > `FirstYourPlanBar` (P2, `44 px`) > `FsrsOverrideBar` (P3, `36 px`; `2.5 s` muis/kbd, `5.5 s` bij actief E-Board, pauze bij hover/focus/desync, directe sluiting op `firstPieceLiftMs`).
  - Houd `StudioTopBar` op `0 px` bij disconnected E-Board; toon actief 1 progressieve neutrale pill (`<1340 px` icon + `6 px statusDot`, `>=1340 px` + model/status) die `EBoardStatusPopover` opent; plaats `<EBoardLiveAnnouncer />` (`sr-only`) permanent buiten inklapbare balken met SR/TTS-deduplicatie; en dwing zero-blink (`220 ms` 1-shot settle, `<= 2.0 Hz` LEDs, `Calm LEDs` auto-ON bij `prefers-reduced-motion: reduce`) af.

## 19. Gedeeld `CLASSIFICATION_META`-Contract & Zero-Hex Online Games Tab (`2026-12-24`)
- **Defectklasse (kleurdrift & Light-theme contrast):** `EvalGraphPanel.tsx` (`#D4AF5A`) week af van `MoveTreePanel.tsx` (`CLASSIFICATION_DOT`: `#D4A253`). Daarnaast falen `#5EC2B7` (`~2.1:1`) en `#D4A253` (`~2.3:1`) tegen `#FFFFFF` in Light-thema's.
- **Ontwerpregel:**
  1. Gebruik uitsluitend `src/core/moveClassification.ts` (`CLASSIFICATION_META`) als single source of truth voor classificatiekleur (dark + `lightColor` met `>= 4.5:1` vs `#FFFFFF` en `>= 3:1` vs `#ECEAE6`), vorm en symbool in `MoveTreePanel`, `EvalGraphPanel` en toekomstige bordpenningen (P2).
  2. Nieuwe tabs/formulieren in `DownloadHubModal.tsx` (zoals **Online Games**) gebruiken **0** raw `#hex` of `/opacity` klassen — uitsluitend semantische `--sh-*` / `bg-sh-*` / `text-sh-*` / `border-sh-*` / `var(--shamata-accent)` tokens, ARIA `tablist`/`tab`/`tabpanel`, `aria-live="polite"`, `role="alert"` en gelaagde `Escape` (annuleert eerst actieve fetch).
  3. **Studio-Penning (`ChessBoardPanel.tsx`, P2):** Standaard **AAN** (`SHOW_BOARD_MOVE_BADGE !== 'false'`), met fallback op klassieke NAG's (`4/2/6/3/1`) wanneer `node.classification` ontbreekt, strikt `pointer-events-none` op `z-[8]` binnen `top-[2%] right-[2%]` van `lastMove.to`, gecentreerde SVG `<polygon>`-ster voor `best` (geen asymmetrische Unicode `★`), instant render (0 flikker-animatie bij `ArrowLeft`/`ArrowRight`), auto-hide bij `hasActiveRefutation`, `blindCalcMode`, `evalSpoilerLocked` en **Broadcast Presentation Mode**, togglebaar in het `Board`-menu, Appearance-menu en Command Palette, met dubbele `>= 4.5:1` contrast-check op `#FFFFFF` en `#ECEAE6`.

## 20. Shamata NNUE 1.0.0 `piece_eval` Surplus X-Ray, Anti-Dunglish Enums & `--sh-primary-*` Token-Pariteit (`2026-12-28`)
- **Defectklasse 1 (Materiaal-bias in `piece_eval`):** Ruwe `delta_cp` uit `SHAMATA_JSON` v2 is *remove-piece delta* (Dame `~1100cp`, Toren `~500cp`, Paard `~418cp`); een ongenormaliseerde heatmap markeert altijd de Dame als "heetst".
- **Defectklasse 2 (Engelse engine-proza in NL & `--sh-primary-*` accent-lek):** Rauwe Engelse `headline`/`reason`-strings lekken Dunglish in NL-modus, en hardcoded warm-brons `rgba(201,154,91,...)` op `--sh-primary-*` negeert `data-custom-accent="true"` en koele/groene thema's.
- **Ontwerpregels:**
  1. **Positionele Surplus X-Ray (`z-[6]` linksonder):** Trek altijd de materiaal-baseline (`P=100, N=320, B=330, R=500, Q=900`) af van `signedDelta` (clamp `[-250, +250]`), markeer **MVP (`▲`)** vs. **Liability (`▼`)** met Okabe-Ito + `#141312`-halo achter de bestaande `X-Ray` (`X`) knop (`Shift+X` voor veldcontrole) — rechtsboven blijft exclusief voor Studio-Penning (`z-[8]`) en E-Board (`z-[18]`).
  2. **Anti-Dunglish Enums:** Render nooit rauwe Engelse `headline`/`reason`-strings in NL; laat `sharpness_tier`, `risk_tier`, `theme` en `trades_queen` alle EN/NL-proza sturen vanuit `i18n.ts` / `shamataStory.ts`.
  3. **`color-mix` & Invarianten:** Koppel `--sh-primary-*` aan `color-mix(in srgb, var(--shamata-accent) ...)` onder `(0,3,1)` custom-accent specificity; forceer Analyse-modus op `DynamicContempt = 0`, single-owner `HumanPacing` (`extraDelayMs = 0`), exclusieve overlay-prioriteit `W > T > user > live threat > PV`, en `computeSpoilerLockState()`-gating op `hidePieceEval` + `suppressLiveRegion`.

## 21. Hero Board Stage, Borderless Quiet Chrome & Tactile Micro-Craft (`2026-12-29` Vormgevings-`/vergadering`)
- **Defectklassen uit screenshot-audit:** (1) Loszwevende spelerbalken met ~90px loze ruimte boven/onder het bord + overbodige `Chessboard ×`-tab; (2) *Border-soup* (harde 1px-randen om vrijwel elke knop in 3-rijige `Engines` en 4-rijige `MoveTreePanel` headers + overlappende toasts); (3) Drag-drop dubbel-sprong door `useIncomingMoveSlide` en machinale `1.0` audio-pitch.
- **Ontwerpregels:**
  1. **Hero Board Stage:** Veranker spelerbalken (`Cormorant Garamond` namen + materiaalbalans `+N` + aan-zet-indicator) strak aan de exacte bordbreedte met subtiele bordlijst/bevel en contactschaduw; verberg `Chessboard ×` in standaard-presets.
  2. **Borderless Quiet Chrome + A11y-vangrail:** Scheid lagen via 3-traps oppervlakte-luminantie (`canvas → panel → card`) en borderless `.btn-ghost` toolbars (kader pas bij hover/actief, `>= 3:1` WCAG 1.4.11, en 1px-herstel onder `@media (prefers-contrast: more)`). Houd `isAnalyzing` en moduslock-escapes altijd 1-klik zichtbaar.
  3. **Tactiele micro-craft:** Onderdruk `useIncomingMoveSlide` na handmatige drag-drop (met reset-guard op cancel/remount), gebruik GPU `scaleY()` op `BoardEvalBar` (`prefers-reduced-motion`-safe) en ±3% `playbackRate`-variatie op houtgeluiden.

## 22. Palet-Elevatie, Rim-Contrast & Offline-Only Stukkensets (`2026-12-29` Thema/Stukken-`/vergadering`)
- **Defectklassen uit code-audit:** (1) `@ultrachess/pieces` hotlinkte externe `images.chesscomfiles.com` PNG's (offline- & licentierisico); (2) Light-thema's hadden omgekeerde elevatie (`--sh-bg-elevated` donkerder dan `--sh-bg-panel`); (3) Donkere stukken op `obsidian` zakten onder `1.3:1` en bordcoördinaten op `walnut`/`nordic`/`obsidian` onder `4.5:1`.
- **Ontwerpregels:**
  1. **Zero-Hotlink & Echte Offline SVG's:** Gebruik uitsluitend 100% lokale, geverifieerde MIT/CC0/clean-room SVG-stukkensets (`THIRD_PARTY_LICENSES.md`, Zero-Hotlink Guard in `licenseHygiene.test.ts` + `pm_status.ps1`).
  2. **Juiste Oppervlakte-Elevatie & Rim-Contrast:** In Light-thema's is `elevated` altijd *lichter* dan `panel` (`#E8E0D2`→`#F6F2EA`→`#FAF7F1`→`#FFFDF9`); geef alle schaakstukken een statische 2-laags contactschaduw (`0 1px 1px` + `0 4px 6px`) + adaptieve rim-stroke (`>= 3.0:1` op donkere borden) en houd bordcoördinaten `>= 4.5:1`.

## 18. `v2.4.0`–`v2.5.0` — Gedeelde Primitieven, DPI-Veilige Toolbar, Desktop `UCI_Chess960` & Museumdruk (`2026-12-28`)
- **Defectklasse 1 (Secondary toolbar clipping bij `125%`/`150%` DPI):** `overflow-x-auto whitespace-nowrap` op de secundaire toolbar in `MoveTreePanel.tsx` sneed `× Collapse` af op `1280×720` bij `1.25×`/`1.5×` zoom.
- **Defectklasse 2 (Legacy raw hexes in dialogs & panels):** Hardcoded `#C99A5B`/`#E6DDD0`/`#84BE92`/`#EB8F89` in `BoardSetupModal.tsx` en `ShamataStudioPanel.tsx` omzeilden custom-accent en de 3 Light-thema's.
- **Ontwerpregels:**
  1. **Primitieven & Tokens (`0` raw hexes):** Gebruik altijd `<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>`, `<BipolarSlider>` en `<InfoPopover>` uit `src/components/ui/` met `--sh-wdl-*`, `--sh-xray-*`, `--sh-primary-*` en `--sh-status-*` tokens (`totalRemainingHex` ratchet `<= 560`).
  2. **DPI-Veilige Toolbars:** Gebruik `flex-wrap` in plaats van `overflow-x-auto whitespace-nowrap` op compacte dockview-toolbars (`MoveTreePanel.tsx`) zodat knoppen nooit verdwijnen bij `125%`/`150%` Windows DPI-scaling.
  3. **Desktop `UCI_Chess960` (`X-FEN` / `Chess960 FEN`):** Plaats de variantkeuze (`Standard | Chess960`, `#0–959`, *Random*) in `BoardSetupModal.tsx` zonder extra topbar-knop; toon een monochrome `960 · #SP` badge in de bord-footer, een gestippelde rokade-ring op de eigen toren en een niet-blokkerende E-Board pauzebanner (E-Board Chess960 blijft geblokkeerd tot `v3.0`).
  4. **Museumdruk-PNG & Spoilervrij Werkblad:** De `1080×1350` Museumdruk-export (`museumCardExport.ts`) gebruikt offline `Cormorant Garamond`, contactschaduwen en een uitzetbare hoeksignatuur *"Shamata · gratis"*; het Coach-werkblad (`coachWorksheetExport.ts`) scheidt de spoilervrije opgavenpagina strikt van het losse antwoordenblad.

## 19. `v2.6.0`–`v3.0.0` — Pro-Workflows, `Atelier Minimal`, 4-Velds Chess960 E-Board & Clean-Room BLE (`2026-12-28`)
- **Defectklasse 1 (Rokade-ambigüiteit bij `rook-placed-awaiting-king`):** Zonder `!kFromOcc`-guard kaapte de Chess960 overlap-controle een normale `Rh1–f1` torenzet weg vóór `AMBIGUOUS_ROOK_OR_CASTLE` (`1500 ms`).
- **Defectklasse 2 (Onbeveiligde Remote-UCI endpoints):** Een publieke `ws://`/`http://` verbinding kan bearer-tokens onversleuteld versturen.
- **Ontwerpregels:**
  1. **`Atelier Minimal` & `3–4` Multi-Board Grid:** Clean-room CC0/MIT geometrische stukkenset (`minimalPiecesSvg.ts`, 12 silhouetten); `LiveBroadcastStrip` `3–4 Grid` gebruikt `grid-cols-3 xl:grid-cols-4` met gedoseerde `aria-live="polite"` swing-melding (`0px` overflow op `1280×720` en `1400×900`).
  2. **Pro-Workflows & Provenance:** Toon `shamata-provenance-badge` (`58.3M Pure-RL · 100% Original`) in `EngineManagerModal`, compacte `Health %`-pill + `Anti-Prep Risk` filter in `RepertoireStudioModal`, `<DisclosureAdvanced>` sequentiële Batch-wachtrij in `HorizonMinimaxModal`, en een `20–50`-partijen foutenpatroonstrook in `StyleErrorReportPanel` (allemaal `--sh-*` tokens).
  3. **E-Board `v3.0` (4-velds Chess960 + BLE):** `castleMeta` (`kingFrom, rookFrom, kingTo, rookTo, side`) beheert alle `#0–959` overlap-gevallen op `PR` & `SO` (alleen `rook-placed-awaiting-king` als `!kFromOcc`); `eboard-chess960-ready-pill` vervangt de `v2.5.0` pauzebanner; `Chessnut BLE` & `DGT Pegasus BLE` dragen eerlijk het label `Experimental` (`<= 2.0 Hz` LEDs, bounded reconnect, fail-closed picker).
  4. **Arrow ↔ Story Badge Parity & `slidePhase` Resize Safety (`v3.0.1`):** Nummer kandidaat-zetten in `ShamataStoryPanel`/`ShamataStudioPanel` nooit blind met `idx + 1`, maar toon altijd de live bordpijl-badge (`1`, `2`, `3`, gestippeld `H`, of `1·H`). Initialiseer `prevLastMoveKeyRef` bij bord-mount uit `lastMove`/`fen`, haal `squarePx`/`flipped` uit slide-trigger deps, wis `slidePhase` bij elke resize/Focus-wissel en gebruik een `180ms` watchdog zodat geen stuk ooit buiten zijn veld bevriest.

## 23. Pure-White PDF-Typografie, Live Broadcast Zijbalk & Geslagen-Stukken Contrast (`2026-12-29` v3.1.0 Live QA)
- **Pure-White PDF's (`pdfPrintTheme.ts`, `pdfDiagrams.ts`, `coachWorksheetExport.ts`, `electron/main.ts`):** Gebruik `#FFFFFF` op root, kaarten, tabellen, Eval Graph SVG, diagram-beurtpillen en `pdfWin` (`backgroundColor: '#FFFFFF'`); verwijder vierkante kaders rond `.nag-badge`/`.q-badge` en maak `.eval` transparant (`#5C574F`). Vervang *"Shamata · free"* op Museumkaarten door het kleine kroonembleem zonder dubbele PDF-voettekstlogo's.
- **Live Broadcast Vertical Rail (`LiveBroadcastStrip.tsx`, `BroadcastGameCard.tsx`):** Toon de volledige toernooititel op een eigen regel, gebruik een compact `2×2` icon-only actiecluster (`Microscope` zonder tekst), maak de zijbalk versleepbaar (`240–440px`, persisted), en gebruik `flex-wrap` filterpills zonder horizontale scrollbalk.
- **Geslagen Stukken & Eenzijdige Klokken (`index.css`, `BoardChrome.tsx`):** Behoud subtiele contrast-halo's voor `.captured-piece-black` (dark) en `.captured-piece-white` (light), en toon bij ontbrekende broadcast-klokdata een subtiel `--:--` met EN/NL tooltip (alleen voor live broadcasts).

## 24. Arrow Badge Legibility, `1·H`/`2·H` Merging & Studio Telemetry Clarity (`2026-12-29` Hotfix)
- **Korte 1-veldspijlen (`BoardArrowsLayer.tsx`):** Split non-refutation pijlen in `<g data-layer="shafts">` + `<g data-layer="badges">` (badge-opacity floor `>= 0.8` op PV #3), plaats badges bij `len <= 145` op het veldrand-midden (`50px` vanaf oorsprong, bijv. `y = 491..509` voor `d3→d4`) zodat pionnen nooit bedekt raken, en voeg 24-unit collisie-offset toe.
- **Arrow ↔ Studio Agreement (`ChessBoardPanel.tsx`):** Verberg de losse blauwe `H`-pijl bij `human_move === engine_move` en upgrade pijl #1 naar `1·H`; merge `human_move` op PV #2/#3 in-place naar `2·H`/`3·H` zonder dubbele `offsetPx: 0` overlap.
- **Studio Telemetrie & Cloud Status (`UnifiedInsightPanel.tsx`, `ShamataStudioPanel.tsx`, `MultiEnginePanel.tsx`, `EngineManagerModal.tsx`):** Toon altijd expliciet `Sharpness: Balanced (X/100)` / `Scherpte: Gebalanceerd (X/100)`, één canonieke `formatCanonicalNps` (`MN/s`/`kN/s`), WDL-perspectief met `Wit`/`Zwart` en correcte balkoriëntatie, `Risk X/100` met zet-SAN, een subtiele scroll-fade onderaan kaartlijsten, en eerlijke `LOOKUP`/`CACHED`/`NO CACHE`/`REMOTE` badges voor Cloud-caches vs. externe rekenservers.

## 25. Print-Dossier Kop-Hygiëne & Secondant Proza-Rust (`2026-12-29` `v3.1.3`)
- **PDF Broadcast Headers (`pdfGameAndRepertoire.ts`):** Vertaal ruwe `https://lichess.org/broadcast/...`-URL's naar `Lichess Broadcast` (en andere HTTP-sites naar domeinnaam) zodat geen enkele regel onrustig afbreekt; herhaal geen spelernamen uit het `Event`-veld in de ECO-kaart maar toon daar `date · Round`.
- **Schone Notatie-Proza (`broadcastAnalysis.ts`, `secondantCommentary.ts`):** Verwijder dubbele machine-boilerplate (`Mistake. Qc3 was best.`) vóór samenvoegen zonder `[%clk]` of echte menselijke notities te verliezen, vermijd `+0.00`, en toon altijd de echte niet-geklemde eval (`+18.15`, nooit `+12.00` in proza naast `+18.15` inline).

## 26. Analyse-Dichtheid, EvalGraph-Contrast & Oningekaderde `!`/`!!` (`2026-12-29` `/vergadering`)
- **Defectklassen (gevonden tijdens `/vergadering` `2026-12-29`):** (1) `EvalGraphPanel.tsx` mist `!`/`!!`-markers, lekt inline `darkColor` in Light/Sage, vuurt volatiliteitsdiamanten zelfs in `+5 → +7` partijen en laat `Last Book Move` clippen op de `-3` Y-as bij zetten 1–2 (`1280×720`); (2) `.nag-glyph[data-nag-code="7"]` (`□`) ontbreekt in `src/lightTheme.css`; (3) `themeParityAndReliefs.test.ts` mist `ShamataStudioPanel.tsx`.
- **Ontwerpregels:**
  1. **Rustige Analyse-Dichtheid (`1280×720`):** Toon max. 2 zichtbare positionele motiefregels in Studio (detail in `<DisclosureAdvanced>`), max. 3 `!`/`!!`-highlights per partij in de scoresheet, oningekaderde `!`/`!!` in PDF (`break-after: avoid`, `break-inside: avoid`), en gebruik voor positionele veldmarkers nooit dekkende vlakken (subtiele rand/hoek onder `BoardArrowsLayer` `z-10`).
  2. **Theme-Safe Tokens & EvalGraph-Hygiëne:** Gebruik `--sh-status-*`/`--sh-bg-*` (nooit `--shamata-accent`) voor nieuwe analyse-badges, dek `.nag-glyph[data-nag-code="7"]` in Light-thema's, demp volatiliteitsdiamanten bij `|cp| >= 400`/mat, en borg `great` (`!`) in `moveClassification.ts` met `>= 4.5:1` tekst / `>= 3.0:1` rand + unieke vorm.
