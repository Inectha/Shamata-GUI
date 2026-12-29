# Shamata Unified Team — Vormgevings-`/vergadering`: "Gorgeous App & A Joy to Use" (`2026-12-29`)

> **Onderwerp:** Volledige, eerlijke vormgevings- & vakmanschapsaudit van de huidige UI (`docs/screenshots/dark-studio-analysis.png`, `light-studio-xray.png`, `welcome-onboarding.png`, `play-adaptive-elo.png`) om Shamata van *"degelijk en netjes"* naar ***"Gorgeous app" & "A joy to use"*** te tillen.  
> **Scope:** Alle **15 GUI-specialisten** (`shamata-*`) volledig bevraagd (6 primaire design/craft-specialisten in Fase 2 + alle 9 overige disciplines in Fase 3 verplichte open rondvraag).

---

## 1. Diagnose: Waarom nu "goed", maar nog niet "Gorgeous"?

1. **Loszwevende spelerbalken & dode ruimte rond het bord:** ~90px loze ruimte tussen `Topalov`/`Kasparov` en de bordranden, plus een overbodige `Chessboard ×`-tab erboven.
2. **Border-soup & knopsalade:** Bijna elke knop/chip draagt dezelfde harde 1px-rand. `Engines` stapelt 3 knoprijen (~110px); `MoveTreePanel` stapelt 4 header/footer-rijen; de bord-onderbalk propt 10 knopjes samen (kapt `B07 Pir...` af); toasts overlappen de MoveTree-footer.
3. **Functionele i.p.v. museum-dataviz:** Wit WDL-segment valt weg in Light, spierwitte `+1.04` PV-badges schreeuwen in Dark, `Balanced 37` staat als losse knop tussen acties, en `EvalGraph` oogt krap met botsende `Book`-pill.
4. **Kleine tactiele hobbels:** Handmatig slepen triggert `useIncomingMoveSlide` (dubbel-sprong), `BoardEvalBar` animeert `height` i.p.v. GPU `scaleY()`, houtgeluid speelt altijd op exact `1.0` pitch, en `MiniPreviewBoard` mist hover-intent debounce + thema-tokens.
5. **Verouderde screenshots:** `docs/screenshots/` toont nog `v2.3.0` (`Shamata NNUE 0.2.1`) i.p.v. `v3.0.1` (`NNUE 1.0.0`).

---

