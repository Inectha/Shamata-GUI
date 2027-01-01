<div align="center">
  <img src="resources/icon.png" alt="Shamata Chess Studio Logo" width="108" />
  <h1>Shamata</h1>
  <p><strong>See the best move — and the human move.</strong><br />Free, offline-first chess studio for game analysis, opening training, realistic sparring, physical E-Boards &amp; print-ready study dossiers.</p>

  <p>
    <a href="https://github.com/Inectha/Shamata-GUI/releases/latest">
      <img src="https://img.shields.io/badge/version-3.3.0-C99A5B?style=flat-square&logo=github" alt="Version 3.3.0" />
    </a>
    <a href="https://github.com/Inectha/Shamata-GUI/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/Inectha/Shamata-GUI/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
    </a>
    <a href="https://github.com/Inectha/Shamata-GUI/releases">
      <img src="https://img.shields.io/github/downloads/Inectha/Shamata-GUI/total?style=flat-square&color=4E7A5B&label=downloads" alt="Total Downloads" />
    </a>
    <img src="https://img.shields.io/badge/engine-Shamata%20NNUE%201.1.0-8B6F47?style=flat-square" alt="Shamata NNUE 1.1.0" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-4E7A5B?style=flat-square" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-2C2824?style=flat-square" alt="Windows | Linux | macOS" />
  </p>

  <p>
    <a href="https://github.com/Inectha/Shamata-GUI/releases/latest"><strong>⬇ Download Shamata v3.3.0</strong></a>
    &nbsp;•&nbsp;
    <a href="https://inectha.github.io/Shamata-GUI/"><strong>Product Page</strong></a>
    &nbsp;•&nbsp;
    <a href="#showcase">Showcase</a>
    &nbsp;•&nbsp;
    <a href="#sample-exports">Sample Exports</a>
    &nbsp;•&nbsp;
    <a href="#whats-new-in-v322">What's New</a>
    &nbsp;•&nbsp;
    <a href="SUPPORTED_EBOARDS.md">Supported E-Boards</a>
    &nbsp;•&nbsp;
    <a href="#quick-start">Quick Start</a>
    &nbsp;•&nbsp;
    <a href="USER_GUIDE.md">User Guide</a>
    &nbsp;•&nbsp;
    <a href="CHANGELOG.md">Changelog</a>
  </p>

  <a href="#showcase">
    <picture>
      <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/light-studio-xray.png" />
      <img src="docs/screenshots/dark-studio-analysis.png" alt="Shamata Chess Studio v3.3.0 — Analysis pillar running Shamata NNUE 1.1.0" width="100%" />
    </picture>
  </a>
  <p><sub><em>Analysis pillar running bundled <strong>Shamata NNUE 1.1.0</strong> (embedded <code>gen13-v2-58m</code>), Top-3 board arrows, Last Book Move eval graph, and nested <code>[A]</code> variations.</em></sub></p>
</div>

---

## Download Shamata (`v3.3.0`)

