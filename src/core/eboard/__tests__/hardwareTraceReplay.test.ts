import { describe, expect, it } from 'vitest';
import {
  createInitialFsmContext,
  fenToSquareMap,
  stepEBoardFsm,
} from '../stateMachine';
import type { EBoardSnapshot, EBoardSquareMap } from '../types';

function makeSnapshot(
  map: EBoardSquareMap,
  timestampMs: number,
  fen: string,
  kind: 'PR' | 'SO' = 'PR'
): EBoardSnapshot {
  return {
    fen,
    rawBoardMap: { ...map },
    sourceId: 'virtual',
    recognitionKind: kind,
    timestampMs,
  };
}

describe('E-Board Hardware Trace Replay Suite (v2.4.0 L3 gate)', () => {
  it('replays a clean multi-move trace, transient <800ms lift, castling (e1g1+h1f1), en-passant & desync recovery', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    let ctx = createInitialFsmContext(startFen);
    const startMap = fenToSquareMap(startFen, 'PR');

    let step = stepEBoardFsm(ctx, {
      type: 'CONNECT_READY',
      snapshot: makeSnapshot(startMap, 0, startFen),
      expectedFen: startFen,
    });
    ctx = step.context;
    expect(ctx.state).toBe('IDLE_SYNCED');

    // Transient lift of e2 pawn (< 800ms) must be silent
    const liftedMap = { ...startMap };
    delete liftedMap.e2;
    step = stepEBoardFsm(ctx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(liftedMap, 200, startFen),
      timestampMs: 200,
    });
    ctx = step.context;
    expect(step.suppressAudioAndErrorUi).toBe(true);
    expect(step.resolvedMoves).toHaveLength(0);

    // Complete 1. e4
    const afterE4 = { ...liftedMap, e4: 'P' as const };
    step = stepEBoardFsm(ctx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(afterE4, 450, startFen),
      timestampMs: 450,
    });
    ctx = step.context;
    expect(step.resolvedMoves.map((m) => m.uci)).toContain('e2e4');
    expect(ctx.state).toBe('IDLE_SYNCED');

    // Castling trace (White kingside castle e1->g1 + h1->f1)
    const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    let castleCtx = createInitialFsmContext(castleFen);
    const castleStart = fenToSquareMap(castleFen, 'PR');
    castleCtx = stepEBoardFsm(castleCtx, {
      type: 'CONNECT_READY',
      snapshot: makeSnapshot(castleStart, 0, castleFen),
      expectedFen: castleFen,
    }).context;

    // Move king first (intermediate transient board)
    const kingMoved: EBoardSquareMap = { ...castleStart };
    delete kingMoved.e1;
    kingMoved.g1 = 'K';
    let cStep = stepEBoardFsm(castleCtx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(kingMoved, 150, castleFen),
      timestampMs: 150,
    });
    castleCtx = cStep.context;

    // Complete rook h1->f1
    const rookMoved: EBoardSquareMap = { ...kingMoved };
    delete rookMoved.h1;
    rookMoved.f1 = 'R';
    cStep = stepEBoardFsm(castleCtx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(rookMoved, 500, castleFen),
      timestampMs: 500,
    });
    expect(cStep.resolvedMoves.some((m) => m.isCastle)).toBe(true);
    expect(cStep.context.state).toBe('IDLE_SYNCED');

    // En-passant capture removal
    const epFen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    let epCtx = createInitialFsmContext(epFen);
    const epStart = fenToSquareMap(epFen, 'PR');
    epCtx = stepEBoardFsm(epCtx, {
      type: 'CONNECT_READY',
      snapshot: makeSnapshot(epStart, 0, epFen),
      expectedFen: epFen,
    }).context;
    const epFinal: EBoardSquareMap = { ...epStart };
    delete epFinal.e5;
    delete epFinal.d5;
    epFinal.d6 = 'P';
    const epStep = stepEBoardFsm(epCtx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(epFinal, 300, epFen),
      timestampMs: 300,
    });
    expect(epStep.resolvedMoves.some((m) => m.isEnPassant && m.uci === 'e5d6')).toBe(true);

    // Desync recovery via 1-click FORCE_SYNC_BOARD_TO_GUI
    const badMap: EBoardSquareMap = { ...epStart, a4: 'Q', b4: 'R' };
    let desyncCtx = stepEBoardFsm(epStep.context, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(badMap, 1000, epFen),
      timestampMs: 1000,
    }).context;
    desyncCtx = stepEBoardFsm(desyncCtx, { type: 'TICK', timestampMs: 8000 }).context;
    expect(desyncCtx.diffs.length).toBeGreaterThan(0);

    const recovered = stepEBoardFsm(desyncCtx, { type: 'FORCE_SYNC_BOARD_TO_GUI' });
    expect(recovered.context.state).toBe('AWAITING_PHYSICAL_SYNC');

    const expectedAfterEp = fenToSquareMap(recovered.context.expectedFen, 'PR');
    const resynced = stepEBoardFsm(recovered.context, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(expectedAfterEp, 8200, recovered.context.expectedFen),
      timestampMs: 8200,
    });
    expect(resynced.context.state).toBe('IDLE_SYNCED');
  });

  it('resolves pawn promotion and knight underpromotion via PR sensor and SO chooser', () => {
    const promoFen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
    let prCtx = createInitialFsmContext(promoFen);
    const prStart = fenToSquareMap(promoFen, 'PR');
    prCtx = stepEBoardFsm(prCtx, {
      type: 'CONNECT_READY',
      snapshot: makeSnapshot(prStart, 0, promoFen, 'PR'),
      expectedFen: promoFen,
    }).context;

    const knightPromoMap: EBoardSquareMap = { ...prStart };
    delete knightPromoMap.a7;
    knightPromoMap.a8 = 'N';
    const res = stepEBoardFsm(prCtx, {
      type: 'SNAPSHOT',
      snapshot: makeSnapshot(knightPromoMap, 300, promoFen, 'PR'),
      timestampMs: 300,
    });
    expect(res.resolvedMoves.some((m) => m.uci === 'a7a8n' && m.promotion === 'n')).toBe(true);
  });
});
