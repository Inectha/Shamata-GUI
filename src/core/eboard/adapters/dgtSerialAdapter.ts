/**
 * Clean-room MIT DGT Direct Serial WebSerial protocol codec (lichess-dgt-boards-browser reference).
 * Zero native C++ addons; supports DGT_SEND_BRD (0x42), DGT_MSG_BOARD_DUMP (0x86, 67 bytes),
 * DGT_MSG_FIELD_UPDATE (0x8E, 5 bytes), arbitrary chunk splits, and unplug recovery.
 */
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
  EBoardSquareMap,
  EBoardSquareOccupation,
} from '../types';
import type { SerialPortLike, SerialPortReaderLike, WebSerialLike } from './chesslinkSerialAdapter';

export const DGT_SEND_BRD = 0x42;
export const DGT_MSG_BOARD_DUMP = 0x86;
export const DGT_MSG_FIELD_UPDATE = 0x8e;

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const DGT_PIECE_CODE: Readonly<Record<number, EBoardSquareOccupation | undefined>> = {
  0x00: undefined,
  0x01: 'P',
  0x02: 'R',
  0x03: 'N',
  0x04: 'B',
  0x05: 'K',
  0x06: 'Q',
  0x07: 'p',
  0x08: 'r',
  0x09: 'n',
  0x0a: 'b',
  0x0b: 'k',
  0x0c: 'q',
};

function fieldIndexToSquare(idx: number): string | null {
  if (idx < 0 || idx > 63) return null;
  const rank = 7 - Math.floor(idx / 8);
  const file = idx % 8;
  return `${FILES[file]}${rank + 1}`;
}

export function encodeDgtSendBoard(): Uint8Array {
  return new Uint8Array([DGT_SEND_BRD]);
}

export type DgtSerialEvent =
  | { kind: 'board_dump'; boardMap: EBoardSquareMap }
  | { kind: 'field_update'; square: string; piece?: EBoardSquareOccupation }
  | { kind: 'error'; error: 'PROTOCOL_PARSE_ERROR' | 'DEVICE_DISCONNECTED' };

export class DgtSerialStreamParser {
  private buf: number[] = [];

  pushBytes(chunk: Uint8Array): DgtSerialEvent[] {
    for (let i = 0; i < chunk.length; i++) this.buf.push(chunk[i]);

    const events: DgtSerialEvent[] = [];
    while (this.buf.length >= 3) {
      const msgType = this.buf[0];
      if ((msgType & 0x80) === 0) {
        this.buf.shift();
        continue;
      }

      const lenMsb = this.buf[1] & 0x7f;
      const lenLsb = this.buf[2] & 0x7f;
      const totalLen = (lenMsb << 7) | lenLsb;
      if (totalLen < 3 || totalLen > 256) {
        this.buf.shift();
        events.push({ kind: 'error', error: 'PROTOCOL_PARSE_ERROR' });
        continue;
      }
      if (this.buf.length < totalLen) break;

      const frame = this.buf.splice(0, totalLen);
      if (msgType === DGT_MSG_BOARD_DUMP && frame.length === 67) {
        const boardMap: EBoardSquareMap = {};
        for (let i = 0; i < 64; i++) {
          const sq = fieldIndexToSquare(i);
          const occ = DGT_PIECE_CODE[frame[3 + i]];
          if (sq && occ) boardMap[sq] = occ;
        }
        events.push({ kind: 'board_dump', boardMap });
      } else if (msgType === DGT_MSG_FIELD_UPDATE && frame.length === 5) {
        const sq = fieldIndexToSquare(frame[3]);
        const piece = DGT_PIECE_CODE[frame[4]];
        if (sq) events.push({ kind: 'field_update', square: sq, piece });
      }
    }

    return events;
  }

  reset(): void {
    this.buf = [];
  }
}

export class DgtSerialAdapter implements EBoardAdapter {
  readonly capabilities: EBoardCapabilities = {
    id: 'dgt-serial',
    displayName: 'DGT Direct Serial',
    tier: 'experimental',
    transport: 'webserial',
    supportsPieceIds: true,
    supportsLeds: false,
    supportsClock: false,
    supportsMultiTable: false,
    supportsTakeback: true,
    supportsSetupMode: true,
    supportsBeep: false,
    supportsBattery: false,
    defaultSettleWindowMs: 250,
  };

