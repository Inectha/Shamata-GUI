# Shamata Chess App — Roadmap

> **Laatst opgeschoond:** `2027-01-01` (na `/vergadering` **Volledige Tijdcontroles & CED/JCER Engine Match GUI** — zie [TEAM_GRILL_2027-01-01_tijdcontroles-en-ced-engine-match.md](docs/archive/TEAM_GRILL_2027-01-01_tijdcontroles-en-ced-engine-match.md))  
> **Canoniek conceptkompas:** [SHAMATA_CONCEPT.md](SHAMATA_CONCEPT.md)  
> **Actuele basis:** App **`v3.3.0`** *(lokaal releaseklaar; `v3.2.2` multi-OS live op GitHub)* · Gebundelde engine **`Shamata NNUE 1.1.0`** (`eval_net=gen13-v2-58m` embedded `14,18 MB`, `15.68 MB` binary, `+50.74 ± 34.65 Elo` vs `1.0.0`, `simd=avx2`, `schema_version=2`, `chess960=true`; `resources/engines/nets/` leeg; `resources/engines/LICENSE-NNUE.md` aanwezig).

---

## 1. Openstaande Taken — Overzicht

### A. Externe Lancering & Release-Assets (`WP1.0` / `WP6`)
- [x] **`Shamata-NNUE` multi-OS release-assets (`WP1.0`):** Geverifieerd live op `Inectha/Shamata-NNUE` **`v1.1.0`** (`2027-01-01T12:11Z`) — alle 10 assets aanwezig (`Windows-x64-{v2,avx2,avx512}`, `Linux-x64-{v2,avx2,avx512}`, `Linux-arm64-neon`, `macOS-arm64-neon`, `SHA256SUMS.txt`, `sbom.spdx.json`).
- [ ] **15s hero-GIF:** Neem een korte *Best vs. Human* GIF op voor `README.md` en de lancering.
- [ ] **Windows SignPath OSS code-signing:** Vraag het gratis open-source certificaat aan en activeer `SIGNPATH_API_TOKEN` in `.github/workflows/release.yml`.
- [x] **Live GitHub Pages check:** Geverifieerd live op `https://inectha.github.io/Shamata-GUI/` (HTTP `200`, HTTPS enforced, `pages.yml` voor `v3.2.2` groen in 20s op `2027-01-01T12:56Z`).
- [x] **Multi-OS release `v3.2.2` live op GitHub (`Inectha/Shamata-GUI`):** Gepubliceerd `2027-01-01T13:02Z` met alle 9 assets (`Setup .exe` + `.blockmap`, `win-x64.zip`, `linux-x64.AppImage`, `linux-x64.deb`, `macos-arm64.dmg`, `macos-arm64.zip`, `latest.yml`, `SHA256SUMS.txt`).

### B. Technisch Onderhoud (`WP6`)
- [ ] **Geïsoleerde major security-upgrades:** `electron` `36 → 45+` & `dockview-core` `4 → 8+` (API-migratie + `dist:win` + `test:e2e:unpacked` + Linux/macOS smoke).

### C. Langlopende Community-Items
- [ ] **E-Board `Community-Verified` promotie:** Verzamel fysieke hardware-traces via `.github/ISSUE_TEMPLATE/eboard_trace.yml` om `Experimental` modellen naar `Community-Verified` te promoveren.

---

## 2. Geplande Feature-Waves

### `WP9` (`v3.3`) — De Ziel van Shamata & Afgebakende Credibility-Basis *(~65% Ziel / ~35% CEDR/CCRL)*
*(Geen `App.tsx`-groei, geen 5e topbar-pijler, geen Elo-oorlog. Zie [TEAM_GRILL_2027-01-01_ziel-van-shamata-en-v33-koers.md](docs/archive/TEAM_GRILL_2027-01-01_ziel-van-shamata-en-v33-koers.md) en [TEAM_GRILL_2027-01-01_tijdcontroles-en-ced-engine-match.md](docs/archive/TEAM_GRILL_2027-01-01_tijdcontroles-en-ced-engine-match.md).)*

