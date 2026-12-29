# Shamata Bug Hunter — Geleerde Faalpatronen & Jacht-Playbook

Dit playbook vertaalt concrete bugs uit eerdere sessies naar **herbruikbare jachtregels**. Elke nieuwe bug die wordt gevonden, wordt hier als patroon toegevoegd en actief toegepast op *andere* features.

---

## 1. Cross-Mode Unlock & State-Lekkage (`v1.2.4`-klasse)
- **Bronbug:** `DockBoardPanel` (`canMove`) bleef gelockt na afloop van Sparring; workspace-switches buiten `transitionStudioMode` lieten `playSession` of `activeDrill` hangen.
- **Jachtregel:** Voor **elke** modus met eigen sessiestate (Sparring, Drill, Engine Match, Horizon, Batch Review, Lichess Bot):
  1. Start de modus, rond af óf breek halverwege af.
  2. Wissel via *alle* paden (`StudioTopBar`, `CommandPaletteModal`, modal-launchers) naar een andere modus.
  3. Verifieer dat zetten op het bord (`canMove`) en live analyse direct werken zonder herstart.

## 2. Windows Child-Processen & Console-Lekken (`v1.2.4` Updater-klasse)
- **Bronbug:** `Win32_Process.Create` zonder `Win32_ProcessStartup` (`ShowWindow = 0`) opende op Windows 11 een leeg zwart Windows Terminal-venster zonder voortgang dat na afloop open bleef staan.
- **Jachtregel:** Controleer voor **elk** extern Windows-proces (`updater.ts`, `uciManager.ts`, `shell`):
  - Wordt het vensterloos gelanceerd (`windowsHide: true` of `ShowWindow = 0`)?
  - Is er zichtbare voortgangsfeedback voor de gebruiker bij acties > 3s?
  - Sluit het proces netjes af (`exit 0`, geen orphaned `shamata.exe` of terminal-tabs)?

## 3. OS-Pad & Omgevingsafhankelijkheden (`files:exportPdf` / `savePgn` baseline-vangst)
- **Bronbug:** `app.getPath('documents')` gooide `"Failed to get 'documents' path"` in een geïsoleerde/sandbox-omgeving, waardoor PDF-export en PGN-opslaan direct faalden.
- **Jachtregel:** Controleer alle `app.getPath(...)` aanroepen (`documents`, `downloads`, `desktop`, `userData`) op veilige try/catch fallbacks naar `home` of `os.tmpdir()`.

## 4. Modal Overlays & Pointer-Interceptie
- **Bronbug:** `WelcomeModal` (`div.fixed.inset-0.z-50`) onderschept alle pointer-events totdat hij expliciet via backdrop of knop wordt gesloten.
- **Jachtregel:** Test bij elke modal of `Escape`, backdrop-klik en focus-trap consistent werken en geen onderliggende UI-acties stil blokkeren.

## 5. Offline & URL-Match Precisie
- **Bronbug:** `isBotLiveOnBoard` matchte te breed op `lichess.org/` URL's i.p.v. op het actieve `gameId`; `lichessBot.ts` had een tweede hardcoded URL buiten `LICHESS_BASE`.
- **Jachtregel:** Test ID-matching altijd met een negatief voorbeeld (ander `gameId` op hetzelfde domein) en controleer nieuwe netwerkcalls op centrale URL-configuratie.

## 6. Dubbele `window` Keydown-Listeners in Modals
- **Bronbug:** `RepertoireStudioModal.tsx` (`r. 88–101`) sluit een interne sub-state op `Escape` zonder `e.stopPropagation()`, waardoor de globale `Escape`-listener in `App.tsx` (`r. 3559`) tegelijk de hele modal sluit.
- **Jachtregel:** Controleer bij elke modal met interne `Escape`/pijltjes-afhandeling dat `e.stopPropagation()` wordt aangeroepen wanneer een sub-actie wordt geannuleerd.

## 7. Dockview Sub-Panel i18n & Layout-Restore Registratie
- **Bronbug:** Extra Dockview sub-tabs (`lichessBotAccount`, `lichessBotSettings` in `App.tsx` `r. 1851–1862`) ontbreken in de `[lang]`-titel-updater (`r. 1646`) en custom layout restore (`r. 1916`).
- **Jachtregel:** Test een live `NL ↔ EN` taalwissel in *elke* workspace en controleer dat alle zichtbare én achtergrond-tabtitels meevertalen.

