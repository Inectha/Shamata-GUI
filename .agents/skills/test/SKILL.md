---
name: test
description: >-
  Voer de volledige Shamata dieptetest en uitputtende elk-klikje/elk-menu/elk-paneel/elke-modal
  audit uit (/test of /full-test-suite). Test deterministisch alle TypeScript-compilers,
  productiebuild, alle Vitest unit/contract-suites, alle 5 topbar-menu's, alle 4 pijlers,
  alle 14 Dockview-panelen, alle modals, toetsenbord-SAN, live broadcasts (inclusief stress &
  eenzijdige/0:00:00 klokken), Shamata Studio & "Why Not?" weerleggingen, thematisch sparren,
  pure-white PDF-exports en de PM-audit.
---

# Shamata Full Test Suite & Exhaustive Click Audit (`/test` / `/full-test-suite`)

Activeer dit protocol zodra de gebruiker `/test`, `/full-test-suite` of een uitputtende elk-klikje / diepgaande app-audit vraagt.

## Modi
- **`/test`** (standaard — ~2–3 min): Draait Fase 1 + Fase 2 + Fase 3 (volledige typechecks, build, alle 68+ Vitest suites inclusief `shamataStoryCoherence.test.ts`, `secondantPdfCoherence.test.ts` en `cloudEngineUx.test.ts`, live corpus-audit `node scripts/audit_studio_corpus.mjs` (32 Studio + 4 Secondant probes), uitputtende elke-klik/menu/paneel/modal/flow Playwright Electron-audit `23-exhaustive-click-and-flow-audit.spec.ts` en `pm_status.ps1`).
- **`/test full`** of **`/full-test-suite`** (pre-release dieptetest): Draait **alles** inclusief alle 25+ Playwright E2E-specs (`-AllE2E`) + `node tests/e2e/generateReport.mjs`.
- **`/test unpacked`** (release-kandidaat): Draait tegen `release/win-unpacked/Shamata.exe` (`-Unpacked`).

## Uitvoeringsprotocol (5 Fasen)

### Fase 1 — Voorbereiding & Runner
Start het geautomatiseerde testscript vanuit de workspace-root:
- Standaard (`/test`):
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\.agents\skills\test\scripts\run_full_test.ps1
  ```
- Volledige 25+ spec suite (`/test full` / `/full-test-suite`):
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\.agents\skills\test\scripts\run_full_test.ps1 -AllE2E
  ```
