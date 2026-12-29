# Shamata — E-Board Support Deep Research Dossier & Gemini Prompt

> **Doel:** Dit document bevat alle benodigde technische context over **Shamata v2.2.1** (`Inectha/Shamata-GUI`) plus een kant-en-klare **Gemini Deep Research Prompt**. Hiermee kun je een diepgaand onderzoek draaien naar hoe **volledige fysieke e-board ondersteuning** haalbaar en betrouwbaar in Shamata gebouwd kan worden — **zonder dat je zelf een fysiek e-board hebt**.
>
> **Hoe te gebruiken:**
> 1. Open **Gemini** en schakel **Deep Research** in.
> 2. Upload dit `.md`-bestand als bijlage (of plak de volledige inhoud van Deel 1 + Deel 2 in de chat).
> 3. Verstuur de prompt uit **Deel 2**.

---

## Deel 1 — Technische & Productcontext Shamata (Feitelijke Dossier-Data)

### 1.1 Identiteit, Versie & Platform
- **Product:** Shamata (desktop schaakwerkbank, `appId: com.shamata.studio`)
- **Huidige versie:** `v2.2.1`
- **Repositories:**
  - GUI / Desktop app: `github.com/Inectha/Shamata-GUI`
  - Meegeleverde native engine: `github.com/Inectha/Shamata-NNUE` (Rust binary `resources/engines/shamata.exe` + `.nnue`-netwerk)
- **Primair platform:** Windows x64 (`nsis` installer + `portable zip`)
- **Verpakking (`package.json`):** `electron-builder ^26.18.0` met `"asar": false` en `extraResources` voor `resources/`.
- **Belangrijke beperking voor native addons:** Momenteel heeft Shamata **nul** native C++ Node-addons in `dependencies` (geen `serialport`, `node-hid`, `noble`, enz.). De builds (`nsis` + portable `zip`) zijn daardoor eenvoudig en betrouwbaar. Elk voorstel met native Node-addons moet expliciet worden afgewogen tegen ABI-rebuilds, Windows drivers, CI-complexiteit en portable-ZIP-compatibiliteit.
- **Ontwikkelaarscontext:** De auteur/maintainer beschikt **niet** over een fysiek e-board. Oplossingen moeten dus expliciet rekening houden met **ontwikkelen, testen, simuleren en valideren zonder eigen hardware** (en evt. community beta-testing via Reddit/GitHub).

### 1.2 Runtime & Stack (`package.json`)
- **Electron:** `^36.2.0` (locked `36.9.5`)
- **React:** `^19.1.0` + `react-dom ^19.1.0`
- **TypeScript:** `^5.8.3`
- **Vite:** `^6.3.5`
- **Tailwind CSS:** `^4.1.11`
- **Dockview:** `^4.11.0`
- **Chess logic:** `chessops ^0.15.2` (in `src/core/chessRules.ts`), `cm-chessboard ^8.15.8` (voor UI)
- **Tests:** `vitest ^3.2.4` (unit/contract), `@playwright/test ^1.66.1` (E2E Electron)
- **Talen:** Tweetalig **Engels (`en`, standaard)** en **Nederlands (`nl`)** met verplichte key-pariteit (`src/core/i18n.ts`).

### 1.3 Electron Security, IPC & CSP
- **`electron/main.ts` (`BrowserWindow.webPreferences`):**
  ```ts
  webPreferences: {
    preload: path.join(__dirname, 'preload.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false,
  }
  ```
- **Huidige hardware-handlers:** Nog **geen** `select-serial-port`, `select-bluetooth-device`, `select-hid-device` of `setPermissionRequestHandler` aanwezig in `electron/main.ts`.
- **`electron/preload.ts`:** Alle communicatie tussen renderer en main process loopt veilig via `contextBridge` (`window.shamata`).
- **CSP in `index.html`:**
  ```html
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  font-src 'self' data:;
  img-src 'self' data: blob:;
  media-src 'self' data: blob:;
  connect-src 'self' data: ws://localhost:5173 http://localhost:5173 https://explorer.lichess.ovh https://lichess.org https://tablebase.lichess.ovh https://www.chessdb.cn;
  ```
  *Let op:* Lokale WebSocket-bridges (bijv. `ws://localhost:1982` voor DGT LiveChess of een eigen lokale bridge) vereisen óf een aanpassing in `connect-src` óf verbinding vanuit het Electron main process.