## 8. Theme Studio & CSS Variable Scope-Lekken (`accentColor` / contrast / drawer-layout / specificity)
- **Bronbug:**
  - `accentColor` (`--shamata-accent`) werkte alleen in `data-tone="cool"`, en na toevoeging van `data-custom-accent="true"` verloor de selector `(0,1,1)` het van `html[data-theme][data-tone]` `(0,2,1)` in 4 van de 8 thema's.
  - `lightTheme.css` remapt alleen exacte utility-classes zonder opacity-suffix (`bg-[#1B1A18]/98` en `bg-[#161514]/90` bleven pikzwart in alle 3 lichte thema's!), en inline `style={{ color }}` op `.nag-glyph` en `WelcomeModal` hero-klassen zakten onder `3.0:1` in Light Studio.
- **Jachtregel:** Gebruik voor globale accent-overrides altijd minstens `html[data-theme][data-tone][data-custom-accent="true"]` specificity, vermijd `/opacity`-suffixes op achtergronden en inline `style={{ color }}` op semantische glyphs zonder `lightTheme.css`-override, en toets alle 8 thema's + `WelcomeModal` via `09-visual-themes-and-contrast.spec.ts`.

## 9. JSON Config Portability & Untrusted Array/Path Sanitization (`LichessBotPanel` v1.5.1)
- **Bronbug:** `parseImportedLichessBotConfigJson` moest niet-object JSON (`"123"`, `null`, `[]`) weigeren, `whitelist`/`blacklist` als `string[]` afdwingen tegen `.join()` crashes, en machine-gebonden paden (`engineId`, `enginePath`, `syzygyPath`) strippen zodat community-configs nooit de lokale UCI-engine overschrijven.
- **Jachtregel:** Test elke JSON-import altijd met een JSON-array (`[]`), ongeldige typen in string-arrays, extreme getallen (`threads: 9999`), en controleer dat lokale executable-paden in state onaangetast blijven.

## 10. `1280×720` Bord-Footer Wrapping & Sandbox External-Engine Guards (`v1.5.1` Grill)
- **Bronbug:** Bij smalle bordkolommen op `1280×720` wikkelt `"Starting Position / Study"` onder het bord tot 3 regels tegen de `<` navigatieknop, en `shamata.test.ts` spawnt externe engines in `C:\Aquarium2021\Data\Engines` als de map bestaat — wat in geïsoleerde/sandbox-omgevingen fout gaat.
- **Jachtregel:** Controleer bij `1280×720` screenshot-audits expliciet op tekst-overlap rond smalle flex-rijen (niet alleen `scrollWidth > clientWidth`), en vang externe OS-paden in unit tests af met schone skip/fallback-guards.

## 11. `chessops` Default-Headers Val & Niet-gekoppelde State (`v1.5.3` L3-jacht)
- **Bronbugs:**
  - `chessops/pgn` `parsePgn()` retourneert nooit `[]` en vult altijd 7 standaardheaders (`size === 7`) bij corrupte tekst of onparseerbare zetten (`1. Zzz9 Qqx8`), waardoor `importPgnToTree` een leeg spel teruggaf en het bord leegveegde.
  - `PlaySparPanel` had complete SPRT-state (`matchSprtEnabled`, `matchSprt`), maar zonder zichtbare checkboxes of badge-JSX (`dead state`), en `BOARD_THEMES[id]` crashte React volledig bij een ongeldige `localStorage`-sleutel (`Cannot read properties of undefined (reading 'border')`).
  - `databaseEngine`/`polyglotBook`/`downloadHub` schreven tijdens E2E naar `os.homedir()` (`~/.shamata-*`), wat echte gebruikersdata bevuilde en in geïsoleerde runs `EPERM` op `.v3.tmp` gaf.
- **Jachtregels:**
  1. Verifieer bij elke PGN-import dat expliciete `[Key "Val"]` headers én resterende non-comment move tokens op geldige SAN-nodes gecontroleerd worden (`pgnRoundTrip.test.ts` + `06-windows-pgn-and-pdf.spec.ts`).
  2. Verifieer bij elke feature-flag/state in panels dat zowel de input-controls als de live output-badges (`data-testid="match-sprt-toggle"`, `engine-match-sprt`) end-to-end gerenderd worden.
  3. Valideer elke `localStorage` lookup-key (`VALID_BOARD_THEMES`, `VALID_PIECE_SETS`, `VALID_UI_THEMES`) met fallback `?? default`, en isoleer E2E-opslag via `app.getPath('userData')` + PID-unieke `.tmp`-bestandsnamen.

## 12. Blinde Vlek op Achtergrond-Tabs & Off-Palette Tag-Lekken (`v2.0.0` Bot Studio & Engine Match Lek)
- **Bronbugs:**
  - `LichessBotPanel.tsx` (`ONLINE · LIVE STREAM`, `HUMAN`, `W/D/L`, logs) en `PlaySparPanel.tsx` (`Engine Match` sub-tab: `Contender B` in felblauw `#93C5FD`, `RATED`/`RUNNING`/`PASS H1` in felgroen, `FAIL H0` in felrood) en andere sub-panelen/modals behielden hardcoded groen/rood/blauw tags die uit de toon vielen, omdat eerdere hunts alleen de standaard zichtbare tabs per pillar bekeken.
  - `ChessBoardPanel.tsx` Side-Rail (`renderPlayerStrip(..., true)`) knipte het actieve beurtbolletje (`ring-2`) af door `overflow-hidden` zonder `pl-1 py-0.5`.
- **Jachtregel (Verplichte All-Panel Coverage Gate):**
  1. Een bughunt of pre-release audit is **nooit** compleet als alleen de actieve default-tabs zijn bekeken: klik **alle 14 Dockview-panelen** (inclusief achtergrond-tabs als `Engine Match` en alle `Lichess Bot Studio` sub-tabs) én alle kernmodals daadwerkelijk open.
  2. Controleer elk paneel op hardcoded off-palette hexes (`#9AD0A7`, `#F4A6A1`, `#93C5FD`, `#182B1E`, `#2E1917`, etc.) en verifieer dat tags/labels uitsluitend `--sh-bg-elevated`, `--sh-border-strong`, `--sh-text-*` of `--sh-accent-text` gebruiken (en `--sh-status-danger-*` alleen voor echte fouten/waarschuwingen).
  3. Controleer bij elke nieuwe layout-variant (zoals `Side-Rail`) expliciet `ring-2` / `outline` randen binnen `overflow-hidden` containers op clipping.

## 13. E-Board Fysieke FSM, Desync, Spoiler-Lock, Device-Picker Race & Loopback SSRF (`v2.3.0-rc.1`)
- **Brondefectklassen (WP0 + E-Board Architectuur):**
  1. **Fysieke Bord-Transients & Speciale Zetten (`stateMachine.ts`):** Een opgetild stuk (`PIECE_LIFTED`) is nog géén `DESYNC_CONFLICT`; de `0–800 ms` stille transient onderdrukt audio/fout-UI tijdens schuivende slagen. `AMBIGUOUS_ROOK_OR_CASTLE` (`1500 ms`) normaliseert `e1h1→e1g1` roklades; `PENDING_CASTLING`/`PENDING_EN_PASSANT` gebruiken `6000 ms` watchdogs; `PENDING_PROMOTION_SWAP` (`1200–1500 ms`) detecteert omgekeerde-toren `null` (PR) met `confirm-minor-rook`; `SO`-borden controleren rij `1–2` vs `7–8` vóór `1. Nf3`; en een SO-bord promotie-`Escape` herstelt naar `AWAITING_PHYSICAL_SYNC` zonder spookpion.
  2. **Centrale Spoiler-Lock Lekken (`studioModeGuards.ts`):** Losse checks in `StudioDockPanels`, `UnifiedInsightPanel`, `ChessBoardPanel` en E-Board LEDs lieten `hintArrow`, `threatArrow`, `refutationArrows` of `hint`/`eval` LEDs doorlekken tijdens ononthulde `360 Decision Drill`, `SRS Drill`, `FirstYourPlan` of `BlindCalc`. Alles moet via `computeSpoilerLockState()` inclusief `allowedLedIntents` lopen.
  3. **Device-Picker Modal-on-Modal & Hangende Electron Callback (`eboardBridge.ts`, `EBoardDeviceChooser.tsx`):** Als `select-hid-device` stil `deviceList[0]` pakt of een unmount/Escape zonder `eboardResolveDevicePicker(requestId, "")` eindigt, hangt de Electron-sessie of verschijnt een modal-op-modal. Verifieer altijd dat `<EBoardDeviceChooser />` exclusief op één plek rendert (`EBoardSetupModal` vs `EBoardDevicePickerDialog`) en Escape/unmount/window-close idempotent `""` terugstuurt (`USER_CANCELLED`).
  4. **Loopback SSRF & Broadcast Re-parse (`eboardBridge.ts`, `dgtLiveChessAdapter.ts`, `useLiveBroadcast.ts`):** Niet-loopback LiveChess-URL's (of userinfo-URL's) moeten falen zonder socket-open; LiveChess klokticks updaten `liveClocksByGameId` zonder 1s PGN-herparse (`[%clk]` alleen bij zetcommit), en `MockLiveChess` glitch-frames worden door Shadow-Sync `G` gefilterd.
  5. **Sparring-klok, Repertoire-promotie & `[fen]`-pijlen (WP0):** Pauzeer sparring-klokken tijdens `pendingCoachAlert` én fysieke bord-sync, geef `extractPromotionFromUci(oppChild.uci)` mee bij repertoire-tegenzet, en reset `rightDragFrom`/`rightDragCurrent` bij `[fen]`-wissel.
