# Third-Party Licenses & Clean-Room Notices

Shamata's own application code is licensed under the **MIT License** (see [LICENSE](LICENSE)). The table below discloses every direct runtime dependency declared in `package.json`, its installed version, and its SPDX license identifier.

## Direct Runtime Dependencies

| Package | Version | SPDX License | Copyleft Notice |
| --- | --- | --- | --- |
| `chessops` | `0.15.2` | `GPL-3.0-or-later` | **Copyleft (GPL-3.0-or-later):** Distribution of combined binaries containing `chessops` must comply with GPL-3.0 source-availability and notice obligations. |
| `cm-chessboard` | `8.15.8` | `MIT` | Permissive |
| `dockview` | `4.13.1` | `MIT` | Permissive |
| `dockview-core` | `4.13.1` | `MIT` | Permissive |
| `lucide-react` | `0.544.0` | `ISC` | Permissive |
| `react` | `19.3.1` | `MIT` | Permissive |
| `react-dom` | `19.3.1` | `MIT` | Permissive |

## Clean-Room & Font/Asset Compliance

- **`src/core/repertoireFsrs.ts` (FSRS-6):** Clean-room zero-dependency TypeScript implementation of the published FSRS-6 mathematical formula (default 21-parameter set). Validated against golden vectors without importing `ts-fsrs` at runtime.
- **`src/core/motifTagger.ts` (Tactical Motif Detector):** Clean-room MIT implementation built on `chessops` attack bitboards and Static Exchange Evaluation (SEE). Contains zero copied source from Lichess's AGPL puzzle tagger.
- **Inline SVG-FAN Figurines & Bundled Piece Sprites (`src/core/pdfPrintTheme.ts`, `src/core/exportPieceVectors.ts`, `src/components/ChessPieces.tsx`):** Crisp classical vector silhouettes derived from bundled MIT `cm-chessboard` sprites, unified across all PDF dossiers, Coach Worksheet, and Museum Card PNG exports with zero OS Unicode glyphs:
  - `cm-chessboard/assets/pieces/standard.svg` (`Classic Parchment` and `Ink Engraving` / default print diagrams): Wikimedia Commons standard chess pieces by **Colin M.L. Burnett (`User:Cburnett`)** & `User:Rfc1394`, modified by Stefan Haack — **`CC BY-SA 3.0`** (permits free open-source distribution with attribution and share-alike).
  - `cm-chessboard/assets/pieces/staunty.svg` (`Staunty Atelier` and studio finishes): `lichess-org/lila` Staunty by **sadsnake1**, modified by Stefan Haack — **`CC BY-NC-SA 4.0`** (non-commercial share-alike).
  - Rejected non-MIT/non-commercial chess fonts (`Chess Merida`, `Chess Alpha`) are explicitly excluded from the repository.
- **Bundled Permissive Classical Piece Sets (`src/core/bundledClassicalPiecesSvg.ts`):** Offline, sanitized, ID-scoped 12-piece SVG sets sourced from `lichess-org/lila/public/piece/`:
  - **Chessnut** by Alexis Luengas — **`Apache-2.0`**
  - **Spatial** by Maurizio Monge — **`MIT`**
- **Optional User-Downloaded Piece Sets (`<userData>/piece-sets/<id>/`):** Shamata's Download Hub lets users optionally download third-party open-source piece sets (e.g., `GPL-2.0+`, `CC-BY-NC-SA-4.0`, `CC-BY-SA-4.0`, `CC0-1.0`, `MIT`, `Apache-2.0`) directly onto their own machine at runtime via the sanitized Electron main-process hub (`electron/pieceSetHub.ts`). These sets are **not bundled** inside Shamata's repository or installers; their respective licenses and authors are displayed before download.
- **Bundled Typography (`src/assets/fonts/`):** `Inter`, `JetBrains Mono`, and `Cormorant Garamond` variable `.woff2` webfonts (SIL OFL 1.1).

## Clean-Room E-Board Protocol References (MIT)

Shamata's E-Board subsystem (`src/core/eboard/` and `electron/eboardBridge.ts`) adds **zero new runtime dependencies** and **zero native C++ addons** (`usb`, `serialport`, `noble`, `node-hid`, `ffi-napi` are excluded). All hardware protocol encoders/decoders and bridge transports are clean-room TypeScript implementations informed solely by open MIT-licensed protocol specifications and reference documentation:

| Reference Project | License | Role in Shamata E-Board Subsystem |
| --- | --- | --- |
| [`chessnutech/EasyLinkSDK`](https://github.com/chessnutech/EasyLinkSDK) | `MIT` | Clean-room WebHID frame/nibble protocol reference for `src/core/eboard/adapters/chessnutHidAdapter.ts` (USB VID `0x2D80`, usagePage `0xFF00`, reports `0x21`/`0x01`/`0x0A`/`0x0B`/`0x29`/`0x2A`). |
| [`andrescavallin/lichess-dgt-boards-browser`](https://github.com/andrescavallin/lichess-dgt-boards-browser) | `MIT` | Clean-room protocol reference for DGT LiveChess loopback WebSocket & `/api/v1.0/eboards` messaging in `src/core/eboard/adapters/dgtLiveChessAdapter.ts` and `electron/eboardBridge.ts`. |
| [`alstrup/chesslink`](https://github.com/alstrup/chesslink) | `MIT` | Protocol specification reference for future `v2.3.0-rc.2` Millennium ChessLink serial transport research (not bundled as code in `v2.3.0-rc.1`). |

- **Zero GPL E-Board Source Copies:** Shamata contains **zero** copied source code, verbatim byte tables, or symbols from `DGTCentaurMods`, `cer2nut`, `python-chess`, `En Croissant`, or any third-party GPL/AGPL E-Board project.
- **Zero Web Hardware NPM Packages:** Browser/Electron WebHID/WebSerial/BLE ambient types in `src/types/webHardwareTypes.d.ts` are minimal clean-room TypeScript declarations with zero external runtime or build-time dependencies.