## 2. Besluitenmatrix (`WP5.5` vóór Lancering + `v3.2.0` Vervolg)

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **1. Hero Board Stage** (board-hugging player bars met `Cormorant Garamond`, materiaalbalans `+N`, aan-zet-indicator; luxe bordlijst/bevel + stuk-contactschaduw; `Chessboard ×` weg in presets; ECO-label niet afgekapt; gegroepeerde transportbalk) | **KEEP** | `visual-designer` + `design-lead` + `chess-domain-expert` | **`WP5.5` (`v3.1.0`)** | Voor/Na PNG-paren (`1280×720` & `1400×900`, 8 thema's + `1.25×`/`1.5×` DPI), 0 afgeknipte turn-rings |
| **2. Borderless Quiet Chrome** (3-laags oppervlakken `canvas → panel → card`, 70% minder 1px-randen, ghost toolbar-knoppen, `Engines` 3→1 rij + `⋯`, `MoveTree` 4→1–2 rijen + icon-only toggles, korte 1-woord tabs, `Untitled Study`, toasts niet over footer) | **MODIFY** | `design-systems` + `product-designer` + `ux-writer` + `accessibility` | **`WP5.5` (`v3.1.0`)** | WCAG 1.4.11 (`>= 3:1` hover/active/inputs), `@media (prefers-contrast: more)` 1px-herstel, `isAnalyzing` & escape altijd 1-klik zichtbaar, bestaande E2E `data-testid`'s intact |
| **3. Dataviz-Light Polish** (warm-ivoor PV-badges in Dark, 1px WDL-segmentrand in Light, `Sharpness` bij telemetrie, PV 1-klik invoegbaar in MoveTree) | **MODIFY** | `data-viz` + `design-systems` | **`WP5.5` (`v3.1.0`)** | 8-thema APCA/WCAG contrast-gate + `read_file` PNG-bewijs |
| **4. Low-Risk Tactile Delight** (drag-drop slide-suppressie met cancel/remount reset-guard, 70ms `BoardDragGhost` lift-shadow, GPU `scaleY()` eval-balk, ±3% houtgeluid `playbackRate`, 120ms hover-intent `MiniPreviewBoard` op theme-tokens) | **KEEP** | `interaction-motion` + `bug-hunter` | **`WP5.5` (`v3.1.0`)** | `prefers-reduced-motion`-safe, `v3.0.1` `slidePhase` watchdog + `02-workspaces-and-drills` groen |
| **5. Verse Captures & `<picture>` Dark/Light Hero** (`docs/screenshots/` verversen ná `WP5.5`, `<picture>` in `README.md`, echte captures in `docs/site/`, `pm_status.ps1` freshness-check) | **KEEP** | `github-lead` + `design-qa` + `community-comms` | **`WP6` (`v3.1.0`)** | `1400×900` Dark + Light captures zonder HUD/toasts/padlek vóór 15s GIF & Reddit-lancering |
| **6. Volledige Editorial Eval-Arc & `PlayerRatingModal` Gradient-Herbouw** | **MODIFY** *(naar `v3.2.0`)* | `data-viz` + `accessibility` | **`v3.2.0`** | Samen met `preserveAspectRatio`-fix, Clock-overlay & `role="meter"` |

---

## 3. Vangrails uit de Open Rondvraag (Alle 9 Overige Disciplines)

- **`shamata-app-pm`:** Bundel `WP5.5` vóór `WP6` (15s GIF + Reddit-lancering) in één `pre-release-design-gate` met `WP5`; schuif volledige Eval-Arc herbouw naar `v3.2.0`; houd `8/8` runtime deps intact.
- **`shamata-bug-hunter`:** Reset drag-drop slide-suppressie ook bij geannuleerde/illegale drops, promotie-cancel en Focus/workspace-remounts; migreer opgeslagen `localStorage`-layouts zonder `Chessboard ×`-breuk; behoud alle bestaande E2E `data-testid`'s; houd nieuwe UI-state buiten `App.tsx`.
- **`shamata-accessibility`:** Ghost-knoppen vereisen `>= 3:1` icoon/hover/active contrast; inputs/selects houden altijd `>= 3:1` rand; `2px` `:focus-visible` ring nooit geclipt door `overflow-hidden`; herstel 1px-grenzen onder `@media (prefers-contrast: more)`; `prefers-reduced-motion: reduce` = instant updates.
- **`shamata-ux-researcher`:** Absoluut **niet** in `⋯` verstoppen: (1) engine aan/uit (`isAnalyzing`) + elke moduslock-escape (Sparring/Bot/Review stoppen), (2) bord-transport + Flip + Workspace-preset + `Ctrl+K`.
- **`shamata-ux-writer`:** 1-woord Dockview-tabs (`Engines`, `Notation`/`Notatie`, `Eval`, `Studio`), `Horizon` + `Manage (1)`/`Beheer (1)` (fix NL-spatiefout), icon-only MoveTree toggles met tooltips, `Untitled Study` / `Nieuwe studie`, en lokaliseer `Command Palette`.
- **`shamata-chess-domain-expert`:** Board-hugging bars bevatten **materiaalbalans (`+N`) + aan-zet-indicator** (meedraaiend bij flip); contextuele zet-acties bevatten ook 1-klik `Promote` en snelle NAG (`!`, `?`, `±`); Multi-PV blijft 1-klik invoegbaar in MoveTree.
- **`shamata-design-qa`:** Voor/Na PNG-paren in `test-results/visual-designer/<timestamp>/` op `1280×720` & `1400×900` over 8 thema's + `data-custom-accent="true"`; `docs/screenshots/` pas ná Design QA PASS verversen.
- **`shamata-github-lead`:** Ververs `docs/screenshots/` direct na `WP5.5`, gebruik `<picture>` (`prefers-color-scheme`) in `README.md`, vervang abstracte CSS-board-demo in `docs/site/` door echte captures, en voeg screenshot-freshness check toe aan `pm_status.ps1`.
- **`shamata-community-comms`:** Wacht met de 15s GIF en Trap 1/2 Reddit-lancering tot `WP5.5` staat — we krijgen maar één eerste indruk op `r/ComputerChess` en `r/chess`.
