# Shamata Unified Team — Vergadernotulen (`2026-12-29`)

> **Onderwerp:** Linux & macOS builds op GitHub Actions (Plan Go/No-Go) + Strategische Ambitie-Check (*"Missen we verder nog iets om onze ambitie waar te maken?"*)  
> **Scope:** Alle **15 GUI-specialisten** (`shamata-*`) volledig bevraagd (6 primaire specialisten in Fase 2 + 9 overige disciplines in Fase 3 verplichte open rondvraag — geen enkele discipline overgeslagen).  
> **Uitgangspunt:** App `v3.0.1` · Gebundelde engine `Shamata NNUE 1.0.0` (`gen13-v2-58m` embedded) · Canoniek Concept-Kompas `SHAMATA_CONCEPT.md`.

---

## 1. Eindoordeel (Go / No-Go)

**Voorwaardelijke GO (2-traps multi-OS uitrol):**
1. **Linux (`AppImage` + `.deb`, `ubuntu-latest`) — `GO` voor `v3.1.0`** zodra de cross-OS engine-fetch vanuit `Inectha/Shamata-NNUE` en de compacte Linux runtime-/UX-fixes (icon, `uci:selectExe`, OS-aware updater, `nativeTheme`, `i18n` Windows-lekkage, `udev`-instructie) zijn doorgevoerd.
2. **macOS Apple Silicon (`ARM64` `.dmg` + `.zip`, `macos-14`) — `MODIFY` (2-traps):**
   - **Trap A (`v3.1.0`):** Bouw mee als **duidelijk gelabelde *Unsigned Preview*** in een secundair downloadblok (buiten de hero-tabel en niet pitchen op `r/chess`), nadat de concrete macOS-breekpunten (`open-file`, `window-all-closed` singleton-fix, `hiddenInset`/traffic lights, `Ctrl+Click` pijlen, `⌘`/`⌥` shortcuts, `.icns` squircle) zijn opgelost.
   - **Trap B (na akkoord gebruiker op Apple Developer `$99/jr`):** Apple notarization + `latest-mac.yml` → promotie naar volwaardige macOS-release in de hero-tabel & mainstream lancering.
3. **Ambitie-Check ("Wat missen we nog?"):** Shamata `v3.0.1` heeft **geen feature-tekort meer**, maar een **Trust-, Distributie- en Eerste-Minuut-Aha-gat**. De hoogste ROI ligt nu op **Windows SignPath OSS**, **live `v3.1.0` release + 15s *Best vs. Human* GIF + GitHub Pages Hub**, de **10-sec "Aha!"-startstelling** in `WelcomeModal`, de **geïsoleerde Electron/Dockview security-upgrade**, en **5-schakers praktijkvalidatie**.

---

## 2. Formele Besluitenmatrix

| Onderwerp | Besluit | Eigenaar | Mijlpaal | Verificatiepoort |
| :--- | :---: | :--- | :---: | :--- |
| **1. Cross-OS Engine-bundeling via CI-fetch (`Shamata-NNUE` release + `SHA256SUMS`, 0 repo-bloat)** | **KEEP** | `shamata-github-lead` + `shamata-app-pm` | **`v3.1.0`** | Per-runner SHA-256 + `uciok`/`SHAMATA_JSON`/`bestmove` smoke-test |
| **2. `release.yml` Fan-In Matrix (`build-win`, `build-linux`, `build-mac` → `publish`) + `SHA256SUMS.txt` + Build Provenance** | **MODIFY** | `shamata-github-lead` | **`v3.1.0`** | Groene dry-run + 0 race-condities + uitgesloten vreemde OS-binaries in `extraResources` |
| **3. Linux Runtime/UX Fixes (`icon.png`, `uci:selectExe`, OS-aware `updater.ts`, `nativeTheme`/`color-scheme`, `udev`-hint, Web Audio pre-warm)** | **KEEP** | `shamata-bug-hunter` + `shamata-design-systems` + `shamata-ux-writer` | **`v3.1.0`** | Ubuntu `xvfb-run` Playwright smoke + `auditLayoutOverflow()` `1280×720` Dark/Light |
| **4. macOS Runtime/UX Fixes (`open-file`, `darwin` singleton-fix, `hiddenInset` + traffic lights, `Ctrl+Click` pijlen, `⌘`/`⌥` + `F/T/X/B` guards, `.icns` squircle)** | **MODIFY** | `shamata-bug-hunter` + `shamata-design-lead` + `shamata-interaction-motion` + `shamata-visual-designer` | **`v3.1.0`** | `macos-14` smoke + Retina `2×` PNG-inspectie + shortcut-unit-tests |
| **5. macOS Signing/Gatekeeper Strategie (Trap A *Unsigned Preview* → Trap B Apple Notarization)** | **MODIFY** | `shamata-app-pm` + `shamata-community-comms` | **`v3.1.0` → Extern** | Secundair blok in Release Notes/README; geen `r/chess`-pitch vóór notarization |
| **6. Trust & Publieke Lancering (SignPath OSS, 15s GIF, `pages.yml` Hub, Trap 1 `r/ComputerChess`)** | **KEEP** | `shamata-community-comms` + `shamata-github-lead` + `shamata-app-pm` | **`v3.1.0`** | Live `SIGNPATH_API_TOKEN`, werkende `docs/site/` Pages, 15s GIF in `README.md` |
| **7. 10-Seconden "Aha!"-Startstelling vanuit `WelcomeModal` + 1-klik Feedback-link in Help** | **KEEP** | `shamata-design-lead` + `shamata-product-designer` + `shamata-ux-researcher` | **`v3.1.0`** | First-launch flow E2E (`<= 3` klikken tot live *Best vs. Human* + `Move Story`) |
| **8. Geïsoleerde `electron` `36→45+` & `dockview-core` `4→8+` Security-Upgrade** | **KEEP** | `shamata-app-pm` + `shamata-github-lead` | **`v3.1.x`** | Unsandboxed `npm install` + `dist:win` + `test:e2e:unpacked` + Linux/macOS smoke |
| **9. Cross-OS QA & A11y Gates (`prefers-contrast: more`, `@axe-core/playwright`, `EvalGraph` `preserveAspectRatio`, SAN-invoer)** | **MODIFY** | `shamata-design-qa` + `shamata-accessibility` + `shamata-data-viz` | **`v3.1.x` / `v3.2.0`** | CI `@axe-core` gate + Retina `2×` + Linux `125%/150%` PNG-audit |
| **10. Schaak-Sluitstenen (Opening Explorer ↔ Repertoire Coverage Sync, Thematische Eindspel-Sparring, Clock-overlay op EvalGraph)** | **MODIFY** *(naar `v3.2.0`)* | `shamata-chess-domain-expert` + `shamata-data-viz` | **`v3.2.0`** | 50-zetten DTZ-contract + PGN/FSRS-6 round-trip tests |
| **11. Intel macOS (`x86_64`), Repo-commits van OS-binaries, Flatpak/AUR-beloften vóór `v3.1.0`** | **CUT** | `shamata-app-pm` + `shamata-github-lead` | **Permanent / Post-v3.2** | `engine-manifest.json` blijft repo-bloat-vrij |