- **Jachtregel:** Test elke wijziging aan `eboard/`, `ChessBoardPanel`, `useSparringAndMatch` of `useRepertoireWorkflow` tegen `stateMachine.test.ts`, `eboardBridge.test.ts`, `themeContrastAndTokens.test.ts` (recursieve `src/components/` scan), en `16-eboard-simulator-and-livechess.spec.ts`.

## 14. Untrusted GitHub Markdown & Cross-OS Updater/Lifecycle Defecten (`v3.1.0` Sneeuwvlok)
- **Brondefectklassen:**
  1. **Markdown XSS / ReDoS / In-Window Navigatie (`safeMarkdown.ts`, `SafeMarkdown.tsx`):** GitHub release notes zijn untrusted input. Verbied `dangerouslySetInnerHTML`, raw-HTML passthrough, backtracking-regexes (eis lineaire `O(n)` scanner + `64 KB` cap) en naakte `<a href>`. Render links altijd als `<button type="button">` en valideer `new URL(u).protocol === 'https:'` in **zowel** renderer als `electron/main.ts` `openExternal` IPC.
  2. **POSIX / macOS Lifecycle & Asset-Drift (`main.ts`, `updater.ts`):** Verifieer op non-Windows dat `window-all-closed` op `darwin` geen actieve singletons (`uciManager`/`eboardBridge`) sloopt, `app.on('open-file')` `.pgn` opent, en `updater.ts` OS-specifieke assets (`.AppImage`/`.deb`/`.dmg`) selecteert zonder Windows `.exe`-lekkage.
