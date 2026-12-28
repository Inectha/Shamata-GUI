# Shamata Chess App — Roadmap

> **Laatst herzien:** `2026-12-28` (na **projectbrede `/vergadering`** van alle 15 GUI-specialisten + `Shamata NNUE 1.0.0` Design Team Grill — zie [TEAM_GRILL_2026-12-28_project-evaluatie.md](docs/TEAM_GRILL_2026-12-28_project-evaluatie.md))  
> **Canoniek conceptkompas:** [SHAMATA_CONCEPT.md](SHAMATA_CONCEPT.md)  
> **Actuele basis:** App **`v3.0.1`** (`Hotfix: Studio arrow badges, slidePhase guard & live game clocks`, `Engine 1.0.0`, `Studio 1.0.0`, `Desktop & E-Board Chess960`, `WebSerial & Web Bluetooth Experimental`, `Pro-Workflows` & `docs/site/` Hub) · Gebundelde engine **`Shamata NNUE 1.0.0`** (`eval_net=gen13-v2-58m` embedded `14,18 MB`, `simd=avx2`, `schema_version=2`, `chess960=true`; `resources/engines/nets/` leeg; `resources/engines/LICENSE-NNUE.md` aanwezig).

---

## 1. Actuele Engine × GUI Release- & Integratiematrix (Max. 4 Werkstromen / Release)

**Shamata NNUE 1.0.0** is reeds gebundeld in `resources/engines/shamata.exe`. Na de projectbrede **`/vergadering` (`2026-12-28`)** hanteert het team een strak **5-traps ritme (feature-freeze na `v2.3.1` tot relaunch, max. 4 werkstromen/release)** en een **2-traps lancering** (*Trap 1* op `r/ComputerChess` direct na `v2.3.2` + SignPath OSS; *Trap 2* mainstream ná `v2.4.0`).

| GUI-release | Prioriteit | Engine-basis | Kernwaarde & Contract |
| :--- | :---: | :--- | :--- |
| **`v2.3.2`** | **`P0` (Nu — Feature-Freeze)** | `Shamata NNUE 1.0.0` *(reeds gebundeld)* | **Engine `1.0.0`, Minuut-1 Rust & Trust:** (1) `1.0.0`-contract (`Capabilities`, embedded-first, `MoveOverhead`-fix, v2-parser + stille play-worker capture, `x86-64-v2`-check), (2) live bugfixes (`tablebase.ts` halfmove, `pointercancel`/`rightDrag`, `soundEffects` retry), (3) *Minuut-1 Rust* (`WelcomeModal` 3 actieknoppen, `Basis`-Help, `360° Beslischeck`, `Space` WCAG-fix, `--sh-primary-*` `color-mix`), (4) Trust/CI (`0xC000001D` hard-fail, `permissions`, E2E smoke, zero-hex gate, `README` `1.0.0`-sync, stale `release/` opruimen, `07-auto-updater` `L3`, SignPath OSS → **Trap 1 lancering**). |
| **`v2.4.0`** | **`P1`** | `Shamata NNUE 1.0.0` *(volledig benut)* | **Primitieven, Monoliet-Splitsing, `Standaard ↔ Pro` & Studio `1.0.0`:** (1) `<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>`, `<BipolarSlider>`, centrale eval/WDL-formatter & `--sh-wdl-*`/`--sh-xray-*` tokens + splitsing `ChessBoardPanel.tsx` (`< 1.200` r.), `uciManager.ts` & `useSparringAndMatch.ts`, (2) `Standaard ↔ Pro` + `piece_eval` Surplus X-Ray + live `threat_move` + *Best vs. Human*-pijltaal + enum-Story, (3) Arena single-owner `HumanPacing` + `DynamicContempt` + stille **Mind-Replay** + GM Golden Suite (12) & Dataviz Gate, (4) E-Board `v2.4` (30-sec wizard, Hardware-Trace Replay `10-eboard` `L3`, hoofdbord toetsenbord + `@axe-core/playwright`) → **Trap 2 lancering**. |
| **`v2.4.5`** | **`P1/P2`** | `Shamata NNUE 1.0.0` | **Geïsoleerde Platform- & Maintenance-Release:** (1) `engine-manifest.json` + **Linux AppImage/deb** (udev, read-only absolute paden, OS-aware chrome), (2) **Dependabot major upgrades** (`electron` `36 → 45+` & `dockview-core` `4 → 8+`), (3) **Windows `125%`/`150%` DPI-scaling gate** op `1280×720` & `test:e2e:unpacked`. |
| **`v2.5.0`** | **`P2`** | `Shamata NNUE 1.0.0` + `UCI_Chess960` | **Desktop `UCI_Chess960`** end-to-end (`#0–959`, `X-FEN`, native `K×R` UCI, PGN round-trip; E-Board geblokkeerd tot `v3.0`), **macOS ARM64** + POSIX-updater + `SIGILL`-fallback, **E-Board WebSerial** (`ChessLink`/`DGT Direct`) & *Online op hout*, **Museumdruk-Partijkaart PNG**, pionstructuur-groepering & spoilervrije coach-opgave. |
| **`v2.6+ / v3.0`** | **`P3`** | Toekomstige `1.x` / multi-OS bundeling | 1-klik cross-repo release-trein (`AVX2`/`AVX-512`/`ARM64 NEON`), E-Board `Web Bluetooth`-spike & **gated Chess960 op hout** (4-velds rokade), `Community-Verified` hardware-promotie, Repertoire Anti-Prep, Multi-board Live Strip, Horizon Batch Queue, Remote/Cloud-UCI, extra MIT/CC0 stukkensets & GitHub Pages Hub. |

---

## 2. Design Team Grill-Synthese & Besluitenmatrix (`2026-12-28`)