---

## 3. Oogst uit Fase 2 & Fase 3 (Alle 15 Specialisten)

### Fase 2 — Primaire Grill (6)
- **`shamata-github-lead`:** `release.yml` mist fan-in `publish`-job en gebruikt Windows-only `powershell` 5.1; `extraResources` kopieert blind `shamata.exe`; `package.json` mist `build.mac`. Oplossing: `Shamata-NNUE` publiceert OS-binaries + `SHA256SUMS`, `release.yml` haalt per runner alleen eigen binary op + `actions/attest-build-provenance` + `pages.yml` voor `docs/site/`.
- **`shamata-app-pm`:** `electron/updater.ts` is 100% Windows-only; `pm_status.ps1` heeft Windows-aannames; grootste gat voor ambitie is niet functionaliteit maar bereik/trust (SignPath OSS, Electron upgrade, Trap 1/2).
- **`shamata-bug-hunter`:** Concrete code-bugs op POSIX: `electron/main.ts` mist `app.on('open-file')`, `window-all-closed` sloopt singletons op `darwin` terwijl app open blijft, `uci:selectExe` filtert op `.exe`, `SHAMATA_APP_ICON` prefereert `.ico` boven `.png`, en `updater.ts` pakt Windows `.exe`/`.zip` als `downloadUrl` op Linux/macOS.
- **`shamata-design-lead`:** `StudioTopBar.tsx` botst met macOS traffic lights links + toont dubbele Windows-knoppen rechts + hardcoded `Ctrl+...`. Hoog-ROI ambitie-idee: **10-Seconden "Aha!"-startstelling** + 1-klik Warm Studio Share Card.
- **`shamata-community-comms`:** Unsigned macOS *"App is damaged"* sloopt `r/chess`-reacties als je het in de hero-tabel zet → label als secundaire *Unsigned Preview*; Linux AppImage + `.deb` met `udev`-1-liner is direct raak op `r/ComputerChess`; 15s *Best vs. Human* GIF + Trap 1 doorbreken radiostilte.
- **`shamata-chess-domain-expert`:** Apple Silicon vereist native `arm64-neon` (Rosetta halveert nps); `prettifyEngineName` labelt ARM64 Stockfish nog als `x64 NNUE`; Syzygy `;` vs `:` en hoofdlettergevoelige Linux-paden; ambitie-sluitsteen is **Opening Explorer ↔ Repertoire Coverage Sync** + **Thematische Eindspel-Sparring**.

