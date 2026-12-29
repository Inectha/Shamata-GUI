# Shamata Unified Team — Sneeuwvlok-Vergadernotulen `v3.1.0` (`2026-12-29`)

> **Onderwerp:** Uitwerking van `v3.1.0` volgens de **Sneeuwvlok-methode** (Laag 1 → Laag 4) vóórdat er gecodeerd wordt — inclusief nieuwe eis **Markdown-ondersteuning voor in-app auto-update release notes** en het definitieve **`$0` open-source beleid** (geen betaald Apple Developer account).  
> **Scope:** Alle **15 GUI-specialisten** (`shamata-*`) volledig bevraagd (6 primaire specialisten in Fase 2 + alle 9 overige disciplines in Fase 3 verplichte open rondvraag).  
> **Doel:** `ROADMAP.md` direct klaarzetten als glashelder uitvoeringsplan (`WP1` → `WP6`) met harde afhankelijkheden, exacte bestandspaden en meetbare verificatiepoorten.

---

## 1. Sneeuwvlok-Architectuur `v3.1.0`

### Laag 1 — 1-Zins Kernbelofte
> **Shamata `v3.1.0` maakt de Mensgerichte Grootmeester-Werkbank een volwaardige, `$0` open-source multi-OS desktopstudio (Windows + Linux hero, macOS Apple Silicon Community Build) met veilige Markdown release notes in de updater en een 10-seconden "Aha!"-startstelling — klaar voor publieke lancering.**

### Laag 2 — 5-Punts Boog
1. **Uitgangspunt:** `v3.0.1` is functioneel compleet op Windows, maar nog niet uitgerold op Linux/macOS, dumpt ruwe GitHub-Markdown in `UpdateModal.tsx`, start nieuwe spelers op een leeg bord en mist externe vertrouwensankers.
2. **Drempel 1 (Cross-OS Fundament):** Repo-bloat-vrije engine-fetch (`Shamata-NNUE` → `release.yml` fan-in matrix) + concrete Linux- en macOS-runtime/UX-fixes (`WP1–WP3`).
3. **Drempel 2 (Updater & Eerste Indruk):** OS-aware `UpdateModal` op `<ModalShell>` met zero-dep, XSS-veilige `<SafeMarkdown />` (`<!-- in-app-end -->`, `WP4`) + vooraf-geanalyseerde 10s "Aha!"-startstelling (`WP5`).
4. **Drempel 3 (Externe Trust & Lancering):** `pr-visual-gate` na `WP4` + volledige `pre-release-design-gate` na `WP5`, gevolgd door gratis SignPath OSS, Pages Hub + 15s GIF, geïsoleerde Electron/Dockview-upgrade, 5-schakers cold-start test en Trap 1/2 lancering (`WP6`).
5. **Definition of Done:** Exact `8/8` runtime dependencies, `0` `dangerouslySetInnerHTML`, `0` raw hexes in `UpdateModal`/`<SafeMarkdown />`, groene cross-OS CI smoke-gates (`win32`/`linux`/`macos-14`) en 100% EN/NL-pariteit.

---

## 2. Besluitenmatrix (`WP1..WP6` + `<SafeMarkdown />`)

| Onderwerp | Besluit | Eigenaar | Werkpakket | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **Sneeuwvlok `WP1..WP6` volgorde + Feature-Freeze vóór coden** | **KEEP** | `shamata-app-pm` | **`WP1–WP6`** | Elk WP pas sluiten na eigen verificatiepoort |
| **Cross-OS Engine-Contract & `release.yml` Fan-In Matrix (`build-*` → `publish`) + `SHA256SUMS.txt` + Build Provenance** | **KEEP** | `shamata-github-lead` + `shamata-app-pm` | **`WP1`** | Per-runner SHA-256 + `uciok`/`SHAMATA_JSON` + identieke wit-perspectief WDL/mate-normalisatie |
| **`release.yml` Markdown-template met `<!-- in-app-end -->` & `[vPrev...vTag](url)` + 3-punten speler-format** | **MODIFY** | `shamata-github-lead` + `shamata-ux-writer` + `shamata-community-comms` | **`WP1` + `WP4`** | GitHub toont volledige OS-tabel; `UpdateModal` toont compacte highlights + *Volledige release notes*-link |
| **Zero-dep O(n) `<SafeMarkdown />` (`src/core/safeMarkdown.ts` + `src/components/ui/SafeMarkdown.tsx`)** | **MODIFY** | `shamata-bug-hunter` + `shamata-design-systems` + `shamata-accessibility` | **`WP4`** | `8/8` runtime deps, `0` `dangerouslySetInnerHTML`, 64 KB cap, `https:`-only `<button>` via `main.ts` IPC, Vitest XSS/ReDoS `< 50 ms` |
| **`UpdateModal.tsx` → `<ModalShell>`, zero-hex, OS-aware primaire CTA, `i18n.ts` pariteit, A11y & annuleerknop** | **MODIFY** | `shamata-design-lead` + `shamata-ux-writer` + `shamata-product-designer` + `shamata-accessibility` | **`WP4`** | `max-w-xl`, `max-h-[min(16rem,42vh)]`, `role="dialog"`, `Escape`, `h3/h4`, `tabIndex={0}`, `pr-visual-gate` over 8 thema's |
| **10-Seconden "Aha!"-Startstelling (`ply > 12` GM-middenspel met pre-analyzed snapshot) + Feedback-link** | **MODIFY** | `shamata-chess-domain-expert` + `shamata-data-viz` + `shamata-design-lead` + `shamata-ux-researcher` | **`WP5`** | `<= 2` klikken / `<= 10s` tot zichtbare *Best vs. Human* + `Move Story`; overschrijft nooit CLI `.pgn`; `pre-release-design-gate` |
| **Externe Trust, Security-Upgrade (`electron`/`dockview`), 5-Schakers Test & Lancering (`$0` OSS)** | **KEEP** | `shamata-app-pm` + `shamata-community-comms` + `shamata-ux-researcher` | **`WP6`** | SignPath OSS live, Pages + 15s GIF, `>= 4/5` cold-start benchmark, Trap 1 (`r/ComputerChess`) & Trap 2 (`r/chess`) |