#### A. De Ziel — Menselijke Analyse, Broadcast & Sparring (`PRIMARY`)
- [x] **Split-Intent Strip & *Only-Move / Cliff-Edge* Badge (`ShamataStoryPanel` / `shamataStory.ts`):** Compact micro-duel boven *Move Story* (`■` Best vs. `○` Human + één menselijk label), *Only-Move / Cliff-Edge*-waarschuwing (`>= 140 cp`), en *"engine gelijkheid ≠ menselijke gelijkheid"* melding.
- [x] **Zero-Scroll Studio / TV-View (`ShamataStudioPanel`):** Persistent **Full | TV** toggle met compacte sub-tabs (*Overview* | *Candidates* | *Telemetry*) voor live commentatoren zonder scrollen.
- [ ] **Mijnenveld-band & Kantelpunt-Markers (`EvalGraphPanel` + `LiveBroadcastStrip`):** Tooltip en diamond-sprong aangescherpt; `tension_cp`/`piece_eval` verhaallijn op `LiveBroadcastStrip` → 3-klik PDF-handout blijft uitbreidbaar in `v3.4`.
- [ ] **Fluisterende *"Waarom niet X?"*-hover (`MoveTreePanel`):** Tijdelijke `refutationArrows.ts`-projectie bij hover over een alternatieve zet — scoresheet blijft schoon.
- [x] **Contextuele Hover-Tooltips (`InfoPopover` uitgebreid):** **~380 ms hover-intent** (`120 ms` hide-delay, click-to-pin, `Escape` sluit, viewport-clamping) toegepast op *DynamicContempt*, *Advanced Opponent Tuning (Pro)*, *SparringFocus*, *Human-like think time*, *Clear Hash*, *Ponder*, *Draw/Resign adjudication* en *SPRT*.
- [ ] **Naadloze Brug *"Neem dit keerpunt over"* (`Broadcast → Arena → Move Story`):** Inline `×` ontsnappingsactie op `board-lock-pill` (`BoardActionBarSlot`) is klaar; 1-klik *Speel vanaf hier* vanuit `LiveBroadcastsModal` blijft vervolgstap.
- [x] **GM-Commentaar Blauwdruk (`motifGrammar.ts` + `gmNarrativeHelpers.ts`):** Gedeelde `MOTIF_GRAMMAR_NL/EN`-module (`secondantCommentary.ts` `-121` r.), *Only-Move*/Dvoretsky-kandidaatbewijzen, *Clock Pressure* (`Zeitnot`), spanningsboog- & deterministische opener-helpers.
- [x] **Klassiek Pacing-Plafond (`humanThinkTime.ts`):** Opgeschaald voor `30+0` / `60+30` / `90+30` / `40/90+30+30s` (tot `75s` i.p.v. oude harde `22–30s`-cap). *(Open voor `v3.4`: stijl-/Elo-specifiek openingsboek & *Post-Sparring Blunder DNA*.)*

#### B. Credibility-Basis — Tijdcontroles & Afgebakende CED/CCRL Publish Kit (`SECONDARY`)
- [x] **Fase 1 (`src/core/timeControl.ts`, `engineMatch.ts`, `PlaySparPanel.tsx`):** Uren-bewuste `formatClockMs` (`h:mm:ss`), `<optgroup>` Bullet/Blitz/Rapid (`15+10` herlabeld)/Classical/Custom/FIDE Multi-stage + CCRL/CED (`40/4`, `40/15`, `40/40`, `40/120`), `Threads 1..32`/`Hash 32..8192 MB`, losse Draw/Resign adjudicatie + `Ponder`/`Clear Hash`, `contenderKey`-fix & `pairId`-safe SPRT.
- [x] **Fase 2 (`cedPublishKit.ts`, `EngineMatchLiveSection.tsx`, `EngineMatchSetupSection.tsx`, `EngineTournamentModal.tsx`):** `PlaySparPanel.tsx` opgesplitst (zero raw hexes), `CEDR 3m+3s` & `3m+1s` + Custom matchklokken, **Gauntlet & Round-Robin Multi-Engine Tournament Studio** (`N×N` kruistabel, Bradley-Terry MLE, crash-safe snapshot, `[Round "p.g"]` PGN, Copy CED Markdown), in-tab Polyglot `.bin`-kiezer (`+ .bin` + per-book IPC), `EPD/PGN Openings-suite` loader, pentanomial micro-histogram + `H0 ← 0 → H1` SPRT-bar, 1-decimaal `LOS`, **Copy MD**, **Diagnostics** JSON, Classical `Follow clock` CPU-scaling (`<= 15s`), en **Online Ratinglijsten** (`CCRL 40/15`, `CCRL Blitz`, `CEDR`, `CCRL Chess960`, `MCERL`).

### `WP10` (`v3.4+`) — Bewust Uitgesteld / `CUT`
- **Bewust uitgesteld (`DEFER`):** Multi-core `match_w{n}` parallelle worker-pool & aparte zware toernooi-engine (CuteChess/Banksia dekken die niche al); optionele cross-repo `Shamata-NNUE` per-depth `SHAMATA_JSON`.
- **Blijvend `CUT`:** Vaste Multi-Engine telemetry-/KPI-zijbalk in Broadcast-mode, random-blunder-sparring, en Elo-opschepperij in community-posts.