  private readonly provider?: WebSerialLike;
  private readonly parser = new DgtSerialStreamParser();
  private readonly listeners = new Set<(event: EBoardAdapterEvent) => void>();
  private connectionState: EBoardConnectionState = 'DISCONNECTED';
  private lastSnapshot: EBoardSnapshot | null = null;
  private currentMap: EBoardSquareMap = {};
  private port: SerialPortLike | null = null;
  private reader: SerialPortReaderLike | null = null;
  private stopReading = false;

  constructor(provider?: WebSerialLike) {
    this.provider = provider ?? (globalThis as { navigator?: { serial?: WebSerialLike } }).navigator?.serial;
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

  private async readLoop(): Promise<void> {
    if (!this.reader) return;
    while (!this.stopReading) {
      const { value, done } = await this.reader.read();
      if (done || !value) break;
      for (const ev of this.parser.pushBytes(value)) {
        if (ev.kind === 'board_dump') {
          this.currentMap = { ...ev.boardMap };
        } else if (ev.kind === 'field_update') {
          if (ev.piece) this.currentMap[ev.square] = ev.piece;
          else delete this.currentMap[ev.square];
        } else if (ev.kind === 'error') {
          this.emit({
            type: 'error',
            error: {
              code: ev.error,
              severity: 'warning',
              message: 'DGT serial stream parse error.',
              recoverable: true,
            },
          });
          continue;
        }
        const snapshot: EBoardSnapshot = {
          fen: squareMapToPlacementFen(this.currentMap, '8/8/8/8/8/8/8/8 w - - 0 1'),
          timestampMs: Date.now(),
          sourceId: 'dgt-serial',
          recognitionKind: 'PR',
          rawBoardMap: { ...this.currentMap },
        };
        this.lastSnapshot = snapshot;
        this.emit({ type: 'snapshot', snapshot });
      }
    }
  }

  async connect(_options?: EBoardConnectOptions): Promise<void> {
    if (!this.provider) {
      this.setConn('ERROR', {
        code: 'UNSUPPORTED_IN_RUNTIME',
        severity: 'warning',
        message: 'WebSerial is unavailable in this runtime.',
        recoverable: false,
      });
      return;
    }
    this.stopReading = false;
    this.parser.reset();
    this.currentMap = {};
    this.setConn('CONNECTING');
    try {
      const port = await this.provider.requestPort();
      await port.open({ baudRate: 9600 });
      this.port = port;
      if (port.writable) {
        const writer = port.writable.getWriter();
        await writer.write(encodeDgtSendBoard());
        writer.releaseLock?.();
      }
      if (port.readable) {
        this.reader = port.readable.getReader();
        void this.readLoop().catch(() => {
          if (!this.stopReading) {
            this.setConn('ERROR', {
              code: 'DEVICE_DISCONNECTED',
              severity: 'error',
              message: 'DGT serial port disconnected.',
              recoverable: true,
            });
          }
        });
      }
      this.setConn('CONNECTED');
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const isCancel = name === 'NotFoundError' || name === 'AbortError';
      this.setConn('DISCONNECTED', {
        code: isCancel ? 'USER_CANCELLED' : 'PERMISSION_DENIED',
        severity: isCancel ? 'info' : 'error',
        message: isCancel
          ? 'Serial port selection cancelled.'
          : err instanceof Error
            ? err.message
            : String(err),
        recoverable: true,
      });
    }
  }

  async disconnect(): Promise<void> {
    this.stopReading = true;
    try {
      await this.reader?.cancel?.();
      this.reader?.releaseLock?.();
    } catch {
      // ignore
    }
    try {
      await this.port?.close();
    } catch {
      // ignore
    }
    this.reader = null;
    this.port = null;
    this.setConn('DISCONNECTED');
  }

  async sendLeds(_command: EBoardLedCommand): Promise<boolean> {
    return false;
  }

  async clearLeds(): Promise<void> {
    // no-op for direct DGT serial adapter
  }
}