### 1.4 Bestaande E-Board-Gerelateerde Functionaliteit
- **Enige bestaande koppeling (eenrichtingsverkeer):** `electron/broadcastWatcher.ts` (`BroadcastPgnFileWatcher`) leest en bewaakt lokale `games.pgn`-bestanden geëxporteerd door **DGT LiveChess** (`readStablePgnFile`, debounce + file-watch + polling + content hash). Dit is uitsluitend **read-only broadcast/toernooi-tracking**, géén bidirectionele zet-invoer, géén stukherkenning en géén LED-/klokfeedback.
- **Geen bestaande dependencies:** In `src/` en `electron/` zijn nog geen `serialport`, `bluetooth`, `webhid`, `webserial`, `chessnut`, `millennium`, `certabo`, `chessup` of `squareoff` integraties aanwezig.

### 1.5 Relevante Architectuurpunten voor Integratie
- **Zetvalidatie & regels (`src/core/chessRules.ts`):** Gebaseerd op `chessops`. Kan FEN parsen, legale zetten genereren, SAN/UCI converteren, promoties detecteren, null-move/checks/mat/pat bepalen en bordposities (`getBoardPieces`) leveren.
- **Game tree & PGN (`src/core/gameTree.ts`):** Immutable `GameTree`/`MoveNode` met 100% PGN round-trip fidelity (incl. `[%clk]`, `[%eval]`, `[%cal]`, `[%csl]`).
- **UI & Bord (`src/components/ChessBoardPanel.tsx`):** Primair interactief bord binnen Dockview.
- **Relevante React Hooks (`src/hooks/`):**
  - `useSparringAndMatch.ts` — Play & Spar (adaptieve Elo, klokken, Blunder Coach takebacks).
  - `useRepertoireWorkflow.ts` — Repertoire Studio & SM-2 SRS drills.
  - `useEngineOrchestrator.ts` — Multi-engine UCI analyse (`SHAMATA_JSON`), hint-zetten, cloud/tablebase.
  - `useLiveBroadcast.ts` — Live broadcasts (Lichess NDJSON / custom URL / DGT `games.pgn`).
  - `usePgnFileLifecycle.ts` — Openen/opslaan/exporteren van PGN's.
  - `useLichessBotController.ts` — Lichess Bot cockpit.
- **Audio feedback:** `src/core/soundEffects.ts` en `src/core/lichessBotSound.ts` (Web Audio synthesizer — handig om bij e-board zetten/fouten/tegenstanderzetten direct hoorbare feedback te geven zonder naar het scherm te kijken).
- **Verplichte kwaliteitspoort na codewijzigingen:**
  - `tsc --noEmit`
  - `tsc -p tsconfig.electron.json --noEmit`
  - `npm run build`
  - `npm test` (Vitest)

