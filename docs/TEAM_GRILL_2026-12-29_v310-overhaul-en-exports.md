# Shamata Unified Team — `/vergadering`: `v3.1.0` Pre-Release Overhaul (`2026-12-29`)

> **Status:** **15/15 CONDITIONAL GO → Uitvoering gestart in `v3.1.0`** *(nog niet gereleased; alles wordt direct in `v3.1.0` gebouwd)*
> **Scope:** Alle **15 GUI-specialisten** (`shamata-*`) volledig bevraagd (6 primaire specialisten in Fase 2 + 9 overige disciplines in Fase 3 open rondvraag) + 3 aanvullende `EngineManagerModal`-punten uit de live gebruikerstest.

---

## 1. Besluitenmatrix

| # | Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **1** | **Stukkensets Overhaul & Flagships** (`Modern Editorial`, `Atelier Minimal`, `Classical Book`, `Neo Geometric` weg; standaard MIT/Apache-bundel: **Staunton Atelier** + afwerkingen, **Chessnut** [Apache-2.0] en **Spatial** [MIT]; *Grandmaster Daylight* → `chessnut`, *Tournament Matte* → `spatial`; `savedThemes` v1→v2 & JSON-migratie + SVG ID-prefixing) | **MODIFY** | `visual-designer` + `design-systems` + `design-lead` | **`v3.1.0` (`WP5.7`)** | `7/7` runtime deps, `>= 3:1` rim-contrast op `obsidian`/`mahogany`, migratie-Vitest, `THIRD_PARTY_LICENSES.md` |
| **2** | **Download Hub → Uitputtende Stukkensets-Browser** (40+ Lichess `lila` sets in `DownloadHubPieceSetsTab.tsx` + `electron/pieceSetHub.ts`; zoek/stijlfilter, 2×2 live preview op actieve bordkleuren, SPDX-badge, whitelist SVG-sanitizer, atomische offline opslag in `<userData>/piece-sets/<id>/`, 1-klik *Gebruik direct* + brug vanuit `ThemeStudioModal`) | **MODIFY** | `product-designer` + `app-pm` + `bug-hunter` + `github-lead` | **`v3.1.0` (`WP5.7`)** | `index.html` CSP bevroren, Zero-Hotlink Guard in `ci.yml`/`release.yml`/`pm_status.ps1`, XSS/path-traversal Vitest, `1280×720` 6-tab overflow `=== []` |
| **3** | **Alle 7 Output-kanalen naar Topniveau** (gedeelde klassieke vector-SVG + vernieuwde `FAN_SYMBOL_DEFS_SVG` voor Game Analysis PDF, Repertoire PDF, Opponent Scouting Dossiers, Horizon PDF, Engine Match PDF, Coach Worksheet en Museumkaart PNG; **0 OS-Unicode**; Coach Worksheet op `wrapDossierDocument` + coördinaten + bordflip + beste-zet antwoordenblad + `ply <= 6` filter; Museumkaart async `SVG → Canvas` + coördinaten; Scouting bullet charts + 3×2 heatmap + NL-labels; Match SPRT-gauge; Horizon swing-chart) | **MODIFY** | `design-lead` + `data-viz` + `chess-domain-expert` + `ux-writer` | **`v3.1.0` (`WP5.7`)** | Vitest (0 Unicode, `100.0%` WDL, NL-taalcheck, antwoordenblad) + `design-qa` `read_file` PNG-audit van Museumkaart (Dark/Light) & `printToPDF`-renders |
| **4** | **Algemene Zetspraak (`Move Speech` TTS) + TopBar `Tv`-knop** (`useMoveSpeech.ts` los van E-Board, `0` extra regels in `App.tsx`; toggle naast **Studio Sound** in `Board`-menu + `Ctrl+K`; `100ms` na `playChessSound`, `cancel()` + debounce, deduplicatie met `board-sr-announcer` & E-Board, spoiler-lock, Linux/NL→EN fallback; `Focus`, `Tv` en `Ctrl+K` uniform `h-6 min-w-6` en `3px`-radius) | **KEEP** | `accessibility` + `interaction-motion` + `design-systems` | **`v3.1.0` (`WP5.7`)** | Unit-tests (SAN/Chess960/ambiguïteit/spoiler-lock/cancel), `rect.height` assert in Playwright, `0px` TopBar-groei |
| **5** | **Lokale `v3.1.0` Restpunten & CI/Doc-Hygiëne** (geïsoleerd **Keyboard SAN-invoerveld**, drag-drop `{from, to}` slide-suppressie, vol ECO-label zonder `B07 Pir...`-afkapping, plus `README`/`SECURITY`/`pm_status.ps1` drift-fixes en `LICENSE`/`THIRD_PARTY_LICENSES.md` in `build.files`) | **MODIFY** | `app-pm` + `interaction-motion` + `accessibility` + `github-lead` | **`v3.1.0` (`WP5.7`)** | `tsc` (3 configs), `build`, `npm test`, `pm_status.ps1` (`0` warnings), Playwright `1280×720` & `1400×900` |
| **6** | **Engine Manager Polish** (Shamata Profile `<select>` i.p.v. knoppensalade; **Multi-Engine Co-Autotune** *Balance All Active (N)* met `concurrentSlots`; uitgebreid **Board Arrow Color** palet + custom color picker) | **MODIFY** | `product-designer` + `design-systems` + `app-pm` | **`v3.1.0` (`WP5.7`)** | `engineAutotune.test.ts` (`concurrentSlots >= 2`), `tsc`/`build`/`test` |

