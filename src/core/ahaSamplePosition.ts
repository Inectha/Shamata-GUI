/**
 * Curated 10-second "Aha!" example position (WP5).
 * A sharp, non-forced GM middlegame (move 18, >= 10 pieces, outside book/Syzygy)
 * with a pre-analyzed SHAMATA_JSON v2 snapshot showing vivid Best-vs-Human
 * divergence, high Sharpness, and readable Position Story BEFORE live engine warmup.
 * Never overwrites a CLI-opened .pgn.
 */
import type { ShamataStudioReport } from '../types/chess';

export const AHA_SAMPLE_ID = 'aha-gm-middlegame-v310';
export const AHA_SAMPLE_FEN =
  'r2q1rk1/1p2bppp/p1npbn2/4p3/4P3/1NN1B3/PPPQBPPP/2KR3R w - - 4 18';

export const AHA_SAMPLE_PGN = `[Event "Shamata 10-Second Showcase"]
[Site "Warm Studio"]
[Date "2026.12.29"]
[White "Model Game"]
[Black "Practical Defense"]
[Result "*"]
[ECO "B90"]
[Opening "Sicilian Najdorf — Sharp Middlegame"]
[SetUp "1"]
[FEN "${AHA_SAMPLE_FEN}"]

*`;

/**
 * Strict White-perspective pre-analyzed SHAMATA_JSON v2 report so ObjWDL vs
 * HumanWDL, Sharpness, Best vs. Human arrows, and Position Story appear instantaneously.
 */
export const AHA_SAMPLE_REPORT: ShamataStudioReport = {
  schema_version: 2,
  live: false,
  depth: 18,
  seldepth: 26,
  nodes: 4_820_000,
  nps: 2_640_000,
  time_ms: 1825,
  sharpness: 78,
  sharpness_label: 'Sharp',
  sharpness_tier: 'sharp',
  obj_wdl: [460, 410, 130],
  human_wdl: [380, 360, 260],
  engine_move: 'f2f4',
  human_move: 'c3d5',
  human_mode: false,
  style: 'balanced',
  eval_net: 'gen13-v2-58m',
  threat_move: 'd6d5',
  tension_cp: 135,
  piece_eval: [
    { sq: 'e3', color: 'w', piece: 'b', delta_cp: 472 },
    { sq: 'e6', color: 'b', piece: 'b', delta_cp: -464 },
    { sq: 'b3', color: 'w', piece: 'n', delta_cp: 255 },
    { sq: 'd1', color: 'w', piece: 'r', delta_cp: 531 },
  ],
  theme: 'attack',
  headline: 'Prophylactic precision beats the instinctive attack.',
  candidates: [
    {
      move: 'f2f4',
      depth: 18,
      obj_cp: 62,
      practical_cp: 34,
      risk: 64,
      risk_tier: 'risky',
      fragility: 64,
      volatility_cp: 95,
      depth_jump: 28,
      own_gap: 44,
      opp_gap: 112,
      tension_cp: 135,
      computer_move: true,
      trades_queen: false,
      theme: 'attack',
      pv: ['f2f4', 'e5f4', 'e3f4', 'b7b5', 'g2g4'],
      reason: 'Opens the f-file immediately while Black lacks counterplay.',
    },
    {
      move: 'c3d5',
      depth: 18,
      obj_cp: 18,
      practical_cp: 52,
      risk: 28,
      risk_tier: 'solid',
      fragility: 28,
      volatility_cp: 42,
      depth_jump: 6,
      own_gap: 12,
      opp_gap: 36,
      tension_cp: 55,
      computer_move: false,
      trades_queen: false,
      theme: 'simplification',
      pv: ['c3d5', 'f6d5', 'e4d5', 'e6f5'],
      reason: 'Looks natural and simplifies, but eases Black’s defensive task.',
    },
  ],
};
