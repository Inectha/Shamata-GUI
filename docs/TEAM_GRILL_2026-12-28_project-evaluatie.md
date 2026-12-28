# Shamata Chess App — Projectbrede `/vergadering` Notulen (`2026-12-28`)

> **Protocol:** 6-fasen Shamata Unified Team Vergaderprotocol (`.agents/skills/vergadering/SKILL.md`)  
> **Scope:** Alle **15 GUI-specialisten** (7 in Fase 2 strategische grill + 8 in Fase 3 verplichte open rondvraag — strict read-only)  
> **Status:** Besloten & geborgd in `ROADMAP.md`, `SHAMATA_CONCEPT.md` en de 4 team-memory's (`pm`, `github`, `comms`, `hunt`).

---

## 1. Projectgezondheidsfoto (Fase 1 Baseline — `2026-12-28`)

- **App-versie:** `v2.3.1` (`Online Games Import`, `Move-by-Move Badges`, `v2.3.0` E-Board fundament, `v2.2` Editorial FAN A4-PDF & `SHDB v3` Style Report, `v2.1` FSRS-6 & `360 Decision Drill`, `v2.0` 4-Pijler werkbank).
- **Gebundelde engine:** **`Shamata NNUE 1.0.0`** (`eval_net=gen13-v2-58m` embedded `14,18 MB`, `simd=avx2`, `schema_version=2`, `chess960=true`; `resources/engines/nets/` leeg; `resources/engines/LICENSE-NNUE.md` aanwezig).
- **Top-9 grootste bronbestanden (naast bewaakt `src/App.tsx` op `1.983 / 2.000` regels):**
  - `src/components/ChessBoardPanel.tsx` (`3.070` r.)
  - `electron/uciManager.ts` (`2.529` r.)
  - `src/components/DownloadHubModal.tsx` (`2.363` r.)
  - `electron/lichessBot.ts` (`2.319` r.)
  - `src/components/LichessBotPanel.tsx` (`2.232` r.)
  - `src/hooks/useSparringAndMatch.ts` (`2.145` r.)
  - `src/core/liveBroadcasts.ts` (`2.137` r.)
  - `electron/main.ts` (`2.126` r.)
  - `src/components/PlaySparPanel.tsx` (`1.893` r.)
  *(Overig: `MoveTreePanel.tsx` `1.822`, `motifTagger.ts` `1.794`, `useLiveBroadcast.ts` `1.775`, `downloadHub.ts` `1.948`.)*
- **Openstaande externe, CI- & QA-gaten:**
  - `README.md` meldt 5× nog **`Shamata NNUE 0.2.1`** (`gen11_c768.nnue`) en toont verouderde `v2.3.0`/`0.2.1`-screenshots; `release.yml` bevat nog `v2.3.0`-defaults; lokaal `release/` bevat stale `2.3.0`-artifacts.
  - Windows-installer is nog **unsigned** (SmartScreen-frictie op minuut 0).
  - `ci.yml:101-104` slikt `0xC000001D` (`STATUS_ILLEGAL_INSTRUCTION`) stil weg met `exit 0`; `ci.yml` en `engine-push-build.yml` missen least-privilege `permissions: contents: read`; `ci.yml` draait geen Electron E2E/visual smoke-check.
  - `hunt-memory.json`: `07-auto-updater` en `10-eboard-simulator-and-hardware` staan op **`L2`**.
  - Dependabot major debt: `electron` `36 → 45+` en `dockview-core` `4 → 8+`.
  - `comms-memory.json`: geen publieke campagne sinds `v1.5.3`.

---

## 2. Fase 2 — Strategische Grill (7 Primaire Specialisten)

