# Shamata GitHub Lead — Playbook

Blijvende lessen voor het professioneel beheren van `github.com/Inectha/Shamata-GUI` (alias `Inectha/Shamata`).

## Regels & Geleerde Lessen

1. **Altijd `-R Inectha/Shamata` bij `gh` op Windows-shells zonder `git` in `PATH`**
   - *Les:* Subshell-sessies hebben `git.exe` niet altijd in `PATH` (wel onder GitHub Desktop). `gh` faalt dan zonder `-R Inectha/Shamata`.

2. **Node 20 → Node 24 Actions-transitie**
   - *Les:* `v1.3.2` en `v1.3.3` release-runs logden waarschuwingen dat `actions/checkout@v4`, `actions/setup-node@v4` en `softprops/action-gh-release@v2` nog Node 20 targeten en geforceerd op Node 24 draaien. Monitor en upgrade zodra stabiele Node 24-versies beschikbaar zijn.

3. **Release Notes zijn een visitekaartje**
   - *Les:* `generate_release_notes: true` produceert alleen een droge commitlijst. Combineer of vervang met een compacte, menselijke sectie: *Highlights*, *Shamata-NNUE & netwerk*, *Welke download kiezen? (Installer vs. Portable)* en *SHA-512/Changelog*.

4. **README-drift direct opsporen**
   - *Les:* Badges kunnen automatisch meelopen terwijl koppen/bodytekst achterblijven (`What's New in v1.2.0`, `33 tests`). Voeg `README.md`-driftcontroles toe aan `pm_status.ps1`.

5. **Dependabot PR's actief triageren**
   - *Les:* Grote major bumps (zoals `electron 36 → 45`) mogen nooit blind gemerged worden i.v.m. Windows `ready-to-show` / `titleBarOverlay` / packaging-regressies. Test altijd eerst `dist:win` + `test:e2e:unpacked`.

6. **Screenshots in `docs/screenshots/` nooit per ongeluk verwijderen**
   - *Les:* `README.md` linkt direct naar `docs/screenshots/*.png`. Houd altijd een `git status --short`-check vóór release-commits.