---

## 2. Oogst uit de Open Rondvraag (Alle 15 Disciplines)
- **`shamata-app-pm`:** Extraheer `electron/pieceSetHub.ts`, `DownloadHubPieceSetsTab.tsx` en `useMoveSpeech.ts` zodat monoliet-plafonds (`App.tsx < 2000`, `DownloadHubModal.tsx < 2420`, `electron/main.ts < 2190`) behouden blijven; `CUT` Electron/Dockview major upgrades naar aparte maintenance-release.
- **`shamata-bug-hunter`:** Whitelist SVG-sanitizer (`<script>`, `<foreignObject>`, `on*`, externe `href`), `^[a-z0-9_-]+$` path-guard, atomische `temp → rename` opslag met `hub:cancel`-cleanup, `data:image/svg+xml` in `museumCardExport.ts` (geen `file://` canvas-taint), `<defs>`-ID-prefixing in PDF's, `speechSynthesis.cancel()` bij scrubben.
- **`shamata-github-lead`:** Zero-Hotlink Guard ook in `ci.yml` + `pm_status.ps1:213` stapnaam-fix; blokkeer `raw.githubusercontent.com`/`lichess1.org` in `src/` (fetch uitsluitend in `electron/pieceSetHub.ts`); `"license": "MIT"` + `LICENSE`/`THIRD_PARTY_LICENSES.md` in `build.files`; sync `README`/`SECURITY`.
- **`shamata-design-lead` & `shamata-design-systems` & `shamata-visual-designer`:** Verwijder de 4 zwakke geometrische sets, bundel `chessnut` (Apache-2.0) + `spatial` (MIT) met ID-scoping en rim-contrast op `obsidian`; `savedThemes` v1→v2 + JSON-migratie vóór validatie; actieve bordkleuren op previews; verwijder `#EBC288`/`rounded-xl`; uniform `h-6` op TopBar.
- **`shamata-product-designer` & `shamata-ux-researcher`:** 6e tab `Piece Sets` / `Stukken` in Download Hub (enkelvoudige tabrij op `1280×720`, lazy IntersectionObserver previews), directe *"Meer sets…"* brug vanuit `ThemeStudioModal`, 1-klik *"Use Now"*, geen extra preview-modals per export.
- **`shamata-data-viz`:** `renderWdlBarHtml` Largest-Remainder (`100.0%`); *Scouting* met Wilson-CI bullet charts + 3×2 heatmap (`tabular-nums`, B&W-veilig); *Match* met SPRT LLR-gauge; *Horizon* met 1-Ply→Horizon swing-chart; *EvalGraph* marker-legenda & `[%clk]`-balk.
- **`shamata-chess-domain-expert`:** Coach Worksheet antwoordenblad repareert blunder-bug (toont beste zet/weerlegging + `ply <= 6` filter + bordflip + coördinaten); Museumkaart krijgt `a–h`/`1–8` coördinaten; `formatSanToFanHtml` dekt compacte `1.Nf3`/`1...Nf6`.
- **`shamata-accessibility` & `shamata-interaction-motion`:** Deduplicatie tussen `board-sr-announcer` en Move Speech TTS (geen dubbele spraak); `100ms` timing ná `playChessSound`; `{from, to}`-gekoppelde drag-drop slide-suppressie; geïsoleerde SAN-invoer; `h-6 min-w-6` (`24×24px`, WCAG 2.5.8) op Tv-knop.
- **`shamata-ux-writer`:** Vervang rauwe `d.id`, `"Peer"` en Engelse `FORCED`/`TRAP` pills in NL PDF's; vaste EN/NL paren (*Werkblad / Worksheet*, *Antwoordenblad / Answer Key*, *Move Speech / Zettenspraak*); korte SPDX-badges.
- **`shamata-design-qa` & `shamata-community-comms`:** Verplichte `read_file` PNG-audit van UI én gerenderde Museumkaarten + PDF-pagina's; eerlijke low-vision TTS-framing en zichtbare auteur/licentie-credits per set.

---

## 3. Scope-Guard (`CUT`)
- **Major `electron` (`36→45+`) en `dockview-core` (`4→8+`) upgrades** blijven bewust buiten `v3.1.0` (aparte geïsoleerde security-release).
- **Zware extra sparring-UI in `PlaySparPanel.tsx` (`1927/1960` r.)** schuift door naar een eigen module na `v3.1.0`.
