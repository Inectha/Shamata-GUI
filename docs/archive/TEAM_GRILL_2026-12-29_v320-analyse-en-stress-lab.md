# Shamata GUI Team — Formele Vergadernotulen (`/vergadering`)

- **Datum:** `2026-12-29`
- **Onderwerp:** Beoogde **`v3.1.4` / `v3.2.0`** analyse-verbeteringen & ontwerp van een **2-laags deterministisch Analyse Stress-Lab**
- **Scope:** `GUI` (alle **15/15** `shamata-*` specialisten bevraagd, strict read-only, nul broncode gewijzigd)
- **Actuele basis bij start:** App `v3.1.3` (tag live) + `main` (`bd9bd52`, nog niet getagd) + gebundelde `Shamata NNUE 1.0.0` (`eval_net=gen13-v2-58m`, `simd=avx2`, `schema_version=2`)
- **Agendapunten:**
  - **A1:** Studio-verhaal & evaluatiefase (eval-bewuste kop/fallbacks + 2-pass horizon-verificatie)
  - **A2:** Secondant-diepgang & motiefkwaliteit (positionele motieven, selectieve `MultiPV=2` voor `!`/`!!`, hybride `Last Book Move`, Syzygy `DTZ` + 50-zettenregel)
  - **A3:** 2-laags Analyse Stress-Lab (Tier-1 `<5s` Vitest + Tier-2 25-PGN deterministische live `shamata.exe`-corpus + CI/CD)
  - **A4:** Release-fasering, monolith-grenzen & Cross-Repo compatibiliteit (`Shamata NNUE 1.0.0` ↔ optionele toekomstige engine-uitbreiding)

> **Anti-nep-consensus verificatie:** Alle 15 GUI-specialisten hebben daadwerkelijk en onafhankelijk gereageerd (Fase 2: 6 primaire grills; Fase 3: 9 verplichte open rondvragen). Er zijn **geen** `Shamata-NNUE` engine-specialisten uitgenodigd (scope = `GUI`), dus voor eventuele engine-wijzigingen (`Post-v3.2`) is apart cross-repo overleg vereist.

---

## 1. Fase 2 — Primaire Specialist-Grills (6/6 ontvangen)

### 1.1 `shamata-chess-domain-expert` (`fd59d35a`)
- **Oordeel:** A1 `KEEP` · A2 `MODIFY` · A3 `KEEP` · A4 `KEEP`
- **Risico's & valkuilen:**
  - `openings.ts` (~100 regels) is te smal zonder Polyglot-fallback; een blunder in een obscure zijlijn vereist een harde blunder-override (`loss >= 250 cp`) zodat `Last Book Move` nooit misleidend wordt.
  - `!`/`!!`-inflatie op triviale terugnames en voor-de-hand-liggende heroveringen.
  - Syzygy vereist combinatie van `|DTZ|` én `FEN halfmoveClock > 100` (`cursed-win` / `blessed-loss`) plus `invertTablebaseCategory` per beurtkleur.
  - Atomic update van `[%eval]` én NAG tijdens 2-pass herberekening voorkomt eval↔NAG-drift.
- **Nieuwe ideeën:** 25-PGN *Golden GM-Regression Corpus* (onderpromotie, en-passant, Lucena/Philidor, 50-zetten cursed-win, echte `!!` vs. triviale terugname); guard voor ongelijke lopers / vestingstellingen (*fortress*).

### 1.2 `shamata-bug-hunter` (`c8ce790e`)
- **Oordeel:** A1 `MODIFY` · A2 `MODIFY` · A3 `MODIFY` · A4 `KEEP`
- **Risico's & valkuilen:**
  - `audit_studio_corpus.mjs` gebruikt nu `Threads 2` (niet-deterministisch); schakel naar `Threads 1` + vaste `go nodes` (geen `movetime`-flakiness).
  - Mid-cancel abort / state-lekkage tijdens 2-pass en `MultiPV=2` kan engine-opties (`MultiPV=1`) of de scoresheet vervuild achterlaten.
  - Blinde vlekken: Cloud-engines zonder `SHAMATA_JSON`, corrupte PV-strings, Chess960-rokades en illegale bordpijlen.
