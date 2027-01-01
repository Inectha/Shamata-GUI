# Teamvergadering (`/vergadering`) — Volledige Tijdcontroles & CED/JCER Engine Match GUI

> **Datum:** `2027-01-01` · **Scope:** GUI (alle **15/15** `shamata-*` specialisten bevraagd, strict read-only)  
> **Mandate:** Ontwerp, architectuur, risicobeheersing, Scope-Guard en `ROADMAP.md`-borging (`v3.3+`).  
> **Canoniek kompas:** [SHAMATA_CONCEPT.md](../../SHAMATA_CONCEPT.md)

---

## 1. Deelnemers & Coverage (15/15 GUI-specialisten)
- **Fase 2 — Primaire Grill:** `shamata-design-lead`, `shamata-product-designer`, `shamata-chess-domain-expert`, `shamata-data-viz`, `shamata-bug-hunter`, `shamata-app-pm`.
- **Fase 3 — Verplichte Open Rondvraag:** `shamata-design-systems`, `shamata-interaction-motion`, `shamata-ux-researcher`, `shamata-ux-writer`, `shamata-accessibility`, `shamata-visual-designer`, `shamata-design-qa`, `shamata-github-lead`, `shamata-community-comms`.

---

## 2. Geverifieerde Code-bevindingen (Basis)
1. `formatClockMs(ms)` ([PlaySparPanel.tsx:93-98](../../src/components/PlaySparPanel.tsx#L93-L98)) toont alleen `MM:SS` (`90:00` i.p.v. `1:30:00`) en mist `tabular-nums` + `performance.now()`-driftbescherming.
2. `PlaySparPanel.tsx` telt **1.955 regels**, bevat hardcoded `#C99A5B`/`#161514`/etc. hex-accenten, labelt `15+10` onterecht als *Classical/Klassiek* (i.p.v. **Rapid**), en `EngineMatchPanel.tsx` is slechts een 12-regelige wrapper.
3. `src/core/engineMatch.ts` bevat al `EngineMatchFormat` (`'1v1' | 'gauntlet' | 'round-robin'`), `buildTournamentPairings`, `computeTournamentStandings` (Bradley-Terry MLE) en `pentanomialCounts` (`ww/wd/wlOrDd/ld/ll`), maar mist UI-koppeling en kent twee subtiele bugs:
   - `computeTournamentStandings()` indexeert op `c.engineId` en skipt `ia === ib` → **mirror-/variant-deelnemers vallen stil weg**.
   - `computeSprtStatus()` paart sequentieel (`2*i`, `2*i+1`) → **corrupte pentanomial LLR bij out-of-order concurrency**; variantievloer `0.015` vervormt LLR bij hoge remisefrequentie.
4. `checkMatchAdjudication()` ([engineMatch.ts:215-258](../../src/core/engineMatch.ts#L215-L258)) retourneert hardcoded NL-strings i.p.v. EN-first/taal-neutrale reason-codes.
5. Hardware-limieten in `PlaySparPanel.tsx` staan vast op `[1, 2, 4]` threads en `[32, 64, 128, 256]` MB hash; adjudicatie is één samengevoegde checkbox.

---

## 3. Concept-Toets (`SHAMATA_CONCEPT.md`)
- **Identiteitsbewaking:** Engine-testing hoort strak binnen **Pijler 3: Arena & Training** (onder `Pro` / `<DisclosureAdvanced>`), **geen 5e pijler** en **0 extra topbar-knoppen**.
- **Zero Wall of Data & `1280×720`-baseline:** Een `N×N` Round-Robin kruistabel, multi-engine roster of per-engine UCI-opties horen **nooit** in een `300px` Dockview-zijbalk; ze krijgen een dedicated `EngineTournamentModal` (`<ModalShell>`, `max-w-4xl`).
- **Eerlijke framing:** Presenteer Engine Match bij `r/ComputerChess` / CED niet als vervanger van `cutechess-cli` voordat crash-herstel, tijdverlies en determinisme extern bewezen zijn.

---

## 4. Formele Besluitenmatrix

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **A. Play & Spar Tijdcontroles** (`<optgroup>` Bullet/Blitz/Rapid/Classical, `15+10`→Rapid, Custom, FIDE `40/90+30+30s`, `h:mm:ss`, PGN `40/5400:1800+30`, `performance.now()` delta's) | **`MODIFY`** | `product-designer` + `chess-domain-expert` | **`v3.3`** | Unit tests (`timeControl.ts`, multi-stage overgang, `h:mm:ss` jitter) + `1280×720` PNG |
| **B1. Architecturale splitsing & Toernooiformaten** (`PlaySparPanel` splitsen naar `components/match/*`, `EngineMatchPanel` loskoppelen, `EngineTournamentModal` met 3 tabs: *Roster & Pairing*, *Crosstable & Stats*, *Games & Export*, `contenderKey` i.p.v. `engineId`) | **`MODIFY`** | `design-lead` + `bug-hunter` + `data-viz` | **`v3.3`** | `0` regels in `App.tsx`, mirror-variant kruistabel unit-test, `auditLayoutOverflow() === []` |
| **B2. CED-tijdcontroles, EPD/PGN Suites, Adjudicatie & SPRT-viz** (`fixedNodes`/`fixedDepth`, gepaarde EPD/PGN suites met kleurwissel & optionele eval-filter, losse Draw/Resign/Syzygy-adjudicatie + reason-codes, pentanomial micro-histogram + `H0 ← 0 → H1` bar + `LOS` 1 decimaal) | **`MODIFY`** | `chess-domain-expert` + `data-viz` + `ux-writer` | **`v3.3`** | Pair-integriteit test, Syzygy graceful fallback in CI, `i18n.ts` EN/NL pariteit & NL-lengte check |
| **B3a. Test-integriteit, PGN Auto-Save & Diagnostics** (`Ponder` standaard UIT, `Clear Hash` standaard AAN, `Threads 1..32` / `Hash 32..8192 MB` met RAM-hint, per-engine UCI overrides, crash-safe append-only PGN + `match-journal.json` resume, 1-klik *Export Diagnostics*, *Last-used preset*) | **`KEEP` / `MODIFY`** | `bug-hunter` + `app-pm` + `community-comms` | **`v3.3`** | 100+ partijen stress/abort/reload test, `canMove` unlock check, auto-save PGN round-trip |
| **B3b. Multi-core Concurrency (`concurrency > 1`)** (geïsoleerde `match_w{n}_a/b` worker-pool, `pairId` + `slot` voor SPRT, audio-deduplicatie) | **`CUT` (in `v3.3`) → `v3.4+`** | `app-pm` + `bug-hunter` + `interaction-motion` | **`v3.4+`** | Geïsoleerde UCI worker-pool + out-of-order `pairId` SPRT test + stress-lab nightly |
| **Design-Systems, A11y & Motion-hygiëne** (zero-hex `--sh-*`/`--sh-wdl-*`/`<Button>` in `PlaySparPanel`, `tabular-nums`, `aria-live="off"` op klok + drempelalerts, echte `<table>` met `scope`/glyphs, `lowTime`/`flag`-geluid) | **`MODIFY`** | `design-systems` + `accessibility` + `interaction-motion` | **`v3.3`** | `themeParityAndReliefs.test.ts` (8 thema's + custom accent), hex-ratchet `≤ 560`, PNG-inspectie `1280×720` & `1400×900` |

---

## 5. Oogst uit de Open Rondvraag (Concreet per Discipline)
- **`design-systems`:** `PlaySparPanel.tsx` hex-opruiming naar `--sh-*` + `color-mix` (`(0,3,1)` custom accent) + `--font-mono tabular-nums`; opname in `themeParityAndReliefs.test.ts`.
- **`interaction-motion`:** Voeg eenmalige `lowTime`/`flag`-audio + visuele pulse toe; nooit geluid op achtergrondpartijen bij latere concurrency; `dragging`/`pendingPromotion` reset bij vlag.
- **`ux-researcher`:** *Last-used preset* / *Duplicate* / *Resume* en max `≤ 3` klikken tot start; duidelijke *Saved: N games*-statusbadge.
- **`ux-writer`:** EN-first `i18n.ts` met 100% NL-pariteit (`+25%` lengtebudget, haakjesloos) + 3-delige foutmeldingen (*oorzaak + impact + herstel*) + `help/`-sync.
- **`accessibility`:** `aria-live="off"` op live tikkende klokken (alleen `<10s`/vlag aankondigen); `<table>` `scope="col"/"row"`, `aria-sort`, `1/½/0`/`Adj`/`TB` glyphs; `Escape` sluit eerst sub-state.
- **`visual-designer`:** Warm Studio rust: CED-expertvelden dichtgeklapt; geen verkeerslicht-knoppen in ruststaat.
- **`design-qa`:** PNG-matrix (`dark`, `light`, `light_sage`, `data-custom-accent`) op `1280×720` + `1400×900` + live `NL ↔ EN` en `assertNoRuntimeErrors()`.
- **`github-lead`:** Snelle smokes in `ci.yml` (`timeout-minutes: 15`), zware matches in `stress-lab.yml`; Trademark Compliance Guard voor CED/JCER-verwijzingen; expliciet vermelden dat Syzygy optioneel/user-supplied is.
- **`community-comms`:** 1-klik *Export Diagnostics* voor reproduceerbare forum-rapporten; bescheiden *tester call* op `r/ComputerChess` pas ná bewezen crash-herstel en determinisme.

---

## 6. Conflictbeslechting & Scope-Guard
- **Trade-off 1 (Zijbalk vs. Modal):** *Besluit:* Compacte leaderboard + Setup in zijbalk (`EngineMatchPanel.tsx`), volledige `N×N` kruistabel en N-engine/UCI setup in `EngineTournamentModal.tsx`.
- **Trade-off 2 (`concurrency > 1`):** *Besluit:* Bewust doorgeschoven naar **`v3.4+`** (`CUT` voor `v3.3`) zodat `v3.3` eerst rock-solid crash-herstel, `contenderKey`, `pairId`-SPRT en auto-save oplevert — zonder "nep-controls" in de UI.
- **Trade-off 3 (`WP6` release-prioriteit):** *Besluit:* `v3.3` gaat **na** de openstaande `WP6`-lanceringstaken (SignPath OSS, 15s GIF, Electron/Dockview upgrades, 5-schakers cold-start) — nul vertraging op Trap 1/2.
- **Blijvend `CUT`:** Externe book/tablebase-hotlinks, verkeerslicht-rustknoppen, en een 5e topbar-pijler.
