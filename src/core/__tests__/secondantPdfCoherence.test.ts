import { describe, expect, it } from 'vitest';
import {
  buildBroadcastAnalysisReport,
  DEFAULT_BROADCAST_ANALYSIS_CONFIG,
} from '../broadcastAnalysis';
import { getMainlineNodes, importPgnToTree } from '../gameTree';
import { detectTacticalMotifs } from '../motifTagger';
import { buildEditorialGamePdfHtml } from '../pdfGameAndRepertoire';
import type { BatchEvalResultItem, GameTree } from '../../types/chess';

const BHARATHAKOTI_JAGIRAPU_PGN = [
  '[Event "Round 7: Harsha Bharathakoti - Jagirapu, Harshin Reddy"]',
  '[Site "https://lichess.org/broadcast/36th-annual-north-american-open/round-7/SKYhj6l1/qkvubvdM"]',
  '[Date "2026.12.29"]',
  '[Round "7.9"]',
  '[White "Harsha Bharathakoti"]',
  '[WhiteTitle "GM"]',
  '[WhiteElo "2516"]',
  '[Black "Jagirapu, Harshin Reddy"]',
  '[BlackTitle "FM"]',
  '[BlackElo "2371"]',
  '[ECO "A11"]',
  '[Opening "Réti Opening: Anglo-Slav Variation, with g3"]',
  '[Result "1-0"]',
  '',
  '1. Nf3 Nf6 2. c4 c6 3. g3 d5 4. Bg2 dxc4 5. O-O Nbd7 6. Na3 Nb6 7. Qc2 Be6 8. Ne5 Qd4 9. Nxc6 bxc6 10. Bxc6+ Nfd7 11. Bxa8 Nxa8 12. d3 Nab6 13. dxc4 Bh3 14. Rd1 Qf6 15. Qe4 e6 16. Nb5 Bc5 17. Be3 O-O 18. b3 {[%clk 0:08:12] Inaccuracy. Bxc5 was best.} Bf5 19. Qf4 Bxe3 20. Qxe3 a6 21. Nd6 Bg6 22. Rac1 Qb2 23. c5 Nd5 24. Qd2 Qa3 25. b4 N7f6 26. c6 Nc7 27. Rc5 Nfd5 28. Ra5 Qxb4 {[%clk 0:04:05] Mistake. Qc3 was best.} 29. Rxd5 Qb6 {[%clk 0:01:40] Inaccuracy. Nxd5 was best.} 30. Nc8 1-0',
].join('\n');

const KASPAROV_TOPALOV_PGN = [
  '[Event "Hoogovens Wijk aan Zee"]',
  '[Site "Wijk aan Zee NED"]',
  '[Date "1999.01.20"]',
  '[Round "4"]',
  '[White "Garry Kasparov"]',
  '[Black "Veselin Topalov"]',
  '[Result "1-0"]',
  '',
  '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0',
].join('\n');

function getFenBeforeSanAtPly(tree: GameTree, ply: number): string {
  const mainline = getMainlineNodes(tree);
  const prev = mainline[ply - 1];
  if (!prev) throw new Error(`Missing ply ${ply - 1}`);
  return prev.fen;
}

