# Shamata Unified Team — `/vergadering`: Kleurenthema's, Paletten & Schaakstukken (`2026-12-29`)

> **Onderwerp:** Diepgaande audit van alle 8 UI-kleurenthema's, accent-paletten, 10 bordthema's + 6 texturen, 9 stukkensets (`src/core/themePresets.ts`, `src/components/ChessPieces.tsx`) en `ThemeStudioModal.tsx` — om ook kleur, materiaal en schaakstukken op topniveau te brengen.  
> **Scope:** Alle **15 GUI-specialisten** (`shamata-*`) volledig bevraagd (6 primaire specialisten in Fase 2 + alle 9 overige disciplines in Fase 3 verplichte open rondvraag).

---

## 1. Belangrijkste Ontdekkingen uit de Code-Audit

1. **Kritiek licentie- & offline-risico (`@ultrachess/pieces`):** Staat in `package.json` `dependencies`, maar blijkt **geen lokale SVG's** te bevatten — het hotlinkt PNG's vanaf `images.chesscomfiles.com`! Direct verwijderen (`8 → 7` runtime deps) + **Zero-Hotlink Guard** in `licenseHygiene.test.ts` & `pm_status.ps1`.
2. **Omgekeerde Light-elevatie & palet-zwaktes (`src/index.css`):**
   - In `light`, `light_cool` en `light_sage` is `--sh-bg-elevated` nu *donkerder* dan `--sh-bg-panel` → kaarten zakken weg i.p.v. op te tillen.
   - `dark_oled` app (`#070707`) vs. surface (`#0A0A0A`) scheelt slechts 3 RGB-stappen.
   - `dark_burgundy` gebruikt pastelroze `#F2A7B5` tegen warm terracotta `#D98E79`.
   - `data-custom-accent="true"` stuurt lichte swatches (`#C99A5B`, `#DDA14F`) ongeclamped door naar `--sh-accent-text` op Light-thema's.
3. **Stuk↔veld & coördinaat-contrast (`ChessPieces.tsx`):**
   - Op `obsidian` (`#2A2724`) zakken donkere stukken van `atelier`/`tournament`/`ink_print`/`minimal` onder `1.3:1`; in `burgundy_dgt` versmelten `royal_wood` en `mahogany`.
   - Bordcoördinaten op `obsidian`, `walnut`, `nordic`, `olive` en `emerald` zakken onder WCAG AA `4.5:1`.
4. **7 van 9 stukkensets zijn kleur-tints van slechts 2 SVG-geometrieën:** Alleen `staunty.svg`, `standard.svg` en `minimal` zijn eigen silhouetten. Schakers missen echte variatie in klassieke silhouetten (los van kleur/materiaal) en 2-laags contactschaduw.

---