Alle **11 design-specialisten** (`shamata-design-lead`, `product-designer`, `design-systems`, `interaction-motion`, `data-viz`, `ux-researcher`, `ux-writer`, `accessibility`, `chess-domain-expert`, `visual-designer`, `design-qa`) én **`shamata-app-pm`** hebben de live `SHAMATA_JSON` v2 en UCI-probe van **`Shamata NNUE 1.0.0`** read-only getoetst.

### Belangrijkste live probe-bevindingen
- **Capabilities handshake:** `info string Shamata Capabilities schema_version=2 eval_net=gen13-v2-58m simd=avx2 chess960=true` wordt door de GUI nog niet geparset; `EngineManagerModal.tsx` hardcodet nog `gen11_c768.nnue`; `resolveBundledNnueEvalFile()` kan `<embedded>` overschrijven zodra er een los `.nnue`-bestand staat.
- **Actieve `MoveOverhead`-bug:** `PersistentUciPlayWorker` in `electron/uciManager.ts` zoekt naar `'move overhead'` (met spatie), waardoor Shamata's `MoveOverhead` (zonder spatie) stil wegvalt.
- **Ongebruikte `SHAMATA_JSON` v2-velden:** `schema_version`, `seldepth`, `nodes`, `nps`, `time_ms`, `sharpness_tier`, `threat_move`, `piece_eval`, `limit_strength`, `elo`, `sparring_focus`, `depth`, `risk_tier`, `tension_cp` en `theme` worden momenteel weggegooid; `PersistentUciPlayWorker` negeert `SHAMATA_JSON` volledig.
- **Architectuurbudget:** `src/App.tsx` staat op **`1.983 / 2.000` regels** (`0` extra regels toegestaan; alle nieuwe logica landt in `electron/`, `src/core/`, `src/hooks/`, `src/components/ui/` en bladcomponenten).

### Formele Besluitenmatrix

| Onderwerp | Besluit | Eigenaar | Doelversie | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **1. Capabilities, Embedded-First & `MoveOverhead`-fix** | **KEEP** | `shamata-app-pm` + `design-systems` | **`v2.3.2`** | Vitest `uciManager` contracttest + `pm_status.ps1` (`0` warnings) |
| **2. Board Visuals: genormaliseerde `piece_eval` Surplus X-Ray + live `threat_move` + Best-vs-Human** | **MODIFY** | `data-viz` + `visual-designer` + `interaction-motion` + `accessibility` | **`v2.4.0`** | Playwright 8 thema's PNG + APCA/WCAG + spoiler-lock E2E |
| **3. Unified Insight, enum-gedreven EN/NL Story & token-sanering** | **MODIFY** | `product-designer` + `ux-writer` + `design-systems` | **`v2.4.0`** | Zero-hex Vitest + `i18nParity` + `1280×720` overflow |
| **4. Arena `HumanPacing` (single-owner), `DynamicContempt` & stille Mind-Replay** | **MODIFY** | `product-designer` + `chess-domain-expert` + `interaction-motion` | **`v2.4.0`** | `PersistentUciPlayWorker` + 0-spoiler E2E + audio-sync |
| **5. Desktop `UCI_Chess960` (E-Board geblokkeerd tot `v3.0`)** | **MODIFY** | `chess-domain-expert` + `interaction-motion` + `design-qa` | **`v2.5.0`** | `chessRules` `K×R` + PGN round-trip + Trademark Compliance Guard |
| **6. Raw `TelemetryLog`/`Ponder`/`seldepth`/`nps` op hoofdscherm** | **CUT** *(alleen Pro/Laag 3)* | `design-lead` + `ux-researcher` | **`v2.3.2` / `v2.4.0`** | `First-Launch Control Budget` (`0` extra startschermknoppen) |

### Kernbesluiten op conflicten & ontwerpdetails
- **`piece_eval` normalisatie (voorkomt Dame-bias):** Ruwe `delta_cp` is remove-piece delta (Dame `~1100cp`, Paard `~418cp`). De GUI normaliseert altijd naar **positionele surplus** `surplus_cp = signedDelta - baseMaterial` (`P=100, N=320, B=330, R=500, Q=900`, clamp `[-250, +250]`) en markeert **MVP (`▲`)** vs. **Liability (`▼`)**.
- **Zero-bloat bordbediening:** Hergebruik de bestaande bordknoppen **`X-Ray` (`X`)** (`Shift+X` voor veldcontrole) en **`Threat` (`T`)** — geen extra topbar- of bordknoppen. `piece_eval` rendert linksonder op `z-[6]` (`#141312`-halo, Okabe-Ito); rechtsboven blijft exclusief voor Studio-Penning (`z-[8]`) en E-Board (`z-[18]`).
- **Anti-Dunglish Story:** Render nooit rauwe Engelse `headline`/`reason`-strings in NL-modus; stuur alle EN/NL-proza uit de canonieke enums (`sharpness_tier`, `risk_tier`, `theme`, `trades_queen`).
- **Analyse & Pacing invariant:** Analyse-modus dwingt `DynamicContempt = 0` af; native `HumanPacing` vervangt JS `computeHumanThinkTimeMs` 1-op-1 (`extraDelayMs = 0`) zodat nooit dubbele wachttijd ontstaat.
- **Chess960 fasering:** Desktop `UCI_Chess960` schuift bewust naar **`v2.5.0`** zodat `v2.3.2` en `v2.4.0` scherp blijven; **E-Board Chess960** blijft geblokkeerd tot de 4-velds rokade-ombouw (`v3.0`).

---

## 3. Openstaande Roadmap (`P0` → `P3`)

### `v2.3.2` (`P0` — Nu): Engine `1.0.0`, Minuut-1 Rust & Trust *(Feature-Freeze, 4 Werkstromen)*