describe('Secondant / Game Analysis / PDF Commentary Coherence Gate (v3.1.3)', () => {
  it('PDF-INV-01: rejects phantom pins on knight/unrelated moves and routine pawn alignments in both real games', () => {
    const bjTree = importPgnToTree(BHARATHAKOTI_JAGIRAPU_PGN)!;
    const bjFalsePositives: Array<{ label: string; ply: number; pv: string[] }> = [
      { label: '13... Bh3', ply: 26, pv: ['e6h3', 'f1e3', 'd4f6'] },
      { label: '14... Qf6', ply: 28, pv: ['d4f6', 'c4c5', 'f6c6'] },
      { label: '16... Bc5', ply: 32, pv: ['f8c5', 'c1e3', 'e8g8'] },
      { label: '19. Qf4', ply: 37, pv: ['e4f4', 'e6e5', 'f4f3'] },
      { label: '27... Nfd5', ply: 54, pv: ['f6d5', 'd1c1', 'a8b8'] },
      { label: '28... Qc3', ply: 56, pv: ['a3c3', 'd2c3', 'd5c3', 'd1d2', 'f8d8'] },
    ];
    for (const tc of bjFalsePositives) {
      const fen = getFenBeforeSanAtPly(bjTree, tc.ply);
      const motifs = detectTacticalMotifs(fen, tc.pv);
      expect(
        motifs.some((m) => m.id === 'pin'),
        `${tc.label} falsely detected pin: ${JSON.stringify(motifs)}`
      ).toBe(false);
    }

    const ktTree = importPgnToTree(KASPAROV_TOPALOV_PGN)!;
    const ktFalsePositives: Array<{ label: string; ply: number; pv: string[] }> = [
      { label: '9. Qxh6', ply: 17, pv: ['d2h6', 'd8b6', 'h2h4'] },
      { label: '22... Nbxd5', ply: 44, pv: ['b6d5', 'e4d5', 'e7d6'] },
      { label: '23... Qd6', ply: 46, pv: ['e7d6', 'd1d4', 'a7b6'] },
      { label: '25. Re7+', ply: 49, pv: ['e1e7', 'a7b6', 'd4d4'] },
      { label: '26. Qxd4+', ply: 51, pv: ['d1d4', 'b6a5', 'b2b4'] },
    ];
    for (const tc of ktFalsePositives) {
      const fen = getFenBeforeSanAtPly(ktTree, tc.ply);
      const motifs = detectTacticalMotifs(fen, tc.pv);
      expect(
        motifs.some((m) => m.id === 'pin'),
        `${tc.label} falsely detected pin: ${JSON.stringify(motifs)}`
      ).toBe(false);
    }
  });

  it('PDF-INV-02: preserves genuine capturingDefender motif on 28... Qxb4? (29. Rxd5! Nxd5 Qxb4)', () => {
    const bjTree = importPgnToTree(BHARATHAKOTI_JAGIRAPU_PGN)!;
    const afterQxb4Fen = getMainlineNodes(bjTree)[56].fen; // after 28... Qxb4
    const motifs = detectTacticalMotifs(afterQxb4Fen, ['a5d5', 'c7d5', 'd2b4']);
    expect(motifs.some((m) => m.id === 'capturingDefender')).toBe(true);
  });

  it('PDF-INV-03..09: enforces full Bharathakoti–Jagirapu pipeline coherence in EN, NL, and Editorial PDF HTML', () => {
    const tree = importPgnToTree(BHARATHAKOTI_JAGIRAPU_PGN)!;
    const mainline = getMainlineNodes(tree);

    // Realistic evals matching the reported PDF across key plies
    const evalCpByPly = new Map<number, { cp: number; best?: string; pv?: string[] }>([
      [1, { cp: 27 }],
      [2, { cp: 56 }],
      [3, { cp: 37 }],
      [4, { cp: 67 }],
      [5, { cp: 19 }],
      [6, { cp: 16 }],
      [7, { cp: 13 }],
      [8, { cp: 0 }],
      [9, { cp: -27 }],
      [10, { cp: 0 }],
      [19, { cp: 6, best: 'c8d7', pv: ['c8d7', 'c6a8', 'b6a8', 'a3c4'] }],
      [20, { cp: 145, best: 'a3b5', pv: ['a3b5', 'd4e5', 'd2d4', 'c4d3', 'c2d3'] }], // 10... Nfd7?
      [21, { cp: 37, best: 'd4e5', pv: ['d4e5', 'd2d4', 'c4d3', 'c2d3'] }], // 11. Bxa8?!
      [25, { cp: 79, best: 'e6h3', pv: ['e6h3', 'f1e3', 'd4f6'] }],
      [26, { cp: 78 }], // 13... Bh3
      [27, { cp: 77, best: 'd4f6', pv: ['d4f6', 'c4c5', 'f6c6'] }],
      [28, { cp: 31 }], // 14... Qf6
      [31, { cp: 108, best: 'f8c5', pv: ['f8c5', 'c1e3', 'e8g8'] }],
      [32, { cp: 101 }], // 16... Bc5
      [34, { cp: 131, best: 'e3c5', pv: ['e3c5', 'd6c5', 'b6c5'] }],
      [35, { cp: 46 }], // 18. b3?!
      [36, { cp: 62 }],
      [37, { cp: 101 }], // 19. Qf4
      [41, { cp: 120, best: 'f5g6', pv: ['f5g6'] }],
      [42, { cp: 240, pv: ['a1c1', 'f6d8', 'b3b4'] }], // 21... Bg6?! (+1.20 -> +2.40)
      [52, { cp: 444 }],
      [53, { cp: 298, best: 'f6d5', pv: ['f6d5', 'd1c1', 'a8b8'] }], // 27. Rc5?!
      [54, { cp: 301 }], // 27... Nfd5 (+3.01 lost for Black!)
      [55, { cp: 361, best: 'a3c3', pv: ['a3c3', 'd2c3', 'd5c3', 'd1d2', 'f8d8'] }],
      [56, { cp: 600, best: 'a5d5', pv: ['a5d5', 'c7d5', 'd2b4'] }], // 28... Qxb4?
      [57, { cp: 630, best: 'c7d5', pv: ['c7d5'] }],
      [58, { cp: 1815, pv: ['d6c8'] }], // 29... Qb6?! (+6.30 -> +18.15)
      [59, { cp: 1855 }],
    ]);

    const evals: BatchEvalResultItem[] = mainline.map((node) => {
      const entry = evalCpByPly.get(node.ply);
      return {
        nodeId: node.id,
        fen: node.fen,
        scoreCp: entry?.cp ?? 20,
        scoreMate: null,
        bestMoveUci: entry?.best ?? '',
        pvUci: entry?.pv ?? [],
      };
    });

    const reportEn = buildBroadcastAnalysisReport(
      tree,
      evals,
      {
        ...DEFAULT_BROADCAST_ANALYSIS_CONFIG,
        refutationThreshold: 'inaccuracy',
        preserveExistingComments: true,
      },
      'en'
    );
    const reportNl = buildBroadcastAnalysisReport(
      tree,
      evals,
      {
        ...DEFAULT_BROADCAST_ANALYSIS_CONFIG,
        refutationThreshold: 'inaccuracy',
        preserveExistingComments: true,
      },
      'nl'
    );

    const allEnComments = Object.values(reportEn.tree.nodes)
      .map((n) => n.comment ?? '')
      .join('\n');
    const allNlComments = Object.values(reportNl.tree.nodes)
      .map((n) => n.comment ?? '')
      .join('\n');

    // PDF-INV-01: zero phantom pin prose anywhere
    expect(allEnComments).not.toMatch(/(?:sets up|unleashes) a pin/i);
    expect(allNlComments).not.toMatch(/zet een penning in gang|benut .*penning/i);

    // PDF-INV-03: zero "Strong find" on 27... Nfd5 (+3.01 lost) or 16... Bc5, and <= 3 strong notes total
    expect(reportEn.tree.nodes[mainline[54].id].comment ?? '').not.toMatch(/Strong find/i);
    expect(reportEn.tree.nodes[mainline[32].id].comment ?? '').not.toMatch(/Strong find/i);
    const strongCount = (allEnComments.match(/Strong find|Sharp calculation|Fine resource/g) ?? []).length;
    expect(strongCount).toBeLessThanOrEqual(3);

    // PDF-INV-04: zero Lichess boilerplate ` | ` duplication; [%clk] preserved
    expect(allEnComments).not.toContain(' | ');
    expect(allEnComments).not.toMatch(/Mistake\. Qc3 was best\./i);
    expect(allEnComments).not.toMatch(/Inaccuracy\. Nxd5 was best\./i);
    expect(reportEn.tree.nodes[mainline[56].id].comment ?? '').toContain('[%clk 0:04:05]');

    // PDF-INV-05: unclamped display eval (+18.15 inline matches prose shift) & clean 0.00
    expect(reportEn.tree.nodes[mainline[58].id].comment ?? '').toContain('[%eval 18.15]');
    expect(reportEn.tree.nodes[mainline[58].id].comment ?? '').toContain('+6.30 → +18.15');
    expect(allEnComments).not.toContain('+0.00');
    expect(allEnComments).not.toContain('+12.00');

    // PDF-INV-06: explicit "Refutation of 10... Nfd7" variation label
    const nfd7Node = reportEn.tree.nodes[mainline[20].id];
    const refChildId = nfd7Node.children.find((cid) => cid !== mainline[21].id);
    if (refChildId) {
      expect(reportEn.tree.nodes[refChildId].comment ?? '').toContain('Refutation of 10... Nfd7');
    }
    const nfd7NodeNl = reportNl.tree.nodes[mainline[20].id];
    const refChildIdNl = nfd7NodeNl.children.find((cid) => cid !== mainline[21].id);
    if (refChildIdNl) {
      expect(reportNl.tree.nodes[refChildIdNl].comment ?? '').toContain('Weerlegging van 10... Nfd7');
    }

    // PDF-INV-07: no "counterplay" when opponent is already +1.20 ahead (21... Bg6?!)
    const bg6CommentEn = reportEn.tree.nodes[mainline[42].id].comment ?? '';
    expect(bg6CommentEn).not.toMatch(/counterplay/i);
    expect(bg6CommentEn).toMatch(/decisive initiative/i);
    const bg6CommentNl = reportNl.tree.nodes[mainline[42].id].comment ?? '';
    expect(bg6CommentNl).not.toMatch(/tegenspel/i);

    // PDF-INV-08: no "difficult spot" understatement in already lost (+6.30) position (29... Qb6)
    const qb6CommentEn = reportEn.tree.nodes[mainline[58].id].comment ?? '';
    expect(qb6CommentEn).not.toMatch(/difficult spot/i);
    const qb6CommentNl = reportNl.tree.nodes[mainline[58].id].comment ?? '';
    expect(qb6CommentNl).not.toMatch(/al lastig/i);

    // NL capitalization sanity check
    expect(allNlComments).not.toMatch(/(?:^|\n|\s)onnauwkeurige afwikkeling:/);

    // PDF-INV-09: Editorial PDF header hygiene (no raw Lichess URL, no duplicate player names in ECO card, pure white)
    const pdfHtml = buildEditorialGamePdfHtml(
      reportEn.tree,
      reportEn.tree.nodes[reportEn.tree.rootId].fen,
      'en'
    );
    expect(pdfHtml).toContain('Lichess Broadcast');
    expect(pdfHtml).not.toContain('https://lichess.org/broadcast/');
    expect(pdfHtml).toContain('background: #FFFFFF;');
    expect(pdfHtml).not.toContain('+0.00');
    expect(pdfHtml).not.toContain(' | ');
    const ecoCardMatch = pdfHtml.match(/<div class="stat-label">ECO<\/div>[\s\S]*?<\/div>\s*<\/div>/);
    expect(ecoCardMatch).not.toBeNull();
    expect(ecoCardMatch![0]).not.toContain('Bharathakoti');
    expect(ecoCardMatch![0]).not.toContain('Jagirapu');
  });
});