- **Jachtregel:** Eis een Vitest XSS/ReDoS fuzz-suite (`< 50 ms` worst-case) + platform-matrix unit tests (`win32`/`linux`/`darwin`) vóór elke `UpdateModal`/updater-release.

## 15. OS-Unicode Export Drift & User-Downloaded SVG Sanitization (`v3.1.0` Overhaul)
- **Brondefectklassen:**
  1. **OS-Unicode in Canvas/HTML exports (`museumCardExport.ts`, `coachWorksheetExport.ts`):** Ruwe Unicode-schaaktekens breken cross-OS en missen coördinaten; antwoordenblad toonde gespeelde blunder i.p.v. beste zet.
  2. **Externe SVG's & `<defs>`-ID-botsingen (`pieceSetHub.ts`, `ChessPieces.tsx`):** Externe SVG's vereisen main-only HTTPS-allowlist, whitelist sanitizing, `^[a-z0-9_-]+$` path-guard, atomische opslag en per-stuk/per-diagram ID-scoping (bevroren CSP via `data:image/svg+xml;base64,...`).
- **Jachtregel:** Verifieer exports met Vitest (0 Unicode, coördinaten, flip) + `read_file` PNG-inspectie, en test elke Hub SVG-importer op `<script>`/`<foreignObject>`/`on*`/`../`.