| Specialist | 1. Productkoers | 2. Architectuur | 3. Kwaliteit & Schuld | 4. Release & Distributie | 5. Adoptie & Feedback | Kernwaarschuwing |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`shamata-app-pm`** | `MODIFY` | `MODIFY` | `KEEP` | `MODIFY` | `MODIFY` | Feature-factory met onafgemaakte `1.0.0`-kern & `simd=avx2`-risico; max. 4 werkstromen/release + top-9 monoliet-groeiblokkade. |
| **`shamata-design-lead`** | `MODIFY` | `MODIFY` | `KEEP` | `MODIFY` | `KEEP` | Feature-freeze tot `v2.3.2` relaunch; `ChessBoardPanel.tsx` (`3.070` r.) eerst splitsen (`< 1.200` r.) vóór `piece_eval`/`threat_move`. |
| **`shamata-product-designer`** | `MODIFY` | `MODIFY` | `KEEP` | `MODIFY` | `MODIFY` | Minuut-1 overbelasting (`WelcomeModal` jargon); vervang door 3 directe actieknoppen (*Importeer partij*, *Open PGN*, *Speel*). |
| **`shamata-bug-hunter`** | `CUT` | `MODIFY` | `MODIFY` | `MODIFY` | `MODIFY` | `MoveOverhead`-bug + `simd=avx2` + `L2`-gaten (`07`, `10`); maak `test:e2e:unpacked` + updater dry-run + Hardware-Trace Replay verplichte gate. |
| **`shamata-github-lead`** | `MODIFY` | `MODIFY` | `MODIFY` | `MODIFY` | `MODIFY` | Unsigned SmartScreen is grootste conversiekiller; `ci.yml` `0xC000001D` hard-fail + SignPath OSS + `README` `1.0.0`-sync + 4–6 kernbeelden. |
| **`shamata-community-comms`** | `MODIFY` | `KEEP` | `MODIFY` | `MODIFY` | `KEEP` | Stille-bouwval sinds `v1.5.3`; **One-Story launch** (15s GIF, Light+Dark, pure-RL `1.0.0`) + concrete E-Board trace-oproep. |
| **`shamata-ux-researcher`** | `MODIFY` | `MODIFY` | `KEEP` | `MODIFY` | `MODIFY` | SmartScreen + jargon + 15 panelen zonder `Standaard ↔ Pro` kosten gebruikers op minuut 0–2; `Online Games Import` nu ≥3 klikken diep. |

---

## 3. Fase 3 — Oogst uit de Verplichte Open Rondvraag (Alle 8 Overige GUI-Disciplines)

1. **`shamata-chess-domain-expert`:**
   - **Live 50-zetten-bug in `src/core/tablebase.ts`:** `applyFiftyMoveRuleCategory` checkt alleen `|dtz| > 100` en negeert de FEN-`halfmoveClock` (`halfmove + |dtz| > 100` is al `cursed-win`/`blessed-loss`); `buildOfflineTablebaseFallback` (`±400cp`) mag geen harde `TB`-badge tonen bij forten.
   - `piece_eval` krijgt een eindspel-/vrijpion-/matnet-guard (`P=100..Q=900` vertekent bij vrijpion op rij 6/7).
   - `src/core/eloRating.ts` moet extreme `DynamicContempt`/`SparringFocus` scheiden van zuivere Rated Elo.
   - **Ontbrekende poort:** **GM Golden Position Suite (12 stellingen)** (`ply <= 6`, en-passant, onderpromotie, 50-zet-TB, fort, `+M1/-M1`, vrijpion, 4× geneste PGN).
2. **`shamata-data-viz`:**
   - `v2.3.1` (*Move-by-Move Badges*) is nog niet L3-geaudit over alle 8 thema's; `EvalGraphPanel`, `ShamataStudioPanel`, `PlayerRatingModal`, `EngineMatchPanel` en `pdfStudioDossiers` dupliceren eval/WDL-schalen, `+M1`-guards en inline SVG-hexes.
   - **Ontbrekende poort:** **Dataviz Edge-Case Gate** (`+M1`/`0.00` `tabular-nums`, `idx=0`/`N-1` tooltip-clipping, `120+`-zetten curves, `3`-engine overflow op `1280×720`, WDL `100.0%`-som, Light-SVG contrast).
   - Kans: maak **ObjWDL vs. HumanWDL (`Practical Trap`)** hét visuele visitekaartje van de campagne.
3. **`shamata-visual-designer`:**
   - Merk-/showcase-drift: `README.md` gebruikt nog *"Shamata Chess Studio"* en `NNUE 0.2.1` (`gen11_c768.nnue`) screenshots; er mist een herhaalbare Playwright-showcase pipeline (`Dark` + `Warm Parchment`, A4-PDF, E-Board, `NNUE 1.0.0`).
   - 6 bordlagen (`piece_eval` `z-[6]`, Penning `z-[8]`, Threat/Refutation `z-10`, E-Board `z-[18]`) vereisen een golden-screenshot regressiepoort over organische bordmaterialen (`wood`/`marble`/`slate`).
