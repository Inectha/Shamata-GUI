---
name: github-audit
description: Run a comprehensive technical, visual, concept, audience, and GitHub Pages audit across both Shamata GUI (Inectha/Shamata-GUI) and Shamata-NNUE (Inectha/Shamata-NNUE), outputting a scored Go/No-Go report and cleanup plan.
---

# Shamata Deep GitHub & Presentation Audit (`/github-audit`)

Use this skill to audit **both** public repositories (`Inectha/Shamata-GUI` + GitHub Pages `docs/site/`, and companion engine `Inectha/Shamata-NNUE` / `..\Shamata-NNUE`) across technical hygiene, visual polish, concept fidelity, and target-audience conversion.

## 1. Automated Baseline Audit (Read-Only)

Run the deterministic PowerShell audit script first:

```powershell
powershell -ExecutionPolicy Bypass -File .\.agents\skills\github-audit\scripts\github_audit.ps1
```

If `git` / `gh` are available and live remote inspection is requested (always pass `-R Inectha/Shamata-GUI` / `-R Inectha/Shamata-NNUE` when `git.exe` is not on `PATH`), also check recent runs, open Dependabot PRs, and latest release assets.

## 2. Six Mandatory Audit Dimensions

1. **Repo & Root Hygiene + Community Standards**
   - Verify `LICENSE`, `THIRD_PARTY_LICENSES.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.github/dependabot.yml`, `.github/pull_request_template.md`, and `.github/ISSUE_TEMPLATE/{bug_report,feature_request,eboard_trace,config}.yml`.
   - Confirm `.gitignore` protects local secrets (`.env`, `lichess.local.toml`, tokens, builds, caches, `release/`).
   - Flag clutter or internal working notes in `docs/` flat root (`TEAM_GRILL_*.md`, `DEEP_RESEARCH*.md`) as P2 archive/folder candidates.

2. **CI/CD, Security & Release Mechanics**
   - Inspect every `.github/workflows/*.yml` for least-privilege `permissions:`, `concurrency:`, retired `macos-14` labels, and `continue-on-error: ${{ matrix.os == 'macos-15' }}` on cross-OS CI matrix jobs (Windows + Linux remain strictly blocking).
   - Confirm Trademark Compliance Guard and Zero-Hotlink Guard run recursively across `src/`, `electron/`, CSS, HTML, `package.json`, and core docs (never hardcode literal guarded brand names in scripts or tests).
   - Verify `release.yml` default tag matches `v<package.json version>`, enforces the 4-asset Windows contract (`Setup.exe`, `.blockmap`, `.zip`, `latest.yml`), attaches `SHA256SUMS.txt` + build provenance attestations, and `release-macos.yml` handles unattended ARM64 retries.
   - Verify `engine-push-build.yml` checks `resources/engines/engine-manifest.json` SHA-256 and anti-downgrade guard.

3. **Documentation, Version & Link Parity**
   - Exact version match across `package.json`, `README.md` (badge, Download heading, asset names, Quick Start), `CHANGELOG.md`, `USER_GUIDE.md`, `docs/site/index.html`, `docs/site/app.js`, `.github/workflows/release.yml`, and `.github/ISSUE_TEMPLATE/bug_report.yml`.
   - Exact Vitest and Playwright E2E suite/test counts in `README.md` developer section.
   - Every relative link (`href`, `src`, Markdown `](...)`) in `README.md`, `docs/site/index.html`, and engine `README.md` resolves on disk with **exact case sensitivity** (critical for Linux/GitHub Pages).
   - Canonical repo slug (`Inectha/Shamata-GUI` instead of legacy `Inectha/Shamata` / `Inectha/Shamata-Chess-Engine`).

4. **Visual Assets & Sample Exports Hygiene**
   - Zero unreferenced/orphan PNGs or GIFs inside `docs/screenshots/`.
   - Shared sample exports (`docs/samples/*` and `docs/screenshots/samples/*`) stay **byte-identical (SHA-256)** with `docs/site/assets/*`.
   - Visually inspect key screenshots and generated sample previews via `read_file`: zero Bug Hunter HUD watermarks, zero leaked user paths (`C:\Users\<realname>`), pure paper-white `#FFFFFF` PDFs, unboxed NAGs, transparent `.eval` labels, and Shamata crown seal icon on Museum Print Game Cards (no `"Shamata · free"` text or duplicate PDF footer logos).

5. **Concept Alignment & Target Audience Conversion (`SHAMATA_CONCEPT.md`)**
   - Above-the-fold clarity on *"See the best move — and the human move."*, clear Windows / Linux / macOS download CTAs, and transparent `$0` OSS messaging (SmartScreen / Gatekeeper `xattr -cr`).
   - Scope-Guard against intimidating raw internal jargon in hero & *What's New* copy (move internal JSON keys, schema names, function/component names, and SPDX plumbing into `<details>For Developers & Engineering Quality</details>` or technical docs).
   - Verify factual accuracy (e.g. `58.3M pure-RL self-play positions`, not `games`).

6. **GitHub Pages (`docs/site/`) & Companion Engine (`..\Shamata-NNUE`) Unified Audit**
   - `docs/site/index.html`: strict CSP (`default-src 'self' ...`), favicon, Open Graph + Twitter Card meta tags, keyboard-accessible interactive tour (`ArrowLeft`/`ArrowRight`/`Home`/`End`), pure-white `#FFFFFF` export thumbnail framing, persona strip, engine bridge section, and Trust/OSS FAQ.
   - Companion `..\Shamata-NNUE` (`Inectha/Shamata-NNUE`): check `README.md` case-sensitive links, UCI options table completeness, `Cargo.toml`, `Docs/index.html` repo slug/theme/CSP/OG/favicon, `ci.yml` `macos-15` `continue-on-error`, `SECURITY.md`, `.gitignore`, and duplicate/heavy logo assets in `assets/`.

## 3. Audit Scorecard Format

Always output a compact table with severity counts and an explicit `GO` / `NO-GO` verdict:

| Dimension | Status | P0 | P1 | P2 | Key Findings |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Repo Hygiene & Community | PASS/WARN/FAIL | ... | ... | ... | ... |
| Workflows & Security | PASS/WARN/FAIL | ... | ... | ... | ... |
| Docs, Versions & Links | PASS/WARN/FAIL | ... | ... | ... | ... |
| Visuals & Sample Exports | PASS/WARN/FAIL | ... | ... | ... | ... |
| Audience & Concept Fit | PASS/WARN/FAIL | ... | ... | ... | ... |
| GitHub Pages & Engine | PASS/WARN/FAIL | ... | ... | ... | ... |

- **P0 (Blocker):** Broken links/assets, missing community/license files, missing CI guards, stale `release/` or version mismatch, `0xC000001D`/security/secret leaks.
- **P1 (Important):** Workflow drift (`macos-latest`, unguarded `macos-15`), stale sample exports, jargon in player-facing hero/*What's New*, factual typos, missing OG/favicon/CSP or sample asset SHA-256 drift.
- **P2 (Polish):** Organizational cleanup (e.g., archiving internal `TEAM_GRILL_*.md` notes under `docs/internal/`), redundant asset sizes, optional metadata enhancements.

## 4. Self-Improving Team Rule

After every `/github-audit` run (and after applying fixes), update `.agents/skills/github-lead/github-memory.json` and `.agents/skills/github-lead/GITHUB_PLAYBOOK.md` with new defect classes discovered, and keep `github_audit.ps1` synced with any new release or doc-sync invariant. Never push or tag remotely without explicit user approval.