---

## 3. Oogst uit Fase 2 & Fase 3 (Alle 15 Specialisten)

- **`shamata-app-pm`:** Strakke `WP1 → WP6` volgorde (harde blocker `WP1` vóór `WP2/WP3`, `WP4` op OS-contracten, `WP5` onafhankelijk vóór `WP6`).
- **`shamata-github-lead`:** `<!-- in-app-end -->` scheiding in `release.yml` vóór `### Which Download`, `Full Changelog` als Markdown-link, `publish`-job als enige met `contents: write` + `id-token: write` + `attestations: write`, en hard-fail als de 4 Windows-contractassets ontbreken.
- **`shamata-bug-hunter`:** Lineaire `O(n)` tokenizer zonder regex-backtracking (64 KB cap), links als `<button type="button">` met `new URL(u).protocol === 'https:'` in **zowel** renderer als `main.ts` IPC, Vitest XSS/ReDoS-suite (`< 50 ms`).
- **`shamata-design-lead`:** `<ModalShell>` (`4px`/`3px` radii), `max-w-xl` met `max-h-[min(16rem,42vh)]`, ingetogen koppen (`13px`/`12px`), `overflow-x-auto` rond tabellen, geen extra onboarding-modal voor 10s "Aha!".
- **`shamata-design-systems`:** `<SafeMarkdown />` in `src/components/ui/` met strikte `--sh-*` mapping (`--sh-text-primary`/`secondary`, `--sh-bg-elevated`/`panel`, `--sh-border-subtle`, `--sh-accent-text`), 0 raw hexes (`#EBC288`, `#C99A5B`, `#D8AC6E`, `#161514` weg uit `UpdateModal.tsx`).
- **`shamata-ux-writer`:** Alle inline `isNl ?` strings in `UpdateModal.tsx` naar `src/core/i18n.ts` (`updater*`), `(Shamata.exe)` weg, OS-specifieke primaire CTA's, kalme 3-delige macOS `xattr`-uitleg en label `Release-notities (EN)` in `nl`-stand.
- **`shamata-product-designer`:** Promoveer op Linux/macOS de primaire CTA rechtsonder (nu verdwijnt die), toon *Volledige release notes*-link na `<!-- in-app-end -->`, voeg download-annulering + `transitionStudioMode`-check toe, en voorkom dat 10s "Aha!" een via CLI geopende `.pgn` overschrijft.
- **`shamata-interaction-motion`:** `Escape`-sluiting (geblokkeerd tijdens `installing`), focus-terugkeer, `tabIndex={0}` op scrollbox, `boardSize % 8 === 0` op Retina, en E2E-check dat modals/onboarding geen bord-dragstates of pijltjestoetsen laten lekken.
- **`shamata-data-viz`:** Bundel een vooraf-geanalyseerde data-snapshot bij de 10s "Aha!"-stelling (direct gevulde `ObjWDL vs HumanWDL`, `Sharpness`, `EvalGraphPanel` vóór engine-warmup), `font-mono tabular-nums` op Markdown-tabellen en `@2x` HiDPI-check.
- **`shamata-chess-domain-expert`:** `WP1` borgt identieke wit-perspectief WDL/mate-normalisatie per OS; `WP5` gebruikt een echte GM-middenspelstelling (`ply > 12`, zet 18–28, `>= 10` stukken, buiten boek/Syzygy, hoge `Sharpness` & `OppGap`) + 1-klik reset naar startpositie.
- **`shamata-accessibility`:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-label` op `X`, Markdown `#`/`##` → `h3`/`h4`, `ExternalLink`-icoon + *opent in browser* `aria-label` op link-buttons, `role="region"` + `tabIndex={0}` op scrollbox, `role="progressbar"` + `aria-live="polite"`.
- **`shamata-visual-designer`:** Gestyled scrollbar + subtiele onder-fade in `UpdateModal` release notes, OS-fontfallback & chrome-check op `1280×720`.
- **`shamata-design-qa`:** Mocked-IPC E2E-spec voor `WP4` (Win/Linux/macOS + Markdown stress-fixture) over 8 thema's + `data-custom-accent="true"` (`EN`+`NL`) met `read_file` PNG-inspectie; `pr-visual-gate` direct na `WP4` en volledige `pre-release-design-gate` na `WP5` (vóór `WP6`).
- **`shamata-ux-researcher`:** Meetbare poorten: `WP4` `<= 3s` uitleg + annuleerknop; `WP5` `<= 10s` & `<= 2` klikken van cold start tot eerste inzicht (feedback-link gericht op **GitHub Issues** i.p.v. Discussions); `WP6` 5-schakers cold-start benchmark met Go-poort `>= 4/5`.
- **`shamata-community-comms`:** Vast 3-punten in-app release-notes format boven `<!-- in-app-end -->` (*What's new*, *Try this first*, *Fixed*) in menselijke `u/Pilgrim_010`-toon; eerlijke framing *"free indie OSS build (no $99/yr Apple cert)"* + `xattr -cr` + SHA-256.