## 16. Live Broadcast Stress, DGT `0:00:00`/Half-Missing Clocks, `beforeFen` Refutations & Pure-White PDF Exports (`v3.1.0` Live QA)
- **Brondefectklassen (gevonden tijdens live gebruikerstests):**
  1. **200-borden Live Broadcast Lag & Sidebar-ruimte (`liveBroadcasts.ts`, `useLiveBroadcast.ts`, `LiveBroadcastStrip.tsx`):** Ongecachede PGN-herparses bij elke chunk/render en 1s-ticks voor alle kaarten maakten hover/klik traag; brede tekstknoppen (`Analyze Story`) drukten spelersnamen tot 1 letter weg; vaste zijbalk was niet versleepbaar.
  2. **DGT `0:00:00` Sentinel, Afgeronde Rondes & Half-Ontbrekende Klokken (`liveBroadcasts.ts`, `useLiveBroadcast.ts`, `BoardChrome.tsx`):** `[%clk 0:00:00]` en afgeronde rondes veroorzaakten valse `0:00:00`-klokken en dubbele `Time Trouble`-alerts op dezelfde voornaam; bij eenzijdige klokdata liet de 1s-tick `unavailable: true` wegvallen op het hoofdbord; ECO op bordbalk liep achter op de PGN-header.
  3. **"Why Not X?" op `beforeFen` (`refutationArrows.ts`):** Klikken op `Why Not? - Rf6?` vóór de foutzet viel terug op `betterLine` i.p.v. eerst `playedUci` + directe weerlegging te tekenen.
  4. **Printer-Onvriendelijke PDF-Exports (`pdfPrintTheme.ts`, `pdfDiagrams.ts`, `coachWorksheetExport.ts`, `electron/main.ts`):** Crème-achtergronden op inline Eval Graph SVG (`#FAF6F0`), diagram-beurtpillen (`#F2ECE1`), scoresheet-rijen en `.eval`-pills (`#F2EAE0`) bleven zichtbaar in `printToPDF`; NAG-tekens (`?!`, `??`) stonden in vierkante kaders i.p.v. standaard schaaknotatie.
  5. **Geslagen Zwarte Stukken op Donkere Thema's (`index.css`, `BoardChrome.tsx`):** Puur zwarte stuksets (zoals Alpha) vielen weg tegen donkere achtergrond zonder subtiele contour-halo.
- **Jachtregel (Verplicht in `/test`):** Draai `tests/e2e/specs/23-exhaustive-click-and-flow-audit.spec.ts` die álle 5 topbar-menu's, álle 4 pijlers, álle 14 panelen, álle modals, keyboard SAN, live broadcast stress + eenzijdige/0:00:00-klokken, `Spar this position`, `Why Not?`, en pure-white PDF-invariants afdwingt.

## 17. Shamata Studio Semantic Coherence, Arrow Sync & Cloud Cache-Miss UX (`2026-12-29` Hotfix)
- **Brondefectklassen (32-stellingen live `shamata.exe`-corpus-audit + Gemini Neon High):**
  1. **Verliezende PV #2/#3 blunders & terugnames (`shamataStory.ts`, `motifTagger.ts`):** Zonder `obj_cp`-afstandcheck (`>= 150cp`) en mid-exchange/quiescence-correctie werden terugnames (`25... Rxc8`) als `"wins a rook"` gelabeld en blunders (`25... Bd7??`, `Qf8+??`) geprezen met `"Low risk."` en valse `DEFLECTION`/`PIN`/`FORK`/`ATTRACTION`-badges.
  2. **Even/oneven `SHAMATA_JSON`-lag & spook-`H`-pijl (`uciManager.ts`, `ChessBoardPanel.tsx`, `UnifiedInsightPanel.tsx`):** `shamata.exe` stuurt `SHAMATA_JSON` alleen op oneven dieptes; vergelijken van live even-depth `engineArrows[0]` tegen oude `shamataReport.human_move` liet de blauwe `H`-pijl knipperen en botsen op PV #2/#3; `requestSearch()` herstartte identieke FEN-searches en `handleStdoutLine` dropte `live: false` (`piece_eval`/`threat_move`) tijdens `stop`.
  3. **Cloud Cache-Miss als "calculating" (`cloudEngine.ts`, `MultiEnginePanel.tsx`, `EngineManagerModal.tsx`):** HTTP `404` gaf `status: 'ready'` + `lines: []`, waardoor `MultiEnginePanel` eeuwig `"Engine calculating position..."` toonde (ook onder fouten!).
  4. **Telemetrie- en tekenbugs (`positionTelemetry.ts`, `pieceImpact.ts`, `gmMetrics.ts`):** `isHanging` zonder SEE, `Math.abs(delta_cp)` die negatieve stukken tot MVP promoveerde, `balanced` tier op `"without immediate tactical danger"`, `drawDiff` gemist in WDL `"closely align"`, en `isOnlyMove` onderdrukt bij mat.
- **Jachtregel (Blijvende Regressiepoort):** Draai bij elke wijziging aan Studio-proza, motieven, bordpijlen, cloud-engines of `shamata.exe` altijd `shamataStoryCoherence.test.ts` (INV-01..INV-14), `cloudEngineUx.test.ts` en `node scripts/audit_studio_corpus.mjs`.