## 2. Formele Besluitenmatrix (`WP5.5` in `v3.1.0` + `v3.2.0` Vervolg)

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **1. Verwijder `@ultrachess/pieces` (`8 → 7` deps) + Zero-Hotlink Guard** | **CUT** *(dep)* / **KEEP** *(guard)* | `app-pm` + `github-lead` + `visual-designer` | **`WP5.5` (`v3.1.0`)** | `licenseHygiene.test.ts` + `pm_status.ps1` blokkeren externe piece-CDN's en `@ultrachess/pieces` |
| **2. Palet- & Elevatie-Herkalibratie (8 UI-thema's + adaptieve `color-mix` accenttekst)** | **MODIFY** | `design-systems` + `data-viz` + `accessibility` | **`WP5.5` (`v3.1.0`)** | Light `#E8E0D2`→`#F6F2EA`→`#FAF7F1`→`#FFFDF9`; `Warm Studio` espresso; `dark_oled` scheiding; `dark_burgundy` `#E8B09C`; `EvalGraph` Light-opacity `0.22–0.28` + WDL 1px-rand |
| **3. 2-Laags Contactschaduw + Adaptieve Rim-Stroke (`>= 3.0:1`) + Coördinaten (`>= 4.5:1`)** | **MODIFY** | `visual-designer` + `accessibility` + `interaction-motion` | **`WP5.5` (`v3.1.0`)** | Statisch op 64-grid (0 GPU-stotter, lift alleen op `DragGhost`); Vitest `10 × 9` contrast-matrix groen; `obsidian`/`mahogany` PNG-bewijs |
| **4. 3 Haakjesloze Flagship Bundles + 1–2 geverifieerde offline MIT/CC0/clean-room SVG-silhouetten** | **MODIFY** | `design-lead` + `ux-writer` + `chess-domain-expert` | **`WP5.5` (`v3.1.0`)** | *Grandmaster Salon*, *Grandmaster Daylight* (geen `(Light)`), *Tournament Matte*; SPDX-check in `THIRD_PARTY_LICENSES.md` (geen GPL/CC-BY-SA of `"Chess Merida"`); 1-klik Light/Dark-toggle + dynamische `.length`-teller |
| **5. Volledige *Silhouet × Finish*-scheiding, 2-Tier `ThemeStudioModal` & `i18n.ts` thema-keys** | **MODIFY** *(naar `v3.2.0`)* | `product-designer` + `bug-hunter` + `ux-writer` | **`v3.2.0`** | `shamata.savedThemes.v1 → v2` migratie-map + Vitest; `MiniPreviewBoard` op theme-tokens; 12 color pickers onder `DisclosureAdvanced`; `K/Q/N` 2-velden preview |
| **6. Launch Hero-Duo & 3-Koloms Flagship Strip (`README.md` & Reddit)** | **KEEP** | `community-comms` + `github-lead` + `design-qa` | **`WP6` (`v3.1.0`)** | Cover: *Grandmaster Daylight* (Warm Parchment + walnoot); Slide 2: *Grandmaster Salon* (Dark + klassiek silhouet); `1400×900` PNG-audit |

---

## 3. Oogst uit de Open Rondvraag (Alle 9 Overige Disciplines)

- **`shamata-app-pm`:** Verwijder `@ultrachess/pieces` (`8→7` deps), fix Light-elevatie + `obsidian`-contrast + 3 Flagships in `WP5.5` (vóór `WP6` captures), en schuif volledige *Silhouet × Finish*-matrix + 2-tier `ThemeStudioModal` naar `v3.2.0`; voeg Zero-Hotlink Guard toe in `pm_status.ps1` + `release.yml`.
- **`shamata-bug-hunter`:** Eis een `v1 → v2` migratie-map voor `shamata.savedThemes.v1` / `parseImportedThemeProfile()` bij *Silhouet × Finish*; fix `MiniPreviewBoard.tsx` (geeft nu geen `finish` door en gebruikt hardcoded `#1A1917`); `pdfDiagrams.ts` gebruikt eigen inline SVG (geen crash-risico).
- **`shamata-interaction-motion`:** Houd 2-laags contactschaduw statisch op de 64 bordvelden (geen `filter`-animatie op het grid); til schaduw uitsluitend op bij `DragGhost` (`translate3d` + `scale(1.06)`); schakel `data-theme`/`data-tone` atomair zonder layout-flits.
- **`shamata-data-viz`:** Schaal `EvalGraphPanel` Light-opacity naar `0.22–0.28` op `#FFFDF9`, geef WDL Wit-segment een `1px` rand, en toets `blunder`/`mistake` op geherkalibreerd `dark_burgundy` en `inaccuracy` op `#FFFDF9`.
- **`shamata-ux-researcher`:** Minuut-1 default met herkenbaar klassiek silhouet + rustig walnoot/Warm Studio; 2-tier `ThemeStudioModal` voldoet aan Hick's Law (click-count `<= 2`, max 4 zichtbare silhouetten, 12 color pickers ingeklapt).
- **`shamata-ux-writer`:** Haakjesloze namen (*Grandmaster Daylight* / *Grootmeester Daglicht* i.p.v. `(Light)`), alle thema-/accentnamen naar `i18n.ts` (`theme.*`), en `.length` interpoleren i.p.v. hardcoded `"8 stijlen"`.
- **`shamata-design-qa`:** Vitest `10 × 9` contrast-matrix + offline SVG-gate (12 stukken, `viewBox`, 0 externe URL's) + Playwright `theme-piece-matrix` op `1280×720` & `1400×900` incl. `obsidian`/`mahogany` PNG-inspectie via `read_file`.
- **`shamata-github-lead`:** Verifieer echte MIT/CC0/clean-room SPDX (pas op voor Lichess `cburnett` CC-BY-SA/GPL en vermijd letterlijke `"Chess Merida"` i.v.m. `licenseHygiene.test.ts:55`); voeg 3-koloms Flagship Bundles strip toe aan `README.md`.
- **`shamata-community-comms`:** Post bij lancering altijd het **Light + Dark duo** (*Warm Parchment / Grandmaster Daylight* als cover-slide op `r/chess`, *Grandmaster Salon Dark* als tweede slide / `r/ComputerChess` hero).
