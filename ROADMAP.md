# Shamata Chess App — Roadmap

> **Laatst herzien:** `2026-12-29` (na **`v3.1.4` / `v3.2.0` Analyse & Stress-Lab `/vergadering`** van alle 15 GUI-specialisten — zie [TEAM_GRILL_2026-12-29_v320-analyse-en-stress-lab.md](docs/archive/TEAM_GRILL_2026-12-29_v320-analyse-en-stress-lab.md); plus eerdere **Sneeuwvlok-`/vergadering` `v3.1.0`**, **Vormgevings-`/vergadering` "Gorgeous Atelier"** en **Kleurenthema's, Paletten & Schaakstukken `/vergadering`** — zie [TEAM_GRILL_2026-12-29_themas-paletten-schaakstukken.md](docs/archive/TEAM_GRILL_2026-12-29_themas-paletten-schaakstukken.md) en [TEAM_GRILL_2026-12-29_vormgeving-gorgeous-atelier.md](docs/archive/TEAM_GRILL_2026-12-29_vormgeving-gorgeous-atelier.md))  
> **Canoniek conceptkompas:** [SHAMATA_CONCEPT.md](SHAMATA_CONCEPT.md)  
> **Actuele basis:** App **`v3.1.3`** *(Secondant/PDF-commentaar hotfix, geverifieerde causaliteits-penningen, verse GM-Deep `v3.1.3` sample PDF's & `secondantPdfCoherence.test.ts`)* (`Pure Paper-White PDFs`, `Live Broadcast Clock & Sidebar Fix`, `Why Not? Refutation Fix`, `Cross-OS Win/Linux/macOS $0`, `SafeMarkdown Updater`, `Atelier Paletten & 6 Offline SVG-Silhouetten`, `10s Aha! Example`, `Quiet Chrome`, `Editorial Eval-Arc`, `Engine 1.0.0`, `Studio 1.0.0`) · Gebundelde engine **`Shamata NNUE 1.0.0`** (`eval_net=gen13-v2-58m` embedded `14,18 MB`, `simd=avx2`, `schema_version=2`, `chess960=true`; `resources/engines/nets/` leeg; `resources/engines/LICENSE-NNUE.md` aanwezig).

---

## 0. Actieve Next-Wave Planning — Sneeuwvlok-Plan `v3.1.0` (`2026-12-29`)

> **Harde beleidskaders:** **Alles in één complete flagship-release `v3.1.0`** (inclusief de voormalige `v3.2.0` sluitstenen als `WP5.6`) · **`$0` Open-Source beleid** (géén betaald Apple Developer account; Windows gratis SignPath OSS + Linux als hero-platforms, macOS ARM64 permanent *Community Build Unsigned*) · **`<= 7` runtime dependencies** (`@ultrachess/pieces` verwijderd, `0` nieuwe npm runtime-packages) · **Status:** **15/15 UNANIEM GO (`2026-12-29`)**.

### Sneeuwvlok Laag 1 — 1-Zins Kernbelofte (`v3.1.0`)
Shamata `v3.1.0` levert de volledige, `$0` open-source Mensgerichte Grootmeester-Werkbank op Windows, Linux en macOS — met veilige Markdown release notes, topniveau paletten & 6 offline SVG-silhouetten, een 10-seconden "Aha!"-startstelling, Explorer↔Repertoire sync, Thematische Eindspel-Sparring en Editorial Eval-Arc — 100% klaar voor publieke lancering.

### Sneeuwvlok Laag 2 — 5-Punts Boog
1. **Uitgangspunt:** `v3.0.1` is functioneel sterk op Windows, maar mist Linux/macOS CI-bundling, toont ruwe Markdown-tekst in `UpdateModal`, heeft border-soup/omgekeerde Light-elevatie en mist de laatste schaak- en vertrouwenssluitstenen.
2. **Drempel 1 (`WP1–WP3`):** `WP1.0` cross-repo `Shamata-NNUE` multi-OS tag → repo-bloat-vrije `release.yml` fan-in matrix + concrete Linux- en macOS-runtime/UX-fixes.
3. **Drempel 2 (`WP5.5a → WP4 → WP5 → WP5.5b → WP5.6`):** Eerst het finale **Token-/Palet-/Stukken-fundament** (`WP5.5a`, `<= 7` deps) → daarop de OS-aware `<SafeMarkdown />` `UpdateModal` (`WP4`) + 10s "Aha!"-startstelling (`WP5`) → **Hero Board Stage, Quiet Chrome & Tactile Polish** (`WP5.5b`) → **Schaak-Sluitstenen, Editorial Eval-Arc & A11y-Sluitsteen** (`WP5.6`).
4. **Drempel 3 (`WP6`):** `pr-visual-gate` na `WP4` + `pre-release-design-gate` (max. 20 gebudgetteerde PNG's/gate) na `WP5.6`, gevolgd door verse `1400×900` captures/15s GIF, gratis SignPath OSS, Pages Hub, geïsoleerde Electron/Dockview-upgrade, 5-schakers cold-start test (`>= 4/5`) en Trap 1/2 lancering.
5. **Definition of Done:** `<= 7` runtime deps, `0` external piece hotlinks, `0` `dangerouslySetInnerHTML`, `0` raw hexes in `UpdateModal`/`<SafeMarkdown />`, groene cross-OS CI smoke-gates (`win32`/`linux`/`macos-14`) en 100% EN/NL-pariteit.

### Sneeuwvlok Laag 3 & 4 — Atomische Werkpakketten `v3.1.0` *(Exacte uitvoeringsvolgorde: `WP1` → `WP2`/`WP3` → `WP5.5a` → `WP4` → `WP5` → `WP5.5b` → `WP5.6` → `WP6`)*

#### `WP1` — Cross-OS Engine-Contract & `release.yml` Fan-In Matrix *(Harde blocker voor `WP2`/`WP3`)*
- **Bestanden:** `.github/workflows/release.yml`, `.github/workflows/ci.yml`, `package.json` (`extraResources`), `resources/engines/engine-manifest.json`, `Inectha/Shamata-NNUE` release-assets.
- [ ] **`WP1.0` — Cross-Repo `Shamata-NNUE` Tag & Multi-OS Assets:** *(Extern — wacht op remote `Inectha/Shamata-NNUE` release assets)* `release.yml` is klaar om `win-x64`, `linux-x64` (`x86-64-v2`), `macos-arm64` (NEON) + `SHA256SUMS` per OS-runner op te halen, te verifiëren (`chmod +x`) en vreemde OS-binaries uit te sluiten van `extraResources`.
- [x] **Fan-In Matrix & Provenance:** `release.yml` gesplitst in `build-win` en `build-linux` (`contents: read`) → fan-in `publish` (`contents: write`, `id-token: write`, `attestations: write`, `SHA256SUMS.txt`, `actions/attest-build-provenance@v2`, hard-fail op de 4 Windows-contractassets) + losse `release-macos.yml` (auto-retry elk uur bij ontbrekende `macos-arm64.dmg`) + `cross-os-verify` in `ci.yml`.
- [x] **In-App Markdown Release-Notes Template:** `[vPrev...vTag](url)`, 3-punten speler-format (*What's new*, *Try this first*, *Fixed*) boven `<!-- in-app-end -->`, Windows+Linux hero-tabel en secundair macOS `$0` Community Build blok eronder.
- **Verificatiepoort `WP1`:** Per-OS `uciok` + `SHAMATA_JSON` + `bestmove` smoke-test (identieke wit-perspectief WDL/mate-normalisatie), `0` extra engine-binaries in git.

#### `WP2` — Linux Runtime, UX & CI-Gate (`ubuntu-latest`: AppImage + `.deb`) *(Na `WP1`)*
- **Bestanden:** `electron/main.ts`, `electron/uci/uciDiscovery.ts`, `src/index.css`, `src/core/soundEffects.ts`, `src/core/i18n.ts`, `src/core/helpContent.ts`, `USER_GUIDE.md`, `tests/e2e/fixtures/electronApp.ts`, `.github/workflows/ci.yml`.
- [x] **POSIX Runtime & Chrome Fixes:** `SHAMATA_APP_ICON` (`icon.png` op POSIX), platform-neutrale `uci:selectExe`, `soundEffects.ts` PipeWire pre-warm fix + ±3% pitch-variatie, `nativeTheme.themeSource` IPC + CSS `color-scheme` + `scrollbar-color` + `prefers-contrast: more`.
- [x] **Windows-Lekkage Weg & Udev-Hint:** `.exe`-, `;`-Syzygy- en tablabel-lekkage opgeruimd in `i18n.ts`; `electronApp.ts` uitgebreid voor `linux-unpacked` & macOS `.app`; `99-shamata-eboard.rules` gedocumenteerd in `README.md`/release notes.
- **Verificatiepoort `WP2`:** Ubuntu `xvfb-run` Playwright smoke (`auditLayoutOverflow() === []` op `1280×720` Dark/Light, `assertNoRuntimeErrors()`, `probeUciEngine` op echte Linux-binary).

#### `WP3` — macOS ARM64 *Community Build (Unsigned, `$0`)* (`macos-14`: DMG + ZIP) *(Na `WP1`)*
- **Bestanden:** `package.json` (`build.mac`, `identity: null`), `resources/icon.icns`, `electron/main.ts`, `src/components/StudioTopBar.tsx`, `src/components/ChessBoardPanel.tsx`, `src/hooks/useStudioKeyboardShortcuts.ts`.
- [x] **Packaging, Lifecycle & Chrome:** `build.mac` (`arm64`, `dmg` + `zip`, `identity: null`), `resources/icon.icns`, `app.on('open-file')` voor Finder `.pgn`, `darwin` `window-all-closed` singleton-behoud, `StudioTopBar` `pl-[76px]` links + Windows-knoppen verborgen op non-win32.
- [x] **macOS Interacties & Sneltoetsen:** MacBook `Ctrl+Click` pijlen (`button === 0 && ctrlKey` vóór drag), `!e.ctrlKey && !e.metaKey && !e.altKey` guards op `F/T/X/B`, `Shift+Cmd/Ctrl+F` Focus-alternatief, en `⌘`/`Ctrl+` TopBar badges.
- **Verificatiepoort `WP3`:** `macos-14` smoke-test (`uciok` op native `arm64-neon`, `boardSize % 8 === 0` op Retina `2×`, `StudioTopBar` met `pl-[76px]` binnen `<= 12` control-budget, shortcut unit-tests, PNG-inspectie `1280×720` Dark/Light).

#### `WP5.5a` — Token-/Surface-Contract, Zero-Hotlink (`<= 7` Deps), Alle Paletten & Presets (`9,5/10`) + 6 Offline SVG-Silhouetten *(Vóór `WP4` zodat `UpdateModal` direct op finale tokens landt!)*
- **Bestanden:** `package.json`, `THIRD_PARTY_LICENSES.md`, `src/index.css`, `src/lightTheme.css`, `src/core/themePresets.ts`, `src/components/ChessPieces.tsx`, `src/components/ThemeStudioModal.tsx`, `src/components/StudioTopBar.tsx`, `src/core/i18n.ts`, `src/core/helpContent.ts`, `src/components/CommandPaletteModal.tsx`, `src/core/__tests__/licenseHygiene.test.ts`, `.agents/skills/project-manager/scripts/pm_status.ps1`.
- [x] **Voorwaarde — SVG Asset & SPDX-Audit + Reproduce-First Tests:** `pieceSilhouettesSvg.ts` (CC0-1.0/MIT, `viewBox="0 0 45 45"`, basislijn `y=39.5`) + `v310ThemeAndSvgGate.test.ts` (offline SVG-gate, `savedThemes.v1→v2`, Light-elevatie & accent-clamp).
- [x] **Zero-Hotlink Hygiëne (`8 → 7` Deps):** `@ultrachess/pieces` verwijderd uit `package.json` & `THIRD_PARTY_LICENSES.md` + Zero-Hotlink Guard in `licenseHygiene.test.ts` & `pm_status.ps1`.
- [x] **Alle 8 Paletten, Alle Preset-Thema's (`9,5/10`) & Token-Contract:** Light-elevatie hersteld (`#E8E0D2`→`#F6F2EA`→`#FAF7F1`→`#FFFDF9`), `Warm Studio` espresso verdiept, `dark_oled` gescheiden, `dark_burgundy` `#F0BCA9`, `.btn-ghost` & `prefers-contrast: more`, `EvalGraph` Light-opacity `0.22–0.24`, `setNativeTheme` IPC sync.
- [x] **6 Echte Offline SVG-Silhouetten × 6 Finishes & 2-Tier `ThemeStudioModal`:** **Classical Book**, **Modern Editorial**, **Neo Geometric** toegevoegd + 2-laags contactschaduw + `>= 4.5:1` bordcoördinaten + 3 haakjesloze Flagships (*Grandmaster Salon*, *Grandmaster Daylight*, *Tournament Matte*) + *More Themes* + `K/Q/N` 2-velden preview + dynamische `.length`-teller + 1-klik Light/Dark-toggle in `StudioTopBar`.
- **Verificatiepoort `WP5.5a`:** Vitest `10 × 6 × 6` contrast-matrix (< 1s) + offline SVG-gate (6 × 12 stukken, `viewBox`, 0 URL's) + `savedThemes.v1→v2` test + `7` runtime deps + orthogonale PNG-steekproef (max. 20 PNG's, `read_file`).

#### `WP4` — OS-Aware Updater & Zero-Dep `<SafeMarkdown />` in `UpdateModal` *(Na `WP5.5a` + `WP2`/`WP3`)*
- **Bestanden:** `electron/updater.ts`, `electron/main.ts`, `src/core/safeMarkdown.ts`, `src/components/ui/SafeMarkdown.tsx`, `src/components/UpdateModal.tsx`, `src/core/i18n.ts`, `src/core/__tests__/safeMarkdown.test.ts`, `tests/e2e/specs/21-update-modal-markdown.spec.ts`.
- [x] **Zero-Dep O(n) Markdown Parser & `<SafeMarkdown />`:** Lineaire `O(n)` tokenizer (`src/core/safeMarkdown.ts`, `64 KB` cap, negative-cache O(n), `14ms` op 100 KB payload, `0` `dangerouslySetInnerHTML`, `<!-- in-app-end -->`, `h3`/`h4`, `overflow-x-auto tabular-nums` tabellen, `https://`-only `<button>` links via `openExternalHttps` IPC).
- [x] **OS-Aware `UpdateModal` & `<ModalShell>` Migratie:** `<ModalShell disableClose={installing}>`, `max-w-xl`, `max-h-[min(16rem,42vh)]`, `0` raw hexes, `tabIndex={0}` `role="region"`, `role="progressbar"` + `aria-live="polite"`, download-annulering (`updater:cancelDownload`), `i18n.ts` pariteit, OS-specifieke primaire CTA's + kalme macOS `xattr -cr` tip; E2E spec `21-update-modal-markdown.spec.ts`.
- **Verificatiepoort `WP4` (`pr-visual-gate`):** Vitest XSS/ReDoS fuzz-suite (`< 50 ms` op 100 KB payload, `javascript:`/`file:`/`data:` geblokkeerd) + OS-matrix unit tests (`win32`/`linux`/`darwin`) + mocked-IPC Playwright E2E (~10 captures over 8 thema's + `data-custom-accent="true"`, `EN`+`NL`, `1280×720`, `auditLayoutOverflow() === []`, `read_file` PNG-bewijs).

#### `WP5` — 10-Seconden "Aha!"-Startstelling & Privacy-First Feedback *(Vóór `WP5.5b`)*
- **Bestanden:** `src/core/ahaSamplePosition.ts`, `src/components/WelcomeModal.tsx`, `src/components/HelpManualModal.tsx`, `src/core/i18n.ts`, `src/core/helpContent.ts`.
- [x] **10s "Aha!"-Startstelling (Geen Extra Modal):** `src/core/ahaSamplePosition.ts` (`ply > 12`, `>= 10` stukken, distinct *Best vs. Human* + `SHAMATA_JSON` v2 snapshot), 1-klik *Try 10-second example* knop in `WelcomeModal.tsx` + `shamata:load-aha-example` listener in `StudioDockPanels.tsx`.
- [x] **Privacy-First Feedback-Link:** 1-klik *Send Feedback / Report Issue* in `HelpManualModal.tsx` → GitHub Issues (`Inectha/Shamata-GUI/issues/new`, OS + `v3.1.0` vooraf ingevuld, zero telemetrie).
- **Verificatiepoort `WP5`:** E2E bevestigt `<= 2` klikken / `<= 10s` zonder lekkende bord-dragstates of CLI-PGN overschrijving.

#### `WP5.5b` — Hero Board Stage, Borderless Quiet Chrome & Tactile Polish *(Vóór `WP6` / vóór 15s GIF, screenshots & lancering)*
- **Bestanden:** `src/index.css`, `src/components/ChessBoardPanel.tsx`, `src/components/board/*`, `src/components/MultiEnginePanel.tsx`, `src/components/MoveTreePanel.tsx`, `src/components/MiniPreviewBoard.tsx`, `src/core/soundEffects.ts`, `src/core/i18n.ts`, `src/core/helpContent.ts`.
- [x] **Hero Board Stage (kern):** `Cormorant Garamond` (`font-display`) op spelerbalken (`BoardChrome.tsx`), `Untitled Study`/`Nieuwe studie` lege header (`MoveTreePanel.tsx`), rustigere bord-onderbalk. *(Resterend/niet gewijzigd in `v3.1.0` hot-path: `Chessboard ×`-tab verbergen in presets en bordlijst/ECO-verplaatsing.)*
- [x] **Borderless Quiet Chrome & Microcopy-Rust:** `.btn-ghost` borderless knoppen + WCAG 1.4.11 + `@media (prefers-contrast: more)`, gecomprimeerde `Engines`-header (`Manage (N)`/`Beheer (N)`, `Horizon`), 1-woord Dockview-tabs (`Engines`, `Notation`/`Notatie`, `Eval`, `Studio`), en toasts verplaatst naar `top-11 right-4 pointer-events-none` (nooit over MoveTree-footer).
- [x] **Dataviz-Light & Low-Risk Tactile Delight (kern):** Warm-ivoor PV-badges op `--sh-*` tokens, `BoardDragGhost` `scale(1.07)` + `70ms`, `BoardEvalBar` GPU `scaleY()` (`220ms`, `motion-reduce:transition-none`), ±3% `playbackRate`-variatie in `soundEffects.ts`, `MiniPreviewBoard` op `--sh-*` tokens + `120ms` hover-intent (`0ms` bij `prefers-reduced-motion`) en `{from, to}` `suppressSlideMoveRef` in `ChessBoardPanel.tsx`/`useBoardLayoutAndChrome.ts`.
- **Verificatiepoort `WP5.5b` (`pre-release-design-gate` met `WP5`):** Gebudgetteerde orthogonale PNG-steekproef (**max. 20 PNG's per gate** op `1280×720` & `1400×900`, 8 thema's + custom accent + Flagships + `obsidian`/`mahogany` + `1.25×`/`1.5×` DPI) geïnspecteerd via `read_file`, `auditLayoutOverflow() === []`, alle bestaande E2E `data-testid`'s groen, `7` runtime deps.

#### `WP5.6` — Schaak-Sluitstenen, Editorial Eval-Arc & A11y-Sluitsteen *(In `v3.1.0`, direct vóór `WP6`)*
- **Bestanden:** `src/components/OpeningExplorerStrip.tsx`, `src/core/repertoireAntiPrep.ts`, `src/components/PlaySparPanel.tsx`, `src/components/EvalGraphPanel.tsx`, `src/components/PlayerRatingModal.tsx`, `src/components/ChessBoardPanel.tsx`, `package.json` (`devDependencies`), `.github/workflows/ci.yml`.
- [x] **Opening Explorer ↔ Repertoire Coverage Sync (UI-haak):** Optionele `repertoireSans` + `onAddGapToDrill` props in `OpeningExplorerStrip.tsx` met `Gap`-pill en `+`-knop (`coverageGapBadge` / `addGapToDrill`). *(Volledige automatische praktijkafwijking-batch blijft uitbreidbaar.)*
- [x] **Thematische Eindspel- & Structuur-Sparring:** 1-klik `Spar this position` / `Spar deze stelling` knop (`data-testid="spar-this-position-btn"`) toegevoegd in `PlaySparPanel.tsx` voor elke gevorderde stelling (automatisch unrated training op huidige beurt met actieve engine/Elo/persona/coach-instellingen).
- [x] **Editorial Eval-Arc & Dataviz-Sluitsteen:** `EvalGraphPanel` `role="meter"` + `aria-valuetext`, `0.22`/`0.24` Light-safe fill opacities, `non-scaling-stroke` volatility-diamanten, klok-tooltip (`[%clk]`); `PlayerRatingModal` ronde `50`-pt Y-ticks + `#shamata-elo-area-grad` warm verloop; losse **Keyboard SAN-invoer** (`BoardSanInput.tsx`, `data-testid="chessboard-san-input"`, `0-0`/`0-0-0` + Chess960-ondersteuning). *(Extern/optioneel: online `@axe-core/playwright` devDependency.)*
- **Verificatiepoort `WP5.6` (`pre-release-design-gate` afronding):** Vitest PGN/FSRS-6/50-zetten-DTZ tests + `auditAccessibilityContract()` groen op Dark/Light + `1280×720`/`1400×900` PNG-inspectie (max. 20 PNG's).

#### `WP5.7` — `v3.1.0` Pre-Release Overhaul *(Na live gebruikerstest & `/vergadering` `2026-12-29` — 15/15 GO)*
- [x] **Klassieke Stukkensets Overhaul & Flagships:** `Modern Editorial`, `Atelier Minimal`, `Classical Book` en `Neo Geometric` verwijderd uit standaard bundel; `chessnut` (Apache-2.0) + `spatial` (MIT) offline gebundeld naast `Staunton Atelier` (afwerkingen); *Grandmaster Daylight* → `atelier` (Staunty), *Tournament Matte* → `ink_print` (Ink Engraving), met `chessnut` en `spatial` los kiesbaar; `savedThemes` v1→v2 & JSON-migratie; live bordkleuren op previews + brug naar Download Hub.
- [x] **Download Hub → Uitputtende 40+ Stukkensets-Browser:** Los component `DownloadHubPieceSetsTab.tsx` + `electron/pieceSetHub.ts` (`^[a-z0-9_-]{1,40}$`, whitelist SVG-sanitizer, atomische `<userData>/piece-sets/<id>/` opslag, frozen CSP `data:`-URI's, 2×2 preview, SPDX-badge, 1-klik *Use Now* / *Remove*).
- [x] **Alle 7 Outputs naar Topniveau (0 OS-Unicode):** Gedeelde `exportPieceVectors.ts` + vernieuwde `FAN_SYMBOL_DEFS_SVG`; upgrade `pdfDiagrams.ts` (WDL Largest-Remainder `100.0%`, B&W-labels, `[%clk]`), `pdfPrintTheme.ts` (compacte `1.Nf3` FAN), `coachWorksheetExport.ts` (`wrapDossierDocument`, coördinaten, bordflip, `ply <= 6`, beste-zet antwoordenblad), `museumCardExport.ts` (async `SVG → Canvas`, coördinaten), `pdfStudioDossiers.ts` (NL-labels, Scouting Wilson-CI bullet charts + 3×2 heatmap, Match SPRT-gauge, Horizon swing-chart).
- [x] **Algemene Zetspraak (`Move Speech` TTS) + TopBar `Tv`-knop:** `useMoveSpeech.ts` los van E-Board (`0` extra regels in `App.tsx`), toggle naast **Studio Sound** (`Board`-menu), `100ms` na `playChessSound`, `cancel()` + debounce, `board-sr-announcer` deduplicatie, spoiler-lock; `Focus`/`Tv`/`Ctrl+K` uniform `h-6 min-w-6` (`3px`-radius).
- [x] **Engine Manager Polish:** Shamata Profile `<select>` i.p.v. knoppensalade; **Multi-Engine Co-Autotune** (*Balance All (N)*); uitgebreid 10-kleuren **Board Arrow Color** palet + custom color picker.
- [x] **Lokale `v3.1.0` Sluitstenen & CI/Doc-Hygiëne:** *(Geverifieerd `2026-12-29`:)* `{from, to}` drag-drop `suppressSlideMoveRef` (`ChessBoardPanel.tsx` + `useBoardLayoutAndChrome.ts`), Zero-Hotlink Guard in `ci.yml` (incl. `raw.githubusercontent.com`/`lichess1.org` in `src/`), `pm_status.ps1` **0 warnings — CLEAN**, `"license": "MIT"` + `LICENSE`/`THIRD_PARTY_LICENSES.md` in `package.json` `build.files`, `README`/`CHANGELOG`/`EngineManif` op `3.1.0` (`gen13-v2-58m`, `avx2`), `release.yml` Linux asset-namen (`Shamata-*-linux-x64.{AppImage,deb}`), losse `release-macos.yml` auto-retry workflow, **Keyboard SAN-invoer** (`BoardSanInput.tsx`), én **Live Broadcast vertical sidebar-layout fix** (`LiveBroadcastStrip.tsx`: icon-only `Microscope` in compact 2×2 icoonraster voor leesbare spelersnamen, sleepbare breedte `240–440px` opgeslagen in `localStorage`, `flex-wrap` filterbalk zonder scrollbalk en `whitespace-nowrap` op `Clk`/`FLAG` badges).
- [x] **`v3.1.1` Live-QA Hotfix, Pure-White PDFs, `/test` & `/github-audit` (`2026-12-29`):** Nulklok-onderdrukking (`0:00:00`), stoppen bij afgeronde rondes, stabiele eenzijdige `--:--` tooltip over 1s-ticks (`useLiveBroadcast.ts`), `${gameId}:${kind}` alert-ontdubbeling, synchrone ECO-badge, *"Why Not?"*-weerleggingsfix, puur wit `#FFFFFF` papier + oningekaderde NAG's + transparante `.eval` + Museumkaart-kroonicoon, 7-poorts `/test` (`23-exhaustive-click-and-flow-audit.spec.ts`), `/github-audit` skill + `docs/site/` GitHub Pages polish + `engine-push-build.yml` guards + verse `v3.1.1` sample PDFs/PNGs.
- [x] **`v3.1.2` Studio GM-Commentaar, Pijlsynchronisatie, Cloud-Cache UX & Corpus Audit Gate (`2026-12-29`):** Harde blunder-guard (`>= 150 cp` / dwangmat), rustige terugname-/herwinst-detectie, exacte `#`/promotie/en-passant/rokade-notatie, `piece_eval` Wit-perspectief tekennormalisatie, aangescherpte `motifTagger.ts`/`positionTelemetry.ts`/`gmMetrics.ts`, `balanced`/`manageable`-ondersteuning, 100%-WDL + `Risk X/100` badges, stabiele `1·H`/`2·H`/`3·H` pijlen met gescheiden SVG-badges + `buildRenderableBoardArrows` extractie (`ChessBoardPanel.tsx <= 1250`), eerlijke Cloud `LOOKUP`/`CACHED`/`NO CACHE`/`REMOTE` statussen, én permanente 14-invariant / 32-stellingen corpus-audit (`128 → 0` schendingen) in `/test` en `/engine-release-audit`.
- [x] **`v3.1.3` Secondant/PDF-Commentaar Hotfix & Verse GM-Deep Samples (`2026-12-29`):** Strikte `createdOnPly1`/`exploitedOnPly1` causaliteit + pionfilter + payoff in `detectPin`, onderdrukte `"Strong find"`-spam in verloren/routine stellingen, ontdubbeling van Lichess ` | `-boilerplate (`[%clk]` & echte notities behouden), niet-geklemde display-evals (`+18.15` i.p.v. `+12.00`), geen `+0.00`, expliciete `Refutation of <move>`/`Weerlegging van <move>` labels, `decisive initiative` / `already lost position`-frasering, schone `Lichess Broadcast` PDF-headers, `secondantPdfCoherence.test.ts` (`PDF-INV-01..09`), 4 live Secondant probes in `audit_studio_corpus.mjs`, én opnieuw gegenereerde `v3.1.3` GM-Deep sample PDF's/PNG's voor zowel `README.md` als `docs/site/`.

#### `WP7` (`v3.1.4`) & `WP8` (`v3.2.0`) — Analyse Stress-Lab & Grootmeester-Analyse Diepgang *(Na `/vergadering` `2026-12-29`, 15/15 bevraagd)*
- **Golf A — `v3.1.4` (Vangnet, A1 & directe live fixes; 100% compatibel met `Shamata NNUE 1.0.0`):**
  - [x] **Tier-1 Analyse Stress-Lab (`< 5s` Vitest):** Metamorphic tests (`w↔b` kleurflip), corrupte `SHAMATA_JSON`/Cloud-fuzzing, arrow-legaliteit, EN/NL **Proza-Linter** (`|cp|>=250` vs. evenwicht/balance/sound, `a [aeiou]`, `een uitschakelen/zetdwang`, Dunglish, `<= 26` woorden/zin in PDF, `0` dubbele openers) en **2-Pass Cancel/Leak Harness** (`MultiPV=1` herstel, `0` spook-overlays/audio).
  - [x] **Tier-2 Deterministische Live Corpus & CI-Gates:** `audit_studio_corpus.mjs` op `Threads 1` + vaste `go nodes` (geen `movetime`-flakiness) met 25-PGN *Golden GM-Regression Corpus* (onderpromotie, en-passant, Lucena/Philidor, 50-zetten cursed-win, echte `!!` vs. triviale terugname); opname in `ci.yml` (`timeout-minutes: 15`) + `.github/workflows/stress-lab.yml` (`schedule` + `workflow_dispatch`, `timeout-minutes: 45`, `$GITHUB_STEP_SUMMARY`, `retention-days: 7`) + `docs/samples/` ↔ `docs/site/assets/` SHA-256 drift-gate.
  - [x] **A1 Eval-bewuste Studio-kop & 2-pass horizon-verificatie:** Eval-fase in Studio-kop/fallbacks, 2-pass uitsluitend op `Standard`/`Deep` (pre-start ETA op preset-kaarten, monotone 2-fase balk met `role="progressbar"` + gethrottled `aria-live="polite"`, atomische `[%eval]`+NAG-update, `0` rauw jargon in `Standard`).
  - [x] **Directe live contrast-, taal- & guard-fixes:** Gesplitste motief-grammaticatabel (`badge` + verbogen `clause` EN/NL — fixt `"een beslissende uitschakelen"` & `"a attraction sacrifice"`), `.nag-glyph[data-nag-code="7"]` (`□`) in `src/lightTheme.css`, `ShamataStudioPanel.tsx` in `themeParityAndReliefs.test.ts`, `EvalGraphPanel.tsx` (inline `darkColor` → theme-safe tokens, volatiliteitsdiamant gedempt bij `|cp| >= 400`/mat, `Last Book Move`-pil anti-clipping op `1280×720`), en `pm_status.ps1`-caps (`motifTagger.ts <= 2000`, `shamataStory.ts <= 1500`, `broadcastAnalysis.ts <= 1100`).
  - [x] **PDF/Visual Corpus Check:** Regenereren van `export-samples.spec.ts` (3 extreme partijen: scherp, positioneel, eindspel) met pagina-aantal/raster-diff check en `read_file` inspectie (`#FFFFFF`, `break-after: avoid`, geen weeskoppen).
- **Golf B — `v3.2.0` (Diepe domeinuitbreidingen beschermd door Stress-Lab):**
  - [ ] **Positionele motieven (`src/core/positionalMotifs.ts`):** Outposts, open lijnen/7e rij, slechte loper vs. goed paard, koningsveiligheid, eindspel-koningsactiviteit en ongelijke lopers/vesting-guard (houdt `motifTagger.ts <= 2000`; max. 2 zichtbare motiefregels op `1280×720`, detail in `<DisclosureAdvanced>`, hover overschrijft nooit `userShapes`, geen dekkende veldvlakken).
  - [ ] **Selectieve `MultiPV=2` voor echte `!` (`great`) & `!!` (`brilliant`):** Triviale-terugnamefilter, `MultiPV=1` herstel in `finally`, `great` toevoegen in `src/core/moveClassification.ts` + EvalGraph-markers (`>= 4.5:1` tekst / `>= 3.0:1` rand + unieke vorm), oningekaderd in PDF, `max. 3 highlights` per partij.
  - [ ] **Hybride `Last Book Move` & Syzygy `DTZ` + 50-zettenregel:** Polyglot + ECO + harde blunder-override (`loss >= 250 cp`); Syzygy combineert `|DTZ|` + `FEN halfmoveClock > 100` (`cursed-win`/`blessed-loss`) + `invertTablebaseCategory` met offline CI-fixtures en duidelijke club-tooltip.
  - [ ] **Community-boodschap (`r/chess` / `r/ComputerChess`):** Framing als *100% offline, deterministische, bord-geverifieerde analyse (nul LLM-hallucinaties)* met 2–3 concrete voor/na Stress-Lab voorbeelden.
- **Post-v3.2 (Bewust doorgeschoven):** TopBar voortgangspil voor achtergrond-runs (`src/App.tsx` `1980/2000` bewaken); optionele backwards-compatibele `Shamata-NNUE` per-depth `SHAMATA_JSON` + live `threat_move` (apart cross-repo overleg).

#### `WP6` — Externe Trust, Verse Captures, Security-Upgrades & Publieke Lancering (`$0` OSS-Stack) *(Alleen na lokale GO `WP1–WP5.7`)*
- [x] **Pages Workflow, Launch Kit, Sample Exports & README v3.1.0:** `.github/workflows/pages.yml` (auto-deploy op `push` naar `main`), `docs/site/index.html` (`v3.1.0` Win/Linux/macOS `$0`), `docs/archive/LAUNCH_KIT_v3.1.0.md` (SignPath OSS tekst, 5-schakers testkaart, Trap 1/2 Reddit-drafts), `docs/samples/` (4 sample PDF/PNG exports aanwezig), `README.md` + `CHANGELOG.md` gesynchroniseerd.
- [ ] **Extern — 15s GIF, Gratis SignPath OSS & Live Pages Check:** Neem de 15s *Best vs. Human* hero-GIF op, activeer `SIGNPATH_API_TOKEN` in `release.yml` en verifieer live GitHub Pages (`pages.yml`) na laatste `docs/site/` push.
- [ ] **Geïsoleerde Major Security-Upgrades:** Unsandboxed `electron` `36→45+` & `dockview-core` `4→8+` upgrade + `dist:win` + `test:e2e:unpacked` + Linux/macOS smoke.
- [ ] **5-Schakers Cold-Start Benchmark & Trap 1/2 Lancering:** Voer 5-schakers taaktest uit (mix club/toernooi/coach + `>= 1` Linux/macOS installatie; **Go-poort `>= 4/5`** voltooit eerste analyse en begrijpt Human WDL/Sharpness zelfstandig), gevolgd door **Trap 1 (`r/ComputerChess`)** + oproep Linux/Apple-Silicon & `eboard_trace.yml`-testers, en daarna **Trap 2 (`r/chess`)** met Windows & Linux als hero-platforms.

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
- **Architectuur & licenties:** `src/App.tsx < 2.000` regels, exact `7` runtime dependencies, `0` raw hexes in nieuwe/gemigreerde componenten, `0` hits op Trademark Compliance Guard (`X-FEN` / `Chess960 FEN` / `FIDE960` gebruiken), en `0` E-Board native C++ addons, Rust BLE sidecars, *"Certified"*-labels, `Square Off`, `DGT Centaur`, `Chessnut Evo/Move`, `ChessUp` of `Certabo`.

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