- **Nieuwe ideeën:** Tier-1 Vitest Metamorphic & Fuzz Gate (`<2s`: `w↔b` kleurflip, corrupte `SHAMATA_JSON`/Cloud-fuzzing, arrow-legaliteit) + Tier-2 nightly/pre-release live `shamata.exe` (`Threads 1` + `go nodes`, geen broze proza-snapshots); expliciet *2-Pass Cancel/Leak Harness*.

### 1.3 `shamata-design-lead` (`a1456845`)
- **Oordeel:** A1 `MODIFY` · A2 `MODIFY` · A3 `KEEP` · A4 `KEEP`
- **Risico's & valkuilen:**
  - *Zero Wall of Data* op `1280×720`: het stapelen van eval-fase, positionele motieven, `!`/`!!`, `Last Book Move` en `DTZ` op één kaart of cel overprikkelt het oog.
  - Rauwe termen (`DTZ`, `Pass 2`, `MultiPV`) in `Standard`-modus breken het *Calm Default*-principe (`SHAMATA_CONCEPT.md` §5.1).
- **Nieuwe ideeën:** Redactioneel tekstbudget in het Stress-Lab + visuele corpus-steekproef (3 extreme partijen: scherp, positioneel, eindspel) als Dark/Light `1280×720` PNG én puur witte PDF.

### 1.4 `shamata-product-designer` (`5d714454`)
- **Oordeel:** A1 `MODIFY` · A2 `MODIFY` · A3 `KEEP` · A4 `KEEP`
- **Risico's & valkuilen:**
  - Een lineaire `completed/total`-voortgangsbalk blijft stil of liegt tijdens 2-pass en `MultiPV=2`.
  - `BroadcastAnalysisModal` (`540px`, `82vh`) is al dicht; ongevraagde 2-pass in `Fast`-modus tast voorspelbaarheid aan.
- **Nieuwe ideeën:** Pre-start ETA op preset-kaarten (`Fast` / `Standard` / `Deep`); minimaliseren van lange runs naar een TopBar-voortgangspil (*Post-v3.2* i.v.m. `App.tsx 1980/2000`).

### 1.5 `shamata-ux-writer` (`99b8168f`)
- **Oordeel:** A1 `KEEP` · A2 `MODIFY` · A3 `KEEP` · A4 `KEEP`
- **Risico's & valkuilen (live bugs in broncode gevonden):**
  - Eval-blinde Studio-kop kan `-6.00` nog als *"Dynamisch evenwicht"* aankondigen.
  - **Live grammaticafouten in `secondantCommentary.ts`:** NL `"een beslissende uitschakelen van de verdediger"` en EN `"a attraction sacrifice"`.
  - Dunglish-resten (`outpost`, `last book move`) en clichés rond `!`/`!!`.
- **Nieuwe ideeën:** Geautomatiseerde EN/NL **Proza-Linter** in het Stress-Lab (`|cp|>=250` vs. `evenwicht/balance/sound`, `a [aeiou]`, `een uitschakelen/zetdwang`, Dunglish, `<= 26` woorden/zin in PDF, `0` dubbele zinsopeners); gesplitste motief-grammaticatabel (`badge` + verbogen `clause` voor EN en NL).

### 1.6 `shamata-app-pm` (`afbabc3f`)
- **Oordeel:** A1 `KEEP` · A2 `MODIFY` · A3 `MODIFY` · A4 `MODIFY`
- **Risico's & valkuilen:**
  - **Monolietgrenzen:** `src/App.tsx` staat op **`1980 / 2000`** (`0` nieuwe regels toegestaan), `electron/uciManager.ts` op **`1695 / 1750`**, en `src/core/motifTagger.ts` op **`1954`** (nog zonder cap in `pm_status.ps1`!).
  - Bundelen van A1–A4 in één release stapelt 4 risicodomeinen → **opsplitsen in `v3.1.4` vs. `v3.2.0`**.
  - Een harde `Shamata-NNUE` tag-koppeling zou `release.yml` onnodig blokkeren.
- **Nieuwe ideeën:** `pm_status.ps1`-caps toevoegen (`motifTagger.ts <= 2000`, `shamataStory.ts <= 1500`, `broadcastAnalysis.ts <= 1100`) + sample-PDF versie-sync check; `audit_studio_corpus.mjs` opnemen in `ci.yml`.

---

