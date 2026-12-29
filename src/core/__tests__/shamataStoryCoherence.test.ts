import { describe, expect, it } from 'vitest';
import { createNullMoveFen, getPositionFromFen, playUciOnFen } from '../chessRules';
import { formatCanonicalNps } from '../evalFormat';
import { computeEngineDisagreement, computePositionSharpness } from '../gmMetrics';
import {
  buildPositionFactBundle,
  classifyShamataArchetype,
  computeStructuralDeltas,
  detectTacticalMotifs,
} from '../motifTagger';
import { normalizePieceEvalSurplus } from '../pieceImpact';
import { analyzePositionTelemetry } from '../positionTelemetry';
import { buildShamataMoveStory } from '../shamataStory';
import type { EngineLiveState, PvLine, ShamataStudioReport } from '../../types/chess';

const BASE_REPORT: ShamataStudioReport = {
  schema_version: 2,
  depth: 18,
  sharpness: 44,
  sharpness_label: 'Balanced',
  sharpness_tier: 'balanced',
  obj_wdl: [200, 380, 420],
  human_wdl: [280, 260, 460],
  engine_move: 'c3c8',
  human_move: 'b1b4',
  candidates: [],
};

describe('Shamata Studio Semantic Coherence & Invariants Gate (INV-01..INV-14)', () => {
  it('INV-01: suppresses threatNote when in check or threat_move is illegal, and skips stale candidates', () => {
    const inCheckFen = 'r2R2k1/pp3ppp/2p2n2/4p3/4P3/2P2N2/PP3PPP/4R1K1 b - - 0 18';
    const report: ShamataStudioReport = {
      ...BASE_REPORT,
      engine_move: 'a8d8',
      human_move: 'a8d8',
      threat_move: 'd8a8',
      candidates: [
        {
          move: 'a8d8',
          obj_cp: 0,
          practical_cp: 0,
          risk: 10,
          depth_jump: 0,
          opp_gap: 0,
          computer_move: false,
          pv: ['a8d8', 'a4a5'],
        },
        {
          // Illegal stale move must be dropped cleanly
          move: 'e2e4',
          obj_cp: 0,
          practical_cp: 0,
          risk: 10,
          depth_jump: 0,
          opp_gap: 0,
          computer_move: false,
        },
      ],
    };
    const storyEn = buildShamataMoveStory(report, inCheckFen, 'en');
    expect(storyEn.threatNote).toBeNull();
    expect(storyEn.candidateStories.map((c) => c.moveUci)).toEqual(['a8d8']);
    expect(storyEn.candidateStories[0].summary).not.toMatch(/\ba8d8\b/);
  });

  it('INV-02: announces immediate checkmate (#) instead of "forcing a concession" or "Low risk"', () => {
    const mateFen = 'r4rk1/ppq2ppp/2n5/3pP3/8/2PQ4/PPB2PPP/R4RK1 w - - 0 18';
    const report: ShamataStudioReport = {
      ...BASE_REPORT,
      engine_move: 'd3h7',
      human_move: 'd3h7',
      candidates: [
        {
          move: 'd3h7',
          obj_cp: 29999,
          practical_cp: 29999,
          risk: 0,
          depth_jump: 0,
          opp_gap: 600,
          computer_move: false,
          pv: ['d3h7'],
        },
      ],
    };
    const en = buildShamataMoveStory(report, mateFen, 'en');
    const nl = buildShamataMoveStory(report, mateFen, 'nl');
    expect(en.candidateStories[0].summary).toMatch(/checkmate/i);
    expect(en.candidateStories[0].summary).not.toMatch(/concession|Low risk/i);
    expect(nl.candidateStories[0].summary).toMatch(/schaakmat/i);
    expect(nl.candidateStories[0].summary).not.toMatch(/concessies|Laag risico/i);
  });

  it('INV-03: never labels mid-exchange recaptures as "wins a rook/queen/piece/pawn"', () => {
    const cases: Array<{ fen: string; uci: string; pv: string[] }> = [
      {
        fen: '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25',
        uci: 'd8c8',
        pv: ['d8c8', 'd3d4', 'b5b4', 'e4c5'],
      },
      {
        fen: 'r2R2k1/pp3ppp/2p2n2/4p3/4P3/2P2N2/PP3PPP/4R1K1 b - - 0 18',
        uci: 'a8d8',
        pv: ['a8d8', 'a2a4', 'h7h6'],
      },
      {
        fen: 'r3r1k1/pp3ppp/2n5/3q4/8/5N2/PP3PPP/3RR1K1 w - - 0 18',
        uci: 'd1d5',
        pv: ['d1d5', 'e8e1', 'f3e1'],
      },
      {
        fen: 'r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4',
        uci: 'd7c6',
        pv: ['d7c6', 'e1g1', 'f8d6'],
      },
    ];

    for (const c of cases) {
      const report: ShamataStudioReport = {
        ...BASE_REPORT,
        engine_move: c.uci,
        human_move: c.uci,
        candidates: [
          {
            move: c.uci,
            obj_cp: 40,
            practical_cp: 40,
            risk: 10,
            depth_jump: 0,
            opp_gap: 20,
            computer_move: false,
            pv: c.pv,
          },
        ],
      };
      const en = buildShamataMoveStory(report, c.fen, 'en');
      const nl = buildShamataMoveStory(report, c.fen, 'nl');
      expect(en.candidateStories[0].summary, c.uci).not.toMatch(/wins (a|the) /i);
      expect(nl.candidateStories[0].summary, c.uci).not.toMatch(/verovert op termijn/i);
    }
  });

  it('INV-04: never praises blunder PV #2/#3 candidates, never gives them winning motifs or pollutes tension', () => {
    const fen = '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25';
    const report: ShamataStudioReport = {
      ...BASE_REPORT,
      sharpness: 54,
      sharpness_tier: 'sharp',
      engine_move: 'd8c8',
      human_move: 'd8c8',
      candidates: [
        {
          move: 'd8c8',
          obj_cp: 92,
          practical_cp: 83,
          risk: 9,
          risk_tier: 'solid',
          tension_cp: 20,
          depth_jump: 0,
          opp_gap: 25,
          computer_move: false,
          pv: ['d8c8', 'd3d4', 'b5b4'],
        },
        {
          move: 'a5c6',
          obj_cp: -1117,
          practical_cp: -1243,
          risk: 55,
          risk_tier: 'risky',
          tension_cp: 500,
          depth_jump: 60,
          opp_gap: 457,
          computer_move: true,
          reason: 'Forces opponent onto only-move',
          pv: ['a5c6', 'c8d8', 'c6d8'],
        },
      ],
    };
    const en = buildShamataMoveStory(report, fen, 'en');
    const nl = buildShamataMoveStory(report, fen, 'nl');
    const blunderEn = en.candidateStories[1];
    const blunderNl = nl.candidateStories[1];
    expect(blunderEn.summary).toMatch(/inferior/i);
    expect(blunderEn.summary).not.toMatch(/only-move|typical engine resource|Low risk|favorable terms|tightrope/i);
    expect(blunderEn.motifTags).toBeUndefined();
    expect(blunderNl.summary).toMatch(/duidelijk minder/i);
    expect(blunderNl.summary).not.toMatch(/typische computerzet|Laag risico/i);
    // Blunder tension_cp=500 must NOT leak into positionSignals
    expect((en.positionSignals ?? []).join(' ')).not.toMatch(/High position tension/i);
  });

  it('INV-05 & INV-06: handles balanced tier without calm contradiction and respects WDL drawDiff >= 8', () => {
    const fen = 'r2q1rk1/pp1nbppp/2p1pn2/3p2B1/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 2 9';
    const report: ShamataStudioReport = {
      ...BASE_REPORT,
      sharpness: 38,
      sharpness_tier: 'balanced',
      theme: 'tactical',
      tension_cp: 120,
      obj_wdl: [150, 700, 150],
      human_wdl: [220, 560, 220], // drawDiff = -14% while winDiff=+7, lossDiff=+7
      engine_move: 'c4d5',
      human_move: 'f1d3',
      candidates: [
        { move: 'c4d5', obj_cp: 20, practical_cp: 18, risk: 30, risk_tier: 'manageable', depth_jump: 0, opp_gap: 10, computer_move: false },
        { move: 'f1d3', obj_cp: 15, practical_cp: 20, risk: 10, risk_tier: 'solid', depth_jump: 0, opp_gap: 10, computer_move: false },
      ],
    };
    const en = buildShamataMoveStory(report, fen, 'en');
    const nl = buildShamataMoveStory(report, fen, 'nl');
    expect(en.headline).not.toMatch(/without immediate tactical danger/i);
    expect(nl.headline).not.toMatch(/zonder onmiddellijke tactische dreigingen/i);
    expect(en.practicalSummary).not.toMatch(/closely align/i);
    expect(en.practicalSummary).toContain('White');
    expect(nl.practicalSummary).not.toMatch(/vrijwel gelijk op/i);
    expect(nl.practicalSummary).toContain('Wit');
    // Risk tier 'manageable' must NOT downgrade to 'Low risk' even when risk=30 (prose stays free of raw /100)
    expect(en.candidateStories[0].summary).toMatch(/Manageable risk\./i);
    expect(en.candidateStories[0].riskScore).toBe(30);
    expect(en.choiceSummary).toMatch(/\+20 higher risk: 30 vs\. 10\/100/);
  });

  it('INV-07, INV-08, INV-11 & INV-13: promotions, en passant, queen-trade dedup, lone queen, bishop pair, Black ... prefix', () => {
    // Quiet/check promotion
    const promoFen = '1k6/p3P3/5K2/8/8/8/P7/7r w - - 0 50';
    const promoStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'e7e8q',
        human_move: 'e7e8q',
        candidates: [{ move: 'e7e8q', obj_cp: 900, practical_cp: 900, risk: 10, depth_jump: 0, opp_gap: 0, computer_move: false }],
      },
      promoFen,
      'en'
    );
    expect(promoStory.candidateStories[0].summary).toMatch(/promotes on e8 to a queen/i);

    // En passant
    const epFen = 'r1b1kbnr/1pq2ppp/p1n1p3/3pP3/3N4/2N1B3/PPP2PPP/R2QKB1R w KQkq d6 0 8';
    const epStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'e5d6',
        human_move: 'e5d6',
        candidates: [{ move: 'e5d6', obj_cp: 40, practical_cp: 40, risk: 10, depth_jump: 0, opp_gap: 0, computer_move: false }],
      },
      epFen,
      'en'
    );
    expect(epStory.candidateStories[0].summary).toMatch(/en passant/i);
    expect(epStory.candidateStories[0].summary).not.toMatch(/captures material/i);

    // Lone queen must NOT say "queen trade"
    const loneQFen = 'r4rk1/pp3ppp/2b5/8/Q7/8/PP3PPP/3R2K1 w - - 0 24';
    const loneQStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'a4c6',
        human_move: 'a4c6',
        candidates: [
          {
            move: 'a4c6',
            obj_cp: -400,
            practical_cp: -400,
            risk: 50,
            depth_jump: 0,
            opp_gap: 0,
            trades_queen: true,
            computer_move: false,
            pv: ['a4c6', 'b7c6'],
          },
        ],
      },
      loneQFen,
      'en'
    );
    expect(loneQStory.candidateStories[0].summary).not.toMatch(/queen trade|trades queens/i);

    // Early queen trade in EN must NOT duplicate queen-trade text
    const berlinFen = 'r1bqkb1r/ppp2ppp/2p5/4Pn2/8/5N2/PPP2PPP/RNBQ1RK1 w kq - 1 8';
    const berlinStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'd1d8',
        human_move: 'd1d8',
        candidates: [
          {
            move: 'd1d8',
            obj_cp: 15,
            practical_cp: 15,
            risk: 10,
            depth_jump: 0,
            opp_gap: 0,
            trades_queen: true,
            computer_move: false,
            pv: ['d1d8', 'e8d8', 'f1d1'],
          },
        ],
      },
      berlinFen,
      'en'
    );
    const qMatches = berlinStory.candidateStories[0].summary.match(/queen/gi) ?? [];
    expect(qMatches.length).toBe(1);

    // Securing bishop pair
    const bpFen = 'r2q1rk1/pp2bppp/2npb3/6N1/3P4/3B4/PPP2PPP/R1BQ1RK1 w - - 0 11';
    const bpStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'g5e6',
        human_move: 'g5e6',
        candidates: [
          {
            move: 'g5e6',
            obj_cp: 50,
            practical_cp: 50,
            risk: 10,
            depth_jump: 0,
            opp_gap: 0,
            computer_move: false,
            pv: ['g5e6', 'f7e6', 'c2c3'],
          },
        ],
      },
      bpFen,
      'en'
    );
    expect(bpStory.candidateStories[0].summary).toMatch(/secures the bishop pair/i);

    // Black PV hint must include '...'
    const blackFen = 'rnbqk2r/ppp1bppp/4pn2/3p4/2PP1B2/2N2N2/PP2PPPP/R2QKB1R b KQkq - 3 5';
    const blackStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        engine_move: 'e8g8',
        human_move: 'e8g8',
        candidates: [
          {
            move: 'e8g8',
            obj_cp: 10,
            practical_cp: 10,
            risk: 10,
            depth_jump: 0,
            opp_gap: 0,
            computer_move: false,
            pv: ['e8g8', 'e2e3', 'c7c5'],
          },
        ],
      },
      blackFen,
      'en'
    );
    expect(blackStory.candidateStories[0].summary).toContain('(e.g. ...O-O e3 c5)');

    // Synthetic PV1 unshift must flip White-POV scoreCp to Black-POV
    const blackPvLines: PvLine[] = [
      {
        multipv: 1,
        depth: 20,
        scoreCp: -350, // White POV: Black is +3.50 better!
        scoreMate: null,
        nodes: 1000,
        nps: 1000,
        timeMs: 10,
        uciMoves: ['c7c5', 'e2e3'],
      },
    ];
    const synthStory = buildShamataMoveStory(
      {
        ...BASE_REPORT,
        depth: 18,
        engine_move: 'e8g8',
        human_move: 'e8g8',
        candidates: [
          { move: 'e8g8', obj_cp: 310, practical_cp: 310, risk: 10, depth_jump: 0, opp_gap: 0, computer_move: false },
        ],
      },
      blackFen,
      'en',
      blackPvLines,
      blackPvLines
    );
    // c7c5 (+350 mover POV) must NOT be treated as a blunder behind e8g8 (+310)!
    expect(synthStory.candidateStories[0].moveUci).toBe('c7c5');
    expect(synthStory.candidateStories[0].summary).not.toMatch(/inferior/i);
  });

  it('INV-09: prophylaxis check ignores checks and illegal threat moves', () => {
    const traxlerFen = 'r1bqk2r/pppp1Npp/2n2n2/2b1p3/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5';
    const report: ShamataStudioReport = {
      ...BASE_REPORT,
      engine_move: 'c5f2',
      human_move: 'c5f2',
      threat_move: 'f7h8',
      candidates: [
        { move: 'c5f2', obj_cp: 0, practical_cp: 50, risk: 40, depth_jump: 0, opp_gap: 0, computer_move: false, pv: ['c5f2', 'e1f2'] },
      ],
    };
    const story = buildShamataMoveStory(report, traxlerFen, 'en');
    expect(story.candidateStories[0].summary).not.toMatch(/prevents the opponent/i);
  });

  it('INV-10: eliminates false-positive motifs (deflection on recapture/blunder, attraction on Qxd5, fork on N vs defended B, broken pin, trapped piece)', () => {
    // 25... Bd7?? Rxd8+ Qxd8 is a blunder, NOT deflection
    expect(
      detectTacticalMotifs('1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25', [
        'e6d7',
        'c8d8',
        'b6d8',
      ]).some((m) => m.id === 'deflection')
    ).toBe(false);

    // Routine queen trade Qxd5 Qxd5 Nc3 is NOT attraction
    expect(
      detectTacticalMotifs('r3k2r/ppp2ppp/2n2n2/3q4/8/3Q1N2/PPP2PPP/R1B1K2R w KQkq - 0 10', [
        'd3d5',
        'f6d5',
      ]).some((m) => m.id === 'attraction')
    ).toBe(false);

    // Knight attacking Queen + defended Bishop is NOT a fork on equal trade
    const knightTradeFen = '4k3/4b3/5q2/8/5N2/8/8/4K2R w - - 0 1';
    expect(
      detectTacticalMotifs(knightTradeFen, ['f4d5', 'f6e6', 'd5e7']).some((m) => m.id === 'fork')
    ).toBe(false);

    // Broken pin after Be7 must NOT fire pin
    const brokenPinFen = 'r2q1rk1/pp1nbppp/2p1pn2/3p2B1/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 2 9';
    expect(
      detectTacticalMotifs(brokenPinFen, ['c4d5', 'e6d5']).some((m) => m.id === 'pin')
    ).toBe(false);

    // classifyShamataArchetype must NOT return only_lifeline on a blunder trailing PV1
    expect(
      classifyShamataArchetype({
        moveUci: 'a2a3',
        sharpness: 75,
        positionWinPct: 50,
        pv1WinPct: 52,
        pv2WinPct: 20,
        moveWinPct: 20,
        candidate: { own_gap: 200, risk: 60 },
        motifsCount: 0,
      })
    ).not.toBe('only_lifeline');

    // Structural delta check: g2-g3 does NOT create e1-h4 weakness; d3 after e4 DOES block f1
    const afterE4 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    expect(computeStructuralDeltas(afterE4, 'g2g3').weakDiagonalCreated).toBeUndefined();
    expect(computeStructuralDeltas(afterE4, 'd2d3').blockedNaturalDev).toBe('f1');
    const fact = buildPositionFactBundle({
      beforeFen: afterE4,
      moveUci: 'g2g3',
      beforeCpWhite: 20,
      afterCpWhite: 10,
      studioReport: {
        ...BASE_REPORT,
        engine_move: 'g1f3',
        human_move: 'g1f3',
        candidates: [{ move: 'g1f3', obj_cp: 20, practical_cp: 20, risk: 10, depth_jump: 0, opp_gap: 0, computer_move: false }],
      },
    });
    expect(fact.archetype).not.toBe('only_lifeline');
  });

  it('INV-12 & INV-14: fixes pieceImpact sign/occupancy/saturation, telemetry SEE/doubled-passed/bishop-pair, and gmMetrics', () => {
    // Negative owner delta must become liability, NEVER MVP
    const posFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const badges = normalizePieceEvalSurplus(
      posFen,
      [
        { sq: 'f3', color: 'w', piece: 'n', delta_cp: -180 },
        { sq: 'a1', color: 'w', piece: 'q', delta_cp: 1200 }, // wrong piece -> stale, must be ignored
      ],
      30,
      null
    );
    expect(badges.some((b) => b.sq === 'f3' && b.kind === 'mvp')).toBe(false);
    expect(badges.some((b) => b.sq === 'f3' && b.kind === 'liability')).toBe(true);
    expect(badges.some((b) => b.sq === 'a1')).toBe(false);

    // Saturated eval >= 1000 suppresses badges
    expect(
      normalizePieceEvalSurplus(posFen, [{ sq: 'f3', color: 'w', piece: 'n', delta_cp: 480 }], 1200, null)
    ).toEqual([]);

    // Telemetry SEE: Qa4 attacked by b5 is hanging; e4 defended by d3 vs Qc6+Nf6 is NOT hanging
    const tel = analyzePositionTelemetry('r1b2rk1/p4ppp/2qp1n2/1p6/Q3P3/1B1P4/PPP2PPP/RNB2RK1 b - - 0 11', 'en')!;
    expect(tel.squares['a4'].isHanging).toBe(true);
    expect(tel.squares['e4'].isHanging).toBe(false);

    // Doubled pawns: only front pawn e5 is passed, not trailing e4
    const doubled = analyzePositionTelemetry('8/6pp/4k3/p3P3/P2KP3/8/6PP/8 w - - 0 38', 'en')!;
    expect(doubled.pawns.whitePassed).toContain('e5');
    expect(doubled.pawns.whitePassed).not.toContain('e4');

    // Same-colored bishops are NOT a bishop pair
    const sameColorB = analyzePositionTelemetry('4k3/8/8/8/8/8/1B1B4/4K3 w - - 0 1', 'en')!;
    expect(sameColorB.bishopPair.white).toBe(false);

    // Forced mate isOnlyMove === true
    const sharp = computePositionSharpness(
      [
        { multipv: 1, depth: 20, scoreCp: null, scoreMate: 3, nodes: 1, nps: 1, timeMs: 1, uciMoves: ['f7h6'] },
        { multipv: 2, depth: 20, scoreCp: -500, scoreMate: null, nodes: 1, nps: 1, timeMs: 1, uciMoves: ['a1d1'] },
      ],
      'en'
    );
    expect(sharp.isOnlyMove).toBe(true);

    // Engine disagreement: zero double article "a ... a"
    const s1: EngineLiveState = {
      engineId: 'e1',
      name: 'Shamata',
      color: '#C99A5B',
      status: 'analyzing',
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
      depth: 18,
      nodes: 1000,
      nps: 1000,
      lines: [
        { multipv: 1, depth: 18, scoreCp: 40, scoreMate: null, nodes: 1, nps: 1, timeMs: 1, uciMoves: ['f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'] },
      ],
    };
    const s2: EngineLiveState = {
      ...s1,
      engineId: 'e2',
      name: 'Stockfish',
      lines: [
        { multipv: 1, depth: 18, scoreCp: -20, scoreMate: null, nodes: 1, nps: 1, timeMs: 1, uciMoves: ['d2d4', 'e5d4', 'f3d4', 'g8f6', 'd4c6', 'b7c6'] },
      ],
    };
    const dis = computeEngineDisagreement([s1, s2], 'en', s1.fen);
    expect(dis.reasoning ?? '').not.toMatch(/\ba\s+sharper\s+a\b/i);
    expect((dis.bullets ?? []).join(' ')).not.toMatch(/\ba\s+sharper\s+a\b/i);

    // Canonical NPS formatting
    expect(formatCanonicalNps(0)).toBe('0 N/s');
    expect(formatCanonicalNps(450_000)).toBe('450 kN/s');
    expect(formatCanonicalNps(5_660_000)).toBe('5.66 MN/s');

    // Verify sanity of null-move helper on non-check position
    const nf = createNullMoveFen(posFen);
    expect(nf && getPositionFromFen(nf) !== null).toBe(true);
    expect(nf && playUciOnFen(nf, 'c5f2') !== null).toBe(true);
  });

  it('lost-position prose: reports drops under heavy pressure, suppresses awkward-for-opponent, and deduplicates tightrope/little-margin', () => {
    const fen = '6k1/8/8/4q3/8/8/4P3/3R2K1 w - - 0 1';
    const rep: ShamataStudioReport = {
      ...BASE_REPORT,
      sharpness: 63,
      sharpness_label: 'Sharp',
      sharpness_tier: 'sharp',
      obj_wdl: [3, 54, 943],
      human_wdl: [15, 44, 941],
      engine_move: 'e2e3',
      human_move: 'e2e3',
      candidates: [
        {
          move: 'e2e3',
          obj_cp: -846,
          practical_cp: -846,
          risk: 74,
          risk_tier: 'tightrope',
          trades_queen: false,
          depth_jump: 0,
          opp_gap: 120,
          fragility: 75,
          computer_move: false,
          reason: 'tightrope',
          pv: ['e2e3', 'e5e3'],
        },
      ],
    };

    const sEn = buildShamataMoveStory(rep, fen, 'en');
    const sNl = buildShamataMoveStory(rep, fen, 'nl');
    const enSum = sEn.candidateStories[0].summary;
    const nlSum = sNl.candidateStories[0].summary;

    expect(enSum).toMatch(/drops a pawn under heavy pressure/i);
    expect(enSum).not.toMatch(/sacrifices .* for dynamic compensation/i);
    expect(enSum).not.toMatch(/poses awkward practical decisions/i);
    expect(enSum).toMatch(/tightrope/i);
    expect(enSum).not.toMatch(/little margin for error/i);

    expect(nlSum).toMatch(/verliest een pion onder zware druk/i);
    expect(nlSum).not.toMatch(/offert .* voor dynamische compensatie/i);
    expect(nlSum).not.toMatch(/lastige praktische keuzes/i);
    expect(nlSum).not.toMatch(/zonder foutmarge/i);
  });
});