## 18. Secondant / Game Analysis / PDF-Commentaar Pipeline (`2026-12-29` `v3.1.3` Hotfix)
- **Brondefectklassen (Bharathakoti–Jagirapu & Kasparov–Topalov live PDF-audit):**
  1. **Spookpenningen zonder causaliteit (`motifTagger.ts` `detectPin`):** Scande willekeurige reeds bestaande lopers/torens/dames over `posBefore`/`posAfter` op ply 1/3, waardoor paardzetten (`27... Nfd5`) en losse zetten (`13... Bh3`, `22... Nbxd5`, `25. Re7+`) ten onrechte `pin` rapporteerden. Oplossing: strikte `createdOnPly1` / `exploitedOnPly1` causaliteit, pionfilter (alleen absolute mat/winst), en concrete materiaalwinst/mat (`>= 150cp`) inclusief unpin-evasie.
  2. **`Strong find`-spam & Lichess ` | `-duplicatie (`secondantCommentary.ts`, `broadcastAnalysis.ts`):** `evaluateStrongMove` prees zetten in al verloren stellingen (`+3.01`), `mergeComment` plakte ` | ` achter machine-boilerplate (`Mistake. Qc3 was best.`), `scoreToCp` klemde display-evals af op `±12.00` (tegenspraak met `+18.15`), `formatEvalShort` printte `+0.00`, `Refutation` miste de doelzet, `counterplay` viel fout bij achterstand (`>= 100cp`), en `difficult spot` onderdreef `+6.30`.
  3. **PDF Broadcast Header-Hygiëne (`pdfGameAndRepertoire.ts`):** Ruwe `https://lichess.org/broadcast/...` URL's en dubbele spelernamen in de ECO-kaart zijn vervangen door `Lichess Broadcast` en compacte `date · Round` ondertiteling.
- **Jachtregel (Verplicht):** Draai altijd `secondantPdfCoherence.test.ts` (`PDF-INV-01..09`) én verifieer dat `export-samples.spec.ts` nul spookpenningen, nul `+0.00` en nul ` | ` doorlaat.

## 19. Analyse Stress-Lab & 2-Pass Determinisme (`2026-12-29` `/vergadering`)
- **Defectklasse:** `audit_studio_corpus.mjs` draaide op `Threads 2` (niet-deterministische zoekpaden), 2-pass/`MultiPV=2` ontbeerde een cancel/leak-harness voor `MultiPV=1`-herstel en ghost-overlays, en automatische tests misten kleurflip (`w↔b`), corrupte `SHAMATA_JSON`/Cloud-fuzzing, EN/NL grammatica-linting (`"een beslissende uitschakelen"`, `"a attraction sacrifice"`) en `docs/samples/` ↔ `docs/site/assets/` drift-checks.
- **Jachtregel (2-laags Stress-Lab):**
  1. **Tier-1 (`<5s` Vitest):** Altijd metamorfische `w↔b` kleurflip, corrupte `SHAMATA_JSON`/Cloud-fuzzing, arrow-legaliteit, EN/NL Proza-Linter (`|cp|>=250` ≠ `evenwicht/balance/sound`, `a [aeiou]`, `een uitschakelen/zetdwang`, `<= 26` woorden/zin in PDF, `0` dubbele openers) en een 2-Pass Cancel/Leak Harness (`MultiPV=1` herstel + `0` spook-overlays/audio).
  2. **Tier-2 (`Threads 1` + vaste `go nodes`):** Draai de 25-PGN *Golden GM-Regression Corpus* deterministisch zonder `movetime`-flakiness of broze raw-proza snapshots (`stress-lab.yml`), plus SHA-256 sync-check op `docs/samples/` ↔ `docs/site/assets/`.

## 20. Async `stdin` `EPIPE` & Windows CI Temp-Dir `EBUSY` (`2026-12-29` `v3.1.4` → `v3.2.0`)
- **Bronbugs:** (1) `try { proc.stdin.write('quit\n'); } catch {}` vangt geen asynchrone Node `'error'` (`EPIPE`) events af wanneer een UCI-proces tijdens cancel/exit stopt; (2) unit-tests die een nep-engine met `cwd: tmpDir` spawnen faalden op `windows-latest` (`EBUSY` op `fs.rmSync(tmpDir)`).
- **Jachtregel:** Koppel bij elk gespawned UCI-proces `proc.stdin.on('error', () => {})` direct na `spawn()`, en spawn test-scripts altijd met `cwd: os.tmpdir()` + force-kill + `try { fs.rmSync(..., { maxRetries: 10, retryDelay: 50 }); } catch {}`.