## 2. Fase 3 — Verplichte Open Rondvraag (9/9 ontvangen)

| Specialist | Concrete bevinding / blinde vlek |
| :--- | :--- |
| **`shamata-design-systems`** (`d5c10cf2`) | Gebruik `--sh-status-*`/`--sh-bg-*` tokens (nooit `--shamata-accent`) voor nieuwe analyse-badges. **Live Light-contrastlek:** `.nag-glyph[data-nag-code="7"]` (`□`) ontbreekt in `src/lightTheme.css`. Houd `!`/`!!` oningekaderd in PDF. Voeg `ShamataStudioPanel.tsx` toe aan `themeParityAndReliefs.test.ts` (scant nu slechts 5 panelen). |
| **`shamata-interaction-motion`** (`f61d5422`) | Hover/klik op positionele motieven mag nooit `userShapes` overschrijven (wis op `pointerleave`, `fen`-wissel of drag `dist >= 4px`). Monotone 2-fase voortgang zonder spook-audio of overlays na Cancel. Geen arcade-geluiden of knippereffecten op `!`/`!!`/`DTZ`. |
| **`shamata-data-viz`** (`2036aef9`) | **`EvalGraphPanel.tsx` live bugs:** (1) markers missen `!`/`!!` en gebruiken inline `darkColor` (Light/Sage-contrastlek); (2) volatiliteitsdiamant vuurt bij `|Δcp| >= 150` zelfs in besliste `+5 → +7` partijen (demp bij `|cp| >= 400` / mat); (3) `Last Book Move`-pil (`-translate-x-1/2` op `4%–96%`) clipt/overlapt `-3` Y-as bij zetten 1–2 op `1280×720`. Toon `MultiPV=2` gat (`Δ vs #2`, `tabular-nums`) progressief en geef `DTZ`-badge vaste breedte. |
| **`shamata-ux-researcher`** (`4acaecf1`) | Lineaire balk laat gebruikers denken dat 2-pass vastloopt → toon expliciet Pass 1/Pass 2. Clubspelers verwarren `DTZ` met mat-in-N en missen *waarom* `!!` uniek is. Valideer geloofwaardige `!`/`!!`-frequentie per partij en test of `Last Book Move` leest als theoriegrens i.p.v. kwaliteitsoordeel. |
| **`shamata-accessibility`** (`5acc7ca5`) | **`src/core/moveClassification.ts` mist `great` (`!`).** Eis `>= 4.5:1` tekst / `>= 3.0:1` rand + unieke vorm/glyph over alle 8 thema's + custom accents. Gebruik `role="progressbar"` + gethrottlede `aria-live="polite"` voor Pass 1→2 en gelokaliseerde `aria-label` op `!`/`!!`/`?!`. Eval-fasekoppen krijgen niet-focusbare `heading`/`separator`-rol zodat `MoveTreePanel`-toetsenbordnavigatie intact blijft. |
| **`shamata-visual-designer`** (`8b19809e`) | Maximaal 2 zichtbare motiefregels op `1280×720` (detail in `<DisclosureAdvanced>`). Nooit dekkende veldvlakken voor outposts/zwakke velden — alleen subtiele rand-/hoekmarkers onder `BoardArrowsLayer` (`z-10`), vrij van X-Ray (`z-[6]`), Pin (`z-[8]`) en E-Board (`z-[18]`). Forceer `break-after: avoid` en oningekaderde puur witte PDF-koppen. |
| **`shamata-design-qa`** (`dbbae418`) | Controleer via `read_file` op geregenereerde `export-samples.spec.ts` PNG's expliciet op weeskoppen, afgeknipte diagrammen (`break-inside: avoid`), pagina-explosie en puur wit `#FFFFFF`. Check `1280×720`/`1400×900` overflow + `move-tree-scroll <= 2px` + 8-thema/custom-accent matrix. Voeg deterministische pagina-aantal + raster-diff gate toe op `docs/screenshots/samples/`. |
| **`shamata-github-lead`** (`db0e9d57`) | 2-laags CI: voeg `audit_studio_corpus.mjs` + `<90s` Stress-Lab smoke toe aan `ci.yml` (`timeout-minutes: 15`) en maak `.github/workflows/stress-lab.yml` (`schedule` + `workflow_dispatch`, `timeout-minutes: 45`, `$GITHUB_STEP_SUMMARY`, `retention-days: 7`). Gebruik offline Syzygy-fixtures in CI. Voeg `docs/samples/` ↔ `docs/site/assets/` SHA-256 drift-gate toe in `ci.yml`/`release.yml`. |
| **`shamata-community-comms`** (`11882145`) | Temper *"Grandmaster Analysis"*-claims op `r/chess` en `r/ComputerChess` → positioneer als *100% offline, deterministische, bord-geverifieerde analyse (nul LLM-hallucinaties)*. Zet het Stress-Lab in als publiek bewijs met 2–3 concrete voor/na-stellingen en nodig taaie PGN's uit. Eén samenhangend verhaal (*"honest `!`/`!!` labels and grounded local commentary"*). |