7. **Engine `target-cpu=x86-64-v2` voor universele CI- & eindgebruikers-compatibiliteit**
   - *Les:* `RUSTFLAGS="-C target-cpu=x86-64-v3"` in `sync-engine.yml` veroorzaakte `0xC000001D` (`STATUS_ILLEGAL_INSTRUCTION`, exit code `3221225501`) op `windows-latest` runners (en oudere consumenten-CPU's zonder AVX2/BMI2) in `shamata.test.ts`, de `ci.yml` smoke test en `pm_status.ps1`. Gebruik altijd `target-cpu=x86-64-v2` voor de gebundelde release-binary en detecteer `0xC000001D` expliciet in tests/scripts.

8. **Anti-downgrade guard vóór `sync-engine.yml` (`Inectha/Shamata-NNUE`)**
   - *Les:* De 2026-12-19 audit (`docs/GITHUB_AUDIT_REPORT.md`) ontdekte dat `Inectha/Shamata-GUI` al `Shamata NNUE 0.2.0` (`gen11_c768.nnue`) bundelt, terwijl remote `Inectha/Shamata-NNUE` `main` nog op `v0.1.0` (`gen9_p26.nnue`) staat. Controleer altijd de remote `Cargo.toml` en `nets/` van `Inectha/Shamata-NNUE` voordat `sync-engine.yml` draait.

9. **Repo-hernoeming `Inectha/Shamata-GUI` & cross-repo dispatch**
   - *Les:* De GUI-repo heet op GitHub nu `Inectha/Shamata-GUI`. Hoewel `GET`-links via `Inectha/Shamata` redirecten, moet `Shamata-NNUE/.github/workflows/notify-shamata-app.yml` (`repository_dispatch`) en de GitHub `homepage` canoniek naar `Inectha/Shamata-GUI` wijzen (met geldige `SHAMATA_APP_DISPATCH_TOKEN`).

10. **Cross-repo Trademark & Doc-Hygiene**
    - *Les:* De Trademark Compliance Guard en netwerk/versie-audits gelden voor **beide** repo's (`Inectha/Shamata-GUI` én `Inectha/Shamata-NNUE` — o.a. verwijder verouderde `gen9_p26.nnue` / derde-partij merknamen uit `../Shamata-NNUE/README.md` en `Docs/NNUE_SPEC.md`).

11. **`release/*.blockmap` Hygiëne & `README.md` Link-Drift (`v1.5.3`)**
    - *Les:* Na lokale `dist:win`-builds blijven verouderde `.blockmap`-bestanden in `release/` achter als oudere releases worden vervangen, en kunnen downloadlinks/testtellingen in `README.md` achterblijven op een vorige tag (`1.5.0` / `205 tests`). Verwijder oude `.blockmap`-resten bij elke bump, houd `README.md` links + exacte Vitest-telling (`213 tests across 25 suites`) gelijk met `package.json`, en bouw na post-build codewijzigingen (M2/M3) altijd een verse `dist:win` vóór publicatie (huidige `03:36` `release/`-bestanden dateren van vóór M2/M3).

12. **Dependabot & Actions Triage (`v1.5.3` M4)**
    - *Les:* Veilige workflow-bumps (`actions/setup-node@v7`, `actions/upload-artifact@v7`, `softprops/action-gh-release@v3`, `sync-engine.yml:9` `v0.2.0`) zijn lokaal toepasbaar; GUI npm-major bumps (`#4`–`#8`, incl. `electron 36 → 45.8.0` en `dockview` + `dockview-core 4 → 8.11.1`) vereisen unsandboxed `npm install` + `dist:win` + `test:e2e:unpacked`. In `Shamata-NNUE`: `#2` (`toml 1.2`) lokaal geaccepteerd, `#4` (`ureq 3.6.0`, 15 compilefouten) en `#6` (`native-tls`, moet `=0.2.14` gepind blijven voor `windows-gnu`) afgewezen.

13. **Zelf-triggerende Guard-Regexes & Lokale Pariteit in `pm_status.ps1` (`v2.3.0`)**
    - *Les:* Bij een recursieve CI-scan die ook `__tests__` meepakt, veroorzaakt een letterlijke verboden regex in een testbestand (zoals `licenseHygiene.test.ts:80` in runs `50935198738`/`50935204857`) een rode CI én Release. Bouw zulke guard-regexes in tests altijd dynamisch op (zodat `__tests__` streng gescand blijft) en draai exact dezelfde live `Select-String`-scan in `pm_status.ps1` i.p.v. alleen YAML-syntax (`-Recurse`) te controleren.

14. **README Showcase Screenshot-Hygiëne & React-Safe Toast Hiding (`v2.3.0`)**
    - *Les:* Ververs `docs/screenshots/*.png` en `WelcomeModal.tsx`-highlights bij elke major release met het herbruikbare capture-script (`tests/e2e/capture/readme-screenshots.spec.ts`, `1400×900`, buiten `playwright.config.ts`). Verwijder `[data-bughunter-hud="true"]` vóór elke capture, sanitize lokale paden in `DownloadHubModal` (`C:\Users\Player\...`), verwijder ongebruikte legacy-PNG's (`v150-*.png`), en verberg `[data-testid="studio-toast"]` tijdens screenshots **uitsluitend via tijdelijke CSS** (`visibility: hidden !important`), nooit via `.remove()` op een React-owned DOM-node.

15. **Above-the-Fold Conversie & Template-Sync (`v2.3.0`)**
    - *Les:* Zet altijd een full-width hero-screenshot direct boven de vouw in `README.md`, klap oudere release-highlights in met `<details>` zodat bezoekers direct de Showcase zien, groepeer *Key Capabilities* op de 4 pillars, en houd `SECURITY.md`, `CONTRIBUTING.md`, `.github/ISSUE_TEMPLATE/*`, `.github/pull_request_template.md`, `release.yml`-defaults, `sync-engine.yml`-hints en `package.json` `description` synchroon (plus voorbereide `gh repo edit`-metadata ≤ 160 tekens).

16. **Multi-OS Release Matrix zonder Repo-Bloat (`v3.1.0` Vergadering, `$0` OSS-beleid)**
    - *Les:* Committeer nooit Linux/macOS engine-binaries in `Shamata-GUI` en publiceer nooit vanuit parallelle matrix-jobs direct naar `action-gh-release@v3` (race-conditie). Gebruik een fan-in `publish`-job, haal per OS-runner uitsluitend de eigen `Shamata-NNUE` release-binary op met SHA-256 + `SHAMATA_JSON` smoke-test, sluit vreemde OS-binaries uit van `extraResources`, gebruik gratis SignPath OSS voor Windows, en bouw macOS ARM64 permanent zonder betaald Apple Developer cert (`identity: null`) als secundaire *Community Build (Unsigned)* met `SHA256SUMS.txt`, `actions/attest-build-provenance` en `xattr -cr`-uitleg (geen `latest-mac.yml`/Squirrel.Mac).

## v3.1.0 CI / Release / Pages Lessons (2026-12-29)
- **CSS-comment trademark scans:** `release.yml` scans `.css` too — keep `src/lightTheme.css` comments free of protected third-party engine names.
- **Zero-Hotlink Guard scope:** Exclude `__tests__` from the renderer `raw.githubusercontent.com|lichess1.org` scan in `ci.yml` so test fixtures and guard comments do not trigger false positives.
- **Cross-OS Vitest platform stubs:** Tests exercising Windows-only updater paths (`downloadAndInstallUpdate`) must stub `process.platform = 'win32'` in `beforeEach` and restore in `afterEach` so `ubuntu-latest` CI jobs pass cleanly.
- **Race-free UCI smoke checks:** Never pipe `printf "...\nquit\n" | ./shamata`; spawn via Node.js, enable both `HumanMode=true` and `BroadcastJson=true`, wait for `^bestmove `, then send `quit`, and verify `uciok`, `SHAMATA_JSON`, and `bestmove`.
- **GitHub Pages bootstrap:** Use `enablement: true` on `actions/configure-pages@v5` so the first deploy can enable Pages automatically when the repo allows it.
- **Retired macOS runner label:** GitHub Actions retired `macos-14`; keep both `ci.yml` and `release.yml` on `macos-15`.
- **First-time GitHub Pages enablement:** Default `GITHUB_TOKEN` returns `Resource not accessible by integration` on `create-pages-site`; enable Pages once via repository Settings (`Source: GitHub Actions`) or `gh api -X POST repos/.../pages -f build_type=workflow`.
- **Linux `.deb` maintainer email:** `electron-builder` FpmTarget fails on `.deb` without `author.email` in `package.json` (and `build.linux.maintainer`). Always set both (`Shamata Contributors <noreply@github.com>`).
- **Decoupled unattended macOS retries:** Keep `release.yml` publishing Windows + Linux immediately (`needs: [build-win, build-linux]`). Run macOS ARM64 in a separate `release-macos.yml` triggered by `push` tags, `workflow_dispatch`, and an hourly `schedule` (`cron: '17 * * * *'`) that checks whether `macos-arm64.dmg` is already attached before acquiring a `macos-15` runner, then uploads `.dmg`/`.zip` + refreshed 3-platform `SHA256SUMS.txt` automatically.
- **Unobstructed CI with `macos-15`:** Set `continue-on-error: ${{ matrix.os == 'macos-15' }}` on cross-OS CI matrix jobs in both `Shamata-GUI` and `Shamata-NNUE` so GitHub's hosted Apple Silicon queue timeouts never turn `main` or Dependabot PRs falsely red. Windows + Linux remain strictly blocking, and `release-macos.yml` handles unattended hourly retries for release artifacts.
- **GitHub Pages `upload-pages-artifact@v5` + `deploy-pages@v5`:** Run `52597023147` failed under Node 24 with `No artifacts named "github-pages" were found` when mixing `upload-pages-artifact@v3` + `deploy-pages@v4`. Keep both Pages workflows (`Shamata-GUI` & `Shamata-NNUE`) pinned to `checkout@v7`, `upload-pages-artifact@v5`, `deploy-pages@v5`, and `cancel-in-progress: false` (enforced as P0 in `github_audit.ps1`).

17. **`/github-audit` Dual-Repo Hygiene, Audience-First Copy & Sample Export Parity (`v3.1.1`)**
    - *Les:* Gebruik `.agents/skills/github-audit/SKILL.md` + `scripts/github_audit.ps1` vóór elke publieke release om zowel `Inectha/Shamata-GUI` (+ `docs/site/`) als `..\Shamata-NNUE` op 6 pijlers te controleren: (a) alle relatieve Markdown/HTML-links **case-sensitive** verifiëren (Windows negeert `docs/` vs `Docs/`, Linux/Pages breekt!), (b) interne code-/JSON-termen (`tension_cp`, `motifTagger`, `SPDX`) uit publieke hero/*What's New* copy houden conform `SHAMATA_CONCEPT.md`, (c) exacte testtelling (`27` E2E specs i.p.v. achterhaalde `52`) en feiten (`58.3M self-play positions`, niet `games`) automatisch afdwingen, (d) `docs/site/assets/` via SHA-256 synchroon houden met `docs/samples/` + `docs/screenshots/samples/`, en (e) GitHub Pages voorzien van favicon, OG/Twitter-tags, strikte CSP, toetsenbord-tablist (`ArrowLeft`/`ArrowRight`) en puur witte `#FFFFFF` thumbnail-frames.

18. **SHA-256 Sample-Parity Gate, Nightly `stress-lab.yml` & Windows `EBUSY` (`v3.1.4` → `v3.2.0`)**
    - *Les:* Handhaaf `docs/samples/` ↔ `docs/site/assets/` SHA-256-pariteit direct in `pm_status.ps1`, `ci.yml` (`timeout-minutes: 15`) en `release.yml`. Draai de volledige 25-partijen deterministische live corpus-audit (`Threads=1`, fixed nodes) nachtelijk via `.github/workflows/stress-lab.yml` (`timeout-minutes: 45`, `retention-days: 7`). Voorkom Windows CI `EBUSY`-flakes op temp-mappen door subprocess-tests altijd met `cwd: os.tmpdir()` te starten.
