import { makeSquare, parseSquare, squareFile, squareRank } from 'chessops';
import type {
  BleCharacteristicLike,
  BleDeviceLike,
  BleGattServerLike,
  WebBluetoothLike,
} from './chessnutBleAdapter';
import type {
  EBoardAdapter,
  EBoardAdapterEvent,
  EBoardCapabilities,
  EBoardConnectOptions,
  EBoardConnectionState,
  EBoardError,
  EBoardLedCommand,
  EBoardSnapshot,
  EBoardSquareMap,
} from '../types';

export const DGT_PEGASUS_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const DGT_PEGASUS_TX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
export const DGT_PEGASUS_RX_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';

const MAX_RECONNECT_ATTEMPTS = 3;
const MIN_LED_INTERVAL_MS = 500; // <= 2.0 Hz cap

/**
 * Clean-room 64-byte Square-Occupancy BLE frame parser for DGT Pegasus.
 * 0x00 = empty, non-zero = '?' (SO board).
 */
export function decodeDgtPegasusSoPacket(payload: Uint8Array): EBoardSquareMap | null {
  let offset = 0;
  if (payload.length >= 67 && payload[0] === 0x86) {
    offset = 3;
  } else if (payload.length < 64) {
    return null;
  }
  if (payload.length - offset < 64) return null;

  const map: EBoardSquareMap = {};
  for (let i = 0; i < 64; i++) {
    const val = payload[offset + i];
    if (val === 0) continue;
    const rank = 7 - Math.floor(i / 8); // a8..h1
    const file = i % 8;
    map[makeSquare(rank * 8 + file)] = '?';
  }
  return map;
}

export function buildDgtPegasusLedPacket(command: EBoardLedCommand): Uint8Array {
  const squares = command.squares
    .map((s) => parseSquare(s))
    .filter((sq): sq is number => sq !== undefined)
    .slice(0, 8);
  const packet = new Uint8Array(4 + squares.length);
  packet[0] = 0x60; // clean-room LED ring control prefix
  packet[1] = packet.length;
  packet[2] = command.pattern === 'pulse' ? 0x02 : 0x01;
  packet[3] = squares.length;
  for (let i = 0; i < squares.length; i++) {
    const sq = squares[i];
    packet[4 + i] = (7 - squareRank(sq)) * 8 + squareFile(sq);
  }
  return packet;
}

/**
 * Clean-room MIT Web Bluetooth Experimental adapter for DGT Pegasus (Square-Occupancy).
 * Zero native addons, <= 2.0 Hz LED cap, bounded auto-reconnect.
 */
export class DgtPegasusBleAdapter implements EBoardAdapter {
  readonly capabilities: EBoardCapabilities = {
    id: 'dgt-pegasus-ble',
    displayName: 'DGT Pegasus (BLE)',
    tier: 'experimental',
    transport: 'webbluetooth',
    supportsPieceIds: false,
    supportsLeds: true,
    supportsClock: false,
    supportsMultiTable: false,
    supportsTakeback: true,
    supportsSetupMode: true,
    supportsBeep: false,
    supportsBattery: true,
    defaultSettleWindowMs: 280,
  };

  private readonly provider?: WebBluetoothLike;
  private readonly listeners = new Set<(event: EBoardAdapterEvent) => void>();
  private connectionState: EBoardConnectionState = 'DISCONNECTED';
  private lastSnapshot: EBoardSnapshot | null = null;
  private device: BleDeviceLike | null = null;
  private txChar: BleCharacteristicLike | null = null;
  private rxChar: BleCharacteristicLike | null = null;
  private reconnectAttempts = 0;
  private manualDisconnect = false;
  private lastLedSentAt = 0;
  private calmLeds = false;

  private readonly onTxNotify = (ev: Event) => {
    const target = ev.target as { value?: DataView | null } | null;
    if (!target?.value) return;
    const bytes = new Uint8Array(
      target.value.buffer,
      target.value.byteOffset,
      target.value.byteLength
    );
    const rawMap = decodeDgtPegasusSoPacket(bytes);
    if (!rawMap) return;
    const snapshot: EBoardSnapshot = {
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      timestampMs: Date.now(),
      sourceId: 'dgt-pegasus-ble',
      recognitionKind: 'SO',
      rawBoardMap: rawMap,
    };
    this.lastSnapshot = snapshot;
    this.emit({ type: 'snapshot', snapshot });
  };

  private readonly onGattDisconnected = () => {
    if (this.manualDisconnect || !this.device?.gatt) return;
    void this.attemptReconnect();
  };

  constructor(provider?: WebBluetoothLike) {
    this.provider = provider ?? (globalThis as { navigator?: { bluetooth?: WebBluetoothLike } }).navigator?.bluetooth;
  }