---

## 3. Harde Scope-Guard & Verificatiematrix

### Permanente `CUT`-grenzen
- **Geen nieuwe zichtbare knop, teller-badge of feature-kaart op het startscherm** (`<= 12` primaire acties op `1280×720`; nieuwe kracht landt achter bestaande toggles of één bewuste klik).
- **Geen 5e GUI-pijler**, geen live *Human Telemetry*-zijbalk, geen feedback-popups, en geen jargon-acroniemen (`FSRS-6`, `SHDB v3`, `SHNN`, `SPRT`) in hero-koppen of release-highlights.
- **Geen rauwe Engelse `headline`/`reason`-strings in NL-modus**, geen live spoilers (`computeSpoilerLockState()` blokkeert `eval`, pijlen, `piece_eval`, LED's en `aria-live`), en geen stateful *Plan-continuïteit* in de UCI-engine.
- **Architectuur & licenties:** `src/App.tsx < 2.000` regels, exact `7` runtime dependencies, `0` raw hexes in nieuwe/gemigreerde componenten, `0` hits op Trademark Compliance Guard (`X-FEN` / `Chess960 FEN` / `FIDE960` gebruiken), en `0` E-Board native C++ addons, Rust BLE sidecars, *"Certified"*-labels, `Square Off`, `DGT Centaur`, `Chessnut Evo/Move`, `ChessUp` of `Certabo`.

### Verplichte Kwaliteitspoort (`AGENTS.md` §2)
- **Types & Build:** `tsc --noEmit`, `tsc -p tsconfig.electron.json --noEmit`, `tsc -p tsconfig.e2e.json --noEmit`, `npm.cmd run build`.
- **Tests & Corpus:** `npm.cmd test`, `node scripts/audit_studio_corpus.mjs`, `pm_status.ps1` (`0` warnings, `TrademarkScan: 0 hits`, `App.tsx < 2000`).
- **E2E & Design QA (`1280×720` & `1400×900`):** `auditLayoutOverflow() === []`, `assertNoRuntimeErrors()`, `read_file` PNG-inspectie over Dark/Light + `data-custom-accent="true"`.

---

## 4. Test- & Design-Coverage Status

### `/bug-hunter` (`.agents/skills/bug-hunter/hunt-memory.json`)
| Domein | Diepte | Status |
| :--- | :---: | :--- |
| `01-board-and-sparring` | **`L3`** | Promotie, abort, `ArrowRight` picker, Spoiler-Leak gedekt |
| `02-workspaces-and-drills` | **`L3`** | Preset-switches & `1280×720` overflow gedekt |
| `03-horizon-and-match` | **`L3`** | Multi-game Match + SPRT/LLR/ΔElo/LOS + Horizon PDF |
| `04-lichess-bot` | **`L3`** | JSON config Export/Import UI & hardening gedekt |
| `05-db-and-books` | **`L3`** | `50.100`-game annulering + Polyglot en-passant/rokade |
| `06-windows-pgn-and-pdf` | **`L3`** | `second-instance` met open modal + corrupte drag-and-drop |
| `07-auto-updater` | **`L3`** | Unit/contract dry-run + packaged `win-unpacked` smoke |
| `08-ux-and-workflows` | **`L3`** | Topbar, 2-koloms menu's, layout v4 & live `NL ↔ EN` |
| `09-download-hub` | **`L3`** | TWIC batch-annulering + fysieke cleanup |
| `10-eboard` | **`L3`** | Hardware-Trace Replay (`hardwareTraceReplay.test.ts` + `16-eboard`) |

### `design-memory` (`.agents/skills/visual-designer/design-memory.json`)
Alle 9 domeinen (`01-board-materials-and-pieces` t/m `09-eboard-hardware-and-simulator`) staan op **`L3`**.

---

## 5. Gerealiseerde Mijlpalen (Archief `v3.2.1` → `v1.2.4`)

- [x] **`v3.1.4`–`v3.2.1` (`2026-12-29`) — `Shamata NNUE 1.1.0`, Analyse Stress-Lab & GM-Diepgang:**
  - Bundeling `Shamata NNUE 1.1.0` (`gen13-v2-58m`, `+50.74 ± 34.65 Elo`) + `u/options93` restart-sessiefix in `useSparringAndMatch.ts`.
  - 2-laags deterministisch Analyse Stress-Lab (Tier-1 `<5s` Vitest fuzz/metamorphic/Proza-Linter + Tier-2 25-PGN live corpus op `Threads 1` & vaste `go nodes` in `ci.yml` + `stress-lab.yml`).
  - `positionalMotifs.ts`, selectieve `MultiPV=2` voor eerlijke `!`/`!!` (max 3/partij), hybride `Last Book Move`, Syzygy `DTZ` + 50-zettenregel, en verse GM-Deep sample PDF's/PNG's.
- [x] **`v3.1.0`–`v3.1.3` (`2026-12-29`) — Cross-OS Fundering, Stukkensets, Live-QA & Dual-Pipeline Commentaar:**
  - `release.yml` fan-in matrix (`win`/`linux`), `release-macos.yml` (`$0` Community Build Unsigned), POSIX runtime fixes, macOS `Ctrl+Click` pijlen, zero-dep `<SafeMarkdown />` in `UpdateModal`, 10s "Aha!"-startstelling.
  - 8-thema palet/elevatie-herstel, `chessnut`+`spatial` offline stukkensets, Download Hub 40+ stukkensets-browser, algemene `Move Speech` TTS, Keyboard SAN-invoer (`BoardSanInput.tsx`), `LiveBroadcastStrip` vertical rail & nulklok-fix.
  - Studio GM-commentaar, pijlsynchronisatie (`1·H`/`2·H`/`3·H`), Cloud-cache statussen, `secondantPdfCoherence.test.ts`, pure-white `#FFFFFF` PDF's, `/test` & `/github-audit` skills.
- [x] **`v3.0.1` (`2026-12-28`) — Hotfix (Studio Arrow Badges, Board `slidePhase` Guard & Live Game Clocks):**
  - Pijlbadges gesynchroniseerd met `MultiPV 1`, `slidePhase` race opgelost, live 1s tikkende klokken voor Live Broadcasts / Shadow-Sync / Lichess Bot.
- [x] **`v2.4.0`–`v2.6.0` (`2026-12-24`–`2026-12-28`) — Primitieven, `Standaard ↔ Pro`, Chess960, Multi-Arch & E-Board `v3.0`:**
  - `<ModalShell>`/`<Input>`/`<Select>`/`<DisclosureAdvanced>`/`<BipolarSlider>`, splitsing `ChessBoardPanel.tsx`/`uciManager.ts`/`useSparringAndMatch.ts`, `piece_eval` Surplus X-Ray, live `threat_move`, `HumanPacing` + `DynamicContempt` + Mind-Replay, `engine-manifest.json`, Linux AppImage/deb, DPI-gate (`125%`/`150%`).
  - Desktop `UCI_Chess960` end-to-end (`#0–959`, `X-FEN`, `K×R`), `SIGILL`-fallback, E-Board WebSerial & clean-room Web Bluetooth + 4-velds Chess960 op hout, Museumdruk-Partijkaart PNG, coach-werkblad, Repertoire Anti-Prep, Horizon Batch Queue, Remote/LAN-UCI en GitHub Pages Hub (`docs/site/`).
- [x] **`v2.3.1`–`v2.3.2` — Engine `1.0.0`, Online Games Import & Minuut-1 Rust:**
  - Capabilities handshake, embedded-first `.nnue`, `MoveOverhead`-fix, `SHAMATA_JSON` v2 parser, `WelcomeModal` 60-sec taakstart, `Help` op `Basis`, `Space` WCAG-fix, Online Games Import (Lichess/Chess.com), Move-by-Move Badges, `pm_status.ps1` guards.
- [x] **`v2.0.0`–`v2.3.0` — 4-Pijler Werkbankmodel, E-Board, FSRS-6 & Editorial FAN-PDF:**
  - `Analysis` / `Prep` / `Arena` / `Live & Bot` + orthogonale `Focus`, `UnifiedInsightPanel`, *Why not X?*, Opening Explorer, FSRS-6 SRS, *First Your Plan*, `360° Decision Drill`, `motifTagger.ts`, `SHDB v3`, 2-koloms SVG-FAN A4-PDF, lokale `.woff2`-fonts, `E-Board` 13-staten FSM + simulator.
- [x] **`v1.2.4`–`v1.5.4` — Fundament:**
  - 2-koloms GM-scoresheet (`MoveTreePanel`), `Download Hub`, `Live Broadcasts`, `Lichess Bot`, Windows 11 chrome, `feTurbulence` bordmaterialen, 8 thema's, `GameTree` Undo/Redo, `manualChunks`, PGN round-trip, Syzygy 3-4-5, Pentanomiale SPRT/Gauntlet/Round-Robin basis.