---

## 3. Fase 4 — Concept-Toets, Conflictbeslechting & Scope-Guard

### Concept-Toets (`SHAMATA_CONCEPT.md`)
- **Geslaagd na aanpassing:** `SHAMATA_CONCEPT.md` §4 item 5 wordt aangescherpt van `max. 5 highlights` naar `max. 3 highlights per partij` om *Zero Wall of Data* en `!`/`!!`-geloofwaardigheid te beschermen, plus één verankerde zin over het 2-laags deterministische offline Analyse Stress-Lab.
- **Calm Default behouden:** Géén ruwe `MultiPV`/`DTZ`/`Pass 2`-jargon in `Standard`-modus; geavanceerde details blijven achter `<DisclosureAdvanced>` of tooltips.

### Doorgehakte trade-offs
1. **Één grote `v3.2.0` vs. twee golven (`v3.1.4` → `v3.2.0`):** Gekozen voor **2 golven**. Eerst het vangnet (`Stress-Lab`), A1 en de direct gevonden contrast-/taal-/EvalGraph-bugs laag-risico uitleveren in `v3.1.4`; daarna de diepe domeinuitbreidingen (`positionalMotifs.ts`, selectieve `MultiPV=2`, hybride boek, Syzygy) in `v3.2.0` onder bescherming van datzelfde Stress-Lab.
2. **Rijkdom vs. `1280×720` rust:** Max. 2 zichtbare motiefregels in Studio, max. 3 highlights per partij in de scoresheet, oningekaderde `!`/`!!` in PDF, en uitklapbare details via `<DisclosureAdvanced>`.
3. **Engine-afhankelijkheid vs. snelle GUI-releases:** De GUI blijft **100% compatibel met `Shamata NNUE 1.0.0`**. Eventuele `Shamata-NNUE` uitbreidingen (per-depth `SHAMATA_JSON`, live `threat_move`) zijn strikt optioneel en blokkeren nooit een GUI-release.

### Scope-Guard
- **Bewust `CUT`:**
  - Debug-/Stress-Lab UI-panelen binnen de productie-app.
  - Arcade-geluiden of knippereffecten op `!`/`!!`/`DTZ`.
  - Ruwe engine-termen (`DTZ`, `MultiPV`, `2-pass`) in standaard spelerproza.
  - Harde cross-repo engine-dependency die GUI-releases blokkeert.
  - Broze raw-proza snapshot-tests.
  - Dekkende (opaque) veldvlakken voor outposts/zwakke velden.
- **Geschoven naar `Post-v3.2`:**
  - TopBar voortgangspil om lopende `Standard`/`Deep`-analyses te minimaliseren (beschermt `src/App.tsx 1980/2000`).
  - Optionele `Shamata-NNUE` per-depth `SHAMATA_JSON` + live `threat_move` (vereist apart cross-repo overleg met `shamata-uci-gui-bridge` + `shamata-pm`).

---

