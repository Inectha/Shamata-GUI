# Volledige Fysieke E-Board Ondersteuning in Shamata v2.2.1: Architectuur, Protocolanalyse en Hardwareloze Validatiestrategie

Volledige fysieke e-board ondersteuning is in Shamata v2.2.1 realistisch te ontwerpen, bouwen, testen en uit te rollen zonder eigen fysieke hardware en zonder het grootste distributievoordeel van de applicatie — nul native C++ Node-addons, `asar: false` en storingsvrije Windows x64 NSIS- en portable ZIP-builds — op te geven. De aangewezen aanpak is een **hybride zero-native-addon architectuur** die twee transportpijlers samenbrengt achter één genormaliseerde `EBoardAdapter`-abstractie: een **Electron main-process WebSocket-bridge** (te beginnen met DGT LiveChess 2.2.5+ op `ws://localhost:1982/api/v1.0`, waarmee de strikte `Content-Security-Policy` onaangetast blijft) en **Chromium's ingebouwde WebHID-, Web Serial- en Web Bluetooth-API's** in Electron 36 (Chromium 136 / Node 22) voor directe USB- en Bluetooth-borden.

Omdat de ontwikkelaar geen fysiek bord bezit, mag geen enkele directe USB- of BLE-adapter als productieklare functie worden verscheept op basis van specificaties alleen. De uitvoerbaarheid leunt daarom op een strikte **hardwareloze ontwikkel- en validatiestraat** in Fase 0: een dockable **Virtual E-Board Simulator** (die zowel stukherkenning als ruisige velddetectie, schuifbewegingen, slagvolgordes en uitval nabootst), deterministische Vitest- en Playwright-regressietests bovenop `chessops`, lokale mock-servers (plus virtuele COM-poorten zonder Windows 11 Secure Boot uit te schakelen), en een ingebouwde **E-Board Debug Recorder** waarmee bezitters uit de Reddit- en GitHub-community geanonimiseerde JSON-packetlogs kunnen insturen voor exacte herafspeling.