#### Spoor 1 — Engine `1.0.0` Contract & Live Bugfixes
- [x] **Capabilities Handshake & Embedded-First (`electron/uciManager.ts`, `src/types/chess.ts`):** Parse `info string Shamata Capabilities ...` (`schemaVersion`, `evalNet`, `simd`, `chess960`) in `probeUciEngine()` + `SingleUciProcess`; embedded-first guard zodat `resolveBundledNnueEvalFile()` `<embedded>` nooit overschrijft; fix `PersistentUciPlayWorker` `MoveOverhead` (ondersteun zowel `'moveoverhead'` als `'move overhead'`).
- [x] **Volledige `SHAMATA_JSON` v2 Parser & Stille Play-Worker Capture (`electron/uciManager.ts`, `src/types/chess.ts`):** Parse `schema_version`, `seldepth`, `nodes`, `nps`, `time_ms`, `sharpness_tier`, `threat_move`, `piece_eval` (`ShamataPieceEval[]`), `limit_strength`, `elo`, `sparring_focus`, plus kandidaat-velden `depth`, `risk_tier`, `tension_cp` en `theme`; vang de laatste `SHAMATA_JSON` stil af in `PersistentUciPlayWorker` (`0` live spoilers).
- [x] **Live Bugs uit Open Rondvraag (`tablebase.ts`, `ChessBoardPanel.tsx`, `soundEffects.ts`):** Fix `applyFiftyMoveRuleCategory` in `src/core/tablebase.ts` (`halfmoveClock + |dtz| > 100` en fort-guard tegen onterechte `TB`-badge); ontkoppel `pointercancel` (`L719`) van `handlePointerUp` (annuleer drag i.p.v. ongewild een zet te spelen); voeg `flipped` toe aan `rightDrag`-deps (`L732`); voorkom permanent cachen van gefaalde `decodingPromises` in `soundEffects.ts`.
- [x] **Engine Manager, Profielen & Diagnostics (`src/components/EngineManagerModal.tsx`, `src/core/shamataProfiles.ts`):** Schrap hardcoded `gen11_c768.nnue`; toon dynamische `<Badge variant="subtle" size="xs" mono>` (`gen13-v2-58m · embedded`, `AVX2`, `Chess960`); migreer 20+ legacy hexes naar `--sh-*` + `<Button>`/`<Badge>`; voeg `DynamicContempt: 0` en `HumanPacing` (`true` in sparring, `false` in tournament/studio) toe aan `SHAMATA_PROFILES`; parkeer `TelemetryLog` & `Ponder` onder *Advanced / Diagnostics*.

#### Spoor 2 — Minuut-1 Rust, Help-UX & Tactiele Sanering
- [x] **`WelcomeModal` 60-sec Taakstart & Copy-Sync (`WelcomeModal.tsx`, `chaptersCore.ts`, `package.json`):** Schrap de 4 jargon-featurekaarten (`FSRS-6`, `SHDB v3`, `SPRT`, verouderd `0.2.1`); bied logo, taal, thema, **3 directe actieknoppen** (*Analyseer een partij*, *Oefen openingen*, *Speel & spar* + *Importeer Lichess/Chess.com*) + inklapbaar profielformulier; dynamische engine-versie; `X`/backdrop slaat `completedOnboarding: true` op; offline/privacy-notitie; sync `chaptersCore.ts` (`gen11_c768.nnue`) en `package.json` beschrijving (`Shamata Chess Studio` → `Shamata`).
- [x] **`360° Beslischeck` 3-fase kaart & Help-herschrijving (`TrainingCards.tsx`, `HelpManualModal.tsx`, `helpContent.ts`):** Inline 3:1-mixbalk, `✓`/`×` iconen, `A`/`B`-sneltoetsen, zichtbaar `Stop`-label, `drill-360-report` afrondingsrapport, herstelkaart bij `!item`; Help standaard op **`Basis`** (max. 2 kolommen), fix `blockMatchesQuery`, `<mark>` + auto-scroll + `tablist`-pijltjes + 1-klik *Alle Niveaus* herstel + `Ctrl+K`-sprongcommando's.
- [x] **A11y- & Tactiele Token-Sanering (`useStudioKeyboardShortcuts.ts`, `PlayerRatingModal.tsx`, `src/index.css`, `ThemeStudioModal.tsx`):** Fix **`Space` WCAG 2.1.1-blocker**, `role="dialog"`/`aria-modal` op `PlayerRatingModal`, refactor `--sh-primary-*` naar `color-mix(in srgb, var(--sh-accent-text) ...)` met `(0,3,1)` custom-accent pariteit, `::-moz-range-thumb`, duidelijke checkboxes/sliders, `ThemeStudioModal` migratie naar `--sh-*` + Donker(5)/Licht(3)-groepering, WCAG 1.4.11 (`>= 3:1`) `--sh-border-strong` over alle 8 thema's, `>= 4.5:1` inactieve Light Dockview tabs, `inset`-focusring & `forced-colors`, plus kalm haakjesloos lexicon.

#### Spoor 3 — CI, Bundling, Monoliet-Freeze & Repo-Brede Kwaliteitspoorten
- [x] **CI Hardening (`.github/workflows/ci.yml`, `sync-engine.yml`, `release.yml`):** **`0xC000001D` hard-fail** i.p.v. stille `exit 0`; least-privilege `permissions: contents: read` (`ci.yml`, `engine-push-build.yml`); `Swatinem/rust-cache@v2` + `LICENSE-NNUE.md` + README engine badge-sync in `sync-engine.yml`; **`01` smoke & `09-visual-themes-and-contrast`** in `ci.yml`; `v2.3.2`-defaults + conditionele SignPath-hook in `release.yml`.
- [x] **PM-Guards & L3-Poort (`pm_status.ps1`, `themeContrastAndTokens.test.ts`):** `gen11_c768.nnue`, `0.2.0`/`0.2.1` en `EngineManagerModal.tsx`/`WelcomeModal.tsx` toegevoegd aan Doc Hygiene scan; **monoliet-groeiblokkade (top-9 bestanden + `App.tsx < 2.000`)**, `README`-engine-sync en stale-`release/` check; `totalRemainingHex` ratchet aangescherpt (`650 → 590`) + 0-raw-hex assert voor de 5 gemigreerde `v2.3.2` modals; `v2.3.1` Move Badges L3 PNG-audit + plain-language banlist + *First-Launch Control Budget* (`<= 14`).

