import { describe, expect, it } from 'vitest';
import { getBoardPieces } from '../chessRules';
import { AHA_SAMPLE_FEN, AHA_SAMPLE_PGN, AHA_SAMPLE_REPORT } from '../ahaSamplePosition';

describe('WP5 — 10-Second Aha! Sample Position Contract', () => {
  it('provides a sharp, non-forced middlegame (move >= 12, >= 10 pieces) with distinct Best vs Human moves', () => {
    const pieces = getBoardPieces(AHA_SAMPLE_FEN);
    expect(pieces.length).toBeGreaterThanOrEqual(10);
    const moveNum = Number(AHA_SAMPLE_FEN.split(' ')[5]);
    expect(moveNum).toBeGreaterThanOrEqual(12);
    expect(AHA_SAMPLE_PGN).toContain(`[FEN "${AHA_SAMPLE_FEN}"]`);
    expect(AHA_SAMPLE_REPORT.engine_move).not.toBe(AHA_SAMPLE_REPORT.human_move);
    expect(AHA_SAMPLE_REPORT.obj_wdl[0] + AHA_SAMPLE_REPORT.obj_wdl[1] + AHA_SAMPLE_REPORT.obj_wdl[2]).toBe(1000);
    expect(AHA_SAMPLE_REPORT.human_wdl[0] + AHA_SAMPLE_REPORT.human_wdl[1] + AHA_SAMPLE_REPORT.human_wdl[2]).toBe(1000);
    expect(AHA_SAMPLE_REPORT.sharpness).toBeGreaterThanOrEqual(60);
    expect(AHA_SAMPLE_REPORT.candidates.length).toBeGreaterThanOrEqual(2);
    expect(AHA_SAMPLE_REPORT.candidates[0].obj_cp).toBeGreaterThan(AHA_SAMPLE_REPORT.candidates[1].obj_cp);
    expect(AHA_SAMPLE_REPORT.candidates[1].practical_cp).toBeGreaterThan(AHA_SAMPLE_REPORT.candidates[0].practical_cp);
  });
});