4. **`shamata-design-systems`:**
   - `--sh-primary-bg/hover/border` gebruiken nog hardcoded amber-`rgba`'s i.p.v. `color-mix(in srgb, var(--shamata-accent) ...)` met `(0,3,1)` custom-accent specificity.
   - `themeParityAndReliefs.test.ts` scant maar 5 componenten (`src/lightTheme.css` telt nog `504` `!important`-regels); een repo-brede Vitest raw-hex/`/opacity`-gate over alle `src/components/*.tsx` ontbreekt.
   - Bouw `<ModalShell>`, `<Input>` en `<Select>` **vóór** de monoliet-splitsing tegen CSS-duplicatie.
5. **`shamata-interaction-motion`:**
   - Drag-jank in `ChessBoardPanel.tsx`: elke `pointermove` triggert `setDragging({x,y})` en her-rendert alle 64 velden + SVG-overlays; isoleer een ref/`transform` drag-laag.
   - **Live pointer-bugs:** `pointercancel` (`L719`) hangt aan `handlePointerUp` (kan bij touch-/vensterinterruptie ongewild een zet spelen); `rightDrag` (`L732`) mist `flipped` in zijn dependency-array.
   - **`soundEffects.ts`:** cachet een eenmaal gefaalde `decodingPromises` permanent zonder retry.
6. **`shamata-ux-writer`:**
   - Verouderde hardcoded copy: `WelcomeModal.tsx` meldt nog `0.2.1` + jargon (`FSRS-6`, `SHDB v3`, `ObjWDL`, `SPRT`), `chaptersCore.ts` noemt nog `gen11_c768.nnue`, `package.json` draagt nog `Shamata Chess Studio`.
   - Inline `isNl ?`-wildgroei buiten `i18n.ts` lekt EN ARIA-labels en Dunglish; geruststellende SmartScreen-microcopy ontbreekt in de onboarding-/downloadcopy.
7. **`shamata-accessibility`:**
   - Hoofdbord (`ChessBoardPanel.tsx`) is nog niet toetsenbord-speelbaar (WCAG 2.1.1 A) en mist algemene `aria-live` zet-/schaakmeldingen (nu enkel in `EBoardLiveAnnouncer`).
   - Globale 8-thema `:focus-visible`-ring (`.dv-groupview { overflow: hidden }`), gedeelde `<Dialog>` focus-trap/focus-restore, Windows `forced-colors` ondersteuning voor custom checkboxes, en `@axe-core/playwright` in CI ontbreken.
8. **`shamata-design-qa`:**
   - Nul Electron E2E/visual QA in `ci.yml` (`test:e2e:smoke`, `09-visual-themes-and-contrast`, `auditLayoutOverflow()`).
   - Stille `exit 0`-bypass op `0xC000001D` in `ci.yml:101-104`.
   - Geen Windows `125%`/`150%` DPI-scaling gate op `1280×720` en geen verplichte `test:e2e:unpacked` op de gebouwde `Shamata.exe`.

---

## 4. Fase 4 — Concept-Toets, Conflictbeslechting & Nieuwe Release-Cadans

### Concept-Toets
- De kernpropositie (*"See the best move — and the human move"*) en de technische kwaliteit (`L3`-basis, offline-first, schone E-Board 3-tier eerlijkheid) staan als een huis. De grootste breuk met `SHAMATA_CONCEPT.md` (*Zero Wall of Data* + *Minuut-1 Rust*) zit in **onafgewerkte stapeling**: enorme feature-diepte zonder recente publieke feedbackronde, te zware `WelcomeModal`, en 9 onbewaakte monolieten.

### 4 Conflicten & Besluiten
1. **Monoliet-splitsing vs. directe feature-snelheid:** *Geen big-bang refactor.* Bevries groei van de top-9 monolieten in `v2.3.2` (alleen live bugfixes + `1.0.0`-contract), land eerst gedeelde primitieven (`<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>`, `<BipolarSlider>`, centrale eval/WDL-formatter), en splits in `v2.4.0` gericht **`ChessBoardPanel.tsx` (`< 1.200` r.)**, **`uciManager.ts`** en **`useSparringAndMatch.ts`**.
2. **Direct lanceren vs. wachten op `Standaard ↔ Pro`:** *2-traps lancering.*
   - **Trap 1 (direct na `v2.3.2` + SignPath OSS):** eerlijke *One-Story* release op `r/ComputerChess` (15s GIF *best vs. human*, Light+Dark screenshots, pure-RL `Shamata NNUE 1.0.0`, concrete E-Board hardware trace-oproep).
   - **Trap 2 (ná `v2.4.0` `Standaard ↔ Pro` + `1.0.0` visuals):** mainstream-golf (`r/chess`, `Show HN`, `AlternativeTo`, YouTube 60s demo).