- Release-kandidaat (`/test unpacked`):
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\.agents\skills\test\scripts\run_full_test.ps1 -AllE2E -Unpacked
  ```

### Fase 2 — Wat de Uitputtende E2E-Audit (`tests/e2e/specs/23-exhaustive-click-and-flow-audit.spec.ts`) Verplicht Test
1. **Alle 5 Topbar-Menu's (`File`, `Board`, `Analysis`, `Workspace`, `Help`):**
   - Opent elk menu, controleert `auditOpenTopbarDropdown(i)` (0 clipping, 0 overflow, 0 verticale scroll).
   - Klikt alle veilige toggles (`Flip`, `Sound`, `Move Speech`, `X-Ray`, `Engine Arrows`, `Board Move Badge`, alle 4 `Board Bar Modes`, `Player Strips`, `Transport Bar`, `Experience Mode` Standard↔Pro, `Focus F11`, `Broadcast Presentation`, `Light/Dark`, `EN ↔ NL` live taalwissel en terug).
2. **Alle 4 Workspace-Pijlers & Alle 14 Dockview-Panelen:**
   - Schakelt door `Analysis`, `Prep`, `Arena`, `Live & Bot`, zet `Experience Mode` op `Pro`, opent elk van de 14 panelen uit het `Workspace`-menu en controleert op `1280×720` én `1400×900` op `auditLayoutOverflow()`, `auditDocumentOverflow()`, `auditDockviewTabClipping()` en `0` runtime/console-fouten.
3. **Elke Modal (Open → Interactie → Escape/Sluiten zonder achterblijvende overlay):**
   - `Welcome / Player Profile`, `Board Setup` (incl. Chess960/Reset), `Theme Studio` (incl. licht/donker & accent), `Engine Manager` (Shamata NNUE aanwezig), `Database Browser`, `Download Hub` (alle 4 tabs: PGN, Books, Engines, Pieces), `Live Broadcasts`, `Opponent Prep`, `Repertoire Studio`, `Horizon Minimax`, `E-Board Setup`, `Help Manual`, `Update Modal`, `Command Palette (Ctrl+K)`.
4. **Alle Kernflows (End-to-End Interactie):**
   - **Bord & Notatie:** Keyboard SAN (`e4`, `e5`, `Nf3`, `Nc6`), transportknoppen (`|<`, `<`, `>`, `>|`, flip), alle Notatie-toggles (`Eval`, `Comments`, `Clocks`, `Badges`, `Collapse`), `Annotate Move`, `Copy FEN/PGN`.
   - **Live Analyse, Analyze Game & "Why Not?" Weerlegging:** Laadt een partij met een echte blunder, draait live engine-analyse (Shamata NNUE), test `First Your Plan`, `Sharpness / WDL`, en klikt op de weerleggingsknop (zowel vóór als na de foutzet) zonder cursorverspringing.
   - **Thematisch Sparren (`Spar this position`):** Speelt enkele zetten, klikt `spar-this-position-btn`, doet een zet, breekt netjes af en verifieert dat het bord niet gelockt blijft (`canMove`).
   - **Live Broadcast Stress & Klokhygiëne:** Mockt 60+ live borden (inclusief `0:00:00` DGT-sentinel, eenzijdige ontbrekende klok zoals Kunz–Khandhar, dubbele voornamen in tijdnood, afgeronde ronde) en verifieert volledige toernooititel, 2×2 iconen, nul `0:00:00`, stabiele `--:--` over meerdere 1s-ticks, ontdubbelde alert-pills en snelle klikrespons.
   - **Pure-White Printer-Vriendelijke PDF-Export:** Exporteert een échte PDF via `files:exportPdf`, verifieert geldige `%PDF-`-bytes en 0 crèmekleuren / 0 vierkante NAG-kaders.

### Fase 3 — Rapportage & Triage
Presenteer altijd een helder, scanbaar **Audit Scorecard** aan de gebruiker:
- Tabel per fase (`Typecheck`, `Build`, `Vitest`, `Exhaustive Click E2E`, `Full E2E` indien gedraaid, `PM Audit`) met exacte aantallen & status (`PASS`/`FAIL`).
- Exact overzicht van geteste kliks/menu's/panelen/modals/flows.
- Eventuele gevonden `P0` / `P1` / `P2` bugs met exacte reproductiestappen en direct fix-voorstel.
- Expliciet **Go / No-Go** oordeel.

### Fase 4 — Zelflerende Borging
Werk bij nieuwe bevindingen direct `.agents/skills/bug-hunter/hunt-memory.json` en `.agents/skills/bug-hunter/HUNT_PLAYBOOK.md` bij, en voeg elke nieuwe ontdekte regressie direct toe aan `tests/e2e/specs/23-exhaustive-click-and-flow-audit.spec.ts` zodat `/test` elke ronde sterker wordt.

## Dekking vs. Bekende Blinde Vlekken (Snelle `/test` vs. `/test full`)
- **Bewust snel in `/test` (~1,5–2 min):**
  - `Analyze Game` draait op **`Fast (200 ms/zet)`** via de gebundelde `shamata.exe` om de end-to-end flow (evaluaties, `.nag-glyph`-tekens, Broadcast-commentaar, `Why Not?`-weerleggingspijlen en PDF-export) betrouwbaar te verifiëren. Gebruik `Standard`/`Deep` alleen voor handmatige grootmeesterdiepte.
  - Thema-toggle in `/test` test `Light ↔ Dark` plus 0 overflow op `1400×900` & `1280×720`.
  - Uitbreidingen nu direct afgedekt in `23-exhaustive-click-and-flow-audit.spec.ts`: in-modal `<select>`-dropdowns (`broadcast-game-result`, `broadcast-game-sort`, `broadcast-tour-status`), `File` → Museumkaart (`.PNG`) & Coach Werkblad (`.HTML`) menu-triggers, en `First Your Plan` smoke-stap (spoiler-lock + schone exit).
- **Afgedekt via `/test full` (`/full-test-suite`) of losse visuele check:**
  - Volledige 10-thema + custom-accent WCAG/APCA contrastmatrix (`09-visual-themes-and-contrast.spec.ts`).
  - Volledige `360° Decision Drill` & FSRS-6 flow (`13-fsrs-and-plan.spec.ts`).
  - Visuele PDF-rasterinspectie via `tests/e2e/renderExportSamples.mjs` + PNG-controle (`read_file`), aanvullend op de `%PDF-`-bytecheck en pure-white HTML/SVG invariants.
  - Volledige GM-Deep showcase-PDF hergeneratie & sync naar `docs/samples/`, `docs/screenshots/samples/` en `docs/site/assets/`: `.\node_modules\.bin\playwright.cmd test --config=tests/e2e/capture/playwright.capture.config.ts export-samples.spec.ts` gevolgd door `read_file` op `docs/samples/Shamata-Game-Analysis-Sample.pdf`.
