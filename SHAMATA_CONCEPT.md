# Shamata Chess App — Conceptcharter & Architectuurdefinitie (`v2.3 → v3.0`)

> **Status:** Canoniek conceptdocument (bijgewerkt na **`v3.0.1` Hotfix** `2026-12-28`; actuele app **`v3.0.1`** + gebundelde `Shamata NNUE 1.0.0`).  
> **Doel:** De identiteit, informatie-architectuur, designfilosofie, schaakdomein-invarianten, harde UX-/architectuurwetten en de gedeelde **Engine × GUI Release- & Signaalmatrix** (`Shamata NNUE 1.0.0` ↔ GUI `v2.3.2 → v2.4.5 → v2.5.0 → v2.6+/v3.0`) vastleggen naast [Docs/CONCEPT.md](../Shamata-NNUE/Docs/CONCEPT.md).

---

## 1. Identiteit & Unieke Propositie ("De Menselijke Grootmeester-Werkbank")

### 1.1 Positionering ten opzichte van bestaande schaaksoftware
Bestaande schaakinterfaces vallen grofweg uiteen in twee uitersten:
- **Traditionele power-user kluizen** (ChessBase, Arena): krachtig maar visueel gedateerd, overladen met zwevende vensters, modal-dialogen en ongeleide evaluatiedumps.
- **Lichte webeditors en viewers** (Lichess-analysebord, En Croissant): strak en toegankelijk, maar primair gebouwd rond één objectieve engine-PV naast een databaseboom.

**Shamata** kiest bewust voor een derde weg: **de Mensgerichte Grootmeester-Werkbank** — één homogeen wereldproduct samen met `Shamata-NNUE` onder één gedeelde merkbelofte (**"See the best move and the human move" / "Zie de beste zet én de menselijke zet"**), uitgevoerd met de iconische, kleurblind-veilige vormsignatuur (**volle pijl/ruit** *Beste zet* vs. **open omlijnde/gestippelde pijl/cirkel** *Menselijke zet*).

### 1.2 De drie pijlers van het Shamata-DNA
1. **Mens-vs-Engine Cognitieve Vertaling (`SHAMATA_JSON`):**  
   Waar traditionele GUI's blijven steken in centipawns (`cp`) en `PV1..3`, maakt Shamata het spanningsveld zichtbaar tussen de *objectief beste zet* (`ObjWDL`) en de *praktisch speelbare menselijke zet* (`HumanWDL`, `Sharpness`, `risk`, `fragility`, `opp_gap`) in `ShamataStudioPanel`. `ShamataStoryPanel` en `BroadcastAnalysisModal` vertalen deze telemetrie naar leesbaar, verhalend commentaar (`Move Story` en `SHAMATA_PROFILES`).
2. **Closed-Loop Trainingswerkbank (Analyse ↔ Repertoire ↔ Sparring):**  
   Vanuit elke stelling, databasepartij of live broadcast kan een speler zonder van applicatie te wisselen:
   - een tegenstander scouten (`OpponentPrepModal`),
   - novelties scannen en inslijpen met Spaced Repetition (`RepertoireStudioModal`),
   - praktisch sparren tegen adaptieve FIDE-Elo en de Blunder Coach (`PlaySparPanel`),
   - en partijen of voorbereidingen vastleggen in schone PGN of PDF.
3. **Tactiel Atelier-Vakmanschap (Offline-First Desktop):**  
   Diepe Windows/Electron-integratie (`.pgn`-bestandsassociatie, single-instance lock, drag-and-drop, gebundelde `shamata.exe` + `.nnue`-netwerken en lokale SQLite/PGN-indexering), gecombineerd met organische bordmaterialen (`feTurbulence` hout, marmer, leisteen, linnen), Staunton-stuksets en een rustige 2-koloms GM-scoresheet (`MoveTreePanel`).

---

## 2. Redefinitie van de Architectuur: Het 4-Pijler Werkbankmodel