3. **`v2.4.0` overbelading (8 werkstromen):** *Knip op in max. 4 werkstromen/release.* Trek **Linux AppImage/deb + Electron `36 → 45+` / `dockview-core` `4 → 8+` + `engine-manifest.json`** los in een eigen platform-/maintenance-release **`v2.4.5`**; schuif **Museumdruk-Partijkaart PNG** naar **`v2.5.0`**.
4. **CI `0xC000001D` masking vs. groene pipelines:** *Maak `0xC000001D` hard-fail* in `ci.yml` (eis `x86-64-v2` of bewezen runtime-dispatch), voeg least-privilege `permissions` toe, en draai `test:e2e:smoke` + `09-visual-themes-and-contrast` op CI/release-gates.

---

## 5. Fase 5 — Formele Besluitenmatrix & Scope-Guard

| Besluit | Oordeel | Eigenaar | Doelversie | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **Feature-freeze + Slanke `v2.3.2` ("Engine 1.0.0, Minuut-1 Rust & Trust")** | **MODIFY** | `shamata-app-pm` + `shamata-design-lead` | **`v2.3.2`** | Max. 4 werkstromen; `pm_status.ps1` `0` warnings; `07-auto-updater` `L3` |
| **Live bugfixes (`MoveOverhead`, `tablebase.ts` halfmove, `pointercancel`/`rightDrag`, `soundEffects` retry)** | **KEEP** | `shamata-bug-hunter` + `shamata-chess-domain-expert` + `shamata-interaction-motion` | **`v2.3.2`** | Vitest regressietests + Playwright `pointercancel` test |
| **CI Hardening (`0xC000001D` hard-fail, `permissions`, E2E smoke, repo-brede zero-hex gate)** | **KEEP** | `shamata-github-lead` + `shamata-design-qa` + `shamata-design-systems` | **`v2.3.2`** | Groene `ci.yml` + `0` raw hexes in `src/components/*.tsx` |
| **SignPath OSS + `README` `1.0.0` sync + Trap 1 `r/ComputerChess` relaunch** | **KEEP** | `shamata-github-lead` + `shamata-community-comms` | **`v2.3.2`** | Signed installer (of expliciete SmartScreen-copy) + 15s GIF |
| **Primitieven (`<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>`, `<BipolarSlider>`) & splitsing top-3 monolieten** | **MODIFY** | `shamata-design-systems` + `shamata-interaction-motion` | **`v2.4.0`** | `ChessBoardPanel.tsx < 1.200` r. + GM Golden Suite (12) + Dataviz Gate |
| **`Standaard ↔ Pro`, `1.0.0` visuals (`piece_eval`, `threat_move`, Mind-Replay), E-Board `v2.4` & Trap 2 mainstream** | **MODIFY** | `shamata-product-designer` + `shamata-data-viz` + `shamata-accessibility` | **`v2.4.0`** | `@axe-core/playwright` + Sparring Spoiler-Leak E2E + `10-eboard` `L3` |
| **Geïsoleerde Platform- & Maintenance-Release (`engine-manifest.json`, Linux AppImage/deb, Electron/Dockview major)** | **MODIFY** | `shamata-app-pm` + `shamata-github-lead` | **`v2.4.5`** | `dist:win` + `test:e2e:unpacked` + Windows `125%`/`150%` DPI gate |
| **Desktop `UCI_Chess960`, macOS ARM64, E-Board WebSerial & Museumdruk-PNG** | **MODIFY** | `shamata-chess-domain-expert` + `shamata-visual-designer` | **`v2.5.0`** | `chess960` `K×R` + PGN round-trip + Trademark Guard `0` hits |
| **Release-trein, Web Bluetooth, Gated Chess960 op Hout & Pro-uitbreidingen** | **KEEP (P3)** | Unified Team | **`v2.6+ / v3.0`** | 4-velds rokade-gate + trace-promotie |

**Harde Scope-Guard (`CUT`):** Max. **4 werkstromen per release**; **0** nieuwe features vóór `v2.3.2` relaunch; **0** big-bang refactors; **0** stille `0xC000001D` bypass in CI; **0** nieuwe startschermknoppen; **0** trademark-termen (`X-FEN` / `Chess960 FEN` / `FIDE960` gebruiken); **0** `git push` / `git tag` zonder expliciet gebruikersakkoord.