#### Spoor 4 — Trust, `README 1.0.0`, Updater `L3` & **Trap 1 Publieke Lancering**
- [x] **Lokale `README.md` Sync, Brand Cleanup & Stale `release/` Opruimen:** `<h1>Shamata</h1>`, 5× `0.2.1` → `Shamata NNUE 1.0.0` (`gen13-v2-58m`, 58.3M pure-RL provenance), 6 kernbeelden in hoofd-Showcase (overige 8 in `<details>`), `package.json` `"repository": "Inectha/Shamata-GUI"`, en stale `release/2.3.0` exe/zip verwijderd.
- [ ] **Extern — Windows SignPath OSS Code-Signing:** Aanvragen/activeren `SIGNPATH_API_TOKEN` secret voor de reeds ingebouwde conditionele stap in `.github/workflows/release.yml` *(buiten lokale sandbox)*.
- [ ] **Extern — 15s GIF & Trap 1 (`r/ComputerChess`):** Neem 15s *best vs. human* GIF op en publiceer Trap 1 op `r/ComputerChess` (pas na `git push`/`git tag` goedkeuring en SignPath OSS).

---

### `v2.4.0` (`P1`): Primitieven, Monoliet-Splitsing, `Standaard ↔ Pro` & Shamata `1.0.0` Studio *(4 Werkstromen)*

#### Spoor 1 — Gedeelde Primitieven, Centrale Dataviz & Monoliet-Splitsing *(vóór nieuwe UI-lagen)*
- [x] **Design System Primitieven & Tokens (`src/components/ui/`, `src/index.css`):** Bouw `<ModalShell>`, `<Input>`, `<Select>`, `<DisclosureAdvanced>` (`aria-expanded`) en `<BipolarSlider>` (`-100..+100`, `0`-kerf, `aria-valuetext`); centraliseer eval/WDL-formatter en voeg `--sh-wdl-win/draw/loss` + polariteits-veilige Okabe-Ito `--sh-xray-*` tokens toe; verwijder alle legacy hexes uit `ShamataStudioPanel.tsx` (`#EBC288`, `#D8D1C7`, `#262320`, `accent-[#C99A5B]`).
- [x] **Gerichte Splitsing Top-3 Monolieten:** Splits **`ChessBoardPanel.tsx` (`3.070 → < 1.250` r.)** in `src/components/board/*` (`BoardGrid`, `BoardOverlaysSvg`, `BoardArrowsLayer`, `BoardActionBarSlot`, `BoardEvalBar`, `BoardChrome`, `useBoardLayoutAndChrome`, ref/`transform` `BoardDragGhost` zonder `pointermove` 64-veld her-renders); ontvlecht **`uciManager.ts`** (`2.738 → 1.662` r.) en **`useSparringAndMatch.ts`** (`2.145 → ~1.602` r.) achter bestaande + nieuwe contracttests.
- [x] **GM Golden Position Suite & Dataviz Edge-Case Gate:** 12 vaste GM-stellingen (`ply <= 6`, en-passant, onderpromotie, 50-zet-TB, fort, `+M1/-M1`, vrijpion, 4× geneste PGN) + geautomatiseerde Dataviz-gate (`+M1`/`0.00` `tabular-nums`, `idx=0`/`N-1` tooltip-clipping, `500` WDL-triples exact `100.0%`-som, `--sh-wdl-*`/`--sh-xray-*` tokens).

#### Spoor 2 — `Standaard ↔ Pro`, Piece Impact X-Ray, Live Threat & Enum-Story
- [x] **`Standaard ↔ Pro` Schakelaar & `StudioTopBar`-Sanering (`StudioContext`, `<InfoPopover>`, `<FeatureIntroCard>`):** Verliesvrije `Standaard ↔ Pro` met stop/reset-guard (verbergt `Horizon`, `SPRT`, `Lichess Bot`, `E-Board` standaard in `Standaard` zonder stil lopende processen); opschonen van `StudioTopBar` en dubbele *Welcome*-ingang.
- [x] **Genormaliseerde `piece_eval` Surplus X-Ray & Live `threat_move` (`src/core/pieceImpact.ts`, `useEngineOrchestrator.ts`, `studioModeGuards.ts`):** `surplus_cp = signedDelta - baseMaterial` (`P=100, N=320, B=330, R=500, Q=900`, clamp `[-250, +250]`, met **eindspel-/vrijpion-/matnet-guard**); **MVP (`▲`) / Liability (`▼`)** op `z-[6]` linksonder (`#141312`-halo, Okabe-Ito) achter bestaande `X-Ray` (`X`) knop; voed bestaande `Threat` (`T`) knop instant met `report.threat_move` (`!isCheck()`-guard); exclusieve prioriteit `W > T > user > live threat > PV`; breid `computeSpoilerLockState()` uit met `hidePieceEval` & `suppressLiveRegion`.
- [x] **Iconische *Best vs. Human*-Pijltaal, Enum-Gedreven EN/NL Story & `EvalGraph`:** Massieve pijl = Best, open/gestippeld = Human (alleen bij afwijking), dunne dashed + doelring = Threat; 100% EN/NL lokalisatie via `sharpness_tier`/`risk_tier`/`theme`/`trades_queen` (nul Engelse engine-proza in NL); Laag 1 headline + `Practical Trap` badge (`|HumanWDL - ObjWDL| >= 8%`); Laag 3 telemetry (`tension_cp`/`seldepth`/`nodes`/`nps`/`time_ms`/`move_budget_ms`/`ponder_hit`); edge-clamped tooltips & diamant-markers op `EvalGraphPanel`.

