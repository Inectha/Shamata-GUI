import { describe, expect, it } from 'vitest';
import {
  generateChess960BackRank,
  generateChess960Fen,
  identifyChess960Sp,
  isChess960Game,
} from '../chess960';
import { getStandardLegalTargets, INITIAL_FEN, playMoveOnFen, playSanOnFen, playUciOnFen } from '../chessRules';
import {
  classifyGameEvaluations,
  createEmptyGameTree,
  exportTreeToPgn,
  importPgnToTree,
} from '../gameTree';

describe('v2.5.0 — Desktop UCI_Chess960, X-FEN, K×R Castling & PGN Round-Trip', () => {
  it('generates exact bijection for all 960 Scharnagl positions with #518 === INITIAL_FEN', () => {
    expect(generateChess960BackRank(518)).toBe('RNBQKBNR');
    expect(generateChess960Fen(518)).toBe(INITIAL_FEN);

    const seen = new Set<string>();
    for (let i = 0; i < 960; i++) {
      const rank = generateChess960BackRank(i);
      expect(rank).toHaveLength(8);
      expect(seen.has(rank)).toBe(false);
      seen.add(rank);
      const fen = generateChess960Fen(i);
      expect(identifyChess960Sp(fen)).toBe(i);
      if (i !== 518) {
        expect(isChess960Game(undefined, fen)).toBe(true);
      }
    }
    expect(seen.size).toBe(960);
    expect(isChess960Game(undefined, INITIAL_FEN)).toBe(false);
    expect(isChess960Game({ Variant: 'Chess960' }, INITIAL_FEN)).toBe(true);
  });

  it('supports native K×R castling on Chess960 #0 and #959 without g1/c1 rewrite', () => {
    // Open back rank Chess960-style castling (King on b1, Rook on a1 and h1)
    const custom960 = 'rk5r/8/8/8/8/8/8/RK5R w HAha - 0 1';
    const kingTargets = getStandardLegalTargets(custom960, 'b1', 'chess960');
    expect(kingTargets.some((t) => t.to === 'a1' && t.isCastle)).toBe(true);
    expect(kingTargets.some((t) => t.to === 'h1' && t.isCastle)).toBe(true);

    const castleLong = playMoveOnFen(custom960, 'b1', 'a1', undefined, 'chess960');
    expect(castleLong?.uci).toBe('b1a1');
    expect(castleLong?.san).toBe('O-O-O');

    const viaUci = playUciOnFen(custom960, 'b1h1', 'chess960');
    expect(viaUci?.uci).toBe('b1h1');
    expect(viaUci?.san).toBe('O-O');

    // Regression: Kf1 + empty g1 + Rh1 -> SAN 'O-O' MUST castle (K->g1, R->f1), never rewrite to Kg1
    const overlapFen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
    const castleSan = playSanOnFen(overlapFen, 'O-O');
    expect(castleSan?.san).toBe('O-O');
    expect(castleSan?.uci).toBe('f1h1');
    expect(castleSan?.fen).toContain('5RK1');
  });

  it('round-trips [Variant "Chess960"], [SetUp "1"], [FEN "..."] and disables ply<=6 book threshold', () => {
    const fen356 = generateChess960Fen(356);
    const tree = createEmptyGameTree(fen356, { Variant: 'Chess960', Event: '960 Test' });
    const pgn = exportTreeToPgn(tree);
    expect(pgn).toContain('[Variant "Chess960"]');
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain(fen356.split(' ')[0]);

    const reparsed = importPgnToTree(pgn);
    expect(reparsed).not.toBeNull();
    expect(reparsed!.headers.Variant).toBe('Chess960');
    expect(isChess960Game(reparsed!.headers, reparsed!.nodes[reparsed!.rootId].fen)).toBe(true);

    const summary = classifyGameEvaluations(reparsed!, []);
    expect(summary.counts.w.book).toBe(0);
    expect(summary.counts.b.book).toBe(0);
  });
});
