# Supported E-Boards & Honest 3-Tier Support Matrix (`v3.0.1`)

Shamata uses a transparent **3-tier support policy** for physical and simulated electronic chessboards (**E-Boards**). Hardware is never labeled *Certified* without documented, reproducible end-to-end verification on physical units.

| Tier | Status Meaning | What Is Guaranteed |
| --- | --- | --- |
| **`Simulator`** | Built-in deterministic virtual E-Board | Full 13-state FSM, PR & SO simulation, desync/corruption injection, OTB FIDE mode, Move Speech, and Trace Replay verified in unit & E2E suites with zero physical hardware. |
| **`Experimental`** | Clean-room driver/bridge implemented & tested against deterministic protocol mocks | Verified in unit tests and Playwright E2E against `mockLiveChessServer` / mocked `HIDDevice`; awaiting community physical-hardware trace confirmation across real firmware revisions. |
| **`Community-Verified`** | Real-hardware traces verified & archived | Promoted from `Experimental` only after community users submit sanitized `E-Board Trace` reports confirming move entry, castling/EP/promotion, desync recovery, and clock/LED behavior on physical hardware. |

---

## Current Adapter & Hardware Matrix (`v3.0.0`)

| Model / Adapter | Adapter ID | Transport | Recognition | Tier | Capabilities | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Virtual E-Board Simulator** | `virtual` | Built-in Dock (`E-Board Sim`) | `PR` & `SO` toggleable | **`Simulator`** | Piece lift/place, LEDs, desync injection, OTB FIDE, 4-sq Chess960 | Always available offline via **Workspace → Virtual E-Board** or `Ctrl+K`. |
| **DGT Electronic Boards** *(via DGT LiveChess 2.x/3.x)* | `dgt-livechess` | Loopback WebSocket + REST (`/api/v1.0/eboards`) | `PR` (Piece-Recognition) | **`Experimental`** | Multi-table `serialnr`, Desk Input & Broadcast Source (`'dgt-ws'`), clocks (`H:MM:SS`), `FLAG · D100`, LEDs (`<= 2.0 Hz`), DGT king-in-center gestures, 4-sq Chess960 | Loopback-only SSRF allowlist (`ws://` / `http://` on `localhost`, `127.0.0.1`, `::1`). Never auto-connects on boot. |
| **Chessnut Air / Air+ / Pro / Go** | `chessnut-hid` | Electron WebHID (`VID 0x2D80`, `UsagePage 0xFF00`) | `PR` (Piece-Recognition) | **`Experimental`** | 32-byte nibble board scan (`0x01`), 8×8 LEDs (`0x0A`, `<= 2.0 Hz`), beep (`0x0B`), battery (`0x29`/`0x2A`), 4-sq Chess960 | Clean-room MIT `EasyLinkSDK` frame codec. Requires explicit user device selection (zero silent auto-select). |
| **Millennium ChessLink (Serial)** | `millennium-chesslink` | WebSerial (`7-bit` odd-parity + XOR) | `PR` | **`Experimental`** | Clean-room packet codec with chunk-split recovery | Zero native addons; fail-closed `select-serial-port`. |
| **DGT Direct Serial** | `dgt-serial` | WebSerial (`0x42`/`0x86`/`0x8E`) | `PR` | **`Experimental`** | Direct board dump & delta parser | Zero native addons; fail-closed `select-serial-port`. |
| **Chessnut Air / Pro (BLE)** | `chessnut-ble` | Web Bluetooth (GATT) | `PR` | **`Experimental`** | Nibble scan, LED bitmask (`<= 2.0 Hz`), battery, bounded auto-reconnect | Clean-room MIT protocol; zero native addons. |
| **DGT Pegasus (BLE)** | `dgt-pegasus-ble` | Web Bluetooth (GATT) | `SO` | **`Experimental`** | 64-byte square occupancy, target-ring LEDs (`<= 2.0 Hz`), auto-reconnect | Clean-room protocol; zero native addons. |
| **Community-Verified Models** | — | — | — | **`Community-Verified`** | *(Awaiting first physical-hardware trace confirmations)* | Submit your sanitized trace using the [E-Board Hardware Trace form](https://github.com/Inectha/Shamata-GUI/issues/new?template=eboard_trace.yml). |

---

## Promotion Criteria: `Experimental` → `Community-Verified`

To promote a specific board model and firmware/LiveChess version to **`Community-Verified`**, submit an **E-Board Hardware Trace** issue including:
1. Sanitized `E-Board Trace` JSON exported via the **Topbar E-Board Status Popover**, **Board → E-Board Setup…**, **`Ctrl+K`**, or **E-Board Sim → Export Trace** (preferably with **Mark Problem Moment** if any anomaly occurred; hardware serials, emails, and file paths are stripped automatically before export).
2. Confirmation of:
   - Normal move entry + capture + `0–800 ms` sliding-piece transient stability
   - Castling (`O-O` / `O-O-O`, including king-onto-rook normalization), en passant, and pawn promotion (`PENDING_PROMOTION_SWAP`)
   - Intentional desync (`DESYNC_CONFLICT`) and non-destructive recovery (`Sync Board -> GUI` / `Sync GUI -> Board`)
   - Clocks, LEDs (`<= 2.0 Hz` / `Calm LEDs`), or battery readout where supported by the model

---

## Setup & Usage Overview

### 1. Virtual E-Board (`Simulator`)
- Open via **Workspace → Virtual E-Board**, **Board → E-Board Setup…**, or **`Ctrl+K` → Virtual E-Board**.
- Opens the closable **`E-Board Sim`** Dockview panel (`role="grid"` with 64 `data-board-square` cells and keyboard roving `tabindex`).
- Toggle **`PR`** (Piece-Recognition) vs **`SO`** (Square-Occupancy reed board behavior, including automatic `1. Nf3` rank-flip orientation detection and SO-safe promotion `Escape`), test **`Test Desync`**, or start **OTB FIDE Mode**.

### 2. DGT LiveChess (`Experimental`)
1. Launch **DGT LiveChess** locally so its WebSocket/REST server listens on `ws://127.0.0.1:1982/api/v1.0` (or another loopback port).
2. In Shamata, open **Board → E-Board Setup…**, choose **DGT LiveChess**, probe loopback tables, and select your board `serialnr`.
3. Choose role:
   - **Desk Input:** Play analysis, sparring, repertoire drills, training, or OTB FIDE recording directly from your physical DGT board.
   - **Broadcast Source (`'dgt-ws'`):** Clicking **Connect** with **Broadcast Source** selected connects directly to LiveChess WS tables inside **Live & Bot → Live Broadcasts** with Shadow-Sync (`G`), live `H:MM:SS` clocks (`liveClocksByGameId`), and `FLAG · D100` alerts.

### 3. Chessnut WebHID (`Experimental`)
1. Connect your Chessnut board via USB (HID mode) and open **Board → E-Board Setup… → Chessnut (WebHID)**.
2. Click **Connect**. Shamata displays its inline **Device Chooser** (or standalone picker dialog if the setup modal is closed) — Electron never silently auto-picks a device.
3. Confirm your board in the chooser (pressing `Escape` or Cancel cleanly resolves as `USER_CANCELLED`).

### 4. Safety, Privacy & Accessibility Guarantees
- **Loopback SSRF Guard:** Non-loopback endpoints (`ws://` / `http://` outside `localhost`, `127.0.0.1`, `::1`, or URLs with userinfo) are rejected before any outbound socket is opened.
- **Spoiler Protection:** During *Blind Calculation (`B`)*, *First Your Plan*, unrevealed *360 Decision Drill*, and *SRS Drill*, outgoing `'hint'` / `'eval'` E-Board LEDs and spoken evaluations are suppressed automatically.
- **Lichess Bot Isolation:** While a live Lichess Bot game is active, the E-Board FSM enters `PAUSED_EXTERNAL_CONTROL` — physical board moves cannot interfere with rated online bot play.
- **Zero-Blink & Calm LEDs:** Board overlays use Okabe-Ito colorblind-safe strokes + `#141312` halos with zero infinite blinking; physical LEDs are capped at `<= 2.0 Hz` and **Calm LEDs** (solid-only) enables automatically when `prefers-reduced-motion: reduce` is active.

---

## Explicitly Out of Scope (`v3.0.0`)

- Square Off, ChessUp, Chessnut Evo / Move, DGT Centaur, external Rust BLE sidecars, and native C++ addons (`usb`, `serialport`, `noble`, `node-hid`, `ffi-napi`).
- Promoting any hardware adapter from **`Experimental`** to **`Community-Verified`** happens strictly after verified real-hardware trace reports are archived via `.github/ISSUE_TEMPLATE/eboard_trace.yml`.