### 1.6 Relevante Shamata Gebruiksscenario's voor een E-Board
1. **Play & Spar tegen Shamata-NNUE** (inclusief adaptieve Elo, klok, engine-tegenzet aankondigen via audio/LED's/scherm, takeback/Blunder Coach).
2. **Analyse & PGN-opname** (zet-invoer op het fysieke bord, variaties inspelen, setup/reset van stellingen voor eindspelstudie).
3. **Repertoire / Opening SRS Drill** (op het fysieke bord oefenen met directe foutfeedback).
4. **Live OTB Game Recording** (lokale partij meespelen/registreren met PGN-export).
5. **Blind Calculation / Distraction-Free Study** (schermvrij of minimaal scherm met audio/LED feedback).
6. **Toernooi / Broadcast** (evt. uitbreiding op bestaande DGT LiveChess `games.pgn` watcher met LiveChess WebSocket API of directe USB).

---

## Deel 2 — Kant-en-Klare Gemini Deep Research Prompt

Kopieer de prompt hieronder (in het Engels voor de hoogste technische dekking van protocollen, libraries en open-source repo's) in Gemini Deep Research, samen met dit bestand:

```markdown
You are a senior desktop software architect and chess hardware/protocol engineer.

I maintain **Shamata v2.2.1** (`Inectha/Shamata-GUI`), an open-source offline-first chess desktop workbench built with **Electron 36 (Node + Chromium), React 19, TypeScript 5.8, Vite 6, Tailwind v4, Dockview, and chessops**, packaged for **Windows x64** via `electron-builder` (`asar: false`, NSIS installer + portable ZIP, currently with **zero native C++ Node addons**). It also bundles a Rust UCI engine (`Shamata-NNUE`).

A user on **Reddit** asked whether Shamata can get **full E-Board support**.
**Critical constraint:** I do **NOT** own any physical e-board myself.

I have attached the full technical dossier (`SHAMATA_EBOARD_DEEP_RESEARCH.md`). Please perform an exhaustive, deeply researched, up-to-date technical & product investigation covering **how to realistically design, build, test, and ship e-board support in Shamata without owning hardware**.

Please structure your report into the following sections, citing real, current open-source repositories, official SDKs, protocol docs, and existing chess GUIs (e.g., En Croissant, Lucas Chess, Nibbler, Arena, Scid vs. PC, PicoChess, DGT LiveChess, Chessnut EasyLink/SDK, Millennium ChessLink, Certabo, ChessUp, etc.):

### 1. Current E-Board Ecosystem & Protocol Landscape (Verify Official Docs & Open-Source Reverse-Engineering)
Create a comprehensive comparison table covering at least:
- **DGT** (Smart Board USB/Serial, Bluetooth, Pegasus, DGT Pi / DGT LiveChess WebSocket/REST API, DGT3000 clock)
- **Chessnut** (Air, Air+, Pro, Evo, Move — HID/BLE/SDK/EasyLink/community libraries)
- **Millennium** (Exclusive, Performance, The King, eONE — ChessLink BLE/USB protocol)
- **Certabo** (USB serial + RFID/chip recognition)
- **Square Off** (Square Off Pro / Kingdom / Neo — BLE)
- **ChessUp / ChessUp 2** (BLE, LED guidance)
- **DGT Centaur** (open-source/community status)
- **Generic / Bridge standards** (e.g., DGT LiveChess `ws://localhost:1982`, RabbitPlugin, EasyLink/Universal E-Board bridges, `board` / `chessboard` web protocols, existing Web Bluetooth / Web Serial / WebHID chess apps)

For each board/family, report:
- Transport(s): USB Serial, USB HID, Bluetooth LE (GATT), Classic BT (SPP), Local WebSocket/TCP, File Export
- Piece recognition vs. simple square-occupancy sensing (impact on setup/promotion/move ambiguity!)
- LED feedback support (per-square / move hints / error indication) & Clock display support
- Protocol openness (official public SDK vs. documented protocol vs. reverse-engineered community spec) + **license compatibility** (GPL/LGPL/MIT/Apache/proprietary — flag any GPL contamination risk if Shamata is MIT or open-source!)
- Known Windows 10/11 quirks (drivers, WinRT BLE pairing, COM port discovery, HID permissions)

### 2. Transport & Architecture Options for Electron 36 (Windows x64, Portable ZIP + NSIS)
Compare 4 concrete architectures against Shamata's exact stack (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`, `asar: false`, zero native addons today):
1. **Electron / Chromium Web APIs** (`Web Serial`, `Web Bluetooth`, `WebHID`) + Electron `main.ts` device-selection handlers (`select-serial-port`, `select-hid-device`, `select-bluetooth-device`, `setPermissionRequestHandler`). What actually works reliably in Electron 36 on Windows 10/11? What are the exact gotchas?
2. **Local Bridge / Daemon Integration** (e.g., connecting to **DGT LiveChess** WebSocket/API, **Millennium ChessLink** bridge, **Chessnut** bridge, **EasyLink**, or external community bridges) + CSP `connect-src` implications.
3. **Node Native Addons** (`serialport`, `node-hid`, `@stoprocent/noble`, etc.) — ABI rebuilds, Windows installer/portable ZIP risks, CI maintenance burden.
4. **Standalone Rust Sidecar Binary** (leveraging the fact that the author already ships a Rust binary `shamata.exe`, e.g., using `serialport-rs`, `hidapi`, `btleplug`) communicating via stdin/stdout JSON or localhost WebSocket.

Give a clear **recommended architecture** (or hybrid strategy) for Shamata, including an exact **normalized `EBoardAdapter` TypeScript interface** (connection states, battery, capabilities flags, raw 64-square snapshots, move events, clock updates, LED/beep commands, error taxonomy).

### 3. The Hard Problem: Piece-Sensing State Machine & Real-World Edge Cases
Detail the exact software state machine needed to convert noisy physical board snapshots into reliable `chessops` moves (especially for **non-piece-recognition** boards vs. **piece-recognition** boards):
- Debounce / settle window when sliding vs. lifting pieces
- Two-step **castling** (king first vs. rook first)
- **En passant** captures (different square removal order)
- **Captures** (lift attacker first vs. lift victim first)
- **Promotions** (both boards with piece recognition and boards without, plus UI/audio confirmation fallback)
- **Takebacks / undo** (physical rewind vs. Shamata's Blunder Coach)
- **Board mismatch / desync recovery** ("put pieces back here" guidance via UI, LEDs, audio/TTS)
- **Board orientation / flipping** & starting-position auto-detection
- **Engine move feedback** on e-boards with LEDs, without LEDs (Web Audio + optional TTS speech synthesis / sound cues), and with physical clocks

### 4. How to Develop, Test & Validate WITHOUT Owning an E-Board
This is critical. Give a concrete, practical engineering playbook:
1. **In-app Virtual E-Board Simulator** (dockable dev/test panel or modal simulating raw 64-square occupancy, lift/place, slide, noisy bounce, castling, captures, disconnect/reconnect, battery drain, LED visualization).
2. **Protocol-level mocking & automated tests** (Vitest state-machine tests using deterministic snapshot sequences + Playwright E2E tests).
3. **OS-level virtual testing tools** on Windows (e.g., virtual COM port pairs like `com0com`, mock WebSocket servers for DGT LiveChess protocol replay).
4. **Community Beta-Testing & Trace Recording** ("E-Board Debug Recorder" that lets a real e-board owner record anonymized timestamped raw packet logs to JSON and submit them on GitHub Issues so bugs can be replayed deterministically).
5. **If the developer later buys just ONE board for testing**, which single board offers the best ROI/coverage for Windows + modern chess users, and why?

### 5. Mapping E-Board Features to Shamata's Existing Modules
Explain cleanly how an e-board layer should plug into Shamata's existing codebase without bloating `App.tsx`:
- `electron/` (bridge/permissions/IPC via `preload.ts`)
- `src/core/` (pure state machine, adapter interface, simulators)
- `src/hooks/` (e.g., `useEBoardController.ts`)
- Integration with `useSparringAndMatch.ts`, `useRepertoireWorkflow.ts`, `useEngineOrchestrator.ts`, `useLiveBroadcast.ts` (building on `BroadcastPgnFileWatcher`), `ChessBoardPanel.tsx`, and `soundEffects.ts`.
- Any **Lichess ToS / fair-play rules** worth flagging if a user later asks to combine an e-board with online/Lichess features.

### 6. Phased Implementation Roadmap & Honest Effort Estimate
Propose a pragmatic phased plan (e.g., **Phase 0: Core Abstraction + Virtual Simulator + Debug Recorder**, **Phase 1: Zero-driver / Highest-ROI live integration (e.g., DGT LiveChess WebSocket + Web Serial/WebHID proof-of-concept)**, **Phase 2: Chessnut / Millennium / DGT Direct**, **Phase 3: LED/Clock Polish, Voice/TTS, Community-Certified Board Matrix**).
Include realistic effort estimates (solo dev + AI-assisted coding), maintenance risks, and a clear **Go / Defer / Scope** recommendation.

### 7. Draft Reply for Reddit
Provide a short, honest, authentic, non-AI-slop **English Reddit reply** the developer can adapt to answer the user transparently:
- Explaining what Shamata already supports today (DGT LiveChess `games.pgn` live broadcast watching)
- Explaining honestly that the developer doesn't own an e-board yet
- Asking which exact board model(s) and OS the commenter uses
- Inviting them as an early beta tester / protocol trace contributor if the developer builds an experimental adapter

Be thoroughly grounded, verify current facts and repo maintenance status (flag abandoned vs. actively maintained projects), avoid hallucinated API names, and clearly mark anything that is an assumption or needs hardware verification.
```

---

## Deel 3 — Wat je uit het rapport wilt halen (Checklist na Gemini Deep Research)
- [ ] **Beste eerste protocol/bord** met laagste risico zonder eigen hardware (waarschijnlijk DGT LiveChess WebSocket + 1 community-populair bord zoals Chessnut Air of Millennium ChessLink).
- [ ] **Electron 36 keuze:** Web Serial / WebHID / Web Bluetooth vs. Rust sidecar vs. lokale bridge vs. native Node addons (in relatie tot `asar: false` & portable ZIP).
- [ ] **Licentie-veiligheid:** geen GPL-code kopiëren als Shamata MIT/open-source is (wel protocol-specs herimplementeren).
- [ ] **Teststrategie zonder bord:** virtuele e-board simulator + packet-log recorder + herafspeelbare Vitest-scenarios.
- [ ] **Eerlijk Reddit-antwoord:** transparant over huidige status + welke boards/OS de community echt gebruikt + uitnodiging voor beta-testing.