| Platform | Edition | Features |
| --- | --- | --- |
| **Windows (x64)** | **[`Shamata-Setup-3.3.0-win-x64.exe`](https://github.com/Inectha/Shamata-GUI/releases/latest)** | **Recommended.** NSIS installer, `.pgn` file association & SHA-512 verified in-app updates (with formatted Markdown release notes). |
| **Windows (Portable)** | **[`Shamata-3.3.0-win-x64.zip`](https://github.com/Inectha/Shamata-GUI/releases/latest)** | Extract to any writable folder and run `Shamata.exe` directly. |
| **Linux (x64)** | **[`Shamata-3.3.0-linux-x64.AppImage`](https://github.com/Inectha/Shamata-GUI/releases/latest)** / **[`.deb`](https://github.com/Inectha/Shamata-GUI/releases/latest)** | Ready-to-run AppImage (`chmod +x`) or Debian/Ubuntu package. For physical E-Boards, copy `resources/linux/99-shamata-eboard.rules` to `/etc/udev/rules.d/`. |

*Ready out of the box with bundled **Shamata NNUE 1.1.0** (embedded `gen13-v2-58m` net, trained from 58.37M pure-RL self-play positions) and **100% offline SVG piece sets** (zero CDN hotlinks, zero telemetry).*

> **macOS (Apple Silicon — Community Build, Unsigned):** Shamata is a free **\$0 open-source** project without a paid Apple Developer certificate. The `arm64` `.dmg`/`.zip` is built transparently on GitHub Actions with verifiable `SHA256SUMS.txt` and GitHub Build Provenance. After dragging Shamata to Applications, run `xattr -cr /Applications/Shamata.app` once if Gatekeeper blocks first launch.  
> **Windows SmartScreen note:** If Windows SmartScreen appears before SignPath OSS signing is active, click **More info → Run anyway** (full SHA-256/SHA-512 checksums are published with every release).

---

## Why Shamata?

Most chess setups scatter you across five tools — an engine GUI, a database viewer, a browser study, a flashcard app, and a PDF exporter. **Shamata** puts serious analysis, local preparation, structured training, physical E-Boards, and print-ready dossiers into one free, offline-first desktop studio.

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>See why a move works for humans</strong><br />
      Compare the computer's best move with the practical human choice, inspect <em>"Why not X?"</em> refutation arrows, and spot clear turning points and tactical themes.
    </td>
    <td width="50%" valign="top">
      <strong>Train what actually sticks</strong><br />
      Review opening lines right before you forget them, practice critical moments spoiler-free, and spar against an Elo-matched opponent with a built-in Blunder Coach.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Prepare offline &amp; print clean study sheets</strong><br />
      Search large local PGN databases in seconds, explore openings, read honest style &amp; error reports, and export crisp 2-column A4-PDF dossiers.
    </td>
    <td width="50%" valign="top">
      <strong>Built for long sessions &amp; real wooden boards</strong><br />
      Four calm workspaces (<strong>Analysis</strong>, <strong>Prep</strong>, <strong>Arena</strong>, <strong>Live &amp; Bot</strong>), distraction-free Focus mode (<code>F11</code>), <strong>8 light/dark themes</strong>, honest 3-tier E-Board support, and full <strong>English / Nederlands</strong> support.
    </td>
  </tr>
</table>

*Built for every chess player — from club improvers (1000+) to tournament competitors, coaches, and commentators — free forever, with zero subscriptions and zero telemetry.*

---

## What's New in v3.3.0

- **GM Commentary Blueprint & Zero-Scroll TV-View:** Shared EN/NL motif grammar across Live Studio and Broadcast/PDF Secondant pipelines, Zeitnot clock-pressure clauses, sustained tension-arc notes, knife-edge `0.00` & *Only-Move* warnings, clean-game summary prose in *Analyze Game*, a persistent **TV** zero-scroll Studio toggle, and a compact **Split-Intent Strip** (`■ Best` vs `○ Human`) in Move Story.
- **Gauntlet & Round-Robin Multi-Engine Tournament Studio:** `1v1 | Gauntlet | Round-Robin` format selector with 1-click Elo/style variants, sequential `[Round "p.g"]` runner with crash-safe snapshots, live **`N×N` CED-style Crosstable & Bradley-Terry MLE ΔElo modal** + matching pure-white **PDF Tournament Report**, **Copy CED Markdown**, and an **in-tab Polyglot `.bin` picker** (`+ .bin`).
- **CEDR `3m+3s`, FIDE & Custom Time Controls:** Grouped Bullet, Blitz, Rapid (`15+10` reclassified as Rapid), Classical, inline **Custom**, **FIDE Multi-stage** (`40/90+30+30s`), and **CEDR / CCRL Standards** (`3m+3s CEDR Standard`, `3m+1s CEDR Fast`, `40/4`, `40/15`, `40/40`, `40/120`) with `h:mm:ss` clocks and scaled `Follow clock` CPU caps (up to `15s` Classical; human pacing up to `75s`).
- **Portaled Hover Tooltips & Canonical UCI Contract:** Viewport-clamped `document.body` `InfoPopover` tooltips (`~380 ms` hover-intent, never clipped by Dockview panels), canonical `Style` (`Balanced|Attack|Defense|Practical`) & `SparringFocus` (`Normal|TestDefense|TestEndgame|TestTactics`) UCI mapping verified against live `shamata.exe`, and 5 verified HTTPS **Online Rating Lists** (`CCRL 40/15`, `CCRL Blitz`, `CEDR`, `CCRL Chess960`, `MCERL`).

## Previous: v3.2.2

- **Realistic Human Sparring Pacing:** Clock-proportional moves-to-go budgets, smooth opening ply ramp, instant reflexes on forced single-legal moves and pure recaptures, deeper pauses under tactical tension, and real 10–22s critical-moment thinks in `10+5 Rapid` (with strict `<15s` / `<5s` / `<=2s` anti-flagging caps and calm *"Weighing options…"* status cues).
- **Fixed Sparring Double-Move Sidelines & Board Deadlock:** Added a synchronous `committedPlayKeysRef` idempotency guard, ref-stabilized `onEBoardQueueOpponentMove`, `setTreeSync`, and strict mainline-tail guards so duplicate engine replies can no longer spawn `[A]` sideline variations, double-increment clocks, or lock the board on *"Waiting for opponent…"* while the panel reports *"Your turn"*.
- **Fixed Instant 25 ms Shamata Moves Under `go movetime`:** Kept GUI human pacing active as a safety net whenever sparring sends `go movetime` (subtracting actual engine `elapsedMs` automatically to prevent double delays).

<details>
<summary><strong>Previous Highlights (v2.3.1 – v3.2.1: Engine 1.1.0, Positional Motifs, Earned !/!!, Two-Pass Review &amp; Stress-Lab)</strong></summary>

- **v3.2.1 (Bundled Shamata NNUE 1.1.0 &amp; Restart Freeze Fix):** Upgraded the built-in engine to **Shamata NNUE 1.1.0** (`+50.74 ± 34.65 Elo` over `1.0.0`, `LOS 99.83%`, `2.121M nps` median on 6-core AVX2 + LLVM-PGO, Search Wave 5, `Hash 1–16384`, `Clear Hash`, `UCI_Elo 800–3400`) and fixed the unfinished-game restart freeze reported by `u/options93` on `r/ComputerChess`.

- **v3.2.0 (Positional Insight, Earned `!`/`!!` &amp; 50-Move Verdicts):** Board-verified positional motifs (outposts, 7th-rank rooks, open files, bad bishops, exposed/active kings, drawish opposite-colored bishops), selective `MultiPV=2` Pass-2 `!`/`!!` classification (capped at 3/game, zero trivial recaptures), blunder-aware `Last Book Move` boundaries, and plain-language Syzygy 50-move verdicts.

- **v3.1.4 (Two-Pass Game Review, Stress-Lab &amp; Grammar Fixes):** Added two-pass verification on critical turning points (`Standard`/`Deep`), eval-aware headlines (`±2.50+` never called *"balanced"*), the 2-tier deterministic Stress-Lab (`Threads=1` + fixed nodes + EN/NL prose linter), EN/NL article/noun grammar fixes, Light-theme Eval Graph markers, volatility diamond damping, and SHA-256 sample-export parity gates.

- **v3.1.3 (Secondant, Game Analysis &amp; PDF Commentary Coherence Hotfix):** Strict causal pin verification (zero phantom pins on knight/unrelated moves), suppressed `"Strong find"` spam in lost positions, cleaned duplicated Lichess ` | ` boilerplate, unclamped display evals (`+18.15` inline matches prose, `0.00` without `+`), explicit `Refutation of <move>` variation labels, clean `Lichess Broadcast` PDF headers, and refreshed GM-Deep sample PDFs.

- **v3.1.2 (Live Shamata Studio Commentary, `1·H` Arrows &amp; Cloud Cache UX):** Added hard blunder guard (`>= 150 cp` / forced mate), quiescent recapture tracking, White-POV piece-activity score fixes, stabilized `1·H`/`2·H`/`3·H` board arrows, explicit `LOOKUP`/`CACHED`/`NO CACHE`/`REMOTE` Cloud Engine badges, and the 32-position Studio corpus audit gate (`128 → 0` violations).

- **v3.1.1 (Pure Paper-White PDFs, Live Broadcast Reliability &amp; *"Why Not?"* Fix):** Compact resizable broadcast sidebar (`240–440px`), suppressed bogus `0:00:00` clocks, pure `#FFFFFF` print-ready PDF exports with unboxed NAGs and Museum Card crown seal, accurate *"Why Not?"* refutation arrows, Keyboard SAN input, 1-click *Spar this position*, and the 7-gate `/test` + `/github-audit` suites.

- **v2.3.2 (`Shamata NNUE 1.0.0` Contract, Calm Onboarding &amp; CI Hardening):** Full `Capabilities` handshake (`schema_version=2`, `eval_net=gen13-v2-58m`, `simd=avx2`, `chess960=true`), embedded-first `EvalFile` guard, `MoveOverhead` fix, calm 3-goal **Welcome** screen, **Basics**-default **Help Manual**, 3-phase **360° Decision Drill**, `Space` WCAG 2.1.1 fix, WCAG 1.4.11 borders across all 8 themes, and CI `0xC000001D` hard-fail + Playwright contrast checks.

### Previous: v2.3.1

- **Online Games Import (Lichess &amp; Chess.com):** New **Online Games** tab in **Download Hub** (`Ctrl+K` → *Import Online Games* or from the empty Database Browser). Enter any public username to fetch your latest standard completed games (preserving `[%clk]` clocks, skipping aborted/0-ply/non-standard variants) directly into Shamata's local database with replace-in-place deduplication (`Lichess — <user>` / `Chess.com — <user>`), HTTP `429` retry countdown, cancel support, and 1-click **Open &amp; Analyse** / **Re-sync**.
- **Move-by-Move Board Studio Badges &amp; MoveTree Toggle:** Calm, click-through (`pointer-events-none`) studio badges on the last played move square (default **ON**, with PGN NAG fallback) — featuring a centered SVG open-book icon for theory moves, a 5-point SVG star for best moves, and colorblind-safe shapes for `?!`, `?`, `??`, and `!!`. Toggle anytime via **`Board → Board badge`**, the appearance palette, `Ctrl+K`, or **`?! Badges`** in Move Tree (auto-hidden on refutation arrows, Blind Calc, and Broadcast Presentation Mode).
- **Unified Contrast Tokens &amp; Accessibility:** Shared `CLASSIFICATION_META` across `EvalGraphPanel`, `MoveTreePanel`, and `ChessBoardPanel` (`>= 4.5:1` WCAG contrast in Light themes), `[%clk]` in `EvalGraphPanel` hover tooltips, ARIA `tablist`/`tab`/`tabpanel` keyboard navigation in Download Hub, and synced EN/NL in-app Help &amp; `USER_GUIDE.md`.

</details>

<details>
<summary><strong>Older Highlights (v2.0 – v2.3.0: E-Boards, 4-Pillar Workbench, FSRS-6, Style &amp; Error Report, FAN A4-PDF)</strong></summary>

- **v2.3.0 (E-Boards):** Honest 3-tier E-Board support ([`SUPPORTED_EBOARDS.md`](SUPPORTED_EBOARDS.md)) — built-in **`Simulator`** (`E-Board Sim` 64-square grid), **`Experimental`** (**DGT LiveChess** `ws://127.0.0.1:1982` &amp; **Chessnut Air/Pro/Go** clean-room MIT WebHID `0x2D80`), and **`Community-Verified`** promotion path — plus 13-state physical board FSM, OTB FIDE recording, DGT multi-table LiveChess broadcasts, Okabe-Ito haloed overlays, EN/NL Move Speech, sanitized 2,000-entry Debug Traces, and SemVer 2.0.0 prerelease updater support.

- **v2.2 (Phase 3):** Editorial 2-column SVG Figurine Algebraic Notation (**FAN**) A4-PDF dossiers with B&amp;W-laser-safe turning-point diagrams and Route B pagination; offline **SHDB v3 Style &amp; Error Report** (6 dimensions with Wilson 95% CIs, Empirical Bayes shrinkage, *Practical Risk Signature*, Stephen Few bullet charts, `3×2` Phase×Clock heatmap, 1-click *Generate 360-drill*); exact APCA-W3 contrast enforcement across all 8 themes; and full open-source license inventory in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
- **v2.1 (Phase 2):** Zero-dependency 21-parameter **FSRS-6** repertoire engine with safe one-time `SM-2` backup &amp; per-chapter target retention (`85% / 90% / 94%`), opt-in spoiler-free ***First Your Plan*** &amp; ***360 Decision Drill*** (~75% *Blunder Preventer* + ~25% quiet controls), clean-room 4–6 ply tactical motif tagger with 6 `SHAMATA_JSON` archetypes, and NOC auto-expiring **Broadcast Drama-Triage**.
- **v2.0.0:** Introduced the 4-pillar workbench (**Analysis**, **Prep**, **Arena**, **Live &amp; Bot**), orthogonal Focus (`F11`) &amp; Broadcast Presentation Mode, named custom workspace presets, unified Insight/Story + Multi-Engine shell, ***"Why not X?"*** (`W`) refutation arrows, guarded **Time-Trouble Risk** pill, always-visible Opening Explorer, `Last Book Move` eval marker, and per-bot Polyglot/Syzygy pickers.

*For `v1.0.0`–`v1.5.4` release history, see [`CHANGELOG.md`](CHANGELOG.md).*
</details>

---

## Showcase

<p align="center">
  <img src="docs/screenshots/shamata-demo-v310.gif" alt="15-second animated tour of Shamata Chess Studio v3.2.0" width="90%" />
  <br />
  <sub><em>15-second tour: Welcome &amp; 10s Example → Dark Studio → Warm Parchment X-Ray → Broadcast Studio → E-Boards &amp; Vector Exports.</em></sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/dark-studio-analysis.png" alt="Dark Studio Analysis Pillar with Shamata NNUE 1.0.0, Last Book Move and Move Tree" />
      <br />
      <strong>Dark Studio (Warm Default) &amp; Live Analysis</strong> — 4-pillar workbench with bundled <strong>Shamata NNUE 1.0.0</strong>, Top-3 board arrows, WDL bar, <strong>Last Book Move</strong> eval graph &amp; nested <code>[A]/[A1]</code> variations.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/move-badges-board.png" alt="Light Studio Move-by-Move Studio Badges, Eval Graph and Move Tree Badges Toggle" />
      <br />
      <strong>Move-by-Move Studio Badges &amp; MoveTree Toggle</strong> — Calm, click-through board badges (SVG open-book, centered 5-point star, colorblind-safe <code>?!</code>/<code>?</code>/<code>??</code>/<code>!!</code>), PGN NAG fallback &amp; synced <strong><code>?! Badges</code></strong> toggle in Move Tree.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/online-games-import.png" alt="Download Hub Online Games Tab for Lichess and Chess.com Account Import" />
      <br />
      <strong>Online Games Import (Lichess &amp; Chess.com)</strong> — Pull your latest standard completed games straight into Shamata's local database with replace-in-place deduplication (<code>[%clk]</code> preserved), rate-limit recovery &amp; 1-click <strong>Open &amp; Analyse</strong>.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/light-studio-xray.png" alt="Light Studio Warm Parchment with Strategic X-Ray and Inline Variation Picker" />
      <br />
      <strong>Light Studio (Warm Parchment), X-Ray &amp; Variation Picker</strong> — Daylight workbench combining <strong>Strategic X-Ray (<code>X</code>)</strong>, live engine telemetry &amp; inline <code>→</code> Variation Picker (<code>1–9</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/eboard-studio.png" alt="Shamata v2.3.0 E-Board Studio with Virtual Simulator, 64-Square Grid and OTB FIDE Recording" />
      <br />
      <strong>E-Board Studio (<code>E-Board Sim</code> &amp; OTB FIDE)</strong> — Interactive 64-square <code>Simulator</code> grid, topbar connection pill, 13-state FSM, OTB FIDE recording, Move Speech &amp; honest 3-tier hardware support (DGT LiveChess &amp; Chessnut WebHID).
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/welcome-onboarding.png" alt="Shamata v3.2.0 Welcome Screen and Player Profile Onboarding" />
      <br />
      <strong>Welcome Screen &amp; Player Profile</strong> — Calm <strong>v3.2.0</strong> onboarding with 3 direct task goals, 1-click <strong>Try 10-second example</strong>, dynamic engine badge, collapsible profile, EN/NL switcher &amp; 8 calibrated studio themes.
    </td>
  </tr>
</table>

<details>
<summary><strong>More Studio Views (Style Report, SPRT Arena, Lichess Bot, Horizon Minimax, Repertoire &amp; Download Hub)</strong></summary>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/style-error-report.png" alt="Offline SHDB v3 Style and Error Report with Stephen Few Bullet Charts and Phase by Clock Heatmap" />
      <br />
      <strong>Offline SHDB v3 Style &amp; Error Report</strong> — 6 sample-honest player dimensions with Wilson 95% confidence whiskers, <strong>Practical Risk Signature</strong> meters, <code>3×2</code> Phase×Clock heatmap &amp; 1-click <strong>360-Drill</strong> generator.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/broadcast-studio.png" alt="Shamata Studio Insight Panel with SHAMATA_JSON WDL, Time-Trouble Risk and Why not X Refutation Arrows" />
      <br />
      <strong>Shamata Studio &amp; <em>"Why not X?"</em> Refutations</strong> — Live <code>SHAMATA_JSON</code> telemetry comparing Objective vs. Human Practical WDL, <strong>Time-Trouble Risk</strong> pill &amp; exclusive dashed refutation arrows (<code>W</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/database-repertoire.png" alt="Prep Pillar with FSRS-6 Repertoire Studio, Target Retention and SHDB v3 Database" />
      <br />
      <strong>Prep Pillar: FSRS-6 Repertoire &amp; SHDB v3</strong> — Zero-dependency <strong>FSRS-6</strong> spaced repetition with per-chapter Target Retention (<code>85% / 90% / 94%</code>), <strong>360 Decision Drill</strong>, Novelty Scanner &amp; Opening Explorer.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/engine-match-studio.png" alt="Arena Pillar Engine Match Studio with Pentanomial SPRT, Delta Elo and LOS Meter" />
      <br />
      <strong>Arena: Engine Match Studio &amp; SPRT</strong> — Automated <strong>Engine vs. Engine</strong>, Gauntlet &amp; Round-Robin tournaments with paired Polyglot books, pentanomial <strong>SPRT</strong>, live <code>ΔElo ± error</code> &amp; <code>LOS %</code> scoreboard.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/play-adaptive-elo.png" alt="Player Elo and Rating Dossier with SVG Progression Chart and FIDE K-Factor" />
      <br />
      <strong>Player Elo &amp; Rating Dossier</strong> — Official FIDE 400-pt cap calculation, dynamic K-factor, SVG progression curve, Adaptive sparring calibration &amp; automatic PGN profile sync.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/lichess-bot-studio.png" alt="Live and Bot Pillar Lichess Bot Studio Online with Auto-Tune and Auto-Match" />
      <br />
      <strong>Live &amp; Bot: Lichess Bot Studio</strong> — Live streaming Cockpit with engine &amp; Elo selector, hardware-aware <strong>Auto-Tune</strong>, <strong>Auto-Match</strong>, portable JSON configs, custom <code>.bin</code>/Syzygy pickers &amp; encrypted token vault.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/horizon-minimax.png" alt="Horizon Minimax Studio with Multi-Ply Candidate Branches and Leaf Position Preview" />
      <br />
      <strong>Horizon Minimax Studio</strong> — Recursive multi-ply tree explorer with warm NNUE workers, dual-engine consensus, tactical tags (<code>Must-Play / Idea / Avoid</code>) &amp; interactive leaf preview.
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/download-hub.png" alt="Open-Source Download Hub with Guided Syzygy 3-4-5 Tablebase Installer" />
      <br />
      <strong>Open-Source Download Hub &amp; Syzygy 3-4-5</strong> — Guided local <strong>Syzygy 3-4 / 3-4-5</strong> tablebase installer with automatic <code>SyzygyPath</code> linking plus 1-click TWIC, PGN Mentor, Polyglot <code>.bin</code> books &amp; UCI engines.
    </td>
  </tr>
</table>
</details>

---

<a id="sample-exports"></a>
## Sample Exports (Print-Ready PDFs &amp; Museum Card)

Every dossier and card below was generated directly by **Shamata v3.3.0** using pure paper-white (`#FFFFFF`) styling and Apache-2.0 classical vector SVG pieces (**zero OS Unicode glyphs**). Click any preview to open the full PDF or high-resolution PNG directly on GitHub.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/samples/Shamata-Game-Analysis-Sample.pdf">
        <img src="docs/screenshots/samples/sample-game-analysis.png" alt="Sample Editorial 2-Column Game Analysis PDF exported by Shamata v3.3.0" />
      </a>
      <br />
      <strong>Editorial 2-Column Game Analysis PDF</strong> — Kasparov vs. Topalov (1999) analyzed locally at GM Deep depth (1500 ms/move) by bundled Shamata NNUE 1.0.0, with searchable SVG-FAN scoresheet, eval curve, variations &amp; B&amp;W-safe turning-point diagrams.<br />
      <a href="docs/samples/Shamata-Game-Analysis-Sample.pdf"><strong>Open Sample PDF (2 pages) →</strong></a>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/samples/Shamata-Scouting-Dossier-Sample.pdf">
        <img src="docs/screenshots/samples/sample-scouting-dossier.png" alt="Sample Opponent Scouting Dossier PDF with Wilson 95% CI bullet charts and 3x2 heatmap" />
      </a>
      <br />
      <strong>Opponent Scouting Dossier PDF</strong> — W/D/L distribution, target ECO lines, Wilson 95% CI bullet charts &amp; <code>3×2</code> Phase×Clock accuracy heatmap.<br />
      <a href="docs/samples/Shamata-Scouting-Dossier-Sample.pdf"><strong>Open Sample PDF (2 pages) →</strong></a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/samples/Shamata-Coach-Worksheet-Sample.pdf">
        <img src="docs/screenshots/samples/sample-coach-worksheet.png" alt="Sample Spoiler-Free Coach Worksheet PDF page 1 student sheet" />
      </a>
      <br />
      <strong>Spoiler-Free Coach Worksheet PDF</strong> — Page 1 student sheet (auto-flipped boards with coordinates); Page 2 separate Answer Key inside PDF.<br />
      <a href="docs/samples/Shamata-Coach-Worksheet-Sample.pdf"><strong>Open Sample PDF (2 pages) →</strong></a>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/samples/Shamata-Museum-Card-Sample.png">
        <img src="docs/samples/Shamata-Museum-Card-Sample.png" alt="Sample 1080x1350 Museum Print Game Card PNG exported by Shamata v3.3.0" />
      </a>
      <br />
      <strong>Museum Print Game Card PNG</strong> — Shareable <code>1080×1350</code> gallery card with classical vector pieces, coordinates, contact shadows &amp; full FEN.<br />
      <a href="docs/samples/Shamata-Museum-Card-Sample.png"><strong>Open Full-Res 1080×1350 PNG →</strong></a>
    </td>
  </tr>
</table>

---

## Key Capabilities

### Analysis Pillar
- **Bundled Shamata-NNUE + Multi-Engine UCI:** Runs **Shamata NNUE 1.1.0** (embedded `gen13-v2-58m`, 58.37M pure-RL self-play), Stockfish, Lc0, Obsidian, Berserk, RubiChess, Alexandria, Clover, Stormphrax &amp; Weiss side by side with Top-3 board arrows, WDL bars, **Sharpness / Only-Move** indicators, and **Engine Disagreement Reasoning**.
- **Shamata Studio &amp; *Why not X?* (`W`):** Compares Objective vs. Human Practical WDL across 6 `SHAMATA_JSON` archetypes, overlays exclusive dashed refutation arrows, highlights **Time-Trouble Risk** (gated on `[%clk]` + `TimeControl`), marks **`Last Book Move`** on the Eval Graph, and offers opt-in spoiler-free ***First Your Plan*** practice.
- **Horizon Minimax, Cloud &amp; Syzygy:** Recursive multi-ply candidate explorer with warm NNUE workers, hardware-aware **Auto-Tune**, **Lichess Cloud**, **ChessDB**, guided local **Syzygy 3-4-5** downloads (`SyzygyPath` linking), and **Syzygy 7-Man** lookup with offline UCI fallback.

### Prep Pillar
- **SHDB v3 Disk-Backed Database:** Index large PGN archives in background workers without UI freezes; filter by **exact position**, **pawn structure**, material, player, Elo, or ECO alongside an always-visible **Opening Explorer**.
- **Opponent Scouting &amp; Style &amp; Error Report:** 1-click *Scout White / Scout Black* handoff with sample-honest 6-dimension diagnostics (Wilson 95% confidence intervals, Empirical Bayes shrinkage, *Practical Risk Signature*, Stephen Few bullet charts, `3×2` Phase×Clock heatmap) and 1-click **360-Drill** generation.
- **FSRS-6 Repertoire &amp; Editorial FAN A4-PDF:** Organize White/Black chapters with side-aware transposition SRS (`tx::side::epd`), per-chapter Target Retention (`85% / 90% / 94%`), **360 Decision Drill**, Novelty Scanner, and print-ready 2-column SVG-FAN A4-PDF dossiers.

### Arena Pillar
- **Play &amp; Spar:** Rated games with official FIDE 400-pt cap Elo calculation, dynamic K-factor &amp; SVG Rating Dossier, Adaptive opponent strength (`−75 / 0 / +75`), or Unrated training with instant **Blunder Coach** takeback prompts.
- **Engine Match Studio:** Automated **Engine vs. Engine**, **Gauntlet**, and **Round-Robin** tournaments with paired Polyglot books, pentanomial **SPRT** early stopping, live `ΔElo ± error` &amp; `LOS %`, clickable match games, and `.PGN` + `.PDF` exports.

### Live &amp; Bot Pillar + Physical E-Boards
- **Live Broadcasts &amp; DGT LiveChess:** NOC **Broadcast Drama-Triage** with auto-expiring eval-swing alerts plus local multi-table **`'dgt-ws'`** streams with Shadow-Sync (`G`), live `H:MM:SS` clocks, and `FLAG · D100` indicators.
- **Lichess Bot Studio:** OS-encrypted `safeStorage` token vault, direct Cockpit engine &amp; Elo selector, **Auto-Tune**, automated **Auto-Match**, portable **JSON Config Export/Import**, per-bot Polyglot `.bin` &amp; Syzygy pickers, live chat, and active-game close guard.
- **Physical &amp; Virtual E-Boards ([`SUPPORTED_EBOARDS.md`](SUPPORTED_EBOARDS.md)):** Built-in **`Simulator`** (`E-Board Sim`), **`Experimental`** **DGT LiveChess** &amp; **Chessnut WebHID**, OTB FIDE mode with DGT king-in-center gestures, EN/NL Move Speech, **Calm LEDs** (`<= 2.0 Hz`), and sanitized Debug Trace export/replay.

---

## Quick Start

### End Users (Windows, Linux &amp; macOS)
1. Download **`Shamata-Setup-3.3.0-win-x64.exe`** (recommended), **`Shamata-3.3.0-win-x64.zip`**, Linux **`AppImage`/`.deb`**, or the unsigned macOS Apple Silicon Community Build from **[Releases](https://github.com/Inectha/Shamata-GUI/releases/latest)**.
2. Run the installer (or extract and launch **`Shamata.exe`**; on macOS run `xattr -cr /Applications/Shamata.app` once) — Windows updates arrive automatically via the built-in **Auto-Updater**.
3. Open **File → Open-Source Download Hub...** to install **Syzygy 3-4-5** tablebases, 40+ piece sets, additional UCI engines, Polyglot books, and TWIC / GM PGN collections in one click.

### Running from Source (Developers)
```powershell
npm install
npm start              # Build Electron + Vite bundle and launch desktop app
npm run dev            # Launch Vite HMR dev server + Electron
npm run dist:win       # Package Windows NSIS Setup + portable ZIP + latest.yml
npm test               # Run the Vitest unit & contract test suite
npm run test:e2e:smoke # Run Playwright Electron smoke tests
```
*(Or double-click **`Start Shamata.bat`** on Windows to install dependencies and launch automatically.)*

---

<details>
<summary><strong>For Developers &amp; Engineering Quality (Tests, Architecture &amp; CI)</strong></summary>

## Testing &amp; Engineering Quality

- **`70` Vitest suites (`453` unit &amp; contract tests)** covering FSM transitions, FSRS-6 golden vectors, PGN round-trip fidelity, positional motifs, honest `!`/`!!` classification, Syzygy 50-move verdicts, pure-white PDF &amp; Live Broadcast clock invariants, theme/APCA contrast, EN/NL prose linting, 2-pass cancel safety, updater integrity, and clean-room license hygiene.
- **`27` Playwright Electron E2E specs (`65` desktop workflow tests)** verifying real desktop workflows (including exhaustive click-and-flow audits and real `shamata.exe` analysis) across `1280×720` and `1400×900` viewports, Dark &amp; Light themes, and custom accent overrides.
- **`7` pinned runtime dependencies · `0` native C++ addons** — reproducible Windows/Linux/macOS packaging without node-gyp toolchains.
- **WCAG AA + APCA contrast verified** across all **8 calibrated studio themes × EN/NL**.
- **Automated release audit (`pm_status.ps1`):** checks bundled `Shamata-NNUE` + `.nnue` integrity, recursive Trademark Compliance Guard, doc sync, CSP immutability, E-Board SSRF/dispose guards, and release artifact hygiene.

## Architecture &amp; Automation

```mermaid
flowchart LR
  subgraph EngineRepo["Inectha/Shamata-NNUE (Rust)"]
    E1["cargo build --release"]
  end

  subgraph AppRepo["Inectha/Shamata-GUI (Electron + React + TS)"]
    CI["CI Workflow (ci.yml)<br/>Trademark Guard • tsc • Build • Vitest • PM Audit"]
    SYNC["Sync Workflow (sync-engine.yml)<br/>Copies shamata.exe + latest .nnue & bumps tag"]
    REL["Release Workflow (release.yml)<br/>NSIS Setup + Portable ZIP + latest.yml"]
  end

  subgraph Desktop["End-User Windows App"]
    APP["Shamata Desktop Studio<br/>Auto-Updater (SHA-512)"]
  end

  E1 -->|"repository_dispatch"| SYNC
  SYNC -->|"auto-tag v*"| REL
  CI --> REL
  REL -->|"GitHub Release"| APP
```

</details>

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `←` / `→` | Step backward / forward (**Variation Picker** opens automatically on `→` at forks) |
| `1`–`9` / `↑` / `↓` | Select variation inside inline Variation Picker or switch side-lines |
| `Backspace` | Jump back to the current variation split point |
| `Space` | Start / pause engine analysis |
| `W` | Toggle *"Why not X?"* refutation arrows overlay |
| `T` | Toggle Null-Move Threat arrow |
| `X` | Toggle Strategic X-Ray overlay |
| `B` | Toggle Blindfold Calculation mode |
| `F` | Flip chessboard |
| `F11` | Toggle orthogonal Focus Mode (`Esc` exits Presentation / Refutation / Focus / Modals) |
| `Alt+1`–`Alt+4` | Switch between the 4 workspace pillars (**Analysis**, **Prep**, **Arena**, **Live &amp; Bot**) |
| `Ctrl+O` / `Ctrl+S` | Open / save `.PGN` file |
| `Ctrl+D` | Open SHDB v3 Database Browser |
| `Ctrl+K` | Open Command Palette |
| `F1` | Open In-App User Guide (EN / NL) |

---

## Documentation, Community &amp; Licenses

- **[Supported E-Boards (`SUPPORTED_EBOARDS.md`)](SUPPORTED_EBOARDS.md)** — Honest 3-tier hardware matrix (`Simulator` / `Experimental` / `Community-Verified`), setup guide &amp; trace submission.
- **[User Guide (`USER_GUIDE.md`)](USER_GUIDE.md)** — Complete walkthrough of every studio module.
- **[Changelog (`CHANGELOG.md`)](CHANGELOG.md)** — Full release notes and version history.
- **[Contributing (`CONTRIBUTING.md`)](CONTRIBUTING.md)** · **[Security Policy (`SECURITY.md`)](SECURITY.md)** · **[Code of Conduct (`CODE_OF_CONDUCT.md`)](CODE_OF_CONDUCT.md)**
- **[Bug Reports, E-Board Traces &amp; Feature Requests](https://github.com/Inectha/Shamata-GUI/issues/new/choose)** — Structured GitHub issue forms to help improve Shamata.
- **[MIT License (`LICENSE`)](LICENSE)** — The **Shamata** desktop application is open-source under the **MIT License**.
- **[Third-Party Licenses (`THIRD_PARTY_LICENSES.md`)](THIRD_PARTY_LICENSES.md)** — Complete SPDX inventory for bundled runtime libraries (including `chessops` GPL-3.0-or-later), clean-room MIT E-Board protocol references (`EasyLinkSDK`, `lichess-dgt-boards-browser`, `alstrup/chesslink`), and font/motif declarations.
- **Bundled Engine License:** **Shamata-NNUE** is developed separately in Rust under the **GPLv3 License** — source code at [Inectha/Shamata-NNUE](https://github.com/Inectha/Shamata-NNUE).