### 2.1 Structurele knelpunten in `v1.4.0`
Uit de product- en UX-audit van `v1.4.0` (`src/App.tsx`, `StudioTopBar.tsx`, `PreparationPanel.tsx`) blijken vier vormen van functionele overlap die op `1280×720` en `1400×900` frictie geven:
- **6 Dockview-presets met dubbele identiteit:** `StudioTopBar.tsx` toont 4 modusknoppen (`Shamata Studio`, `Voorbereiding`, `Spelen & Coach`, `Lichess Bot`) plus `Focus`, terwijl het menu *Werkbank* alle 6 presets (`analysis`, `studio`, `focus`, `preparation`, `play`, `lichess-bot`) en 14 losse `PanelId`-items aanbiedt. `analysis` en `studio` overlappen grotendeels.
- **Dubbele tab-hiërarchie in Voorbereiding:** Het `preparation`-preset opent 5 tabs naast elkaar (`preparation`, `database`, `repertoire`, `opponentPrep`, `horizon`), terwijl `PreparationPanel.tsx` zélf al 3 hoofdtabs (`database`, `library`, `repertoire`) en 6 submodi bevat.
- **Versnipperde inzichtspanelen:** `ShamataStudioPanel`, `ShamataStoryPanel` en `MultiEnginePanel` leven als drie losse tabs voor dezelfde vraag (*"Wat gebeurt er in deze stelling?"*) en herberekenen deels overlappende metrieken (`computeEngineDisagreement`).
- **15 Modals met hybride presentatie:** Vier modals (`showDatabaseBrowser`, `showHorizonModal`, `showOpponentPrepModal`, `showRepertoireStudioModal`) worden via `useEffect` in `App.tsx` stilletjes omgezet naar embedded Dockview-panelen, terwijl de modale paden blijven bestaan. Daarnaast zit `EngineMatchPanel` verstopt in het `lichess-bot`-preset in plaats van onder *Spelen / Arena*.

### 2.2 Gerealiseerd doelmodel: 4 Taakgerichte Werkruimtes + Orthogonale Focus-modus (`v2.0–v2.3.1`)
Sinds `v2.0` zijn de 6 presets teruggebracht naar **4 heldere werkruimtes (Pillars)** in de topbar (**Analysis**, **Prep**, **Arena**, **Live & Bot**), met **Focus** (`F11` / `Esc`) als orthogonale layout-modifier boven op de actieve werkruimte (incl. *Broadcast Presentatiemodus* als variant). Daarbovenop zijn in `v2.1–v2.3.1` **FSRS-6 repertoiretraining**, *Eerst Jouw Plan* + **360° Decision Drill**, clean-room `motifTagger`, Drama-Triage, **redactionele A4 FAN-PDF**, **offline `SHDB v3` diagnostiek**, Online Games Import, Move-by-Move Badges en volledige **E-Board ondersteuning** (13-staten FSM, `Calm LEDs ≤2Hz`, `Move Speech`, loopback bridge) opgeleverd.

| Pijler | Gebruikersdoel | Primaire Paneeleigenaren | Secundair (on-demand tab / strip) |
| :--- | :--- | :--- | :--- |
| **1. Analyse Studio** *(Default)* | Partij of stelling doorgronden met menselijk en objectief engine-inzicht | **Bord** + **2-koloms Notatie (`MoveTreePanel`)** + **Geünificeerd Inzichtspaneel** (*Samenvatting / Move Story* als default, *Multi-Engine PV* als tab, incl. *"Why not X?"* weerleggingspijlen) | **Eval-grafiek** (compacte strook onder bord), **Time-Trouble Risk** (`[%clk]` × `Sharpness`), **Snelle Referentie** (Boek/Tablebase-badge) |
| **2. Voorbereiding & Repertoire** | Openingen bouwen, databases filteren, tegenstanders scouten, SRS drillen | **Bord** + **Compacte Openingsexplorer** (score%, Elo, jaar) + **Unified Prep Workspace** met taak-tabs: *Referentie & Boek*, *Database*, *Repertoire & Anti-Prep*, *Tegenstander Scout*, *Horizon (gekoppeld)* | **Notatie (`MoveTreePanel`)** + compacte Engine-/Remote-UCI check |
| **3. Arena & Training** | Praktisch sparren tegen adaptieve Elo, Blunder Coach en Engine-matches | **Bord** (met klokken/status) + **Play & Spar Cockpit** (*Sparren & Coach* + *Engine Match Arena* als volwaardige tabs) | **Notatie (`MoveTreePanel`)** |
| **4. Live & Bot** | Live toernooien volgen of autonoom spelen op Lichess | **Bord** (live sync + bewaarde eigen zijlijnen per bord) + **Multi-board Live Strip** (swing-alerts) + **Lichess Bot Cockpit** (Status & Challenges) | **Broadcast Presentatiemodus** (groot bord/klokken, minimale ruis), **Account/Instellingen/Logs** als sub-tabs + **Notatie** |