De hoogste kans van slagen met het laagste onderhoudsrisico ligt bij een gefaseerde start met **DGT LiveChess WebSocket** (directe, bidirectionele voortzetting van Shamata's bestaande `games.pgn`-watcher met nul Windows-driverproblemen) en **Chessnut Air/Pro/Go via WebHID** (officiële MIT-gelicenseerde SDK-referentie en volledige stukherkenning), gevolgd door **Millennium ChessLink** (MIT-referentie via Web Serial/Web Bluetooth) zodra vrijwilligers uit de community hun eerste protocol-traces hebben aangeleverd. Gesloten of gefragmenteerde BLE-protocollen zoals Square Off Pro/Neo en ChessUp 1/2 — evenals native C++ Node-addons — blijven in de eerste fases buiten scope.

---

## 1. Ecosysteem-, Protocol- en Licentieanalyse

Het schaakhardware-ecosysteem valt in 2026 uiteen in twee duidelijk te onderscheiden softwaretradities. Klassieke desktop-GUI's — waaronder **Lucas Chess**, **Arena**, **Scid vs. PC**, **scidCommunity**, **Nimzo 3D** en **Fritz/ChessBase** — leunen al jaren op de gratis, maar gesloten-bron drivers van **Graham O'Neill**, die óf DGT's oude `DGTEBDLL.dll` (Rabbit Plugin) nabootsen óf het fysieke bord vermommen als een UCI/Winboard-engine. Bij nieuwere open-source desktop-GUI's zoals **En Croissant** (GPL-3.0) en **Nibbler** (Electron) wordt in de geraadpleegde documentatie en overzichten daarentegen geen brede ingebouwde e-board ondersteuning vermeld. Tegelijkertijd bewijst het actief onderhouden **Chessconnect** (in december 2026 geüpdatet voor borden van twaalf fabrikanten) dat een pure Chromium-implementatie via WebHID, Web Serial en Web Bluetooth op Windows, macOS, Linux en ChromeOS vandaag de dag betrouwbaar genoeg is voor live partijen, puzzels, studies en analyse.



Onderstaande referentietabel bundelt de protocolspecificaties, hardwarecapaciteiten, licentiestatus en bekende Windows 10/11-eigenaardigheden per bordfamilie en brugstandaard, waarbij niet-geverifieerde details expliciet zijn gemarkeerd.

| Bordfamilie / Standaard | Transport(s) | Stukherkenning vs. Velddetectie | LED's & Klokfeedback | Protocolopenheid & Licentiecompatibiliteit | Bekende Windows 10/11 Quirks |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DGT LiveChess API** (v2.2.5+, DGT-borden sinds 2004) | Lokale WebSocket (`ws://localhost:1982/api/v1.0`) & REST (`http://localhost:1982/api/v1.0/eboards`) | Volledige stuk- en kleurherkenning (e-Pieces) | Geen veld-LED's op klassieke borden; wel kloktijden en hendel-events uit LiveChess | Publieke lokale API; browser-referentie `lichess-dgt-boards-browser` is **MIT**. Gratis voor DGT-bezitters | Nul driver-gedoe voor Shamata (LiveChess regelt COM/BT). Wel bekend: vastlopende oude bord-cache in `AppData\Roaming\DGT LiveChess\data\services\eboard.json` |
| **DGT Direct** (Smart Board USB/Serial, BT, Caïssa) | USB Serial (VCP/COM), Classic BT (SPP/RFCOMM) | Volledige stuk- en kleurherkenning | Geen veld-LED's; directe klokaansturing (DGT3000) vereist verificatie tegen officiële DGT-spec (of DGT3000 BLE Gateway) | Gedocumenteerd door DGT (`20120309` & PDF Ref. 72002 uit okt 2019); **let op:** PDF vermeldt dat commercieel gebruik schriftelijke toestemming vereist. JS-repo's `fnogatz/dgtchess`, `jchip/dgt-board` (licenties in repo verifiëren) | COM-poort vereist VCP-driver; BT Classic moet vooraf in Windows worden gekoppeld; `QSerialPort` kende historisch byte-drops op DGT |
| **DGT Pegasus** | Bluetooth LE (GATT) | **Alleen velddetectie** (inductief; vermoedelijk gedeelde sensor-PCB met Centaur) | Veld-LED's aanwezig; geen fysieke klok | Officieel enkel via DGT App / DGT Cloud API (aanvraag vereist). Reverse-engineered in `DGTCentaurMods` (`pegasus-protocol`, Python-code is **GPL**) | Verschijnt niet in standaard Windows BT-lijst (WinRT BLE vereist); oudere firmware vereiste strikte volgorde bij en passant (geslagen pion eerst weg) |
| **DGT Centaur** | Ingebouwde Raspberry Pi (geen standaard PC-bord); via mods BT Classic / BLE | Alleen velddetectie (inductief) | LED-aanduiding + eigen scherm op het bord | Gesloten af fabriek; community-mods `DGTCentaurMods` (**GPL**) en `Universal-Chess` kunnen DGT Rev II, Millennium, Pegasus of Chessnut emuleren | Alleen indirect ondersteund via emulatie van DGT-, Millennium- of Chessnut-protocollen |
| **Chessnut** (Air, Air+, Pro, Go) | USB HID (VID `0x2d80`) en BLE (GATT) | Volledige stuk- en kleurherkenning via EMR (34 stukken incl. 2 extra dames) | 8×8 verborgen veld-LED's + beep + batterijstatus + interne partijopslag | Officieel open-source `chessnutech/EasyLinkSDK` onder **MIT-licentie** | Windows gebruikt primair **USB HID** (plug-and-play); in de C++ SDK werkte BLE destijds nog niet betrouwbaar, maar Chromium-apps zoals Chessconnect verbinden wel via USB en BT |
| **Chessnut Evo & Move** | **Evo:** standalone gesloten OS. **Move:** robotisch, USB/BLE | Beide volledige stukherkenning; Move beweegt stukken autonoom | Move: robotische zetuitvoering; Evo: geïntegreerd display | Evo heeft een gesloten OS (geen Chessconnect-ondersteuning). Move wordt ondersteund door Chessconnect en WhitePawn, maar open PC-SDK details vereisen verificatie | Evo niet bruikbaar als standaard USB/BLE-randapparaat voor Windows-desktop; Move vereist fysieke hardwaretest voor motor-synchronisatie |
| **Millennium** (Exclusive, Supreme, The King Performance, eONE) | USB (VCP Serial), BT Classic en BLE via ingebouwde ChessLink (eONE) of M822-module | **Gemengd:** Exclusive & Supreme = volledige RFID-stukherkenning; eONE & Performance = **alleen velddetectie** | 81 LED's (4 per veld op de hoeken); geen fysieke DGT-klok | Protocol gedocumenteerd via `domschl/python-mchess` (`magic-board.md`, licentie in repo verifiëren); **MIT**-JS referentie `alstrup/chesslink` met ISSC BLE-UUID's | Officiële drivers werken via serial/COM (Web Serial); gebruik van **WebUSB** vereiste in `alstrup/chesslink` Zadig-drivers op Windows |
| **Certabo** (& TabuTronic) | USB Serial (en BT op nieuwere uitvoeringen/adapters) | Certabo: 34 zelfklevende RFID-chips (vereist beginstelling-kalibratie, extra dames op d3/d6). TabuTronic Sentio: alleen velddetectie | Veld-LED's aanwezig | Volgens fabrikant open protocol; officiële repo `CERTABO-CHESSBOARDS-SOFTWARE` is verouderd (Python 2; exacte licentie in repo verifiëren); `gkalab/cer2nut` is **GPL-3.0** | Vereist USB-serial driver + softwarematige kalibratie van chip-ID naar schaakstuk (na stroomonderbreking opnieuw kalibreren tenzij lokaal gecachet) |
| **Square Off** (Pro, Kingdom, Neo) | Pro/Neo: BLE; oudere modellen: Classic BT | Pro: oprolbaar velddetectiebord. Neo/Kingdom: gemotoriseerd | Pro: veld-LED's; Neo/Kingdom: mechanische zetuitvoering | Gesloten en gefragmenteerd (mix van oud en half-geëvolueerd BLE-protocol). Alleen via gesloten-bron driver (G. O'Neill) of hardware-adapter **BillyGate** (vertaalt naar Chessnut) | Gebruikers melden willekeurige BLE-disconnects en abonnementsbeperkingen op OTB-opname in de officiële app |
| **ChessUp / ChessUp 2** | BLE (app-permissies vereist) | Detectie- en LED-hardware aanwezig, maar exacte stukherkennings- en draadprotocolspecs niet publiek geverifieerd | Veld-LED's aanwezig (exact aansturingsprotocol niet publiek geverifieerd) | Geen publieke open SDK aangetroffen. Wel ondersteund door Chessconnect en Lichess Board API, wat op partner- of reverse-engineered integratie wijst | BLE-permissies en firmware-afhankelijkheid; zonder eigen hardware of officiële SDK niet betrouwbaar te implementeren |
| **Generieke / Bridge Standaarden** | RabbitPlugin DLL, UCI-driver (G. O'Neill), Chessconnect Adapter API, **Uboard** (open BLE) | Afhankelijk van onderliggend bord | DGT3000 BLE Gateway & TapNset klok-adapters in Chessconnect | RabbitPlugin/G. O'Neill: gratis closed-source binaries. Uboard: open BLE-standaard voor DIY-borden. PicoChess v4.4.1 (actief in 2026 voor Linux/Pi; licentie in repo verifiëren) | G. O'Neill 32-bit vs. 64-bit DLL's vereisen native FFI in Electron — onnodig complex vergeleken met Web API's |

### Stukherkenning versus Velddetectie: De Beslissende Architectuurgrens

Het belangrijkste hardware-onderscheid voor Shamata is niet het merk of de kabel, maar of een bord **individuele stukken herkent** (zoals DGT Smart Board, Chessnut Air/Pro/Go, Millennium Exclusive/Supreme en Certabo) of uitsluitend **veldbezetting** meet (zoals DGT Pegasus, Millennium eONE, The King Performance en TabuTronic Sentio). Een stukherkenningsbord (piece-recognition, PR) levert op elk moment de volledige bordstelling. Daardoor werken Shamata's sterkste functies — eindspelstellingen direct opzetten voor `Shamata-NNUE`-analyse, vrij spelen met variaties in `gameTree.ts`, directe promotieherkenning via extra dames en moeiteloze foutcorrectie — direct intuïtief.

Op een velddetectiebord (square-occupancy, SO) is het onmogelijk om een willekeurige stelling zomaar op te bouwen zonder softwarehulp, omdat een bezet veld `e4` net zo goed een witte pion als een zwarte dame kan bevatten. De software moet daarom de beginstelling (of een in Shamata geladen FEN) als waarheid hanteren en uitsluitend mutaties volgen ten opzichte van die bekende stelling. Shamata's interne toestandsmachine moet daarom vanaf dag één twee expliciete werkmodi ondersteunen (`piece-id` en `occupancy-only`), ook al start Fase 1 met stukherkenningsborden.

### Licentie-Hygiëne en GPL-Contaminatierisico

Een groot deel van de open-source schaakhardware- en GUI-code op GitHub is gelicenseerd onder **GPL-3.0**, waaronder `DGTCentaurMods`, `gkalab/cer2nut`, `En Croissant`, `scidCommunity` en `python-chess`. Als Shamata onder een permissieve licentie (zoals MIT of Apache-2.0) valt of de optie op een permissieve licentie wil behouden, mag geen enkele regel broncode uit deze repositories worden gekopieerd of direct naar TypeScript vertaald. Ook bij repositories waarvan de exacte licentietekst niet in de bronnen is bevestigd (`fnogatz/dgtchess`, `jchip/dgt-board`, `domschl/python-mchess`, `CERTABO-CHESSBOARDS-SOFTWARE` en `PicoChess`) geldt dat de `LICENSE`-file vooraf gecontroleerd moet worden voordat enige code wordt geraadpleegd.

Juridisch veilige fundamenten voor Shamata zijn geverifieerde **MIT-gelicenseerde referentie-implementaties** — specifiek `chessnutech/EasyLinkSDK` (officiële C/C++ SDK voor Chessnut), `alstrup/chesslink` (JavaScript Web Bluetooth/USB referentie voor Millennium ChessLink, met bijdrage van Lichess-oprichter Thibault Duplessis) en `andrescavallin/lichess-dgt-boards-browser` (browserclient voor DGT LiveChess WebSocket met Web Speech TTS) — gecombineerd met **clean-room herimplementatie** van gedocumenteerde draadprotocollen. Let bij directe DGT-integratie op de voorwaarde in DGT's protocol-PDF (Ref. 72002, okt 2019) dat *commercieel* gebruik schriftelijke toestemming vereist; dat vormt een bijkomend argument om voor DGT te starten met de vrij beschikbare **LiveChess WebSocket API**.

---

## 2. Transport- en Architectuurkeuze voor Electron 36 (Windows x64)

Shamata v2.2.1 draait op **Electron 36.9.5** (de Electron 36-lijn introduceerde **Chromium 136**, **V8 13.6** en **Node 22.14.0**), met `contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`, `"asar": false`, en distributie via Windows x64 NSIS-installer en portable ZIP. Onderstaande vergelijking zet de vier transportarchitecturen af tegen exact deze stack.

| Architectuur | Werking op Windows 10/11 (Electron 36) | Impact op Portable ZIP & NSIS (`asar: false`) | CSP & Security Impact | Onderhoudslast (Solo Dev) | Geschiktheid voor Shamata |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Chromium Web APIs** (`WebHID`, `Web Serial`, `Web Bluetooth`) | **WebHID** & **Web Serial** (incl. BT Classic RFCOMM sinds Chrome 117) zijn volwassen; **Web Bluetooth** werkt voor GATT maar heeft Windows-scanquirks en vereist eigen picker UI | **Nul impact** — geen extra binaries, geen native rebuilds, 100% portable ZIP-compatibel | Geen CSP-aanpassing nodig; apparaatselectie afgeschermd via `electron/main.ts` session-handlers | **Laag** — volledig in TypeScript binnen de bestaande Vite/Electron-build | **Aanbevolen (Pijler B)** voor Chessnut USB HID, Millennium Serial/BLE en DGT Serial |
| **2. Lokale Bridge / Daemon** (bijv. DGT LiveChess WS `1982`) | Zeer stabiel — LiveChess beheert alle Windows COM/BT-drivers en ondersteunt DGT-borden sinds 2004 | **Nul impact** — gebruiker installeert optioneel gratis DGT LiveChess; Node 22 ondersteunt WebSockets in main process | **Nul CSP-verslapping** zolang de WS-client in `electron/main.ts` draait (renderer-WS zou `connect-src` moeten verruimen) | **Zeer laag** — puur JSON over WebSocket, eenvoudig te mocken | **Aanbevolen (Pijler A)** als allersterkste Fase 1-integratie |
| **3. Node Native Addons** (`serialport`, `node-hid`, `@stoprocent/noble`) | Directe OS-toegang, maar hoge kans op build-, ABI- en Windows-driverproblemen | **Hoog risico** — vereist `electron-rebuild` bij Electron-upgrades, C++ toolchain in CI en extra distributierisico in portable ZIP | Vergroot attack surface wanneer native C++ modules direct in main process draaien | **Hoog** — breekt periodiek bij Electron/Node ABI-wijzigingen | **Afgeraden** — ondermijnt Shamata's huidige bouwstabiliteit |
| **4. Standalone Rust Sidecar** (`shamata-eboard.exe` via `serialport-rs`, `hidapi`, `btleplug`) | `serialport-rs` en `hidapi` zijn degelijk; `btleplug` (actief in 2026, WinRT-backend) kende historisch op oudere versies (0.9.x) trage Windows-scans en WinRT-exceptions | **Matig** — sluit aan bij `resources/engines/shamata.exe` (`extraResources`), maar verdubbelt het aantal te bouwen/distribueren binaries | Schoon geïsoleerd via stdin/stdout JSON (analoog aan `SHAMATA_JSON`) | **Middel-hoog** — extra Rust-codebase en WinRT BLE-debugging zonder eigen bord | **Alleen als Escape Hatch (Fase 3+)** indien Chromium Web Bluetooth onvoldoende blijkt |

### Kritische Electron 36 Gotchas bij WebHID, Web Serial en Web Bluetooth

Hoewel Chromium 136 brede hardware-API's meelevert, wijkt Electron op vier concrete punten af van Google Chrome of Microsoft Edge. Wie deze negeert, krijgt direct stille fouten op Windows:

1. **Geen ingebouwde device-picker popup:** In tegenstelling tot een browser toont Electron geen eigen pop-up wanneer de renderer `navigator.hid.requestDevice()`, `navigator.serial.requestPort()` of `navigator.bluetooth.requestDevice()` aanroept. Zonder expliciete handlers in `electron/main.ts` faalt de aanroep met een cancel-fout of verbindt Electron blind met het eerste apparaat. Shamata moet via `event.preventDefault()` de `deviceList` per IPC naar een eigen React-modal sturen en na gebruikerskeuze de eenmalige `callback(deviceId)` aanroepen (of `""` bij annuleren).
2. **Verschil tussen `Session` en `webContents`:** `select-hid-device` en `select-serial-port` hangen op `session.defaultSession` (met `setDevicePermissionHandler` voor persistente toestemming en `setPermissionCheckHandler` voor origin-beperking), terwijl `select-bluetooth-device` op `win.webContents` zit en deze volwassen permissie- en `getDevices()`-pariteit in Electron nog grotendeels mist.
3. **Geen algemene hotplug-events tijdens runtime:** Electron's events `hid-device-added`, `hid-device-removed`, `serial-port-added` en `serial-port-removed` vuren **uitsluitend** zolang een `select-*` callback nog openstaat. Voor disconnect-detectie tijdens een schaakpartij moet de adapter daarom luisteren naar de Web API-events (`navigator.hid.addEventListener('disconnect', ...)`, reader-stream errors op `SerialPort`, en `gattserverdisconnected` op BLE), aangevuld met een heartbeat/watchdog.
4. **Bluetooth Classic versus BLE op Windows:** De Web Bluetooth API filtert Bluetooth Classic (BR/EDR / SPP) apparaten weg. Voor oudere DGT Bluetooth- of Millennium Classic BT-borden moet daarom Chromium's **Serial over Bluetooth** in de Web Serial API worden gebruikt (beschikbaar sinds Chrome 117, dus aanwezig in Electron 36), zo nodig met `allowedBluetoothServiceClassIds` voor niet-standaard RFCOMM-UUID's. De gebruiker moet het Bluetooth Classic-bord vooraf handmatig in Windows koppelen, en de Web Serial API geeft momenteel geen leesbare apparaatnaam (zoals "DGT Board") terug, zodat Shamata poorten via VID/PID of een korte protocol-probe moet herkennen.

### Aanbevolen Architectuur: Hybride Zero-Native-Addon Ontwerp

De sterkste architectuur voor Shamata combineert een **main-process bridge-client** (voor lokale WebSocket-daemons zoals DGT LiveChess) met **renderer-side Chromium Web APIs** (WebHID voor Chessnut, Web Serial voor DGT Direct/Millennium USB/Certabo en Web Bluetooth voor BLE-borden), beide achter één gedeelde TypeScript-interface en gekoppeld aan een pure `chessops`-toestandsmachine. Omdat de WebSocket-verbinding naar `ws://localhost:1982/api/v1.0` in het Electron main process (Node 22) draait, blijft de CSP `connect-src` in `index.html` volledig dichtgetimmerd.



### Genormaliseerde `EBoardAdapter` TypeScript-Interface

Onderstaande interface definieert het contract voor zowel alle toekomstige hardware-adapters (LiveChess, Chessnut, Millennium, DGT Direct, Certabo) als de Virtual E-Board Simulator. Alle protocolspecifieke parsing blijft strikt opgesloten binnen elke adapter; de rest van Shamata werkt uitsluitend met deze types.

```ts
// src/core/eboard/types.ts

export type EBoardTransportKind =
  | 'virtual'
  | 'local-websocket'
  | 'web-hid'
  | 'web-serial'
  | 'web-bluetooth';

export type EBoardConnectionState =
  | 'disconnected'
  | 'selecting-device'
  | 'connecting'
  | 'calibrating'
  | 'connected'
  | 'reconnecting'
  | 'error';

export type EBoardPieceRecognitionMode = 'piece-id' | 'occupancy-only';

export type EBoardColor = 'w' | 'b';
export type EBoardRole = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface EBoardPiece {
  color: EBoardColor;
  role: EBoardRole;
}

/**
 * 64 velden in standaard indexvolgorde a1=0 .. h1=7, a8=56 .. h8=63.
 * Bij 'piece-id': EBoardPiece | null.
 * Bij 'occupancy-only': 'occupied' | null.
 */
export type SquareSensorReading = EBoardPiece | 'occupied' | null;

export interface EBoardSnapshot {
  readonly timestampMs: number;
  readonly mode: EBoardPieceRecognitionMode;
  readonly squares: readonly SquareSensorReading[]; // lengte 64
  readonly orientation?: 'white-bottom' | 'black-bottom' | 'unknown';
  readonly sequence?: number;
}

export interface EBoardCapabilities {
  readonly recognitionMode: EBoardPieceRecognitionMode;
  readonly leds: 'none' | 'per-square-mono' | 'per-square-rgb' | 'corner-81';
  readonly beep: boolean;
  readonly battery: boolean;
  readonly clockRead: boolean;
  readonly clockDisplay: boolean;
  readonly internalGameStorage: boolean;
  readonly requiresInitialCalibration: boolean; // bijv. Certabo RFID
}

export interface EBoardDeviceInfo {
  readonly adapterId: string;
  readonly vendor: string;
  readonly model: string;
  readonly transport: EBoardTransportKind;
  readonly serialNumber?: string;
  readonly firmwareVersion?: string;
  readonly batteryPercent?: number; // 0..100
  readonly capabilities: EBoardCapabilities;
}

export interface EBoardClockState {
  readonly timestampMs: number;
  readonly whiteTimeMs: number;
  readonly blackTimeMs: number;
  readonly activeSide: EBoardColor | null;
  readonly flagFallen?: EBoardColor | null;
}

export interface EBoardLedCommand {
  readonly squares: ReadonlyArray<{
    readonly square: number; // 0..63
    readonly pattern: 'solid' | 'blink-slow' | 'blink-fast' | 'off';
    readonly color?: 'green' | 'red' | 'blue' | 'amber'; // genegeerd bij mono-LEDs
  }>;
  readonly clearOthers?: boolean;
}

export type EBoardErrorCode =
  | 'USER_CANCELLED'
  | 'PERMISSION_DENIED'
  | 'BRIDGE_UNREACHABLE'
  | 'DEVICE_NOT_FOUND'
  | 'DEVICE_DISCONNECTED'
  | 'PORT_BUSY'
  | 'DRIVER_REQUIRED'
  | 'PROTOCOL_PARSE_ERROR'
  | 'CALIBRATION_REQUIRED'
  | 'UNSUPPORTED_IN_RUNTIME';

export interface EBoardError {
  readonly code: EBoardErrorCode;
  readonly message: string;
  readonly recoverable: boolean;
  readonly cause?: unknown;
}

export interface EBoardRawPacket {
  readonly timestampMs: number;
  readonly direction: 'in' | 'out';
  readonly encoding: 'hex' | 'json' | 'utf8';
  readonly payload: string;
}

export type EBoardEvent =
  | { readonly type: 'state-changed'; readonly state: EBoardConnectionState }
  | { readonly type: 'device-info'; readonly info: EBoardDeviceInfo }
  | { readonly type: 'snapshot'; readonly snapshot: EBoardSnapshot }
  | { readonly type: 'clock'; readonly clock: EBoardClockState }
  | { readonly type: 'battery'; readonly percent: number }
  | { readonly type: 'raw-packet'; readonly packet: EBoardRawPacket }
  | { readonly type: 'error'; readonly error: EBoardError };

export interface EBoardAdapter {
  readonly id: string;
  readonly label: string;
  readonly transport: EBoardTransportKind;
  readonly capabilities: EBoardCapabilities;

  getState(): EBoardConnectionState;
  getDeviceInfo(): EBoardDeviceInfo | null;

  connect(options?: { readonly endpointUrl?: string; readonly autoReconnect?: boolean }): Promise<void>;
  disconnect(): Promise<void>;
  requestFullSnapshot(): Promise<void>;

  setLeds?(command: EBoardLedCommand): Promise<void>;
  clearLeds?(): Promise<void>;
  beep?(pattern: 'move' | 'error' | 'connect' | 'check'): Promise<void>;
  displayClockText?(text: string, durationMs?: number): Promise<void>;

  subscribe(listener: (event: EBoardEvent) => void): () => void;
}
```

---

## 3. Stukdetectie-Toestandsmachine en Real-World Edge Cases

Het moeilijkste softwareprobleem bij e-boards zit niet in het openen van een USB- of WebSocket-verbinding, maar in het vertalen van ruisige, tijdreeks-achtige fysieke snapshots naar foutloze schaakzetten. Zoals Graham O'Neill bij de ontwikkeling van drivers voor Millennium en Certabo vaststelde, beschikken de meeste borden niet over eigen schaakkennis; alle zetvalidatie, tussenstatussen en terugneemlogica moeten in de software zelf leven.

In Shamata is de kernstrategie **doelpositie-matching (target-state matching)** op basis van `chessops` (`src/core/chessRules.ts`). In plaats van fragiele "welk stuk werd eerst opgetild?"-heuristieken berekent de toestandsmachine bij elke nieuwe stelling vooraf de **verwachte 64-velden-handtekening** van alle legale zetten vanuit de huidige FEN — zowel als stuk-ID-kaart voor PR-borden als 64-bit bezettingsmasker voor SO-borden — aangevuld met de handtekeningen van 1 en 2 halve zetten terug (voor fysieke takebacks).



### Uitwerking van de Negen Kritische Edge Cases

Alle onderstaande timing-drempels (debounce, settle delay, watchdog) zijn **aanbevolen ontwerp-startwaarden** die configureerbaar moeten blijven en tijdens de community-beta op echte hardware-traces moeten worden getuned.

**Debounce & Settle Window (Schuiven versus Optillen).** Wanneer een speler een loper of toren over het bord schuift (bijv. `d1 -> d2 -> d3 -> d4`), registreren sensoren kortstondige tussenvelden. De machine gebruikt daarom een tweelaagse stabilisatie: een korte hardware-debounce (startwaarde 80–120 ms) die contactflikkering uitfiltert, gevolgd door een instelbare *move settle delay* (startwaarde 250–400 ms voor regulier spel en 0–100 ms voor blitz, analoog aan de optionele slip-vertraging in Chessconnect). Een tussenstand waarin tijdelijk een stuk ontbreekt of een extra veld geactiveerd is, triggert geen direct desync-alarm maar zet de machine in `TRANSIENT_MOTION` tot een watchdog-timeout (bijv. 2.500 ms).

**Rokade in Twee Stappen (Koning eerst versus Toren eerst).** Spelers rokeren in de praktijk zowel door eerst de koning twee velden te verplaatsen als door eerst de toren naast de koning te zetten. Zodra een stabiele tussenstand precies de eerste helft van een legale rokade vormt (`e1` leeg en `g1` bezet terwijl `h1` nog bezet is, of `h1` leeg en `f1` bezet terwijl `e1` nog bezet is), gaat de machine naar `PENDING_CASTLING` en onderdrukt foutmeldingen. Pas wanneer de tweede helft landt en de volledige doelpositie van `O-O` of `O-O-O` matcht, wordt de zet gecommit.

**En Passant (Beide Wegneemvolgordes).** Op oudere firmware zoals DGT Pegasus leidde het eerst verplaatsen van de eigen pion en pas daarna wegnemen van de geslagen pion tot een niet-herkende zet. Shamata's doelpositie-matcher voorkomt dit structureel: zolang een legale en-passant-zet bestaat (bijv. `e5xd6`, geslagen pion op `d5`), accepteert de staat `PENDING_EN_PASSANT` zowel de tussenstand waarin `d5` al leeg is en `e5` nog staat, als de tussenstand waarin `d6` al bezet is terwijl `d5` nog even bezet blijft — en commit pas zodra zowel `e5` als `d5` leeg zijn en `d6` bezet is.

**Slagzetten (Aanvaller eerst versus Slachtoffer eerst).** Op stukherkenningsborden (PR) is een slagzet altijd eenduidig zodra het aanvallende stuk stabiel op het doelveld staat en het bronveld leeg is, ongeacht welk stuk eerst werd opgetild. Op velddetectieborden (SO) ontstaat echter een cruciale subtiliteit: als een speler het geslagen stuk in één beweging "wegveegt" terwijl het aanvallende stuk neerkomt, registreert de sensor op het doelveld mogelijk geen tussentijds "leeg"-frame. De SO-matcher combineert daarom doelpositie-matching (totaal aantal bezette velden daalt met 1 en het bronveld werd leeg) met een korte `lastLiftedSquare`-historie: verdween exact één eigen stuk van `fromSquare` en verdween er netto één bezet veld, dan matcht elke unieke legale slagzet vanaf `fromSquare` naar een bezet vijandelijk veld. Bij ambiguïteit (twee mogelijke slagzetten vanaf hetzelfde veld) wacht de machine op een leeg-frame op het doelveld of toont een compacte UI-keuze.

**Promoties (Met en Zonder Stukherkenning).** Op PR-borden (Chessnut, DGT, Certabo, Millennium Exclusive) kijkt de toestandsmachine welk stuk op de promotierij landt: plaatst de speler een extra dame, toren, loper of paard, dan wordt de promotie zonder UI-onderbreking gecommit. Laat de speler de pion op het promotieveld staan — of speelt men op een SO-bord zonder stukherkenning — dan gaat de machine naar `AWAITING_PROMOTION_CHOICE`. Gebruikers kunnen kiezen tussen *Auto-Queen* (met klikbare/toetsenbord-override in `ChessBoardPanel`) of optioneel een hardware-conventie zoals het herhaald kortstondig optillen van de eigen koning om door paard, loper en toren te cyclen (het patroon dat `cer2nut` hanteert op velddetectieborden).

**Takebacks / Undo en Blunder Coach.** Als de bordtoestand na een zet exact terugkeert naar de stelling van `currentNode.parent` (1 halve zet terug, in analysemodus) of `currentNode.parent.parent` (2 halve zetten terug, in Play & Spar tegen de engine), kan Shamata — mits ingeschakeld in instellingen — automatisch een takeback uitvoeren. Omgekeerd geldt dat zodra Shamata's **Blunder Coach** of de gebruiker in de UI een zet terugneemt, de toestandsmachine direct overgaat naar `AWAITING_PHYSICAL_SYNC` tegen de nieuwe doel-FEN.

**Board Mismatch en Desync Recovery.** Wijkt een stabiele fysieke snapshot langer dan de transient-timeout af van de verwachte stelling zonder een geldige zet of takeback te vormen, dan blokkeert de machine verdere zet-invoer en berekent een exacte **veld-diff**: `missingSquares` (stuk weggehaald), `extraSquares` (foutief geplaatst stuk) en `wrongPieceSquares` (alleen op PR-borden). De UI licht deze velden op in `ChessBoardPanel`, LED-borden ontvangen een knipperend foutpatroon op de afwijkende velden, en `soundEffects.ts` speelt een waarschuwingstoon af. Zodra de speler de stukken terugzet en de snapshot exact matcht, hervat de partij automatisch zonder handmatige reset.

**Bordoriëntatie en Automatische Detectie van Beginstelling.** Op PR-borden detecteert Shamata de fysieke oriëntatie automatisch zodra de beginstelling op het bord staat: witte stukken op rij 1–2 betekent `white-bottom`, witte stukken op rij 7–8 betekent `black-bottom` (180° geroteerde indexmapping `63 - idx`). Op SO-borden is de beginstelling rotatiesymmetrisch; daar leidt de machine de oriëntatie óf af uit een expliciete gebruikerskeuze, óf automatisch uit de eerste witte zet (een stuk dat vanaf rij 2 vertrekt wijst op `white-bottom`, vanaf rij 7 op `black-bottom`).

**Engine-zet Feedback (LED's, Audio/TTS en Fysieke Klok).** Zodra `Shamata-NNUE` of een SRS-drill een tegenzet kiest, gaat de machine naar `AWAITING_OPPONENT_MOVE_EXECUTION` met als verwachte doelstelling de positie ná de engine-zet. Op borden met LED's (Chessnut, Millennium, Certabo, Pegasus) lichten bron- en doelveld (en bij rokade of slagzet optioneel toren- of slagveld) op tot de zet fysiek is uitgevoerd. Op borden zonder LED's (klassieke DGT Smart Boards) combineert Shamata de bestaande Web Audio cues uit `soundEffects.ts` met Chromium's ingebouwde **Web Speech API (`window.speechSynthesis`)** — naar voorbeeld van het MIT-gelicenseerde `lichess-dgt-boards-browser` en Chessconnect — met instelbare SAN- of UCI-uitspraak in zowel Engels als Nederlands (`src/core/i18n.ts`). Wanneer een fysieke klok met displayondersteuning is gekoppeld (zoals een DGT3000 via directe/gateway-koppeling), wordt de tegenzet daarnaast als korte tekst doorgestuurd naast de gesynchroniseerde kloktijden.

---

## 4. Ontwikkelen, Testen en Valideren ZONDER Fysiek E-Board

Het bouwen van betrouwbare e-board software zonder fysieke hardware op het bureau is in de praktijk bewezen haalbaar: Graham O'Neill ontwikkelde zijn breed gebruikte drivers voor Millennium, Certabo en Square Off eveneens zonder die borden zelf te bezitten, door protocolspecificaties te combineren met gerichte tests door bordbezitters uit de community. Voor Shamata levert dit een concreet vijfstappen-draaiboek op.

### 1. In-App Virtual E-Board Simulator (Dockview Dev/Test Paneel)

Bouw als allereerste adapter een `VirtualEBoardAdapter` die volledig dezelfde `EBoardAdapter`-interface implementeert als echte hardware, gekoppeld aan een optioneel Dockview-paneel (`VirtualEBoardPanel.tsx`, toegankelijk in dev-mode of via een "Hardware Simulator"-schakelaar in instellingen). Dit paneel bootst de imperfecties van echt fysiek spel na via vier bedieningsgroepen: een live sensormodus-schakelaar (`piece-id` versus `occupancy-only`), fysieke gebaren-tools (*Lift*, *Place*, *Slide along path* met tussenvelden, *Capture Order A/B*, *En Passant Order A/B* en *Castling Rook-First*), chaos-injectieknoppen (contact-bounce met snelle aan/uit-pulsen, onverwachte disconnect/reconnect, batterijverloop en foutief teruggezette stukken), en een live LED-/klok-visualizer op de 64 virtuele velden die precies toont welke uitgaande commando's Shamata verstuurt.

### 2. Protocol-Level Mocking en Geautomatiseerde Tests (Vitest + Playwright)

Omdat de toestandsmachine en alle protocol-codecs pure TypeScript-modules in `src/core/eboard/` zijn, draaien ze volledig deterministisch binnen Shamata's bestaande verplichte teststraat (`npm test` via Vitest en E2E via Playwright). In **Vitest** spelen contracttests met `vi.useFakeTimers()` exacte tijdstempelreeksen van `EBoardSnapshot` af om debounce-grenzen, tweestaps-rokades, beide en-passant-volgordes, promoties zonder stukherkenning en Blunder Coach takeback-herstel af te dwingen. Afzonderlijke **codec-unit-tests** voeden ruwe hex-buffers (Chessnut HID-rapporten, Millennium ChessLink-frames, DGT seriële bytes) en JSON-berichten (LiveChess `call`/`feed`) aan de parsers en verifiëren zowel decode (`bytes -> EBoardSnapshot`) als encode (`EBoardLedCommand -> bytes`). In **Playwright** doorloopt een Electron E2E-test vervolgens een volledige korte partij tegen `Shamata-NNUE` via de Virtual E-Board Simulator — inclusief rokade, slagzet, opzettelijke foutzet met desync-herstel, Repertoire SRS-drill en PGN-export.

### 3. OS-Level Virtuele Testtools op Windows 10/11

Zodra je echte transportlagen (WebSocket en Web Serial) end-to-end op Windows wilt testen zonder fysieke kabel, volstaan twee lokale hulpmiddelen. Voor DGT LiveChess bouw je een compacte **Mock DGT LiveChess Server (`scripts/mock-livechess-server.mjs`)** op Node 22 die lokaal luistert op `ws://localhost:1982/api/v1.0` en `http://localhost:1982/api/v1.0/eboards`, reageert op `call` (zoals bord-enumeratie en serienummer) en `subscribe`-feeds, en PGN- of FEN-partijen met instelbare vertraging en gesimuleerde tussenframes streamt.

Voor Web Serial-adapters (zoals DGT Direct of Millennium USB) is voorzichtigheid geboden met de klassieke open-source null-modem emulator **`com0com`**. Recente 64-bit builds van `com0com` (v3.0) bevatten niet-WHQL-gesigneerde kernel-drivers, waardoor Windows 10/11 met ingeschakelde **Secure Boot** ze blokkeert met Error 52 of Error 577 (tenzij Secure Boot wordt uitgeschakeld of een oude pre-Win10-1607 `v2.2.2.0` build wordt ingezet). Een praktischer alternatief voor Windows 10/11 x64 is de gratis open-source tool **SerialLoom** (v0.5.0), die virtuele COM-poortparen en TCP-bridges aanbiedt via Windows' eigen Microsoft-gesigneerde `usbser.sys`-driver, zodat Secure Boot actief blijft. Houd daarbij wel rekening met twee huidige beperkingen van SerialLoom: de installer zelf is nog niet code-signed (SmartScreen vraagt eenmalig om bevestiging) en baudrate- en DTR/RTS-instellingen worden nog niet end-to-end tussen de gekoppelde poorten doorgegeven.

### 4. Community Beta-Testing en de E-Board Debug Recorder

De sleutel tot hardwareloos onderhoud is een ingebouwde **"Record E-Board Trace"**-functie in Shamata's E-Board paneel. Wanneer een vrijwilliger met een fysiek bord een bug tegenkomt — zoals een haperende promotie of een onverwachte byte-sequentie na een firmware-update — neemt de gebruiker enkele seconden ruwe pakketten op en exporteert een compact, geanonimiseerd JSON-bestand:

```json
{
  "schemaVersion": 1,
  "shamataVersion": "2.3.0-beta.1",
  "platform": "win32-x64",
  "adapterId": "chessnut-webhid",
  "deviceMeta": { "vendor": "Chessnut", "model": "Air", "firmware": "2.x", "transport": "web-hid" },
  "initialFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  "events": [
    { "tMs": 0, "dir": "in", "enc": "hex", "data": "0124..." },
    { "tMs": 142, "dir": "out", "enc": "hex", "data": "0a08..." }
  ]
}
```

De gebruiker voegt deze trace toe aan een GitHub Issue. De ontwikkelaar laadt het JSON-bestand rechtstreeks in Shamata's **Trace Replay Mode** om het exacte hardwaregedrag op de milliseconde na te spelen, de oorzaak op te lossen, en de trace daarna als permanente regressietest in `tests/eboard/traces/` op te nemen.

### 5. Als Je Later Slechts ÉÉN Testbord Koopt: Welke Biedt de Beste ROI?

Mocht je na gebleken community-vraag later besluiten één enkel fysiek bord aan te schaffen voor lokale Windows-verificatie, dan biedt de **Chessnut Air** (volgens de webshop van Chessnut geprijsd rond $249,99 in de aanbieding / $349,99 regulier) de hoogste technische dekking per euro. Eén bord geeft tegelijk toegang tot volledige EMR-stukherkenning (inclusief twee extra dames), 8×8 adresseerbare LED's, batterij-uitlezing, beep, interne opslag én zowel **USB HID** (plug-and-play op Windows) als **BLE**, gedekt door de MIT-gelicenseerde `EasyLinkSDK` en gedeeld over de brede Chessnut-lijn (Air, Air+, Pro, Go). Met zijn bureauformaat van 13 × 13 inch past het bord naast een toetsenbord, en door in de adapter een debug-vlag (`stripPieceIdentity: true`) om te zetten, verandert dezelfde fysieke Chessnut Air op commando in een realistisch velddetectiebord (zoals Pegasus of eONE) met echte menselijke handbewegingen.

Als secundair alternatief — wanneer blijkt dat vooral Europese gebruikers Millennium bezitten — biedt de **Millennium eONE** (rond €199–€230 bij fabrikant en Europese retailers) het breedste transportbereik (USB-C, Bluetooth Classic én BLE, plus 81 LED's) voor het ChessLink-ecosysteem, maar mist dit bord fysieke stukherkenning. Een klassiek DGT Smart Board is als enige ontwikkelaarsbord minder kostenefficiënt: het mist veld-LED's en de DGT LiveChess WebSocket-integratie is zonder eigen bord al goed te valideren met een lokale mock-server en community-traces.

---

## 5. Integratie in de Bestaande Shamata Codebase en Lichess Fair-Play

Om `App.tsx` overzichtelijk te houden en Shamata's verplichte kwaliteitspoort (`tsc --noEmit`, `tsc -p tsconfig.electron.json --noEmit`, `npm run build`, `npm test`) zonder frictie groen te houden, wordt de e-board laag strikt gescheiden over vier lagen in de bestaande projectstructuur.

De **Electron-laag** (`electron/eboardBridge.ts`, gekoppeld in `electron/main.ts` en `electron/preload.ts`) beheert enerzijds de main-process WebSocket-client voor DGT LiveChess (`ws://localhost:1982/api/v1.0`) met automatische reconnect en backoff, en anderzijds de session/webContents-handlers voor `select-hid-device`, `select-serial-port`, `select-bluetooth-device`, `setDevicePermissionHandler` en `setPermissionCheckHandler`. Via `contextBridge` exposeert `preload.ts` een compacte, strikt getypeerde namespace `window.shamata.eboard` (`connectLiveChess`, `sendLiveChess`, `onLiveChessMessage`, `onDevicePickerRequest`, `resolveDevicePicker`, `saveDebugTrace`).

De **pure TypeScript-kern** (`src/core/eboard/`, met nul Electron- of React-imports) bevat het `EBoardAdapter`-contract (`types.ts`), de pure `chessops`-toestandsmachine (`stateMachine.ts` bovenop `src/core/chessRules.ts`), de `debugRecorder.ts` voor JSON-export en herafspeling, de `virtualAdapter.ts`, en de losse protocol-adapters onder `src/core/eboard/adapters/` (`dgtLiveChessAdapter.ts`, `chessnutHidAdapter.ts`, `millenniumChessLinkAdapter.ts`). Eén centrale React-hook (`src/hooks/useEBoardController.ts`) verbindt vervolgens de actieve adapter, de toestandsmachine, `window.speechSynthesis` TTS-aankondigingen en `soundEffects.ts` met de rest van de applicatie.

| Bestaande Shamata-Module | Rol van de E-Board Integratie | Belangrijkste Aandachtspunt |
| :--- | :--- | :--- |
| **`useSparringAndMatch.ts`** | Fysieke zetten direct doorgeven als spelerzet; tegenzetten van `Shamata-NNUE` sturen naar LED's, TTS en klok; Blunder Coach takeback zet de toestandsmachine in `AWAITING_PHYSICAL_SYNC` | Bied een instelbare korte "execution grace" zodat het fysiek verzetten van de engine-zet geen oneerlijk tijdverlies geeft in snelle tijdnood |
| **`useRepertoireWorkflow.ts`** | SM-2 SRS-drills op het fysieke bord oefenen: correcte repertoirezet geeft groene LED/bevestigingstoon, foutzet triggert rode LED/fouttoon en wacht tot het stuk terugstaat | Onderdruk auto-advance naar de volgende positie totdat het fysieke bord gesynchroniseerd is (op PR-borden met automatische herkenning van de nieuwe drill-FEN) |
| **`useEngineOrchestrator.ts`** | Stellingen vrij opzetten op een PR-bord voor live `SHAMATA_JSON`-analyse; optionele "Hint"-knop die de beste zet kort laat oplichten op bord-LED's | Schakel hint-LED's expliciet uit in wedstrijden/sparring om ongewenste hulp te voorkomen |
| **`useLiveBroadcast.ts`** | Uitbreiding naast de bestaande `BroadcastPgnFileWatcher` (`games.pgn`): optionele realtime DGT LiveChess WebSocket-feed met lagere latentie en directe klok-/bordstatus | Behoud `BroadcastPgnFileWatcher` ongewijzigd als robuuste fallback voor lokale PGN-toernooibestanden |
| **`ChessBoardPanel.tsx`** | Compacte E-Board statuspill (verbonden/batterij/desync), visuele highlight van afwijkende velden bij mismatch (`missing`/`extra`), en promotiekeuze-overlay voor SO-borden | Houd de Device Picker modal en het optionele Virtual E-Board Simulator paneel in losse componenten buiten `ChessBoardPanel` |
| **`soundEffects.ts` & `src/core/i18n.ts`** | Onderscheidende Web Audio cues voor *zet geaccepteerd*, *desync/fout*, *disconnect* en *engine-zet*, plus volledige `en`/`nl` key-pariteit voor alle UI-labels en gesproken TTS-zetnotaties | Waarborg de verplichte `en`/`nl` key-pariteit in `src/core/i18n.ts` voor elke toegevoegde e-board sleutel |

### Lichess Terms of Service en Fair-Play Grens

Shamata bevat al een `useLichessBotController.ts` voor BOT-accounts. Zodra fysieke e-boards worden ondersteund, ligt de vraag voor de hand of gebruikers via Shamata ook **als menselijke speler op Lichess** kunnen spelen. Lichess hanteert daar strikte regels voor: menselijke e-board partijen op een normaal account moeten lopen via de officiële **Lichess Board API** (niet via de Bot API, die is beperkt tot speciale BOT-accounts zonder lobby-pools of toernooien). De Board API staat voor lobby- en toernooipartijen uitsluitend **Rapid, Classical en Correspondence** toe (Blitz alleen voor directe uitdagingen en AI-partijen), en verbiedt elke vorm van engine-assistentie. Ter illustratie van hoe streng Lichess dit handhaaft: zelfs Chessnut's visuele Vision-modus mag op Lichess alleen op puzzel- en studiepagina's worden gebruikt, niet tijdens live partijen. Mocht Shamata ooit Lichess Board API-ondersteuning toevoegen, dan vereist dat een niet-uitschakelbare `onlineFairPlayLock` die `useEngineOrchestrator` (evaluatiebalk, beste-zet pijlen, Blunder Coach, opening explorer en tablebases) volledig vergrendelt zolang een live partij loopt.

---

## 6. Gefaseerde Roadmap, Inspanningsinschatting en Go / Defer / Scope Advies

Onderstaande doorlooptijden zijn realistische eigen architectuurinschattingen voor een **solo-ontwikkelaar met AI-ondersteunde codegeneratie** (inclusief TypeScript-implementatie, `en`/`nl` i18n en volledige verificatie via `tsc`, `build`, Vitest en Playwright) en geen gemeten benchmarkcijfers.

| Fase | Scope & Opleverpunten | Hardware-afhankelijkheid | Geschatte Inspanning (Solo + AI) | Verificatiegate |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 0: Fundament & Hardwareloze Teststraat** | `EBoardAdapter`-contract, pure `chessops`-toestandsmachine (alle 9 edge cases), `VirtualEBoardAdapter` + Dockview Simulator-paneel, `E-Board Debug Recorder` (JSON export/replay), `useEBoardController`, integratie met Play & Spar / Analyse / Repertoire, Web Audio + `en`/`nl` TTS | **Nul** (100% zonder hardware) | 4–6 ontwikkeldagen | Vitest state-machine suite (volledige dekking op alle 9 edge cases) + Playwright E2E-partij op Virtual Simulator |
| **Fase 1a: DGT LiveChess WebSocket (Zero-Driver)** | `electron/eboardBridge.ts` (main-process WS client naar `ws://localhost:1982/api/v1.0`), `dgtLiveChessAdapter.ts`, `scripts/mock-livechess-server.mjs`, klok- en realtime broadcast-koppeling | **Zeer laag** (mock-WS + 1 DGT-betatester voor eindverificatie) | 2–3 ontwikkeldagen | Mock-WS integratietest + 1 bevestigde community JSON-trace van echte DGT LiveChess 2.2.5+ |
| **Fase 1b: Chessnut Air/Pro/Go via WebHID (Experimental)** | Electron `select-hid-device` + eigen Shamata Device Picker modal, `chessnutHidAdapter.ts` (clean-room op basis van MIT `EasyLinkSDK`, VID `0x2d80`), 8×8 LED-sturing, batterij & beep | **Middel** (vereist 1–2 Chessnut-betatesters op Windows 10/11 met trace-logs) | 3–4 ontwikkeldagen | Codec unit tests op echte community hex-traces + live sessiebevestiging (USB HID) |
| **Fase 2: Millennium ChessLink & DGT Direct** | Electron `select-serial-port` + `select-bluetooth-device` picker-uitbreiding, `millenniumChessLinkAdapter.ts` (USB Serial + BLE op basis van MIT `alstrup/chesslink`, voor zowel PR Exclusive als SO eONE), optioneel `dgtSerialAdapter.ts` via Web Serial + SerialLoom-tests | **Middel-hoog** (vereist community-traces per bordtype, m.n. eONE SO-gedrag en Windows BLE) | 4–6 ontwikkeldagen | SerialLoom virtuele COM-tests + community-validatie voor zowel PR als SO |
| **Fase 3: Polish, Klokken & Community-Matrix** | Certabo RFID-kalibratieadapter (optioneel), verfijnde LED-animaties & stemfeedback, publieke `SUPPORTED_EBOARDS.md` compatibiliteitsmatrix (*Community-Verified* vs. *Experimental*), evaluatie of een optionele Rust BLE-sidecar ooit nodig is | **Hoog** (gedreven door daadwerkelijke gebruikersvraag) | Doorlopend (2–4 dagen per extra adapter) | Regressietests met opgeslagen community-traces per ondersteund bord |

### Belangrijkste Onderhoudsrisico's

Het voornaamste risico bij hardwareloze ontwikkeling is de **supportlast bij ongeziene hardware**: voor firmware-updates of Windows-driverconflicten blijf je volledig afhankelijk van gebruikersrapportages. De **Debug Recorder** is daarom geen optionele extra, maar een harde voorwaarde voordat Fase 1b of Fase 2 aan gebruikers wordt uitgerold. Een tweede risico vormen **Chromium Web Bluetooth-verschuivingen** bij toekomstige Electron-upgrades (Electron zit eind 2025/2026 inmiddels richting v39+); door USB HID en Web Serial als primaire Windows-paden te positioneren en BLE secundair aan te bieden, blijft de blootstelling aan WinRT BLE-quirks beperkt. Ten slotte dreigt **scope-creep richting online spelen**: houd Shamata gefocust op zijn kernidentiteit als offline-first schaakwerkbank (sparring tegen `Shamata-NNUE`, analyse, SRS-repertoire en OTB-opname) en verwijs gebruikers die primair op Chess.com of Lichess willen spelen naar gespecialiseerde extensies zoals Chessconnect, tenzij je bewust investeert in een volledig vergrendelde Lichess Board API-modus.

### Helder Go / Defer / Scope Besluit

- **GO (direct haalbaar en strategisch sterk):** **Fase 0** (Abstractie, State Machine, Virtual Simulator, Debug Recorder) + **Fase 1a (DGT LiveChess WebSocket)**. Dit vereist nul native dependencies, nul CSP-concessies, bouwt rechtstreeks voort op `BroadcastPgnFileWatcher`, en creëert een duurzaam fundament.
- **CONDITIONAL GO (alleen bouwen als concrete betatesters zich melden):** **Fase 1b (Chessnut USB HID)** en **Fase 2 (Millennium ChessLink / DGT Direct)**. Label deze adapters expliciet als *Experimental* totdat minimaal twee volledige partij-traces uit de community foutloos door de Vitest-regressiesuite lopen.
- **DEFER / OUT OF SCOPE:** **Node native C++ addons** (`serialport`, `node-hid`, `noble`), **gesloten of gefragmenteerde borden** (**Square Off Pro/Neo**, **ChessUp 1/2** zonder publieke SDK, **Chessnut Evo** met gesloten OS), en een **Rust BLE-sidecar** (pas heroverwegen als Chromium's Web Bluetooth in de praktijk structureel tekortschiet op Windows).

---

## 7. Concept-reactie voor Reddit (Engels)

Onderstaande reactie is direct bruikbaar, houdt de toon nuchter en transparant, en haalt precies de informatie op die nodig is om de eerste adapter en betatesters te selecteren.

> Thanks for asking — full e-board support is definitely on my radar, and I've been looking into how to build it cleanly without breaking Shamata's lightweight Windows installer/portable ZIP setup (it currently ships with zero native C++ addons).
>
> **Where things stand today (v2.2.1):**
> Right now, Shamata only has read-only support for watching local `games.pgn` files exported by DGT LiveChess for live broadcast tracking. There's no two-way move input, piece recognition, or LED/clock feedback yet.
>
> **The honest catch:**
> I don't own a physical e-board myself yet, so I don't want to ship untested drivers blindly and label them "supported." The approach I'm planning is to build a hardware-agnostic e-board layer first — along with a built-in virtual simulator and a **packet trace recorder** — and then roll out experimental adapters using local WebSockets / Chromium's WebHID and Web Serial APIs (likely starting with DGT LiveChess WebSocket and/or Chessnut USB HID, since those have open/MIT protocol references).
>
> To help me pick the right first adapter:
> 1. **Which exact e-board model(s)** are you using (e.g., Chessnut Air/Pro, DGT Smart Board / Pegasus, Millennium eONE / Exclusive, Certabo, ChessUp, etc.)?
> 2. **How do you usually connect it on Windows** — USB cable, Bluetooth, or via DGT LiveChess?
> 3. Would you be willing to **beta-test an early experimental build** and send back an anonymized JSON packet trace if anything acts up on castling, captures, or LEDs?
>
> Even one or two volunteers with real hardware would make it way more realistic to get a solid first adapter working properly.