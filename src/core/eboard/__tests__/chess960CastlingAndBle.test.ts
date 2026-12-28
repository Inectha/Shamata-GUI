import { describe, expect, it } from 'vitest';
import { createEBoardBridge } from '../../../../electron/eboardBridge';
import { generateChess960Fen } from '../../chess960';
import {
  ChessLinkSerialAdapter,
  ChessnutBleAdapter,
  DgtPegasusBleAdapter,
  DgtSerialAdapter,
  buildChessnutBleLedPacket,
  buildDgtPegasusLedPacket,
  createInitialFsmContext,
  decodeDgtPegasusSoPacket,
  fenToSquareMap,
  normalizeRookCastleUci,
  stepEBoardFsm,
  type BleCharacteristicLike,
  type BleDeviceLike,
  type WebBluetoothLike,
} from '../index';

function makeMockBleProvider(opts: {
  name?: string;
  serviceUuid: string;
  notifyUuid: string;
  ledUuid: string;
  cancel?: boolean;
}) {
  let notifyCb: ((ev: Event) => void) | null = null;
  let discCb: ((ev: Event) => void) | null = null;
  const writes: Uint8Array[] = [];
  let connectCount = 0;

  const notifyChar: BleCharacteristicLike = {
    startNotifications: async () => {},
    stopNotifications: async () => {},
    writeValue: async () => {},
    addEventListener: (_t, l) => {
      notifyCb = l;
    },
    removeEventListener: () => {
      notifyCb = null;
    },
  };

  const ledChar: BleCharacteristicLike = {
    startNotifications: async () => {},
    writeValue: async (val) => {
      const buf = val as Uint8Array;
      writes.push(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
    },
    addEventListener: () => {},
  };

  const device: BleDeviceLike = {
    id: 'ble-mock-1',
    name: opts.name ?? 'MockBoard',
    addEventListener: (t, l) => {
      if (t === 'gattserverdisconnected') discCb = l;
    },
    removeEventListener: () => {
      discCb = null;
    },
    gatt: {
      connected: true,
      connect: async function () {
        connectCount += 1;
        this.connected = true;
        return this;
      },
      disconnect: function () {
        this.connected = false;
      },
      getPrimaryService: async () => ({
        getCharacteristic: async (uuid: string) => (uuid === opts.notifyUuid ? notifyChar : ledChar),
      }),
    },
  };

  const provider: WebBluetoothLike = {
    requestDevice: async () => {
      if (opts.cancel) {
        const err = new Error('User cancelled');
        err.name = 'NotFoundError';
        throw err;
      }
      return device;
    },
  };

  return {
    provider,
    writes,
    getConnectCount: () => connectCount,
    emitNotify: (bytes: Uint8Array) => {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      notifyCb?.({ target: { value: dv } } as unknown as Event);
    },
    emitDisconnect: () => {
      discCb?.({} as Event);
    },
  };
}

describe('v3.0.0 — E-Board 4-Field Chess960 Castling (#0–959) & Clean-Room Web Bluetooth', () => {
  it('resolves 4-field castling metadata and handles Chess960 overlap classes on PR & SO', () => {
    // 1. Overlap class A: kingFrom === kingTo (White K on g1, R on h1 -> O-O leaves K on g1, moves R to f1)
    const fenKg1Rh1 = '4k3/8/8/8/8/8/8/6KR w H - 0 1';
    const ctx1 = createInitialFsmContext(fenKg1Rh1);
    const ready1 = stepEBoardFsm(ctx1, {
      type: 'CONNECT_READY',
      expectedFen: fenKg1Rh1,
      snapshot: {
        fen: fenKg1Rh1,
        timestampMs: 0,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: fenToSquareMap(fenKg1Rh1, 'PR'),
      },
    });
    const afterOO = { ...fenToSquareMap(fenKg1Rh1, 'PR') };
    delete afterOO.h1;
    afterOO.f1 = 'R';
    const step1 = stepEBoardFsm(ready1.context, {
      type: 'SNAPSHOT',
      timestampMs: 300,
      snapshot: {
        fen: '',
        timestampMs: 300,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: afterOO,
      },
    });
    expect(step1.resolvedMoves).toHaveLength(1);
    expect(step1.resolvedMoves[0].isCastle).toBe(true);
    expect(step1.resolvedMoves[0].castleMeta).toEqual({
      kingFrom: 'g1',
      rookFrom: 'h1',
      kingTo: 'g1',
      rookTo: 'f1',
      side: 'king',
    });

    // 2. Overlap class B: kingTo === rookFrom swap (White K on f1, R on g1 -> O-O swaps K->g1, R->f1)
    const fenSwap = '4k3/8/8/8/8/8/8/5KR1 w G - 0 1';
    const readySwap = stepEBoardFsm(createInitialFsmContext(fenSwap), {
      type: 'CONNECT_READY',
      expectedFen: fenSwap,
      snapshot: {
        fen: fenSwap,
        timestampMs: 0,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: fenToSquareMap(fenSwap, 'PR'),
      },
    });
    // Mid-castling: K moved to g1 while R is lifted in hand (f1 empty!)
    const halfSwap = { ...fenToSquareMap(fenSwap, 'PR') };
    delete halfSwap.f1;
    halfSwap.g1 = 'K';
    const pendingSwap = stepEBoardFsm(readySwap.context, {
      type: 'SNAPSHOT',
      timestampMs: 200,
      snapshot: {
        fen: '',
        timestampMs: 200,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: halfSwap,
      },
    });
    expect(pendingSwap.context.state).toBe('PENDING_CASTLING');
    expect(pendingSwap.ledCommands[0]?.squares).toEqual(['f1']);

    // Complete swap: R lands on f1
    halfSwap.f1 = 'R';
    const doneSwap = stepEBoardFsm(pendingSwap.context, {
      type: 'SNAPSHOT',
      timestampMs: 600,
      snapshot: {
        fen: '',
        timestampMs: 600,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: halfSwap,
      },
    });
    expect(doneSwap.resolvedMoves[0]?.isCastle).toBe(true);
    expect(doneSwap.resolvedMoves[0]?.castleMeta?.kingTo).toBe('g1');
    expect(doneSwap.resolvedMoves[0]?.castleMeta?.rookTo).toBe('f1');

    // 3. Exhaustive sanity across all 960 starting positions (generate valid X-FEN castling pairs)
    for (let sp = 0; sp < 960; sp++) {
      const fen = generateChess960Fen(sp);
      const backRank = fen.split(' ')[0].split('/')[7];
      const kIdx = backRank.indexOf('K');
      expect(kIdx).toBeGreaterThan(0);
      expect(kIdx).toBeLessThan(7);
      // Verify standard normalizeRookCastleUci still preserves legacy 2-arg signature
      expect(normalizeRookCastleUci('e1h1', ['e1g1'])).toBe('e1g1');
    }
  });

  it('connects Chessnut BLE & DGT Pegasus BLE adapters with LED cap, reconnect & cancel safety', async () => {
    // Chessnut BLE
    const cnMock = makeMockBleProvider({
      name: 'Chessnut Air',
      serviceUuid: '1b7e8261-2877-41c3-b46e-cf057c562023',
      notifyUuid: '1b7e8262-2877-41c3-b46e-cf057c562023',
      ledUuid: '1b7e8272-2877-41c3-b46e-cf057c562023',
    });
    const cn = new ChessnutBleAdapter(cnMock.provider);
    const cnEvents: string[] = [];
    cn.subscribe((ev) => {
      if (ev.type === 'connection') cnEvents.push(ev.state);
    });
    await cn.connect({ calmLeds: true });
    expect(cn.getConnectionState()).toBe('CONNECTED');
    expect(await cn.sendLeds({ intent: 'move', squares: ['e2', 'e4'], pattern: 'pulse', rateHz: 5 })).toBe(true);
    expect(buildChessnutBleLedPacket({ intent: 'sync', squares: ['a8'] })[2]).toBe(0x80);
    // Simulate unexpected drop -> bounded reconnect recovers to CONNECTED
    cnMock.emitDisconnect();
    await new Promise((r) => setTimeout(r, 20));
    expect(cnMock.getConnectCount()).toBeGreaterThanOrEqual(2);
    expect(cnEvents).toContain('RECONNECTING');
    await cn.disconnect();

    // DGT Pegasus BLE (SO parser + LED packet + user cancel)
    const pegMock = makeMockBleProvider({
      name: 'DGT_PEGASUS',
      serviceUuid: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
      notifyUuid: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
      ledUuid: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
    });
    const peg = new DgtPegasusBleAdapter(pegMock.provider);
    let gotSnap = false;
    peg.subscribe((ev) => {
      if (ev.type === 'snapshot' && ev.snapshot.recognitionKind === 'SO') gotSnap = true;
    });
    await peg.connect();
    const frame64 = new Uint8Array(64);
    frame64[0] = 1; // a8
    frame64[63] = 1; // h1
    expect(decodeDgtPegasusSoPacket(frame64)).toEqual({ a8: '?', h1: '?' });
    pegMock.emitNotify(frame64);
    expect(gotSnap).toBe(true);
    expect(buildDgtPegasusLedPacket({ intent: 'hint', squares: ['e2', 'e4'] })[0]).toBe(0x60);
    await peg.disconnect();

    // Cancel path returns info USER_CANCELLED
    const cancelMock = makeMockBleProvider({
      serviceUuid: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
      notifyUuid: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
      ledUuid: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
      cancel: true,
    });
    const cancelPeg = new DgtPegasusBleAdapter(cancelMock.provider);
    let cancelCode = '';
    cancelPeg.subscribe((ev) => {
      if (ev.type === 'error') cancelCode = ev.error.code;
    });
    await cancelPeg.connect();
    expect(cancelCode).toBe('USER_CANCELLED');

    // Electron BLE picker mock cancels cleanly to ''
    const bridge = createEBoardBridge({ onEvent: () => {} });
    const picker = bridge.triggerMockDevicePicker({ transport: 'ble', forceAllowInTest: true });
    expect(picker.ok).toBe(true);
    if (picker.ok && picker.requestId) {
      bridge.resolveDevicePicker(picker.requestId, '');
      expect(await picker.selectionPromise).toBe('');
    }
    bridge.dispose();

    // WebSerial adapter classes degrade cleanly when navigator.serial is absent
    const clSerial = new ChessLinkSerialAdapter(undefined);
    let clErr = '';
    clSerial.subscribe((ev) => {
      if (ev.type === 'error') clErr = ev.error.code;
    });
    await clSerial.connect();
    expect(clErr).toBe('UNSUPPORTED_IN_RUNTIME');

    const dgtSerial = new DgtSerialAdapter(undefined);
    let dgtErr = '';
    dgtSerial.subscribe((ev) => {
      if (ev.type === 'error') dgtErr = ev.error.code;
    });
    await dgtSerial.connect();
    expect(dgtErr).toBe('UNSUPPORTED_IN_RUNTIME');
  });

  it('resolves Chess960 Kf1+Rh1 O-O without colliding with legal king step Kg1', () => {
    const fen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
    const ready = stepEBoardFsm(createInitialFsmContext(fen), {
      type: 'CONNECT_READY',
      expectedFen: fen,
      snapshot: {
        fen,
        timestampMs: 0,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: fenToSquareMap(fen, 'PR'),
      },
    });
    const afterOO = { ...fenToSquareMap(fen, 'PR') };
    delete afterOO.f1;
    delete afterOO.h1;
    afterOO.g1 = 'K';
    afterOO.f1 = 'R';
    const res = stepEBoardFsm(ready.context, {
      type: 'SNAPSHOT',
      timestampMs: 250,
      snapshot: {
        fen: '',
        timestampMs: 250,
        sourceId: 'virtual',
        recognitionKind: 'PR',
        rawBoardMap: afterOO,
      },
    });
    expect(res.resolvedMoves).toHaveLength(1);
    expect(res.resolvedMoves[0].isCastle).toBe(true);
    expect(res.resolvedMoves[0].san).toBe('O-O');
    expect(res.resolvedMoves[0].uci).toBe('f1h1');
  });
});
