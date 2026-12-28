import { parseSquare, squareFile, squareRank } from 'chessops';
import {
  CHESSNUT_REPORT_LED,
  decodeChessnutBoardPacket,
} from './chessnutHidAdapter';
import { squareMapToPlacementFen } from '../stateMachine';
import type {
  EBoardAdapter,
  EBoardAdapterEvent,
  EBoardCapabilities,
  EBoardConnectOptions,
  EBoardConnectionState,
  EBoardError,
  EBoardLedCommand,
  EBoardSnapshot,
} from '../types';

export const CHESSNUT_BLE_SERVICE_UUID = '1b7e8261-2877-41c3-b46e-cf057c562023';
export const CHESSNUT_BLE_FEN_CHAR_UUID = '1b7e8262-2877-41c3-b46e-cf057c562023';
export const CHESSNUT_BLE_LED_CHAR_UUID = '1b7e8272-2877-41c3-b46e-cf057c562023';
export const CHESSNUT_BLE_BATTERY_CHAR_UUID = '00002a19-0000-1000-8000-00805f9b34fb';

const MAX_RECONNECT_ATTEMPTS = 3;
const MIN_LED_INTERVAL_MS = 500; // <= 2.0 Hz cap

export interface BleCharacteristicLike {
  startNotifications(): Promise<unknown>;
  stopNotifications?(): Promise<unknown>;
  writeValue(value: BufferSource): Promise<unknown>;
  readValue?(): Promise<DataView>;
  addEventListener(type: string, listener: (ev: Event) => void): void;
  removeEventListener?(type: string, listener: (ev: Event) => void): void;
  value?: DataView | null;
}

export interface BleGattServiceLike {
  getCharacteristic(uuid: string): Promise<BleCharacteristicLike>;
}

export interface BleGattServerLike {
  connected: boolean;
  connect(): Promise<BleGattServerLike>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<BleGattServiceLike>;
}

export interface BleDeviceLike {
  id: string;
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener(type: string, listener: (ev: Event) => void): void;
  removeEventListener?(type: string, listener: (ev: Event) => void): void;
}

export interface WebBluetoothLike {
  requestDevice(options: {
    filters?: Array<{ namePrefix?: string; services?: string[] }>;
    optionalServices?: string[];
  }): Promise<BleDeviceLike>;
}

export function buildChessnutBleLedPacket(command: EBoardLedCommand): Uint8Array {
  const packet = new Uint8Array(10);
  packet[0] = CHESSNUT_REPORT_LED;
  packet[1] = 0x08;
  for (const sqName of command.squares) {
    const sq = parseSquare(sqName);
    if (sq === undefined) continue;
    const rank = squareRank(sq);
    const file = squareFile(sq);
    const byteIdx = 2 + (7 - rank);
    packet[byteIdx] |= 1 << (7 - file);
  }
  return packet;
}

/**
 * Clean-room MIT Web Bluetooth Experimental adapter for Chessnut Air/Pro BLE.
 * Zero native addons, <= 2.0 Hz LED cap, bounded auto-reconnect.
 */
export class ChessnutBleAdapter implements EBoardAdapter {
  readonly capabilities: EBoardCapabilities = {
    id: 'chessnut-ble',
    displayName: 'Chessnut Air / Pro (BLE)',
    tier: 'experimental',
    transport: 'webbluetooth',
    supportsPieceIds: true,
    supportsLeds: true,
    supportsClock: false,
    supportsMultiTable: false,
    supportsTakeback: true,
    supportsSetupMode: true,
    supportsBeep: false,
    supportsBattery: true,
    defaultSettleWindowMs: 260,
  };

  private readonly provider?: WebBluetoothLike;
  private readonly listeners = new Set<(event: EBoardAdapterEvent) => void>();
  private connectionState: EBoardConnectionState = 'DISCONNECTED';
  private lastSnapshot: EBoardSnapshot | null = null;
  private device: BleDeviceLike | null = null;
  private fenChar: BleCharacteristicLike | null = null;
  private ledChar: BleCharacteristicLike | null = null;
  private reconnectAttempts = 0;
  private manualDisconnect = false;
  private lastLedSentAt = 0;
  private calmLeds = false;

  private readonly onFenNotify = (ev: Event) => {
    const target = ev.target as { value?: DataView | null } | null;
    if (!target?.value) return;
    const bytes = new Uint8Array(
      target.value.buffer,
      target.value.byteOffset,
      target.value.byteLength
    );
    const rawMap = decodeChessnutBoardPacket(bytes);
    if (!rawMap) return;
    const snapshot: EBoardSnapshot = {
      fen: squareMapToPlacementFen(rawMap, '8/8/8/8/8/8/8/8 w - - 0 1'),
      timestampMs: Date.now(),
      sourceId: 'chessnut-ble',
      recognitionKind: 'PR',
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

  private async attachCharacteristics(server: BleGattServerLike): Promise<void> {
    const svc = await server.getPrimaryService(CHESSNUT_BLE_SERVICE_UUID);
    this.fenChar = await svc.getCharacteristic(CHESSNUT_BLE_FEN_CHAR_UUID);
    this.ledChar = await svc.getCharacteristic(CHESSNUT_BLE_LED_CHAR_UUID);
    this.fenChar.addEventListener('characteristicvaluechanged', this.onFenNotify);
    await this.fenChar.startNotifications();
  }

  private async attemptReconnect(): Promise<void> {
    if (!this.device?.gatt) return;
    this.setConn('RECONNECTING');
    while (!this.manualDisconnect && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts += 1;
      try {
        const server = await this.device.gatt.connect();
        await this.attachCharacteristics(server);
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
        message: 'Chessnut BLE disconnected after 3 reconnect attempts.',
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
        filters: [{ namePrefix: 'Chessnut' }, { services: [CHESSNUT_BLE_SERVICE_UUID] }],
        optionalServices: [CHESSNUT_BLE_SERVICE_UUID, CHESSNUT_BLE_BATTERY_CHAR_UUID],
      });
      this.device = device;
      device.addEventListener('gattserverdisconnected', this.onGattDisconnected);
      if (!device.gatt) {
        throw new Error('GATT server unavailable.');
      }
      const server = await device.gatt.connect();
      await this.attachCharacteristics(server);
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
      this.fenChar?.removeEventListener?.('characteristicvaluechanged', this.onFenNotify);
      await this.fenChar?.stopNotifications?.();
    } catch {
      // ignore
    }
    this.device?.removeEventListener?.('gattserverdisconnected', this.onGattDisconnected);
    try {
      this.device?.gatt?.disconnect();
    } catch {
      // ignore
    }
    this.fenChar = null;
    this.ledChar = null;
    this.device = null;
    this.setConn('DISCONNECTED');
  }

  async sendLeds(command: EBoardLedCommand): Promise<boolean> {
    if (!this.ledChar || this.connectionState !== 'CONNECTED') return false;
    const now = Date.now();
    if (now - this.lastLedSentAt < MIN_LED_INTERVAL_MS) return false;
    this.lastLedSentAt = now;
    const safeCmd: EBoardLedCommand = this.calmLeds
      ? { ...command, pattern: 'solid', rateHz: undefined }
      : { ...command, rateHz: command.rateHz ? Math.min(2.0, command.rateHz) : undefined };
    try {
      await this.ledChar.writeValue(buildChessnutBleLedPacket(safeCmd) as unknown as BufferSource);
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