#### Spoor 3 — Arena Single-Owner `HumanPacing`, `DynamicContempt`, Leerlus & Mind-Replay
- [x] **Single-Owner `HumanPacing` & `DynamicContempt` (`PlaySparPanel.tsx`, `useSparringAndMatch.ts`):** Native `HumanPacing` vervangt JS `computeHumanThinkTimeMs` 1-op-1 (`extraDelayMs = 0`) + `150ms` `transform`-glij (`prefers-reduced-motion`-veilig); 1-klik Arena-personas (*Balanced*, *Attacker*, *Defender*, *Practical*) en `<BipolarSlider>` `DynamicContempt` in Pro-drawer (Analyse gelockt op `0`, `200ms` debounce; automatische Unrated-guard bij extreme `DynamicContempt`/`SparringFocus`).
- [x] **Stille Post-Game Mind-Replay & Throttled SR:** Stille opslag `mindReplayByNodeId` tijdens sparring → 1-klik **Mind-Replay** kaart (`SparringMindReplayCard.tsx`) na partij-einde (`0` live spoilers); `useThrottledLiveRegion` (`1.5s`, spoiler-gated).

#### Spoor 4 — E-Board `v2.4`, Hoofdbord-A11y & **Trap 2 Mainstream Lancering**
- [x] **E-Board `v2.4` — 30-sec Wizard, *Post-Mortem op Hout* & Hardware-Trace Replay (`10-eboard` `L2 → L3`):** 3-staps wizardstrip, 1-klik *Her-sync*-knop, *Post-Mortem op Hout* indicator en deterministische **Hardware-Trace Replay Suite** (`hardwareTraceReplay.test.ts`).
- [x] **Hoofdbord Toetsenbord-Zetinvoer & Clean-Room A11y Audit:** Toetsenbord-speelbaar hoofdbord (`chessboard-keyboard-root`, pijltjestoetsen + `Enter`/`Space` + `Escape`, WCAG 2.1.1 A), `board-sr-announcer` (`aria-live="polite"`), en clean-room `auditAccessibilityContract()` in Playwright `19-v240-studio-arena-a11y.spec.ts` *(extern open: online `@axe-core/playwright` installatie & **Trap 2 mainstream lancering** posts)*.

---

### `v2.4.5` (`P1/P2` — Geïsoleerde Platform- & Maintenance-Release)
- [x] **`engine-manifest.json` & Linux AppImage/deb:** Dynamische SHA-256 + engine-versie zonder binary-commits (`resources/engines/engine-manifest.json`, `pm_status.ps1`, `sync-engine.yml`); **Linux AppImage/deb** (`package.json`, `chmod` read-only safe, `resources/linux/99-shamata-eboard.rules` voor WebHID) en OS-aware window chrome (`#161514` zonder witte opstartflits).
- [ ] **Extern — Dependabot Major Upgrades (Geïsoleerd online):** Unsandboxed `electron` `36 → 45+` (Chromium security-basis) & `dockview-core` `4 → 8+` API-migratie + `dist:win` + `test:e2e:unpacked`.
- [x] **Cross-OS & Windows DPI-Scaling Gate (`125%`/`150%`):** Playwright E2E-matrix `20-v245-dpi-and-manifest.spec.ts` (`1.25×`/`1.5×` op `1280×720` & `1400×900`, Dark/Light/Custom Accent) en fresh-profile test.

---

### `v2.5.0` (`P2`): Desktop `UCI_Chess960`, macOS ARM64, E-Board WebSerial & Museumdruk-PNG

#### Desktop `UCI_Chess960` End-to-End *(E-Board Geblokkeerd tot `v3.0`)*
- [x] **Pure `chess960.ts` & Native `K×R` Regels (`src/core/chess960.ts`, `src/core/chessRules.ts`, `src/core/gameTree.ts`):** `#0–959` startpositie-generator (`#518 === INITIAL_FEN`), **`X-FEN` / Chess960 FEN** castling-letters `A–H`/`a–h`, `isChess960Game(headers, fen)`; native `K×R` UCI zonder `g1/c1`-rewrite; 100% PGN round-trip (`[Variant "Chess960"]`, `[SetUp "1"]`, `[FEN "..."]`); schakel `ply <= 6` boek-drempel en Polyglot automatisch uit.
- [x] **UCI-, Bot- & UI-Wiring (`electron/uciManager.ts`, `electron/uci/uciHorizonWorker.ts`, `electron/lichessBot.ts`, `BoardSetupModal.tsx`, `ChessBoardPanel.tsx`, `StudioDockPanels.tsx`):** `setoption name UCI_Chess960 value true/false` op de workers + `K×R`-veilige `replayUciMoves()`; `Standard | Chess960` + `#0–959` / *Random* switch (geen extra topbar-knop), monochrome `960 · #SP` chip, gestippelde rokade-ring op eigen toren, en niet-blokkerende E-Board pause-banner.

#### macOS, WebSerial, Museumdruk-PNG & GM-Didactiek
- [x] **Lokale `SIGILL`-Fallback & `e.code` Toetsenbord-Veiligheid:** Persistente detectie van `SIGILL`/`0xC000001D` in `uciParsers.ts`/`uciManager.ts` met `x86-64-v2`-advies, `e.code` (`Digit1..6`) in `useStudioKeyboardShortcuts.ts`, en macOS `hiddenInset` voorbereiding *(extern open: macOS ARM64 runner & Apple notarization / `latest-mac.yml`)*.
- [x] **E-Board `v2.5` — WebSerial (`Millennium ChessLink` & `DGT Direct Serial`) & Fair-Play Guard:** Clean-room MIT adapters strikt via WebSerial (`0` native C++ addons, fail-closed `select-serial-port`, chunk-split/odd-parity mock-tests, `Experimental` in `SUPPORTED_EBOARDS.md` & `EBoardSetupModal.tsx`); plus `fairPlayGuard.ts` (`board:play` vs. `bot:play` scheiding, Rapid/Classical-filter en fail-closed engine-/LED-killswitch; *extern open: live Lichess OAuth account test*).
- [x] **Museumdruk-Partijkaart PNG, Pionstructuur-Groepering & Spoilervrije Coach-Opgave:** 1-klik *"Wat speel jij?"* Museumdruk-PNG (`museumCardExport.ts`, contactschaduwen, serif-titel, uitzetbare hoeksignatuur *"Shamata · gratis"*); automatische structuur-clustering (`pawnStructureCluster.ts`: *IQP*, *Carlsbad*, *Maróczy*, *Frans*, *KID*, *Slav/Caro*); en 1-klik spoilervrije werkblad-export (`coachWorksheetExport.ts`) met los antwoordenblad.