  getConnectionState(): EBoardConnectionState {
    return this.connectionState;
  }

  getLastSnapshot(): EBoardSnapshot | null {
    return this.lastSnapshot;
  }

  subscribe(listener: (event: EBoardAdapterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: EBoardAdapterEvent): void {
    for (const l of this.listeners) l(event);
  }

  private setConn(state: EBoardConnectionState, error?: EBoardError): void {
    this.connectionState = state;
    this.emit({ type: 'connection', state, error });
    if (error) this.emit({ type: 'error', error });
  }

  private async attachChars(server: BleGattServerLike): Promise<void> {
    const svc = await server.getPrimaryService(DGT_PEGASUS_SERVICE_UUID);
    this.txChar = await svc.getCharacteristic(DGT_PEGASUS_TX_CHAR_UUID);
    this.rxChar = await svc.getCharacteristic(DGT_PEGASUS_RX_CHAR_UUID);
    this.txChar.addEventListener('characteristicvaluechanged', this.onTxNotify);
    await this.txChar.startNotifications();
  }

  private async attemptReconnect(): Promise<void> {
    if (!this.device?.gatt) return;
    this.setConn('RECONNECTING');
    while (!this.manualDisconnect && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts += 1;
      try {
        const server = await this.device.gatt.connect();
        await this.attachChars(server);
        this.reconnectAttempts = 0;
        this.setConn('CONNECTED');
        return;
      } catch {
        // retry boundedly
      }
    }
    if (!this.manualDisconnect) {
      this.setConn('ERROR', {
        code: 'DEVICE_DISCONNECTED',
        severity: 'error',
        message: 'DGT Pegasus BLE disconnected after 3 reconnect attempts.',
        recoverable: true,
      });
    }
  }

  async connect(options?: EBoardConnectOptions): Promise<void> {
    this.calmLeds = Boolean(options?.calmLeds);
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    if (!this.provider) {
      this.setConn('ERROR', {
        code: 'UNSUPPORTED_IN_RUNTIME',
        severity: 'warning',
        message: 'Web Bluetooth is unavailable in this runtime.',
        recoverable: false,
      });
      return;
    }
    this.setConn('CONNECTING');
    try {
      const device = await this.provider.requestDevice({
        filters: [{ namePrefix: 'DGT_PEGASUS' }, { services: [DGT_PEGASUS_SERVICE_UUID] }],
        optionalServices: [DGT_PEGASUS_SERVICE_UUID],
      });
      this.device = device;
      device.addEventListener('gattserverdisconnected', this.onGattDisconnected);
      if (!device.gatt) throw new Error('GATT server unavailable.');
      const server = await device.gatt.connect();
      await this.attachChars(server);
      this.setConn('CONNECTED');
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const isCancel = name === 'NotFoundError' || name === 'AbortError';
      this.setConn('DISCONNECTED', {
        code: isCancel ? 'USER_CANCELLED' : 'PERMISSION_DENIED',
        severity: isCancel ? 'info' : 'error',
        message: isCancel
          ? 'Bluetooth selection cancelled.'
          : err instanceof Error
            ? err.message
            : String(err),
        recoverable: true,
      });
    }
  }

  async disconnect(): Promise<void> {
    this.manualDisconnect = true;
    try {
      this.txChar?.removeEventListener?.('characteristicvaluechanged', this.onTxNotify);
      await this.txChar?.stopNotifications?.();
    } catch {
      // ignore
    }
    this.device?.removeEventListener?.('gattserverdisconnected', this.onGattDisconnected);
    try {
      this.device?.gatt?.disconnect();
    } catch {
      // ignore
    }
    this.txChar = null;
    this.rxChar = null;
    this.device = null;
    this.setConn('DISCONNECTED');
  }

  async sendLeds(command: EBoardLedCommand): Promise<boolean> {
    if (!this.rxChar || this.connectionState !== 'CONNECTED') return false;
    const now = Date.now();
    if (now - this.lastLedSentAt < MIN_LED_INTERVAL_MS) return false;
    this.lastLedSentAt = now;
    const safeCmd: EBoardLedCommand = this.calmLeds
      ? { ...command, pattern: 'solid', rateHz: undefined }
      : { ...command, rateHz: command.rateHz ? Math.min(2.0, command.rateHz) : undefined };
    try {
      await this.rxChar.writeValue(buildDgtPegasusLedPacket(safeCmd) as unknown as BufferSource);
      this.emit({ type: 'led-applied', command: safeCmd });
      return true;
    } catch {
      return false;
    }
  }

  async clearLeds(): Promise<void> {
    await this.sendLeds({ intent: 'sync', squares: [], pattern: 'solid' });
  }

  async getBatteryLevel(): Promise<number | null> {
    return this.lastSnapshot?.batteryPercent ?? null;
  }
}
