import { describe, expect, it } from 'vitest';
import {
  formatHumanEqualityWarning,
  formatMotifIndefiniteClause,
  formatOnlyMoveGapNote,
  getMotifGrammar,
} from '../motifGrammar';
import { computeHumanThinkTimeMs } from '../humanThinkTime';

describe('motifGrammar (shared dual-pipeline GM commentary)', () => {
  it('returns proper NL/EN inflected phrases without article bugs', () => {
    expect(getMotifGrammar('capturingDefender', 'nl').indefinite).toBe(
      'het uitschakelen van de verdediger'
    );
    expect(getMotifGrammar('attraction', 'en').indefinite).toBe('an attraction sacrifice');
    expect(getMotifGrammar('zugzwang', 'nl').indefinite).toBe('zetdwang');
    expect(formatMotifIndefiniteClause('fork', 'nl')).toBe('een vork');
    expect(formatMotifIndefiniteClause('fork', 'en')).toBe('a fork');
  });

  it('formats Only-Move / Cliff-Edge notes only for steep #1 vs #2 gaps', () => {
    expect(formatOnlyMoveGapNote('Kd2', 90, true)).toBeNull();
    expect(formatOnlyMoveGapNote('Kd2', 210, true)).toContain('Kd2');
    expect(formatOnlyMoveGapNote('Kd2', 210, false)).toContain('Narrow escape');
  });

  it('formats Engine-equality != Human-equality warning for sharp 0.00 positions', () => {
    expect(formatHumanEqualityWarning(15, 30, 20, true)).toBeNull();
    expect(formatHumanEqualityWarning(15, 72, 60, true)).toContain('Objectief gelijk');
    expect(formatHumanEqualityWarning(-10, 65, 58, false)).toContain('Objectively equal');
  });
});

describe('humanThinkTime classical scaling', () => {
  it('allows longer critical-moment thinks in 90+30 classical games than old 22-30s cap', () => {
    const res = computeHumanThinkTimeMs({
      fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7',
      plyCount: 16,
      enginePace: 'clock',
      engineRemainingMs: 75 * 60 * 1000,
      incrementMs: 30_000,
      elapsedMs: 0,
      enabled: true,
      rng: () => 0.96,
    });
    expect(res.tier).toBe('deep');
    expect(res.targetThinkMs).toBeGreaterThan(30_000);
    expect(res.targetThinkMs).toBeLessThanOrEqual(75_000);
  });
});