### Fase 3 — Verplichte Open Rondvraag (9)
- **`shamata-product-designer`:** Verberg *Windows Default Apps* op non-Windows, voeg actionable herstelbanner toe bij engine-permissie/quarantine-blokkade, en voeg 1-klik voorbeeldpartij toe aan `WelcomeModal`.
- **`shamata-design-systems`:** Voeg `nativeTheme.themeSource` + CSS `color-scheme` + `scrollbar-color` + macOS `-webkit-font-smoothing: antialiased` toe (voorkomt felwitte native dialogs/scrollbars op `dark_oled`); CI-lint tegen nieuwe hardcoded `bg-[#...]`.
- **`shamata-interaction-motion`:** `ChessBoardPanel.tsx:552` mist `button === 0 && ctrlKey` voor MacBook `Ctrl+Click` pijlen; `useStudioKeyboardShortcuts.ts` mist modifier-guards op `F/T/X/B` (`⌘F`/`⌘T` triggert Flip/Threat) en `F11` botst met macOS Mission Control; `soundEffects.ts:171` pre-warm race op PipeWire/macOS.
- **`shamata-data-viz`:** `EvalGraphPanel` gebruikt `preserveAspectRatio="none"` waardoor `eval-volatility-diamond` markers vervormen op 16:10 Retina; verifieer `printToPDF` op Linux/macOS; voeg Clock/Time-Trouble overlay toe (`v3.2`).
- **`shamata-ux-researcher`:** Alle validatie is nu intern/E2E — plan **5-schakers taaktest** (club/toernooi/coach) op Time-to-First-Value (`<= 3` klikken) + privacy-first 1-klik *Send UX Feedback*-link in Help (pre-filled GitHub Discussion).
- **`shamata-ux-writer`:** Windows-lekkage in `i18n.ts` (`Add Engine (.exe)`, `Windows Default Apps`, `;`-Syzygy placeholder) en `helpContent.ts`/`USER_GUIDE.md` (`Ctrl+...`, `NSIS`, `%TEMP%`); voeg platform-bewuste shortcut-helper + regressietest toe.
- **`shamata-accessibility`:** Voeg `prefers-contrast: more` toe in `src/index.css`, controleer Linux Wayland AT-SPI/Orca & VoiceOver dialog focus-trap, installeer `@axe-core/playwright` als CI-gate, en voeg SAN-invoerveld toe voor volledige keyboard/screenreader-toegankelijkheid.
- **`shamata-visual-designer`:** `resources/icon.png` is full-bleed (mist Apple HIG ~10% squircle-padding voor `.icns`); `fileAssociations.icon` staat op `.ico`; test `feTurbulence` houtnerf op 2× Retina en Linux fractional scaling.
- **`shamata-design-qa`:** `tests/e2e/fixtures/electronApp.ts` hardcodet `release/win-unpacked/Shamata.exe`; voeg cross-OS `xvfb-run` (Ubuntu) + `macos-14` smoke-gate met `auditLayoutOverflow()` + PNG-artefacten toe.

---

## 4. Concept-Toets, Conflictbeslechting & Scope-Guard

- **Conflictbeslechting (macOS zonder Apple Developer certificaat):** `shamata-app-pm` adviseerde `CUT` vanwege Gatekeeper-supportrisico; `shamata-github-lead` en `shamata-community-comms` adviseerden `MODIFY`. **Besluit:** 2-traps aanpak — bouw `arm64` wél mee in CI als transparante, secundaire *Unsigned Preview* (zodat Mac-testers direct aan de slag kunnen zonder `r/chess` reputatierisico), en promoveer naar hero-release zodra Apple notarization actief is.
- **Concept-Toets (`SHAMATA_CONCEPT.md`):** 100% conform *Warm Studio*, *Calm Default*, *Zero Wall of Data*, `App.tsx < 2.000` en `8` runtime dependencies.
- **Scope-Guard (`CUT` / Uitstel):** Geen Linux/macOS engine-binaries in git, geen Intel macOS (`x86_64`), geen onbewezen Flatpak/AUR/Homebrew-beloften, en **feature-freeze** op nieuwe schaakmodules tot `v3.1.0` (cross-OS + SignPath + Trap 1 lancering) live staat.

---

## 5. Gebruikersbesluit (`$0` Open-Source Beleid — Apple Developer Definitief `CUT`)

- **Besluit gebruiker:** Er wordt **niet** betaald voor een Apple Developer account (`$99/jr`).
- **Gevolgen (definitief verankerd):**
  1. **Volledige `$0` OSS-stack:** Windows gebruikt gratis **SignPath OSS**; Linux gebruikt gratis **AppImage + `.deb`**; macOS Apple Silicon (`arm64` `.dmg`/`.zip`) wordt gratis gebouwd op `macos-14` met `identity: null`.
  2. **Geen Squirrel.Mac / `latest-mac.yml` in-app updater:** Omdat Squirrel.Mac een betaald Apple certificaat vereist, krijgt macOS permanent een schone OS-aware **1-klik Download `.dmg`**-knop in `UpdateModal`.
  3. **Eerlijke positionering:** Windows & Linux staan als primaire 1-klik downloads in de hero-tabel en `r/chess`-pitch; macOS staat transparant in een secundair blok als **Community Build (Unsigned)** met `xattr -cr /Applications/Shamata.app` + `SHA256SUMS.txt` + GitHub Build Provenance voor verifieerbare open-source trust.
