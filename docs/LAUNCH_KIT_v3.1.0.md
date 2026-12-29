# Shamata `v3.1.0` — External Launch Kit (Ready for Review & Copy-Paste)

> **Policy:** `$0` open-source stack. Everything below is ready to use once you approve pushing `v3.1.0` to GitHub.

---

## 1. Free Windows Code Signing — SignPath OSS Application Draft

Submit at <https://about.signpath.io/product/open-source> with your `Inectha` GitHub account:

- **Project Name:** Shamata Chess Studio (`https://github.com/Inectha/Shamata-GUI`)
- **License:** MIT License (GUI) bundling GPLv3 engine `Shamata-NNUE` (`https://github.com/Inectha/Shamata-NNUE`)
- **Description:** Free, offline-first open-source desktop chess workbench for game analysis, opening training, sparring against an Elo-matched pure-RL NNUE engine, physical E-Board support, and print-ready study dossiers. Zero telemetry, zero ads, zero subscriptions.
- **Artifact Signed:** `Shamata-Setup-*-win-x64.exe` built exclusively via GitHub Actions (`.github/workflows/release.yml`, `build-win` job) from tagged releases.
- **Secret to add in GitHub → Settings → Secrets → Actions:** `SIGNPATH_API_TOKEN` (plus `SIGNPATH_ORG_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG`).

---

## 2. 5-Minute, 5-Player Cold-Start Test Card

Share this with 5 chess players (mix of club, tournament, coach, and at least 1 Linux/macOS tester). **Go-gate:** `>= 4/5` complete Task 1–2 unaided and correctly describe *Best vs. Human* / *Sharpness*.

**Invite message:**
> Hey! I just built a free, offline open-source chess desktop app (**Shamata v3.1.0**). Could you spend 5 minutes trying it cold (no tips from me) and tell me where anything felt unclear?

**3 Quick Tasks:**
1. Open the app and get to an analyzed position showing the *Best vs. Human* arrows (`<= 2` clicks).
2. Switch the look to light or dark mode and pick a different piece set.
3. Try loading one of your own games (PGN or Lichess/Chess.com import) or start a short sparring position.

**4 Quick Questions:**
1. In your own words, what is the difference between the two arrows on the board?
2. Did you ever feel stuck or wonder where a button went?
3. If you installed on Linux or macOS, how smooth was the first launch?
4. What is the one thing you'd fix or polish first?

---

## 3. Trap 1 — `r/ComputerChess` Launch Post Draft (`u/Pilgrim_010` tone)

**Title:** `Shamata v3.1.0 — free, offline chess workbench built around Shamata NNUE 1.0.0 (58.3M pure-RL, now Windows + Linux + macOS ARM64)`

**Body:**
> Following up on my earlier post about Shamata: after a long stretch of tightening things up, **v3.1.0** is out.
>
> The core idea is still the same: most chess GUIs give you an engine line and centipawns. Shamata pairs a bundled pure-RL engine (**Shamata NNUE 1.0.0**, `gen13-v2-58m`, 58.3M self-play games, zero external eval) with a UI built to show **the objective best move alongside the practical human choice**, plus sharpness/WDL context and a readable position story.
>
> What's new in v3.1.0:
> - **Cross-OS builds (fully $0 open-source):** Windows (`Setup.exe` + portable `.zip`), Linux (`AppImage` + `.deb`), and an Apple Silicon macOS Community Build (`.dmg`, unsigned with `SHA256SUMS.txt` + GitHub build provenance).
> - **6 clean-room offline SVG piece sets** (zero CDN hotlinks) and recalibrated Warm Parchment / Espresso Dark / Tournament Matte palettes.
> - **Formatted Markdown release notes** inside the in-app updater (zero-dependency, `https://`-only).
> - **10-second example position** from the Welcome screen so you can see Best vs. Human arrows and Position Story before the engine even finishes warming up.
> - **E-Board support** (honest tiers: Simulator, Experimental WebHID/WebSerial/BLE — looking for real hardware traces via our GitHub issue template if anyone owns a DGT or Chessnut board!).
>
> Links:
> - GUI: `https://github.com/Inectha/Shamata-GUI`
> - Engine: `https://github.com/Inectha/Shamata-NNUE`
>
> Happy to hear honest critiques — especially from Linux and Apple Silicon testers or anyone running `Shamata NNUE 1.0.0` in matches.

---

## 4. Trap 2 — `r/chess` Mainstream Post Draft (attach Light + Dark duo!)

**Cover slide:** *Grandmaster Daylight* (`light` Warm Parchment + Walnut + Modern Editorial)  
**Slide 2:** *Grandmaster Salon* (`dark` Espresso + Walnut + Staunty/Book)  
**Title:** `I built a free, offline chess desktop app focused on seeing the best move and the human move (Windows & Linux)`

**Body:**
> I wanted a quiet, book-like desktop chess studio without subscriptions, cloud lock-in, or walls of raw engine numbers — so I built **Shamata** (open-source, MIT GUI).
>
> It opens with a bundled pure-RL engine and compares **the computer's best move** with **the practical move a human actually plays**, along with opening exploration, FSRS-6 repertoire drills, Elo-matched sparring with a Blunder Coach, and clean printable study sheets.
>
> Everything runs locally on **Windows** and **Linux** (plus an unsigned community build for **Apple Silicon Macs**), with zero telemetry. Feedback and bug reports welcome on GitHub: `https://github.com/Inectha/Shamata-GUI`.