---

### `v2.6+ / v3.0` (`P3` — Noordster & Uitgestelde Uitbreidingen)
- [x] **1-Klik Cross-Repo Release-Trein & Multi-Arch Bundeling (`v2.6.0`):** `repository_dispatch` + manifest anti-downgrade gate + `cross-os-contract` matrix in `engine-push-build.yml`, additive `provenance`/`variants` in `engine-manifest.json`, runtime `detectHostSimdTier()` / `resolveBestBundledEngineBinary()` (`AVX-512`/`AVX2`/`x86-64-v2`/`ARM64 NEON`), en Pure-RL Originality-badge in `EngineManagerModal.tsx`.
- [x] **E-Board `v3.0` — Clean-Room `Web Bluetooth` & 4-Velds Chess960 op Hout:** `4-velds` `castleMeta` (`kingFrom`/`rookFrom`/`kingTo`/`rookTo`) in `stateMachine.ts` (heft `v2.5.0` pauzebanner op naar `eboard-chess960-ready-pill`, `#0–959` + 4 overlap-klassen getest) en `Experimental` Web Bluetooth adapters (`ChessnutBleAdapter` & `DgtPegasusBleAdapter`, `0` native addons, fail-closed picker & bounded auto-reconnect).
- [x] **Geavanceerde Pro-Workflows & GitHub Pages Hub (`v2.6.0`):** Repertoire Health / Anti-Prep filter (`repertoireAntiPrep.ts`), `3–4` tegels Multi-board Live Strip + swing-alerts (`LiveBroadcastStrip.tsx`), sequentiële Horizon ↔ Repertoire Batch Queue (`horizonBatchQueue.ts`), Multi-game foutpatronen (`20–50` partijen, `fase × klok-bucket`, `multiGameErrorPatterns.ts`), opt-in beveiligde Remote/LAN-UCI WebSocket client (`remoteUciClient.ts`), clean-room CC0/MIT `Atelier Minimal` stukkenset (`minimalPiecesSvg.ts`) en CSP-veilige **GitHub Pages Hub** (`docs/site/`).
- [ ] **Extern — Community-Verified Hardware Promotie:** Verzamel fysieke hardware-traces via `.github/ISSUE_TEMPLATE/eboard_trace.yml` om `Experimental` modellen naar `Community-Verified` te promoveren.
- [ ] **Remote GitHub Tag/Release (Alleen na expliciet gebruikersakkoord):** Anti-downgrade check op getagde `Inectha/Shamata-NNUE` `v1.0.0`, gevolgd door `git tag` / `git push` en release-publicatie met NSIS + portable ZIP + `latest.yml`.

---

## 4. Harde Scope-Guard (`CUT`) & Kwaliteitspoorten