### 2.3 Sanering van Modals vs. Werkruimte-panelen & Progressive Disclosure
- **Echte Modals (tijdelijke actie/configuratie):** `CommandPaletteModal` (`Ctrl+K`), `BoardSetupModal`, `BroadcastAnalysisModal`, `DownloadHubModal`, `LiveBroadcastsModal`, `EngineManagerModal`, `ThemeStudioModal`, `PlayerRatingModal`, `HelpManualModal` (`F1`), `WelcomeModal`, `UpdateModal`, `pendingModeTransition`.
- **Uitsluitend Werkruimte-panelen (geen dubbele modal-state):** `DatabaseBrowser`, `RepertoireStudio`, `OpponentPrep`, `HorizonMinimax`. `PreparationPanel` wordt teruggebracht tot lichte *Position Reference* of volledig geïntegreerd in de taak-tabs van pijler **2. Voorbereiding & Repertoire**.
- **Progressive Disclosure ("Zero Wall of Data"):**
  - *Laag 1 (Altijd zichtbaar):* Bord + 2-koloms Notatie + één duidelijke primaire conclusie/actiestrook.
  - *Laag 2 (1-klik toggles):* Evals, Klokken, Commentaar en Variaties in `MoveTreePanel` (`movetree-toggle-*`), X-Ray, Dreiging, Rekenmodus (spoilers uit) en engine-profielopties.
  - *Laag 3 (Diepte-studio's & raw telemetrie):* `nodes/s`, `depth_jump`, `fragility`, raw UCI-logs en batch-analyse achter een uitklapper, secundaire tab of modal.

---

## 3. Warm Studio Design- & Materiaalfilosofie

De visuele identiteit van Shamata is verankerd in het **Warm Studio**-atelierconcept (`shamata-design-lead` & `DESIGN_PLAYBOOK.md`):
1. **Tactiele Materialiteit:** Organische SVG `feTurbulence`-texturen (walnoot, mahonie, marmer, leisteen, linnen, perkament) gecombineerd met fijn afgestelde Staunton-stuksets — rustig genoeg voor urenlange analyse zonder visuele vermoeidheid.
2. **Drie-stemmige Typografie:**
   - **UI & Navigatie (`Inter`):** Strak, functioneel en compact voor knoppen, tabs en statusbadges.
   - **Redactioneel & Verhaal (`Cormorant Garamond` / serif-accent):** Warme, boekachtige autoriteit voor koppen, partijtitels en `Move Story`-inzichten.
   - **Schaakdata & Notatie (`JetBrains Mono` / `tabular-nums`):** Vaste cijferbreedte voor evaluaties (`+0.34`), klokken, centipawns en symmetrische 2-koloms zetlijsten.
3. **"Zero Wall of Data" & Rustige Hiërarchie:**  
   Geen rauwe `[%eval]`/`[%clk]`-tags in de leesbare scoresheet of PDF-export; badges, sparklines en inline annotaties krijgen ademruimte en worden nooit op elkaar gepropt.
4. **8-Thema Tokenpariteit, APCA & Custom Accent:**  
   Alle 8 studio-omgevingen (Warm Light/Dark, Cool, Forest, Burgundy, OLED, Sage) delen exacte `--shamata-*`, `--sh-bg-*`, `--sh-border-*`, `--sh-text-*`, `--sh-status-*` en `--sh-accent-text` tokens in `src/lightTheme.css` en `src/index.css` (gevalideerd met WCAG AA + APCA-W3 `|Lc|`), inclusief universele specificiteitsregels voor `html[data-theme][data-tone][data-custom-accent="true"]`, lokale `.woff2`-fonts en `@media (prefers-reduced-motion: reduce)`.
5. **1280×720-Baseline & Design GO-Contract:**  
   Elke wijziging aan UI, layout of thema moet op `1280×720` en `1400×900` vrij zijn van horizontale overflow (`scrollWidth <= clientWidth + 2`), geneste scrollbars en afgeknipte Dockview-tabs, en wordt afgetekend via `shamata-design-qa` met daadwerkelijke PNG-inspectie.
6. **Executive Desktop Workbench & Tactile Depth (`v2.0` Vormgevingsfilosofie):**  
   - **Twee hoofdthema's:** **Warm Parchment (`light`)** als flash-vrije lichte standaard (met bijpassend walnootbord, atelier-stukken en licht Warm Parchment app-icoon) en **Espresso Dark (`dark`)** als donkere tegenhanger, aangevuld met `Grandmaster Salon (Light)` en 6 overige studio-omgevingen.
   - **Strakke desktop-geometrie:** `3px` op knoppen (`2px` op tabs/inputs), `3px` op kaarten/dropdowns, `4px` op modals — **geen** ronde web-pills of bonte kleurblokken.
   - **Machined diepte & `invert` bij indrukken:** Subtiele bovenrand-bevel in rust en verdiepte `inset`-schaduw op ingedrukte/geselecteerde knoppen en tabs.
   - **Kleurdiscipline & monochrome iconen:** Geen schreeuwende oranje, blauwe, groene of rode ruststaat-knoppen/badges (`UCI Engine Manager`, `Download Hub`, `Ctrl+K` Command Palette), gedempte eigen desktop-checkboxes en uitsluitend monochrome vectoriconen (geen emoji's in UI-knoppen).
7. **Permanente Vakmanschapswetten *(Design-vergadering `2026-12-27`)*:**
   - **Tactiele control- & motion-pariteit:** Eén vaste `3px`-radius + `1px` boven-bevel op `.sh-btn`, thema-/accent-gestuurd via `color-mix` (nul `!important` hex-pleisters), met één centraal motion-contract (`90 ms` hover, `60 ms` `scale(0.985)` press, `140 ms` tab/toggle, `160 ms` thema-fade — nooit `transition: all`, instant bij `prefers-reduced-motion`).
   - **8-thema bord- & WCAG/APCA-contrastwet:** Per thema sterker *stuk↔veld*-contrast dan *licht↔donker veld*, matte middentonen, `--sh-border-strong >= 3:1` (WCAG 1.4.11), inactieve tabs `>= 4.5:1`, `inset` focusring binnen Dockview, immuun Z/W eval-balk & `Move Badges`, en kleurvrije `SHAMATA_JSON` (`sharpness_tier`/`risk_tier`).
   - **Kalm, haakjesloos lexicon & gedeeld merkzegel:** Themanamen en knoppen fluisteren in 1–2 woorden zonder haakjes (details in tooltip), en `Shamata-GUI` + `Shamata-NNUE` delen één SVG-kroonzegel, Warm Studio badge-palet (`#C99A5B`/`#8B6F47`/`#4E7A5B`/`#2C2824`) en `BRAND_KIT`.

---

## 4. Schaakdomein-Invarianten & Trainingsloop

Vanuit het IM/GM-domein (`shamata-chess-domain-expert`) gelden vier harde invariant-regels waaraan elke feature moet voldoen:

1. **100% PGN Round-Trip & Tag-Isolatie:**  
   Laden, annoteren, herordenen en exporteren van PGN's mag nooit metadata, variaties, NAG-codes of klokdata verliezen of verminken. Ruwe machine-tags (`[%eval ...]`, `[%clk ...]`, `[%cal ...]`) blijven intact in de onderliggende data, maar `formatDisplayComment` stript ze consequent uit de zichtbare scoresheet en PDF-export.
2. **GM-Notatie & Eerlijke Openingsdrempels:**  
   - Standaard 2-koloms grootmeester-notatie met heldere NAG-semantiek (`!`, `?`, `!!`, `??`, `!?`, `?!`).
   - Openingszetjes in de vroege fase (`ply <= 6`, zoals `1. c4`, `2. g3`, `3. Bg2`) mogen **nooit** als onnauwkeurigheid (`?!`) of blunder worden aangemerkt door ruwe eval-sprongen; beoordeling respecteert openingstheorie en praktische speelbaarheid.
3. **Eerlijke Engine-, Syzygy- & Horizon-Telemetrie:**  
   - Duidelijk onderscheid tussen objectieve UCI-engines (`Stockfish`, `Lc0`) en menselijke `Shamata-NNUE` (`SHAMATA_JSON` / `HumanMode` / `Style`).
   - **Syzygy 7-man & 50-zettenregel:** Eindspel-evaluaties melden DTZ/WDL eerlijk inclusief 50-zetten-remisegrenzen (cursed wins / blessed losses), zonder misleidende `+99.9` claims.
4. **End-to-End Trainingsloop:**  
   *Scout (OpponentPrep / Database)* → *Bouw & Scan (Repertoire + Novelty Finder)* → *Inslijpen (SRS Drill)* → *Praktijktest (Adaptive Sparring + Blunder Coach)* → *Validatie (Engine Match / Post-Mortem Analyse)* vormt één aaneengesloten cirkel rond dezelfde bord- en notatiestate.
5. **Grootmeester-Secondant & Broadcast Commentaarstandaard (`v3.1.0+` — topgrootmeester-niveau):**  
   Elke live- en partijanalyse levert **100% lokaal, deterministisch en voor zowel Wit als Zwart** diepgaande schaakinhoud zonder cloud-AI:
   - **Bord-geverifieerde Multi-Engine Disagreement (`gmMetrics.ts`):** Vergelijkt alle 2+ actieve engines op kruis-MultiPV-rangschikking (exact cp-verschil binnen de eigen zoekboom), 3+-engine meerderheidsstem en een echte 4–6 ply PV-simulatie (materiaaloffer vs. soliditeit, dameruil/eindspel vs. koningsaanval, vrijpion, loperpaar, exacte splitsingszet en tactisch motief).
   - **Zijde-bewuste `Move Story` (`shamataStory.ts` + `ShamataStoryPanel.tsx`):** Toont `Wit`/`Zwart aan zet`, directe `threat_move`-dreiging van de tegenstander, 4–6 ply PV-gevolgen & motiefbadges per kandidaat én objectieve-vs-praktische risico-afweging zonder rauwe Engelse engine-strings in de Nederlandse modus. Alle `SHAMATA_JSON` v2-signalen (`piece_eval`, `tension_cp`, `own_gap`, `volatility_cp`, `tb_hit`, `time_pressure`, `cand.theme`, `root_nodes`, `limit_strength`/`sparring_focus`) worden vertaald rond de ongewijzigde `human_move` van de engine.
   - **Tweetalig Secondanten-Commentaar (`secondantCommentary.ts` + `broadcastAnalysis.ts`):** Voedt zowel de keerpuntsnotities als `Beter was …`-weerleggingen met geverifieerde `motifTagger`-motieven (vork, penning, spies, afleiding, lokzet, achterlijnmat, uitschakelen verdediger, ingesloten stuk, zetdwang) en belicht óók sterke/briljante tactische vondsten van zowel Wit als Zwart (`ply > 6`, max. 3 highlights per partij om de scoresheet rustig te houden en `!`/`!!` geloofwaardig te houden). De volledige dual-pipeline commentaarkwaliteit wordt doorlopend geborgd via een **2-laags deterministisch offline Analyse Stress-Lab** (Tier-1 `<5s` Vitest metamorfische/fuzz/Proza-Linter-gate + Tier-2 deterministische 25-PGN live `shamata.exe`-corpus op `Threads 1` en vaste `go nodes`).

---

## 5. Technische & Kwaliteitsarchitectuur

- **Stack:** Electron + React + TypeScript + Vite (`manualChunks` en lazy-loaded modals voor snelle startup en een schone renderer-bundle), Dockview voor flexibele paneelindeling, lokale SQLite/PGN-indexering en een multi-engine `uciManager.ts`.
- **Modularisatie-doel (`App.tsx`):** De historische concentratie van state en effecten in `src/App.tsx` wordt stapsgewijs ontvlochten naar domeinhooks (analyse/engine, repertoire/DB, sparring/match, broadcast/live, layout/modals), zodat modusswitches en paneel-lifecycles voorspelbaar en testbaar blijven via `transitionStudioMode` en `computeBoardInteractionState`.
- **Harde UX- & Architectuurinvarianten (`v2.3 → v3.0`):**
  1. **Calm Default & `Standaard ↔ Pro`:** Eerste indruk toont alleen de stille hoofdrol (bord + 3 taakgerichte startdoelen, nul jargon-acroniemen in `Basis`-views of hero-koppen); expertpanelen en techniek zitten verliesvrij achter `Standaard ↔ Pro` (`<DisclosureAdvanced>`, `<InfoPopover>`, `<FeatureIntroCard>` in `src/components/ui/`).
  2. **Exclusieve `P1 > P2 > P3` onderbalk:** `EBoardActionBar` > `FirstYourPlanBar` > `FsrsOverrideBar` — nooit gestapeld.
  3. **`computeSpoilerLockState()`:** Nul live `Swindle`-, eval- of LED-spoilers tijdens actieve *Arena*-, *E-Board*- of trainingssessies.
  4. **`1280×720` zero-overflow & `src/App.tsx < 2.000` regels:** State blijft ondergebracht in modulaire domeinhooks (`useTrainingSession`, `useDockviewWorkspace`, `useLiveBroadcast`) en `StudioContext`.
- **Veilige Engine-, Multi-OS & Update-Contracten (`Embedded-First` + `GPLv3 §6`):**
  - Elke release bundelt `shamata` via **`engine-manifest.json`** (SHA-256 + dynamische versie, geen binary-commits meer) met **embedded-first** `.nnue`-resolutie, GPLv3-`LICENSE` + broncodeverwijzing naast de MIT-GUI, volledige UCI-profielsnapshot per partijstart (zero `PersistentUciPlayWorker`-lekkage) en absolute paden voor read-only AppImage/`.app`-bundels.
  - Multi-OS-pad: Windows **SignPath OSS** (NSIS + ZIP, SHA-512), **Linux AppImage/deb (`v2.4`)** en **macOS Apple Silicon `ARM64` + notarization (`v2.5`)** met OS-aware chrome en persistente `v2`-fallback bij `SIGILL`.
- **Verplichte Kwaliteitspoort (`AGENTS.md` §2):**  
  `tsc --noEmit`, `tsc -p tsconfig.electron.json --noEmit`, `tsc -p tsconfig.e2e.json --noEmit`, `npm run build`, `npm test`, `pm_status.ps1` (`0` warnings) en Playwright E2E-regressietests (`test:e2e:unpacked`).

---

## 6. Community, Open-Source Positionering & Gedeelde `v2.3 → v3.0` Noordster

- **Open-Source Authenticiteit (`shamata-community-comms` & `shamata-github-lead`):**  
  Shamata communiceert in het **Engels** (de primaire voertaal voor de app-standaardtaal, GitHub en community) als een eerlijk, door een schaker gebouwd open-source atelierproject (`Inectha/Shamata-GUI`) — geen marketinghype, maar concrete voorbeelden, transparante engine-beperkingen en visuele Light/Dark-vergelijkingen op `r/ComputerChess`, `r/chess`, GitHub Releases en Lichess.
- **Feedback-Loop:** Community-feedback (zoals *"wall of data"*, Help-vindbaarheid, broadcast-clipping of wensen voor openingsboeken/downloadbare PGN's) wordt via `shamata-community-comms` direct getrieerd naar het 26-koppige Shamata Unified Team en vastgelegd in `ROADMAP.md`.
- **Gedeelde Engine × GUI Release- & Signaalmatrix (Herzien na Design Team Grill `2026-12-28`):**

  | Engine (`Shamata-NNUE`) | GUI (`Shamata`) | Kernwaarde & Contract |
  | :--- | :--- | :--- |
  | **`1.0.0` *(reeds gebundeld)*** (`gen13-v2-58m` embedded, `avx2`, `schema_version=2`, `chess960=true`) | **`v2.3.2`** (`P0` — Feature-Freeze) | Engine `1.0.0`-contract (`Capabilities`, embedded-first, `MoveOverhead`-fix, v2-parser + stille play-worker capture), live bugfixes (`tablebase.ts`, `pointercancel`/`rightDrag`, `soundEffects`), Minuut-1 Rust, CI `0xC000001D` hard-fail + SignPath OSS + `README` `1.0.0`-sync → **Trap 1 (`r/ComputerChess`)** |
  | **`1.0.0` *(volledig benut)*** (`piece_eval`, `threat_move`, tiers/themes, `DynamicContempt`, `HumanPacing`) | **`v2.4.0`** (`P1`) | Primitieven (`<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>`, `<BipolarSlider>`), splitsing top-3 monolieten (`ChessBoardPanel < 1.200`), `Standaard ↔ Pro`, `piece_eval` Surplus X-Ray + live `threat_move` + *Best vs. Human*, Mind-Replay, E-Board `v2.4` & `@axe-core/playwright` → **Trap 2 (mainstream)** |
  | **`1.0.0`** | **`v2.4.5`** (`P1/P2` — Platform & Maintenance) | `engine-manifest.json`, **Linux AppImage/deb**, geïsoleerde **Dependabot major upgrades** (`electron` `36→45+`, `dockview-core` `4→8+`) & Windows `125%`/`150%` DPI-scaling gate |
  | **`1.0.0` + `UCI_Chess960`** | **`v2.5.0`** (`P2`) | **Desktop `UCI_Chess960`** (`#0–959`, `X-FEN`, native `K×R` UCI, PGN round-trip; E-Board geblokkeerd tot `v3.0`), **macOS ARM64** + POSIX-updater + `SIGILL`-fallback, E-Board WebSerial & fair-play *Online op hout*, **Museumdruk-Partijkaart PNG**, pionstructuur-groepering & spoilervrije coach-opgave |
  | **`1.x` / multi-OS bundeling** (`AVX-512`/`NEON`, SPSA, CCRL/CEGT) | **`v2.6+ / v3.0`** (`P3`) | 1-klik `repository_dispatch` release-trein, **`Web Bluetooth`-spike & gated Chess960-op-hout (4-velds rokade)**, `Community-Verified` hardware-promotie, multi-OS/arch bundeling, CCRL/Originality-badge, GitHub Pages Hub (*10-sec Proefrit → 60-sec Install*) |

- **3 Synchronisatie-Ankers (Asynchrone cadans, synchrone flagships):** (1) **Contract-First** (`SHAMATA_JSON` `schema_version=2` + golden CI-fixtures), (2) **Single-Owner grenzen** (engine levert snelle TT/NNUE-signalen & native `HumanPacing`; GUI normaliseert `piece_eval` naar positionele surplus, bezit enum-gedreven EN/NL *Move Story* en rematch-geheugen), (3) **Flagship-trein** (`v2.3.2` → `v2.4.0` → `v2.5.0` → `v2.6+/v3.0` via `engine-manifest.json`).
- **Scope-Guard (Bewust Geschrapt):** Geen nieuwe zichtbare knop/badge/feature-kaart op het startscherm, geen 5e GUI-pijler, geen live *Human Telemetry*-zijbalk, geen feedback-popups, geen acroniemen in hero-koppen/release-highlights, geen rauwe Engelse `headline`/`reason`-strings in NL-modus, geen live spoilers (`computeSpoilerLockState()`), geen stateful *Plan-continuïteit* in de UCI-engine, en voor E-Boards: **geen** native C++ addons, Rust BLE sidecars, *"Certified"*-labels, `Square Off`, `DGT Centaur`, `Chessnut Evo/Move`, `ChessUp` of `Certabo`.
- **Kwaliteitspoort (`AGENTS.md` §2):** `tsc --noEmit`, `tsc -p tsconfig.electron.json --noEmit`, `tsc -p tsconfig.e2e.json --noEmit`, `npm run build`, `npm test`, `pm_status.ps1` (`0` waarschuwingen) en Playwright E2E-regressietests (`test:e2e:unpacked`).
