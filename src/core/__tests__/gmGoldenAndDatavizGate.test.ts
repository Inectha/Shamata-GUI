import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatCanonicalEval, formatCanonicalWdl } from '../evalFormat';
import { createEmptyGameTree, exportTreeToPgn, importPgnToTree } from '../gameTree';
import { normalizePieceEvalSurplus } from '../pieceImpact';
import { buildShamataMoveStory } from '../shamataStory';
import { parseLichessTablebaseResponse } from '../tablebase';
import { playMoveOnFen } from '../chessRules';
import type { ShamataStudioReport } from '../../types/chess';

const ROOT_SRC = path.resolve(__dirname, '..', '..');

describe('GM Golden Position Suite (12) & Dataviz Edge-Case Gate (v2.4.0)', () => {
  it('1-3: validates opening ply guard, legal en-passant, and knight underpromotion a7a8n', () => {
    const ep = playMoveOnFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5', 'd6');
    expect(ep?.uci).toBe('e5d6');

    const underPromo = playMoveOnFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7', 'a8', 'knight');
    expect(underPromo?.uci).toBe('a7a8n');

    const baseTree = createEmptyGameTree();
    expect(baseTree.nodes[baseTree.rootId].ply).toBe(0);
  });

  it('4-6: enforces Syzygy 50-move cursed win/blessed loss and heuristic fallback softening', () => {
    const tbWin = parseLichessTablebaseResponse('7k/8/8/8/8/8/R7/K7 w - - 64 50', {
      category: 'win',
      dtz: 42,
      dtm: null,
      moves: [],
    });
    expect(tbWin?.category).toBe('cursed-win');

    const tbLoss = parseLichessTablebaseResponse('7k/8/8/8/8/8/r7/K7 w - - 70 55', {
      category: 'loss',
      dtz: -36,
      dtm: null,
      moves: [],
    });
    expect(tbLoss?.category).toBe('blessed-loss');

    const evalHeuristic = parseLichessTablebaseResponse('7k/8/8/8/8/8/R7/K7 w - - 0 40', {
      category: 'win',
      dtz: 10,
      dtm: null,
      moves: [],
    });
    expect(evalHeuristic?.category).toBe('win');
  });

  it('7-10: formats mates cleanly and normalizes piece_eval surplus without Queen/KP/passed-pawn bias', () => {
    expect(formatCanonicalEval(0, 1)).toBe('+M1');
    expect(formatCanonicalEval(0, -1)).toBe('-M1');
    expect(formatCanonicalEval(0, null)).toBe('0.00');
    expect(formatCanonicalEval(29999, null)).toBe('+M1');

    // Pure KP endgame must suppress badges
    expect(
      normalizePieceEvalSurplus('4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1', [
        { sq: 'e4', color: 'w', piece: 'P', delta_cp: 210 },
      ])
    ).toEqual([]);

    // 7th-rank passed pawn must not be flagged as liability
    const passed = normalizePieceEvalSurplus('4k3/P7/8/8/8/8/6q1/4K2Q w - - 0 1', [
      { sq: 'a7', color: 'w', piece: 'P', delta_cp: 10 },
    ]);
    expect(passed.some((b) => b.sq === 'a7' && b.kind === 'liability')).toBe(false);

    // Queen delta=915 => surplus +15 (below 45 threshold); Knight delta=465 => surplus +145 MVP!
    const badges = normalizePieceEvalSurplus('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', [
      { sq: 'd1', color: 'w', piece: 'Q', delta_cp: 915 },
      { sq: 'f3', color: 'w', piece: 'N', delta_cp: 465 },
    ]);
    expect(badges.some((b) => b.sq === 'f3' && b.kind === 'mvp')).toBe(true);
    expect(badges.some((b) => b.sq === 'd1')).toBe(false);
  });

  it('11-12: round-trips 4-level nested PGN and produces pure NL enum-driven Story with 0 raw English engine prose', () => {
    const samplePgn = '[Event "Golden"]\n\n1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6 (2... d6 3. f4)) d6) 2. Nf3 Nc6 *';
    const parsed = importPgnToTree(samplePgn);
    expect(parsed).not.toBeNull();
    const exported = exportTreeToPgn(parsed!);
    expect(exported).toContain('1. e4');
    expect(exported).toContain('c5');
    expect(exported).toContain('Nc3');

    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const report: ShamataStudioReport = {
      sharpness: 68,
      sharpness_label: 'Sharp',
      sharpness_tier: 'sharp',
      theme: 'king_attack',
      engine_move: 'f1b5',
      human_move: 'f1c4',
      obj_wdl: [420, 380, 200],
      human_wdl: [310, 410, 280],
      candidates: [
        {
          move: 'f1b5',
          obj_cp: 35,
          practical_cp: 28,
          risk: 45,
          computer_move: false,
          depth_jump: 10,
          opp_gap: 20,
          trades_queen: true,
          reason: 'deep tactical tightrope only-move',
        },
      ],
    };

    const storyNl = buildShamataMoveStory(report, fen, 'nl');
    const combined = `${storyNl.headline} ${storyNl.practicalSummary} ${storyNl.choiceSummary} ${storyNl.candidateStories.map((c) => c.summary).join(' ')}`;
    expect(combined).not.toMatch(/deep tactical tightrope|only-move/i);
    expect(combined).toContain('dames');
    expect(combined).toContain('koning');
  });

  it('Dataviz Gate: enforces exact 100.0% sum across 500 WDL triples and defines --sh-wdl-* / --sh-xray-* CSS tokens', () => {
    for (let i = 0; i < 500; i++) {
      const w = (i * 37) % 1001;
      const d = (i * 53) % (1001 - w);
      const l = 1000 - w - d;
      const out = formatCanonicalWdl([w, d, l]);
      expect(out.tenths[0] + out.tenths[1] + out.tenths[2]).toBe(1000);
    }

    const indexCss = fs.readFileSync(path.join(ROOT_SRC, 'index.css'), 'utf8');
    expect(indexCss).toContain('--sh-wdl-win:');
    expect(indexCss).toContain('--sh-wdl-draw:');
    expect(indexCss).toContain('--sh-wdl-loss:');
    expect(indexCss).toContain('--sh-xray-mvp:');
    expect(indexCss).toContain('--sh-xray-liability:');
    expect(indexCss).toContain('--sh-xray-halo:');
  });
});