## 4. Fase 5 — Besluitenmatrix

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **2-Laags Analyse Stress-Lab** (Tier-1 `<5s` Vitest metamorphic/fuzz/Proza-Linter/abort-harness + Tier-2 25-PGN `Threads 1` `go nodes` + `stress-lab.yml`) | `KEEP` / `MODIFY` | `shamata-bug-hunter` + `shamata-github-lead` + `shamata-chess-domain-expert` | **`v3.1.4`** | Vitest `<5s` groen; `audit_studio_corpus.mjs` in `ci.yml` (`timeout-minutes: 15`); `stress-lab.yml` (`schedule`/`workflow_dispatch`, `timeout-minutes: 45`, `retention-days: 7`) |
| **A1 Eval-bewuste Studio-kop & 2-pass horizon-verificatie** (`Standard`/`Deep` only, pre-start ETA, monotone 2-fase balk + `aria-live="polite"`) | `KEEP` / `MODIFY` | `shamata-chess-domain-expert` + `shamata-product-designer` + `shamata-ux-writer` | **`v3.1.4`** | 2-Pass Cancel/Leak Harness (`MultiPV=1` herstel, `0` ghost overlays); `|cp|>=250` ≠ evenwicht; atomische `[%eval]`+NAG |
| **Directe live fixes:** `badge`+`clause` grammaticatabel EN/NL, `.nag-glyph[data-nag-code="7"]`, `ShamataStudioPanel.tsx` in hex-gate, `EvalGraphPanel` contrast/`|cp|>=400` diamant-demping/`Last Book Move` anti-clipping, `pm_status.ps1` caps (`motifTagger<=2000`, `shamataStory<=1500`, `broadcastAnalysis<=1100`), SHA-256 `docs/samples/`↔`docs/site/assets/` | `KEEP` | `shamata-ux-writer` + `shamata-design-systems` + `shamata-data-viz` + `shamata-app-pm` + `shamata-github-lead` | **`v3.1.4`** | EN/NL Proza-Linter (`0` hits); `themeParityAndReliefs.test.ts`; `pm_status.ps1` `0` warnings; `1280×720` PNG check |
| **Positionele motieven (`src/core/positionalMotifs.ts`)** — outposts, open lijnen/7e rij, slechte loper vs. goed paard, koningsveiligheid, eindspel-koningsactiviteit, ongelijke lopers/vesting-guard | `MODIFY` | `shamata-chess-domain-expert` + `shamata-visual-designer` + `shamata-interaction-motion` | **`v3.2.0`** | `motifTagger <= 2000`; max. 2 motiefregels op `1280×720`; `userShapes` nooit overschreven; geen dekkende veldvlakken |
| **Selectieve `MultiPV=2` voor echte `!` (`great`) & `!!` (`brilliant`)** (triviale-terugnamefilter, `MultiPV=1` herstel, `moveClassification.ts` `great` toevoegen, EvalGraph-markers, oningekaderd in PDF) | `MODIFY` | `shamata-chess-domain-expert` + `shamata-accessibility` + `shamata-data-viz` | **`v3.2.0`** | Golden `!`/`!!` vs. terugname suite; WCAG `>=4.5:1` / rand `>=3.0:1` + unieke vorm; `<=3` highlights/partij |
| **Hybride `Last Book Move`** (Polyglot + ECO + blunder-override `>=250 cp`) & **Syzygy `|DTZ|` + `halfmoveClock > 100`** (offline CI-fixtures, `invertTablebaseCategory`) | `MODIFY` | `shamata-chess-domain-expert` + `shamata-ux-researcher` + `shamata-github-lead` | **`v3.2.0`** | Offline Syzygy cursed-win/blessed-loss tests; `Last Book Move` blunder-override test; club-leesbare tooltip |
| **Regeneratie sample-PDF's/PNG's + raster/pagina-aantal gate + eerlijke community-boodschap** | `KEEP` | `shamata-design-qa` + `shamata-community-comms` | **`v3.1.4` & `v3.2.0`** | `export-samples.spec.ts` + `read_file` inspectie + SHA-256 sync gate; *100% offline, deterministic, board-verified* |
| **TopBar voortgangspil (background minimize) & optionele `Shamata-NNUE` per-depth `SHAMATA_JSON` / live `threat_move`** | `POST-v3.2` | `shamata-product-designer` + `shamata-app-pm` (+ cross-repo NNUE) | **`Post-v3.2`** | Beschermt `App.tsx 1980/2000`; GUI blijft 100% compatibel met `Shamata NNUE 1.0.0` |
| **Debug/Stress-Lab UI in productie, arcade `!`/`!!`-geluid, raw jargon in Standard, harde engine-tag blokkade, raw proza snapshots, dekkende veldvlakken** | `CUT` | `shamata-design-lead` + `shamata-app-pm` | — | Definitief uitgesloten van scope |
