# Formele Teamvergadering (`/vergadering`) — GitHub Release `v3.0.0` GO / NO-GO

> **Datum:** `2026-12-28`  
> **Scope:** Alle **15 `shamata-*` GUI-specialisten** (6 primaire release-owners in Fase 2 + 9 disciplines in de verplichte Open Rondvraag in Fase 3) + cross-repo check op `Inectha/Shamata-NNUE` (`v1.0.0` live getagd op `2026-12-28T07:46:15Z`).  
> **Uitkomst:** **`GO MITS` → Alle 10 pre-push fixes doorgevoerd → `GO` voor `git push` + `tag v3.0.0`.**

---

## 1. Besluitenmatrix

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| Chess960 `Kf1+Rh1` `O-O` vs `Kg1` (PGN + E-Board `seenUci`) | **MODIFY (P0)** | `shamata-chess-domain-expert` | **`v3.0.0`** | `chess960RulesAndPgn.test.ts` + `chess960CastlingAndBle.test.ts` |
| `'minimal'` toevoegen aan `VALID_PIECE_SETS` + donkere voet-lijn | **MODIFY (P0)** | `shamata-design-systems` + `shamata-visual-designer` | **`v3.0.0`** | `v260ProWorkflowsAndArch.test.ts` + verse PNG QA |
| `coachWorksheetExport` paard=koning & `museumCardExport` solide witte glyphs + flip | **MODIFY (P0)** | `shamata-chess-domain-expert` + `shamata-visual-designer` | **`v3.0.0`** | `museumPawnAndWorksheet.test.ts` |
| WebSerial dubbele `select-serial-port` verwijderen & adapterklassen/wiring | **MODIFY (P1)** | `shamata-bug-hunter` + `shamata-design-qa` | **`v3.0.0`** | `EBoardDockPanel` + `chess960CastlingAndBle.test.ts` |
| `remoteUciClient.ts` CRLF-strip, `redirect: 'error'`, `4 MB` cap & `UCI_Chess960` | **MODIFY (P1)** | `shamata-bug-hunter` | **`v3.0.0`** | `v260ProWorkflowsAndArch.test.ts` |
| `ci.yml` `--timeout=180000 --retries=1`, `release.yml` multi-section notes + SignPath `run:` + `sync-engine.yml` manifest | **MODIFY (P1)** | `shamata-github-lead` + `shamata-app-pm` | **`v3.0.0`** | Live GitHub Actions `CI` + `Release Shamata` |
| `README.md`, `SECURITY.md`, `CHANGELOG.md`, `docs/site/`, `SUPPORTED_EBOARDS.md`, `SHAMATA_CONCEPT.md`, `USER_GUIDE.md`, `chaptersCore.ts`, `pm_status.ps1` `setupMatch` | **MODIFY (P1)** | `shamata-ux-writer` + `shamata-community-comms` + `shamata-app-pm` | **`v3.0.0`** | `pm_status.ps1` (`0` warnings) |
| `ShamataArchetypeStrip` lege rij, `App.tsx` `useState('3.0.0')`, `WelcomeModal` `Analyze`, `ChessBoardPanel` `isChess960` dep | **MODIFY (P2)** | `shamata-design-qa` + `shamata-interaction-motion` + `shamata-ux-writer` | **`v3.0.0`** | `tsc x3` + PNG QA |
| `experienceMode` standaard op `'standard'` i.p.v. `'pro'` | **KEEP `'pro'` (uitstel)** | `shamata-design-lead` + `shamata-ux-researcher` | **`v3.0.1`** | Behoudt groene CI E2E `09` & `19` zonder risico |

---

## 2. Oogst uit Open Rondvraag & Conflictbeslechting (`v3.0.1` Scope-Guard)
- **Bewust naar `v3.0.1` verschoven (niet-blokkerend voor `v3.0.0`):**
  - `experienceMode` `'standard'` first-launch default + `WelcomeModal` `Standard/Pro`-keuze + Help teller *"+X gevorderde secties"* (`design-lead`, `product-designer`, `ux-researcher`).
  - `chessboard-keyboard-root` cursor/selectie aankondigingen, focus-terugkeer na promotie, identieke `aria-live` strings (`accessibility`).
  - `EvalGraphPanel` mate-aware volatility-diamanten + Light contrast `dotColor`, `BoardEvalBar` `formatCanonicalWdl`, `pieceImpact.ts` signed self-block guard (`data-viz`).
  - `ModalShell.tsx` Light-thema backdrop (`design-systems`), drag-ghost auto-clear op vlagval (`interaction-motion`).
- **Externe afhankelijkheden buiten code:** SignPath OSS token, fysieke hardware traces (`Community-Verified`), online Dependabot majors (`electron`/`dockview-core`), macOS ARM64 notarization runner.

---

## 3. Goedkeuring (`GO`)
Alle **15 specialisten** zijn gehoord; alle blokkerende `P0/P1`-punten zijn opgelost en geborgd met automatische tests. Lokaal geverifieerd op `tsc ×3`, `build`, `60/60` Vitest, Playwright + PNG QA, `dist:win` `3.0.0`, `win-unpacked` smoke (`5/5`), en `pm_status.ps1` (`0` warnings).
