import { describe, expect, it } from 'vitest';
import { computeHumanThinkTimeMs, detectThinkPhase } from '../humanThinkTime';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MIDDLE_FEN = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 4 9';
const ENDGAME_FEN = '8/5pk1/6p1/3p4/3P4/5K2/5PP1/8 w - - 0 42';
// Black king on g8; e7 queen covers rank 7 & f8; g6 king covers f7/g7/h7 -> only Kh8 is legal
const ONLY_MOVE_FEN = '6k1/4Q3/6K1/8/8/8/8/8 b - - 0 1';
// White played Bxf6; Black can cleanly recapture on f6 without being in check
const RECAPTURE_FEN = 'r1bq1rk1/pp2bppp/2n1pB2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 b - - 0 9';
// High-tension middlegame: c4xd5, d4xc5, c3xd5, c3xe4 (4+ captures available)
const TACTICAL_FEN = 'r2q1rk1/pp3ppp/2nbpn2/2pp4/2PPb3/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 4 8';

describe('humanThinkTime', () => {
  it('detects opening, middlegame, and endgame phases', () => {
    expect(detectThinkPhase(START_FEN, 0)).toBe('opening');
    expect(detectThinkPhase(MIDDLE_FEN, 18)).toBe('middlegame');
    expect(detectThinkPhase(ENDGAME_FEN, 84)).toBe('endgame');
  });

  it('returns 0 extra delay when disabled', () => {
    const res = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 60000,
      elapsedMs: 120,
      enabled: false,
      rng: () => 0.5,
    });
    expect(res.extraDelayMs).toBe(0);
    expect(res.targetThinkMs).toBe(120);
    expect(res.tier).toBe('reflex');
  });

  it('subtracts actual engine elapsedMs from target think time', () => {
    const fastSearch = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 300000,
      elapsedMs: 50,
      rng: () => 0.5,
    });
    expect(fastSearch.phase).toBe('middlegame');
    expect(fastSearch.targetThinkMs).toBeGreaterThan(1000);
    expect(fastSearch.extraDelayMs).toBe(fastSearch.targetThinkMs - 50);

    const slowSearch = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 300000,
      elapsedMs: fastSearch.targetThinkMs + 500,
      rng: () => 0.5,
    });
    expect(slowSearch.extraDelayMs).toBe(0);
  });

  it('protects against flagging in time trouble (< 15s, < 5s, <= 2s)', () => {
    const under2s = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 30,
      enginePace: 'deep',
      engineRemainingMs: 1900,
      elapsedMs: 100,
      rng: () => 0.9,
    });
    expect(under2s.inTimeTrouble).toBe(true);
    expect(under2s.extraDelayMs).toBe(0);

    const under5s = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 30,
      enginePace: 'deep',
      engineRemainingMs: 4200,
      elapsedMs: 50,
      rng: () => 0.9,
    });
    expect(under5s.inTimeTrouble).toBe(true);
    expect(under5s.targetThinkMs).toBeLessThanOrEqual(450);

    const under15s = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 30,
      enginePace: 'deep',
      engineRemainingMs: 10000,
      elapsedMs: 100,
      rng: () => 0.9,
    });
    expect(under15s.inTimeTrouble).toBe(true);
    expect(under15s.targetThinkMs).toBeLessThanOrEqual(1200);
  });

  it('ramps think time smoothly from opening to middlegame', () => {
    const ply1 = computeHumanThinkTimeMs({
      fen: START_FEN,
      plyCount: 1,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    const ply6 = computeHumanThinkTimeMs({
      fen: START_FEN,
      plyCount: 6,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    const ply12 = computeHumanThinkTimeMs({
      fen: START_FEN,
      plyCount: 12,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    const ply18 = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    expect(ply1.targetThinkMs).toBeLessThan(ply6.targetThinkMs);
    expect(ply6.targetThinkMs).toBeLessThan(ply12.targetThinkMs);
    expect(ply12.targetThinkMs).toBeLessThan(ply18.targetThinkMs);
  });

  it('respects enginePace ordering (fast < normal < deep) with and without clock', () => {
    for (const rem of [null, 600000]) {
      const fast = computeHumanThinkTimeMs({
        fen: MIDDLE_FEN,
        plyCount: 20,
        enginePace: 'fast',
        engineRemainingMs: rem,
        incrementMs: rem !== null ? 5000 : 0,
        elapsedMs: 0,
        rng: () => 0.5,
      });
      const normal = computeHumanThinkTimeMs({
        fen: MIDDLE_FEN,
        plyCount: 20,
        enginePace: 'normal',
        engineRemainingMs: rem,
        incrementMs: rem !== null ? 5000 : 0,
        elapsedMs: 0,
        rng: () => 0.5,
      });
      const deep = computeHumanThinkTimeMs({
        fen: MIDDLE_FEN,
        plyCount: 20,
        enginePace: 'deep',
        engineRemainingMs: rem,
        incrementMs: rem !== null ? 5000 : 0,
        elapsedMs: 0,
        rng: () => 0.5,
      });
      expect(fast.targetThinkMs).toBeLessThan(normal.targetThinkMs);
      expect(normal.targetThinkMs).toBeLessThan(deep.targetThinkMs);
    }
  });

  it('scales realistically for 10+5 Rapid with deep thinks and faster 3+2 Blitz', () => {
    const rapidRoutine = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    const rapidDeep = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      rng: () => 0.95,
    });
    expect(rapidRoutine.tier).toBe('routine');
    expect(rapidRoutine.targetThinkMs).toBeGreaterThanOrEqual(3000);
    expect(rapidDeep.tier).toBe('deep');
    expect(rapidDeep.targetThinkMs).toBeGreaterThan(10000);

    const blitzRoutine = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 180000,
      incrementMs: 2000,
      elapsedMs: 0,
      rng: () => 0.5,
    });
    const blitzDeep = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 180000,
      incrementMs: 2000,
      elapsedMs: 0,
      rng: () => 0.95,
    });
    expect(blitzRoutine.targetThinkMs).toBeLessThan(rapidRoutine.targetThinkMs);
    expect(blitzDeep.targetThinkMs).toBeLessThan(rapidDeep.targetThinkMs);
  });

  it('plays forced only-moves as quick reflexes even on a 10+5 clock', () => {
    const res = computeHumanThinkTimeMs({
      fen: ONLY_MOVE_FEN,
      plyCount: 60,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 20,
      rng: () => 0.98,
    });
    expect(res.tier).toBe('reflex');
    expect(res.targetThinkMs).toBeLessThanOrEqual(650);
  });

  it('plays pure recaptures as quick reflexes even on a 10+5 clock', () => {
    const res = computeHumanThinkTimeMs({
      fen: RECAPTURE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 25,
      lastMoveSan: 'Bxf6',
      lastMoveUci: 'c1f6',
      chosenMoveUci: 'd8f6',
      rng: () => 0.98,
    });
    expect(res.tier).toBe('reflex');
    expect(res.targetThinkMs).toBeLessThanOrEqual(1900);
  });

  it('thinks longer in high-tension tactical positions than quiet ones', () => {
    const quiet = computeHumanThinkTimeMs({
      fen: MIDDLE_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      chosenMoveUci: 'f1e1',
      rng: () => 0.5,
    });
    const tactical = computeHumanThinkTimeMs({
      fen: TACTICAL_FEN,
      plyCount: 18,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 0,
      chosenMoveUci: 'c3e4',
      rng: () => 0.5,
    });
    expect(tactical.targetThinkMs).toBeGreaterThan(quiet.targetThinkMs);
  });

  it('adds natural delay when engine finishes instantly (~25ms) at low Elo unless nativeHumanPacing is explicitly asserted', () => {
    const withSafetyNet = computeHumanThinkTimeMs({
      fen: START_FEN,
      plyCount: 2,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 25,
      enabled: true,
      nativeHumanPacing: false,
      rng: () => 0.5,
    });
    expect(withSafetyNet.phase).toBe('opening');
    expect(withSafetyNet.targetThinkMs).toBeGreaterThanOrEqual(650);
    expect(withSafetyNet.extraDelayMs).toBeGreaterThanOrEqual(625);

    const suppressedByNativeFlag = computeHumanThinkTimeMs({
      fen: START_FEN,
      plyCount: 2,
      enginePace: 'normal',
      engineRemainingMs: 600000,
      incrementMs: 5000,
      elapsedMs: 25,
      enabled: true,
      nativeHumanPacing: true,
      rng: () => 0.5,
    });
    expect(suppressedByNativeFlag.extraDelayMs).toBe(0);
  });
});