### Permanente `CUT`-grenzen
- **Geen nieuwe zichtbare knop, teller-badge of feature-kaart op het startscherm** (`<= 12` primaire acties op `1280×720`; nieuwe kracht landt achter bestaande toggles of één bewuste klik).
- **Geen 5e GUI-pijler**, geen live *Human Telemetry*-zijbalk, geen feedback-popups, en geen jargon-acroniemen (`FSRS-6`, `SHDB v3`, `SHNN`, `SPRT`) in hero-koppen of release-highlights.
- **Geen rauwe Engelse `headline`/`reason`-strings in NL-modus**, geen live spoilers (`computeSpoilerLockState()` blokkeert `eval`, pijlen, `piece_eval`, LED's en `aria-live`), en geen stateful *Plan-continuïteit* in de UCI-engine.
- **Architectuur & licenties:** `src/App.tsx < 2.000` regels, exact `8` runtime dependencies, `0` raw hexes in nieuwe/gemigreerde componenten, `0` hits op Trademark Compliance Guard (`X-FEN` / `Chess960 FEN` / `FIDE960` gebruiken), en `0` E-Board native C++ addons, Rust BLE sidecars, *"Certified"*-labels, `Square Off`, `DGT Centaur`, `Chessnut Evo/Move`, `ChessUp` of `Certabo`.

### Verplichte Verificatiematrix
- **Build & Types:** `tsc --noEmit`, `tsc -p tsconfig.electron.json --noEmit`, `tsc -p tsconfig.e2e.json --noEmit`, `npm.cmd run build`.
- **Vitest:** `npm.cmd test` incl. nieuwe suites voor `parseShamataStudioJson` (v1+v2 golden fixture), `pieceImpact`, `chess960RulesAndPgn`, zero-hex-leak, `i18nParity` en dual WCAG (`>= 4.5:1`) + APCA (`|Lc| >= 75/62`).
- **PM-audit:** `.agents/skills/project-manager/scripts/pm_status.ps1` (`exit 0`, `0` warnings, `TrademarkScan: 0 hits`, `App.tsx < 2000`).
- **Playwright E2E & Visuele Design QA (`1280×720` & `1400×900`):** `auditLayoutOverflow() === []`, `auditMoveTreeGeometry()` (`<= 2px`), `auditDockviewTabClipping() === []`, `assertNoRuntimeErrors()`, **Sparring Spoiler-Leak E2E** (bewijst `0×` `threat_move`/`headline`/`piece_eval`/`cp` in DOM/SVG/`aria-live` tijdens sparring), en `read_file` PNG-inspectie over alle 8 thema's × EN/NL + `data-custom-accent="true"`.

---

## 5. Actuele QA- & Testdieptematrix

### `/bug-hunter` (`.agents/skills/bug-hunter/hunt-memory.json`)

| Domein | Diepte | Status / Open lead |
| :--- | :---: | :--- |
| `01-board-and-sparring` | **`L3`** | Promotie, abort, `ArrowRight` picker gedekt (`5/5`) — bij `v2.4.0` uitbreiden met *Sparring Spoiler-Leak E2E* |
| `02-workspaces-and-drills` | **`L3`** | Preset-switches & `1280×720` overflow gedekt (`2/2`) |
| `03-horizon-and-match` | **`L3`** | Multi-game Match + SPRT/LLR/ΔElo/LOS + Horizon PDF (`6/6`) |
| `04-lichess-bot` | **`L3`** | JSON config Export/Import UI & hardening gedekt |
| `05-db-and-books` | **`L3`** | `50.100`-game annulering + Polyglot en-passant/rokade (`3/3`) |
| `06-windows-pgn-and-pdf` | **`L3`** | `second-instance` met open modal + corrupte drag-and-drop (`3/3`) |
| `07-auto-updater` | **`L3`** | Unit/contract dry-run groen (`31/31`) + packaged `win-unpacked` smoke (`5/5`) geverifieerd |
| `08-ux-and-workflows` | **`L3`** | Topbar, 2-koloms menu's, layout v4 & live `NL ↔ EN` gedekt |
| `09-download-hub` | **`L3`** | TWIC batch-annulering + fysieke cleanup (`2/2`) |
| `10-eboard` | **`L3`** | Deterministische Hardware-Trace Replay (`hardwareTraceReplay.test.ts` + `16-eboard`) groen |

### `design-memory` (`.agents/skills/visual-designer/design-memory.json`)

| Domein | Diepte | Open `Shamata NNUE 1.0.0` verificatiedoel |
| :--- | :---: | :--- |
| `01-board-materials-and-pieces` | **`L3`** | `v2.4.0`: `piece_eval` Surplus X-Ray `z-[6]`, live `threat_move` & Best-vs-Human vormcodering |
| `02-movetree-and-notation` | **`L3`** | Stabiel (`v2.3.1` Move Badges & NAG Light-theme contrast) |
| `03-theme-studio-and-8-environments` | **`L3`** | `v2.3.2`–`v2.4.0`: `--sh-primary-*` `color-mix`, `--sh-xray-*` & `--sh-wdl-*` tokens |
| `04-dockview-and-chrome` | **`L3`** | Stabiel (`0px` extra startscherm-/topbar-knoppen) |
| `05-studio-analysis-panels` | **`L3`** | `v2.4.0`: `ShamataStudioPanel` zero-hex, enum-gedreven EN/NL Story & `tension_cp` |
| `06-modals-and-dialogs` | **`L3`** | `v2.3.2`: `EngineManagerModal` live `Capabilities` + zero-hex & `v2.5.0` `BoardSetupModal` 960 |
| `07-sparring-match-and-bot-panels` | **`L3`** | `v2.4.0`: `<BipolarSlider>` `DynamicContempt`, `HumanPacing` & Mind-Replay |
| `08-pdf-export-and-print` | **`L3`** | Stabiel (`v2.2.0` Editorial 2-koloms FAN A4-PDF) |
| `09-eboard-hardware-and-simulator` | **`L3`** | `v2.4.0`: 30-sec wizard & `v2.5.0` Chess960 `PAUSED_EXTERNAL_CONTROL` guard |

---

## 6. Gerealiseerde Mijlpalen (Archief `v3.0.1` → `v1.2.4`)

- [x] **`v3.0.1` (`2026-12-28`) — Hotfix (Studio Arrow Badges, Board `slidePhase` Guard & Live Game Clocks):**
  - [x] Bordpijl-badges (`1`, `2`, `3`, gestippelde `H`, en `1·H` bij overlap) gesynchroniseerd met `Why These Moves Matter`, `ShamataStudioPanel`, `UnifiedInsightPanel` en `Position Story` (volgt live `MultiPV 1`).
  - [x] `slidePhase` `requestAnimationFrame`-race bij remount/resize/Focus-wissel opgelost (`makeLastMoveSlideKey` init, layout-deps losgekoppeld, reset op resize/flip/focus + `180ms` watchdog).
  - [x] Live 1-seconde tikkende klokken voor lopende **Live Broadcasts** (hoofdbord + `LiveBroadcastStrip`), **Shadow-Sync** historie-guard (`!s.liveShadowSync`) en actieve **Lichess Bot**-partijen (`clockUpdatedAt`).
  - [x] Regressietests (`v301HotfixRegressions.test.ts` + Playwright Focus/Workspace piece-centering check op `1280×720` en `1400×900`).
- [x] **`v2.3.1` (`2026-12-24`) — Online Games Import & Move-by-Move Badges:** Tab **Online Games** in `DownloadHubModal` (Lichess & Chess.com via Electron main process, replace-in-place `importPgnText`, `[%clk]`-behoud, `429`/`404` recovery), gedeelde `CLASSIFICATION_META` (`>= 4.5:1` Light-contrast), `pointer-events-none` Studio-Penning op `lastMove.to` (auto-hide bij refutation/Blind Calc/Broadcast), `movetree-toggle-badges` en `17-online-games-and-move-badges.spec.ts`.
- [x] **`v2.3.0` (`2026-12-22`) — Volledige E-Board Ondersteuning & WP0:** Pure 13-staten FSM (`PR`+`SO`), `VirtualEBoardAdapter` (`Simulator`), `DgtLiveChessAdapter` & `ChessnutHidAdapter` (`Experimental`, clean-room MIT `0x2D80`, zero native addons), loopback SSRF-guarded `electron/eboardBridge.ts`, OTB FIDE mode, EN/NL Move Speech, 2.000-event sanitized Debug Trace + Replay, Okabe-Ito `eboard-overlay-layer` (`z-[18]`), exclusieve `P1 > P2 > P3` onderbalk, `E-Board Sim` grid, `0px` disconnected topbar, permanente `sr-only` `<EBoardLiveAnnouncer />`, SemVer prerelease updater & 10 WP0-fixes.
- [x] **`v2.2.0` / `v2.2.1` (`2026-12-21`) — Editorial FAN A4-PDF, `SHDB v3` Diagnostiek & Story-Tab Hotfix:** 2-koloms SVG-FAN A4-PDF (`.fan-copy` `Ctrl+F`, 78 mm B&W diagrammen, Chromium 136 Route B), offline `SHDB v3` Style & Error Report (Wilson 95%-BI, EB shrinkage, Stephen Few bullet charts, Okabe-Ito, 3×2 Fase×Klok heatmap), `<Badge>`/`<Toast>`, APCA-W3 `0.0.98G-4g` dual contrast gate, `THIRD_PARTY_LICENSES.md` (`licenseHygiene.test.ts`), en opruiming dubbele `Story`-tab/switcher (`v2.2.1`).
- [x] **`v2.1.0` (`2026-12-21`) — FSRS-6, *First Your Plan*, 360 Drill, `motifTagger` & Drama-Triage:** Zero-dep 21-parameter FSRS-6 + veilige `SM-2` backup/migratie, opt-in `40px` *First Your Plan* balk (spoiler-locked eval bar, 3-koloms kaart), `360 Decision Drill` (~25% rustige controlestellingen, neutrale header), clean-room 11-motieven `motifTagger.ts` (`< 2 ms` gem.) + null-move profylaxe + 6 archetypen, en NOC Auto-Expiring Drama-Triage.
- [x] **`v2.0.3` — Offline Fonts, Zero-Hex-Leak & Live Shadow-Sync:** 10 lokale variabele `.woff2`-fonts (`Inter`, `JetBrains Mono`, `Cormorant Garamond`), CSP-veilig pre-paint theme-script, Tailwind v4 `@theme inline` zero-hex-leak gate, klikbare 3–5 ply PGN-weerleggingsvarianten en Shadow-Sync `G` jump-back chip.
- [x] **`v2.0.2` — Executive UI Overhaul, 4-Edge Broadcast Strip & GM-Secondant Analyse:** Gedeelde `<Button>` (`--sh-radius-btn: 3px`, `6px` `statusDot`), 8-thema/Cool Midnight hex-sanering, 4-edge dockbare `LiveBroadcastStrip`, moderne PDF-branding en Win%-gebaseerde `secondantCommentary.ts` / bord-bewuste `shamataStory.ts`.
- [x] **`v2.0.1` — Bordmaximalisatie & Tabblad-Vrijheid:** Slimmere Focus Mode (`F11` + `Exit Focus` pill), 4-standen bordbalk (`Auto` / `Top/Bottom` / `Side-Rail` / `Hidden` + hysterese) en sluitbare/versleepbare panelen met `EmptyWorkspaceWatermark`.
- [x] **`v2.0.0` — 4-Pijler Werkbankmodel & Signature Features:** `Analysis` / `Prep` / `Arena` / `Live & Bot` + orthogonale `Focus`, `CUSTOM_LAYOUT_SCHEMA_VERSION = 4` + Named Custom Presets, `UnifiedInsightPanel`, dock-only modalsanering, *Why not X?* (`W`), 3-standen *Time-Trouble Risk*, Compact Opening Explorer (`N < 10` dim, `Perf`, filterchip), `Last Book Move`-marker, Broadcast Presentation Mode, 1-klik Cross-Pillar CTAs, `--sh-status-*` + `prefers-reduced-motion` + custom-accent clamp en per-bot `.bin`/Syzygy pickers.
- [x] **`v1.5.1`–`v1.5.4` — Wave-2 Modularisatie, `--sh-*` Tokens & QA `L3`:** `App.tsx` opgesplitst (`6.175 → 1.842` regels via domeinhooks), 11 neutrale `--sh-bg-*`/`--sh-border-*`/`--sh-text-*` tokens, `x86-64-v2` draagbare engine-builds, viewport-begrensde topbar dropdowns, 2-koloms menu's, full-height bord/MoveTree, NSIS/updater Engels standaard, Warm Parchment zegelbesluit, `LichessBotPanel` JSON export/import en `/bug-hunter` + Design QA `L3`-opmars.
- [x] **`v1.4.0`–`v1.4.1` — Lazy Modals, PGN Round-Trip, Repertoire, Syzygy & Engine Match SPRT:** `manualChunks` (`-38,5%` index chunk), `SHAMATA_JSON` 2.0 basisvelden, hardened `sync-engine.yml`, volledige PGN round-trip (`startingComment`, `[%cal]`/`[%csl]`, `ply <= 6` boek-guard), `repertoire-state.json` atomische opslag & transpositie-SRS, Syzygy 3-4-5 download/multi-pad, Pentanomiale SPRT/Gauntlet/Round-Robin, `SECURITY.md`/`CONTRIBUTING.md`/`CODE_OF_CONDUCT.md`.
- [x] **`v1.2.4`–`v1.3.3` — Fundament:** 2-koloms GM-scoresheet (`MoveTreePanel`) met `formatDisplayComment`, dynamische `Download Hub` catalogi & manifest, `Live Broadcasts` MVP + player PGN import, `BroadcastAnalysisModal`, `Lichess Bot` hardening (`429` backoff), Windows 11 `titleBarOverlay` chrome, `feTurbulence` organische bordmaterialen, 8 thema's/stukkensets, `GameTree` Undo/Redo (`Ctrl+Z`/`Y`), `Alt+1..6` NAG-sneltoetsen en post-sparring bord-unlock.
