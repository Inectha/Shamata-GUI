/**
 * Clean-room MIT Millennium ChessLink WebSerial protocol codec (alstrup/chesslink reference).
 * Zero native C++ addons; handles odd-parity 7-bit ASCII framing, arbitrary chunk splits,
 * XOR checksum verification, and unplug recovery.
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

export interface SerialPortReaderLike {
  read(): Promise<{ value?: Uint8Array; done: boolean }>;
  cancel?(): Promise<void>;
  releaseLock?(): void;
}

export interface SerialPortWriterLike {
  write(data: Uint8Array): Promise<void>;
  releaseLock?(): void;
}

export interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable?: { getReader(): SerialPortReaderLike } | null;
  writable?: { getWriter(): SerialPortWriterLike } | null;
}

export interface WebSerialLike {
  requestPort(options?: { filters?: Array<{ usbVendorId?: number; usbProductId?: number }> }): Promise<SerialPortLike>;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function withOddParity(byte: number): number {
  const b = byte & 0x7f;
  let ones = 0;
  for (let i = 0; i < 7; i++) {
    if ((b >> i) & 1) ones++;
  }
  return ones % 2 === 0 ? b | 0x80 : b;
}

export function stripOddParity(byte: number): number {
  return byte & 0x7f;
}

export function encodeOddParityAscii(cmd: string): Uint8Array {
  const out = new Uint8Array(cmd.length);
  for (let i = 0; i < cmd.length; i++) {
    out[i] = withOddParity(cmd.charCodeAt(i));
  }
  return out;
}

export function computeChessLinkXorBlock(payload: string): string {
  let xor = 0;
  for (let i = 0; i < payload.length; i++) {
    xor ^= payload.charCodeAt(i) & 0x7f;
  }
  return xor.toString(16).toUpperCase().padStart(2, '0');
}

export function encodeChessLinkBoardPoll(): Uint8Array {
  const cmd = 's';
  return encodeOddParityAscii(`${cmd}${computeChessLinkXorBlock(cmd)}`);
}

export interface ChessLinkFrameResult {
  boardMap?: EBoardSquareMap;
  error?: 'DEVICE_DISCONNECTED' | 'PROTOCOL_PARSE_ERROR';
}

const VALID_PIECES = new Set<string>(['P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k']);

/**
 * Stateful stream reassembler for Millennium ChessLink 67-char 's' board frames:
 * 's' + 64 piece chars (rank 8->1, '.' for empty) + 2-hex XOR checksum.
 */
export class ChessLinkFrameReassembler {
  private buffer = '';

  pushBytes(chunk: Uint8Array): ChessLinkFrameResult[] {
    for (let i = 0; i < chunk.length; i++) {
      this.buffer += String.fromCharCode(stripOddParity(chunk[i]));
    }

    const results: ChessLinkFrameResult[] = [];
    while (this.buffer.length >= 67) {
      const startIdx = this.buffer.indexOf('s');
      if (startIdx < 0) {
        this.buffer = '';
        break;
      }
      if (startIdx > 0) {
        this.buffer = this.buffer.slice(startIdx);
      }
      if (this.buffer.length < 67) break;

      const body = this.buffer.slice(0, 65);
      const hexChecksum = this.buffer.slice(65, 67).toUpperCase();
      this.buffer = this.buffer.slice(67);

      const expected = computeChessLinkXorBlock(body);
      if (hexChecksum !== expected) {
        results.push({ error: 'PROTOCOL_PARSE_ERROR' });
        continue;
      }

      const map: EBoardSquareMap = {};
      for (let i = 0; i < 64; i++) {
        const ch = body[1 + i];
        if (ch === '.' || ch === ' ') continue;
        if (!VALID_PIECES.has(ch)) continue;
        const rank = 7 - Math.floor(i / 8);
        const file = i % 8;
        map[`${FILES[file]}${rank + 1}`] = ch as EBoardSquareOccupation;
      }
      results.push({ boardMap: map });
    }

    return results;
  }

  reset(): void {
    this.buffer = '';
  }
}

export class ChessLinkSerialAdapter implements EBoardAdapter {
  readonly capabilities: EBoardCapabilities = {
    id: 'millennium-chesslink',
    displayName: 'Millennium ChessLink (Serial)',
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
  private readonly reassembler = new ChessLinkFrameReassembler();
  private readonly listeners = new Set<(event: EBoardAdapterEvent) => void>();
  private connectionState: EBoardConnectionState = 'DISCONNECTED';
  private lastSnapshot: EBoardSnapshot | null = null;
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
      for (const frame of this.reassembler.pushBytes(value)) {
        if (frame.boardMap) {
          const snapshot: EBoardSnapshot = {
            fen: squareMapToPlacementFen(frame.boardMap, '8/8/8/8/8/8/8/8 w - - 0 1'),
            timestampMs: Date.now(),
            sourceId: 'millennium-chesslink',
            recognitionKind: 'PR',
            rawBoardMap: frame.boardMap,
          };
          this.lastSnapshot = snapshot;
          this.emit({ type: 'snapshot', snapshot });
        } else if (frame.error) {
          this.emit({
            type: 'error',
            error: {
              code: frame.error,
              severity: 'warning',
              message: 'ChessLink serial frame error.',
              recoverable: true,
            },
          });
        }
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
    this.reassembler.reset();
    this.setConn('CONNECTING');
    try {
      const port = await this.provider.requestPort();
      await port.open({ baudRate: 38400 });
      this.port = port;
      if (port.writable) {
        const writer = port.writable.getWriter();
        await writer.write(encodeChessLinkBoardPoll());
        writer.releaseLock?.();
      }
      if (port.readable) {
        this.reader = port.readable.getReader();
        void this.readLoop().catch(() => {
          if (!this.stopReading) {
            this.setConn('ERROR', {
              code: 'DEVICE_DISCONNECTED',
              severity: 'error',
              message: 'ChessLink serial port disconnected.',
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
    // no-op for baseline ChessLink serial codec
  }
}
