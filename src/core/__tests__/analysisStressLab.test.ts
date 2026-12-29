import { spawn as nodeSpawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildRenderableBoardArrows } from '../../components/board/boardHelpers';
import {
  BatchGameReviewRunner,
  identifyCriticalPass2Indices,
} from '../../../electron/uci/uciBatchReview';
import type { BatchEvalResultItem, LanguageId, PvLine, ShamataStudioReport } from '../../types/chess';
import { lintAnalysisProse, lintGameCommentSequence } from '../analysisProseLinter';
import { buildBroadcastAnalysisReport, buildRefutationBoardArrows, DEFAULT_BROADCAST_ANALYSIS_CONFIG } from '../broadcastAnalysis';
import { playUciOnFen } from '../chessRules';
import { classifyGameEvaluations, getMainlineNodes, importPgnToTree, isTrivialRecapture } from '../gameTree';
import { findLastBookMoveIndex } from '../../components/EvalGraphPanel';
import {
  detectPositionalMotifs,
  formatPositionalSignal,
  hasDrawishOppositeColoredBishops,
} from '../positionalMotifs';
import type { MotifEvidence, TacticalMotifId } from '../motifTagger';
import {
  SecondantCommentaryTracker,
  type EvalTransitionBucket,
  type SecondantMoveContext,
} from '../secondantCommentary';
import { buildShamataMoveStory } from '../shamataStory';

const ALL_MOTIFS: TacticalMotifId[] = [
  'backRankMate',
  'zugzwang',
  'interference',
  'attraction',
  'deflection',
  'capturingDefender',
  'trappedPiece',
  'fork',
  'skewer',
  'pin',
  'quietMove',
];

function flipFenColors(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  const rows = parts[0].split('/').reverse().map((row) =>
    row
      .split('')
      .map((ch) => {
        if (ch >= 'a' && ch <= 'z') return ch.toUpperCase();
        if (ch >= 'A' && ch <= 'Z') return ch.toLowerCase();
        return ch;
      })
      .join('')
  );
  const turn = parts[1] === 'w' ? 'b' : 'w';
  const castlingRaw = parts[2] ?? '-';
  let castling = '-';
  if (castlingRaw !== '-') {
    const flippedChars = castlingRaw
      .split('')
      .map((c) => (c >= 'a' && c <= 'z' ? c.toUpperCase() : c.toLowerCase()));
    castling = [
      ...flippedChars.filter((c) => c >= 'A' && c <= 'Z'),
      ...flippedChars.filter((c) => c >= 'a' && c <= 'z'),
    ].join('') || '-';
  }
  const epRaw = parts[3] ?? '-';
  const ep = epRaw === '-' ? '-' : `${epRaw[0]}${9 - Number(epRaw[1])}`;
  return `${rows.join('/')} ${turn} ${castling} ${ep} ${parts[4] ?? '0'} ${parts[5] ?? '1'}`;
}

function flipUci(uci: string): string {
  if (!uci || uci.length < 4) return uci;
  const r1 = 9 - Number(uci[1]);
  const r2 = 9 - Number(uci[3]);
  return `${uci[0]}${r1}${uci[2]}${r2}${uci.slice(4)}`;
}

function makeStudioReport(overrides: Partial<ShamataStudioReport> = {}): ShamataStudioReport {
  return {
    sharpness: 38,
    sharpness_label: 'Balanced',
    sharpness_tier: 'balanced',
    engine_move: 'e1g1',
    human_move: 'e1g1',
    obj_wdl: [420, 460, 120],
    human_wdl: [410, 470, 120],
    candidates: [
      {
        move: 'e1g1',
        obj_cp: 35,
        practical_cp: 35,
        risk: 28,
        risk_tier: 'solid',
        depth_jump: 0,
        opp_gap: 10,
        computer_move: false,
        reason: '',
        pv: ['e1g1', 'd7d6', 'c2c3'],
      },
    ],
    ...overrides,
  };
}

describe('Analysis Stress-Lab — Tier 1 (Metamorphic, Fuzz, Prose-Linter & 2-Pass Harness)', () => {
  it('passes EN/NL Prose-Linter across all 11 tactical motifs and all 9 evaluation buckets', () => {
    const baseBeforeFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const afterPlay = playUciOnFen(baseBeforeFen, 'c4f7')!;

    for (const lang of ['en', 'nl'] as LanguageId[]) {
      const tracker = new SecondantCommentaryTracker();
      for (const motifId of ALL_MOTIFS) {
        const motif: MotifEvidence = {
          id: motifId,
          plyIndex: 1,
          targetSquares: ['f7'],
        };
        const ctx: SecondantMoveContext = {
          ply: 15,
          moveNumber: 8,
          isWhiteMove: true,
          san: 'Bxf7+',
          uci: 'c4f7',
          classification: 'mistake',
          beforeFen: baseBeforeFen,
          afterFen: afterPlay.fen,
          beforeCpWhite: 40,
          afterCpWhite: -180,
          beforeMateWhite: null,
          afterMateWhite: null,
          beforeLabel: '+0.40',
          afterLabel: '-1.80',
          lossCp: 220,
          bestMoveUci: 'e1g1',
          beforePvUci: ['e1g1', 'd7d6', 'c2c3'],
          afterPvUci: ['e8f7', 'd2d4'],
          punishMotifs: [motif],
          missedMotifs: [motif],
        };
        const ev = tracker.evaluateMove(ctx, lang);
        const texts = [ev.headline, ev.broadcastComment ?? '', ev.refutationClause ?? ''];
        for (const text of texts) {
          expect(lintAnalysisProse({ text, lang, isPdf: true }), `${lang}/${motifId}: ${text}`).toEqual([]);
        }
        const strong = tracker.evaluateStrongMove(
          {
            ply: 16,
            moveNumber: 8,
            isWhiteMove: true,
            san: 'Bxf7+',
            beforeFen: baseBeforeFen,
            pvUci: ['c4f7', 'e8f7'],
            motifs: [motif],
            sharpness: 65,
            moverBeforeCp: 40,
            moverAfterCp: 160,
          },
          lang
        );
        if (strong) {
          expect(lintAnalysisProse({ text: strong, lang, isPdf: true }), `${lang}/strong/${motifId}: ${strong}`).toEqual([]);
        }
      }

      // Exercise all 9 transition buckets explicitly
      const bucketCases: Array<{ b: number; a: number; bm: number | null; am: number | null; cls: 'inaccuracy' | 'mistake' | 'blunder'; want: EvalTransitionBucket }> = [
        { b: 1000, a: -1000, bm: 3, am: -4, cls: 'blunder', want: 'mate_flip' },
        { b: 0, a: -1000, bm: null, am: -3, cls: 'blunder', want: 'allowed_mate' },
        { b: 300, a: -250, bm: null, am: null, cls: 'blunder', want: 'winning_to_lost' },
        { b: 250, a: 10, bm: null, am: null, cls: 'mistake', want: 'winning_to_equal' },
        { b: 500, a: 310, bm: null, am: null, cls: 'mistake', want: 'winning_stays_winning' },
        { b: 20, a: -260, bm: null, am: null, cls: 'blunder', want: 'equal_to_lost' },
        { b: 10, a: -110, bm: null, am: null, cls: 'mistake', want: 'equal_to_worse' },
        { b: -150, a: -350, bm: null, am: null, cls: 'mistake', want: 'worse_to_lost' },
        { b: 30, a: -40, bm: null, am: null, cls: 'inaccuracy', want: 'slight_imprecision' },
      ];
      for (const tc of bucketCases) {
        const res = tracker.evaluateMove(
          {
            ply: 21,
            moveNumber: 11,
            isWhiteMove: true,
            san: 'Qe2',
            uci: 'd1e2',
            classification: tc.cls,
            beforeFen: baseBeforeFen,
            afterFen: afterPlay.fen,
            beforeCpWhite: tc.b,
            afterCpWhite: tc.a,
            beforeMateWhite: tc.bm,
            afterMateWhite: tc.am,
            beforeLabel: tc.bm ? `#${tc.bm}` : `${(tc.b / 100).toFixed(2)}`,
            afterLabel: tc.am ? `#${tc.am}` : `${(tc.a / 100).toFixed(2)}`,
            lossCp: Math.max(0, tc.b - tc.a),
            bestMoveUci: 'e1g1',
          },
          lang
        );
        expect(res.bucket).toBe(tc.want);
        const text = [res.headline, res.broadcastComment ?? '', res.refutationClause ?? ''].join(' ');
        expect(lintAnalysisProse({ text, lang })).toEqual([]);
      }
    }
  });

  it('catches intentional bad grammar, Dunglish, +0.00, pipe boilerplate, and decided-as-balanced claims', () => {
    expect(lintAnalysisProse({ text: 'Dynamic balance for White.', lang: 'en', evalCp: -600 }).map((v) => v.rule)).toContain('LINT_DECIDED_AS_BALANCED');
    expect(lintAnalysisProse({ text: 'Dynamisch evenwicht (Wit aan zet).', lang: 'nl', evalCp: 450 }).map((v) => v.rule)).toContain('LINT_DECIDED_AS_BALANCED');
    expect(lintAnalysisProse({ text: 'Sets up a attraction sacrifice.', lang: 'en' }).map((v) => v.rule)).toContain('LINT_EN_INDEFINITE_ARTICLE');
    expect(lintAnalysisProse({ text: 'Loopt in een beslissende uitschakelen van de verdediger.', lang: 'nl' }).map((v) => v.rule)).toContain('LINT_NL_BROKEN_GRAMMAR');
    expect(lintAnalysisProse({ text: 'Sterke outpost op d5.', lang: 'nl' }).map((v) => v.rule)).toContain('LINT_NL_DUNGLISH');
    expect(lintAnalysisProse({ text: 'Eval (+0.00 → -1.20)', lang: 'en' }).map((v) => v.rule)).toContain('LINT_NO_PLUS_ZERO');
    expect(lintAnalysisProse({ text: 'Mistake. Qc3 was best. | Defensive slip.', lang: 'en' }).map((v) => v.rule)).toContain('LINT_NO_PIPE_BOILERPLATE');
    expect(
      lintGameCommentSequence(
        ['Critical error at a key juncture.', 'Critical error at a second move.'],
        'en'
      ).map((v) => v.rule)
    ).toContain('LINT_CONSECUTIVE_DUP_OPENER');
  });

  it('preserves metamorphic w↔b symmetry and never calls decided ±6.00 positions balanced (A1)', () => {
    const whiteFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const blackFen = flipFenColors(whiteFen);
    const whiteMove = 'e1g1';
    const blackMove = flipUci(whiteMove);

    for (const lang of ['en', 'nl'] as LanguageId[]) {
      for (const cp of [-600, 600]) {
        const wPv: PvLine[] = [{ multipv: 1, depth: 18, scoreCp: cp, scoreMate: null, nodes: 100000, nps: 500000, timeMs: 200, uciMoves: [whiteMove, 'd7d6'] }];
        const bPv: PvLine[] = [{ multipv: 1, depth: 18, scoreCp: -cp, scoreMate: null, nodes: 100000, nps: 500000, timeMs: 200, uciMoves: [blackMove, 'd2d3'] }];
        const wStory = buildShamataMoveStory(
          makeStudioReport({
            engine_move: whiteMove,
            human_move: whiteMove,
            candidates: [{ move: whiteMove, obj_cp: cp, practical_cp: cp, risk: 25, depth_jump: 0, opp_gap: 0, computer_move: false, reason: '', pv: [whiteMove, 'd7d6'] }],
          }),
          whiteFen,
          lang,
          wPv,
          wPv
        );
        const bStory = buildShamataMoveStory(
          makeStudioReport({
            engine_move: blackMove,
            human_move: blackMove,
            candidates: [{ move: blackMove, obj_cp: cp, practical_cp: cp, risk: 25, depth_jump: 0, opp_gap: 0, computer_move: false, reason: '', pv: [blackMove, 'd2d3'] }],
          }),
          blackFen,
          lang,
          bPv,
          bPv
        );

        expect(lintAnalysisProse({ text: wStory.headline, lang, evalCp: cp })).toEqual([]);
        expect(lintAnalysisProse({ text: bStory.headline, lang, evalCp: -cp })).toEqual([]);
        // Same structural headline pattern for symmetric positions (only White↔Black / Wit↔Zwart swapped)
        const normalizeSide = (s: string) => s.replace(/\b(White|Black|Wit|Zwart)\b/g, 'SIDE');
        expect(normalizeSide(wStory.headline)).toBe(normalizeSide(bStory.headline));
      }
    }
  });

  it('survives corrupt SHAMATA_JSON, Cloud-without-JSON, illegal PVs, and Chess960 with legal arrows only', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const corrupt = {
      engine_move: 'zzzz99',
      human_move: '',
      sharpness: Number.NaN,
      sharpness_label: '',
      obj_wdl: [0, 0, 0] as [number, number, number],
      human_wdl: [Number.NaN, 100, 0] as [number, number, number],
      candidates: [
        { move: 'e2e8', obj_cp: Number.NaN, practical_cp: 0, risk: 999, depth_jump: 0, opp_gap: 0, computer_move: false, reason: 'bogus', pv: ['e2e8', 'a1h8'] },
      ],
    } as ShamataStudioReport;

    const story = buildShamataMoveStory(corrupt, startFen, 'en', [], []);
    expect(story.headline.length).toBeGreaterThan(5);
    expect(story.candidateStories).toHaveLength(0);

    // Cloud engine PV with illegal move must produce zero illegal board arrows
    const cloudArrows = buildRefutationBoardArrows(startFen, ['e2e4', 'zzzz', 'g1f3'], 3);
    expect(cloudArrows.sanMoves).toEqual(['e4']);
    expect(cloudArrows.arrows).toHaveLength(1);

    const boardArrows = buildRenderableBoardArrows({
      effectiveShowEngineArrows: true,
      engineArrows: [
        { from: 'e2', to: 'e4', color: '#C99A5B', opacity: 0.9, width: 12, label: '1' },
      ],
      hasActiveRefutation: false,
      shamataReport: makeStudioReport({ engine_move: 'e2e4', human_move: 'd2d4' }),
      threatArrow: null,
      hideThreatArrow: false,
      hintArrow: null,
      hideHintArrow: false,
      userArrows: [],
      rightDragFrom: null,
      rightDragCurrent: null,
    });
    expect(boardArrows.length).toBeGreaterThanOrEqual(1);

    // Chess960 X-FEN position must not throw in Broadcast report
    const c960Tree = importPgnToTree('[FEN "bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w KQkq - 0 1"]\n[Variant "Chess960"]\n1. e4 e5');
    if (c960Tree) {
      const rep = buildBroadcastAnalysisReport(c960Tree, [], DEFAULT_BROADCAST_ANALYSIS_CONFIG, 'en');
      expect(rep.analyzedMoves).toBe(0);
    }
  });

  it('selects critical Pass 2 indices, atomically updates them, and cancels cleanly with zero leaks', async () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const synthetic: BatchEvalResultItem[] = [
      { nodeId: 'n0', fen: startFen, scoreCp: 20, scoreMate: null, bestMoveUci: 'e2e4' },
      { nodeId: 'n1', fen: startFen, scoreCp: 25, scoreMate: null, bestMoveUci: 'e7e5' },
      { nodeId: 'n2', fen: startFen, scoreCp: -210, scoreMate: null, bestMoveUci: 'g1f3' },
      { nodeId: 'n3', fen: startFen, scoreCp: -200, scoreMate: null, bestMoveUci: 'd7d6' },
      { nodeId: 'n4', fen: startFen, scoreCp: null, scoreMate: 3, bestMoveUci: 'd1h5' },
    ];
    const pass2 = identifyCriticalPass2Indices(synthetic, 6);
    expect(pass2).toContain(1);
    expect(pass2).toContain(2);
    expect(pass2).toContain(3);
    expect(pass2).toContain(4);

    // Fake UCI engine script to deterministically verify 2-pass + MultiPV=1 restore + cancel
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shamata-batch-test-'));
    const fakeScript = path.join(tmpDir, 'fake-uci.mjs');
    fs.writeFileSync(
      fakeScript,
      [
        "import readline from 'node:readline';",
        "const rl = readline.createInterface({ input: process.stdin });",
        "let calls = 0; let mpv = 1;",
        "rl.on('line', (l) => {",
        "  if (l === 'uci') { console.log('option name MultiPV type spin default 1 min 1 max 5'); console.log('uciok'); }",
        "  else if (l === 'isready') console.log('readyok');",
        "  else if (l.startsWith('setoption name MultiPV value ')) mpv = Number(l.split(' ').pop());",
        "  else if (l.startsWith('go ')) {",
        "    calls += 1;",
        "    const cp = calls > 4 ? 180 : (calls === 3 ? -220 : 20);",
        "    setTimeout(() => {",
        "      console.log('info depth 10 multipv 1 score cp ' + cp + ' pv e2e4 e7e5');",
        "      if (mpv >= 2) console.log('info depth 10 multipv 2 score cp ' + (cp - 190) + ' pv d2d4 d7d5');",
        "      console.log('bestmove e2e4');",
        "    }, 25);",
        "  }",
        "  else if (l === 'quit') process.exit(0);",
        "});",
      ].join('\n'),
      'utf8'
    );
    const spawnedProcs: ReturnType<typeof nodeSpawn>[] = [];
    const fakeSpawn = ((_cmd: string, _args: readonly string[], opts: Parameters<typeof nodeSpawn>[2]) => {
      const p = nodeSpawn(process.execPath, [fakeScript], { ...opts, cwd: os.tmpdir() });
      spawnedProcs.push(p);
      return p;
    }) as unknown as typeof nodeSpawn;

    try {
      const runner = new BatchGameReviewRunner(() => null, fakeSpawn);
      const progressEvents: Array<{ completed: number; total: number; stage: string }> = [];
      const items = [0, 1, 2, 3].map((i) => ({ nodeId: `k${i}`, fen: startFen }));
      const results = await runner.run(
        fakeScript,
        items,
        { movetimeMs: 80, twoPass: true, selectiveMultiPv: true, maxPass2Nodes: 2 },
        (completed, total, stage) => progressEvents.push({ completed, total, stage })
      );

      expect(results).toHaveLength(4);
      expect(progressEvents.some((p) => p.stage === 'pass2')).toBe(true);
      // Monotone completed count
      for (let i = 1; i < progressEvents.length; i++) {
        expect(progressEvents[i].completed).toBeGreaterThanOrEqual(progressEvents[i - 1].completed);
      }
      // At least one Pass 2 node captured secondBestMoveUci via selective MultiPV=2
      expect(results.some((r) => r.secondBestMoveUci === 'd2d4')).toBe(true);

      // Mid-cancel returns [] cleanly with zero throw
      const cancelRunner = new BatchGameReviewRunner(() => null, fakeSpawn);
      const pending = cancelRunner.run(
        fakeScript,
        items,
        { movetimeMs: 80, twoPass: true, selectiveMultiPv: true },
        () => {
          cancelRunner.cancel();
        }
      );
      const cancelledOut = await pending;
      expect(cancelledOut).toEqual([]);
    } finally {
      for (const p of spawnedProcs) {
        if (p.exitCode === null) {
          try {
            p.kill();
          } catch {
            // ignore
          }
        }
      }
      await Promise.all(
        spawnedProcs.map(
          (p) =>
            new Promise<void>((res) => {
              if (p.exitCode !== null || p.killed) res();
              else {
                p.once('exit', () => res());
                setTimeout(() => res(), 500);
              }
            })
        )
      );
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      } catch {
        // Best-effort temp cleanup on Windows CI runners
      }
    }
  });

  it('detects all positional motifs with pure EN/NL prose (zero Dunglish) and opposite-colored bishop fortress guard', () => {
    // Outpost knight on d5 (supported by pawn e4 or c4, no enemy c/e pawns to chase)
    const outpostFen = 'r2q1rk1/pp2bppp/5n2/3N4/4P3/8/PP3PPP/R2Q1RK1 b - - 0 15';
    expect(detectPositionalMotifs(outpostFen, 'w').some((m) => m.id === 'outpost' && m.squares[0] === 'd5')).toBe(true);

    // Opposite-colored bishops endgame (fortressDrawish)
    const ocbFen = '8/5pk1/6p1/8/3b4/6P1/5P1P/3B2K1 w - - 0 45';
    expect(hasDrawishOppositeColoredBishops(ocbFen)).toBe(true);

    // Rook on 7th rank attacking f7/g7
    const r7Fen = '6k1/3R1ppp/8/8/8/8/5PPP/6K1 w - - 0 30';
    expect(detectPositionalMotifs(r7Fen, 'w').some((m) => m.id === 'rookSeventhRank')).toBe(true);

    // Exposed uncastled king on open e-file in middlegame
    const expKingFen = 'r1bqk2r/ppp2ppp/2n5/8/8/2N2N2/PPPP1PPP/R1BQ1RK1 b kq - 0 8';
    expect(detectPositionalMotifs(expKingFen, 'b').some((m) => m.id === 'exposedKing')).toBe(true);

    // Active centralized endgame king (kings legally separated: e5 and c4)
    const actKingFen = '8/8/5p2/4K3/2k5/8/4P3/8 w - - 0 45';
    expect(detectPositionalMotifs(actKingFen, 'w').some((m) => m.id === 'activeEndgameKing')).toBe(true);

    // Bad bishop vs good knight (textbook French light-squared pawns + light bishop d7 vs dark-square knight e3)
    const bbgkFen = '6k1/1p1b1pp1/p1p1p2p/P2pP3/3P1P2/4N3/6PP/6K1 w - - 0 35';
    expect(detectPositionalMotifs(bbgkFen, 'b').some((m) => m.id === 'badBishopVsGoodKnight')).toBe(true);

    for (const fen of [outpostFen, ocbFen, r7Fen, expKingFen, actKingFen, bbgkFen]) {
      for (const m of detectPositionalMotifs(fen)) {
        for (const lang of ['en', 'nl'] as LanguageId[]) {
          const line = formatPositionalSignal(m, lang);
          expect(lintAnalysisProse({ text: line, lang }), `${lang}/${m.id}: ${line}`).toEqual([]);
        }
      }
    }
  });

  it('filters trivial recaptures from !/!!, caps highlights at 3, and enforces Last Book Move blunder override', () => {
    // 1. Trivial recapture filter: queen recaptures on c6 after bxc6? No, bishop takes bishop on d5 then queen recaptures on d5.
    const recapFen = 'r1bqk2r/ppp2ppp/2n2n2/3B4/8/5N2/PPPP1PPP/RNBQ1RK1 b kq - 0 6';
    expect(isTrivialRecapture(recapFen, 'c4d5', 'd8d5')).toBe(false); // queen taking bishop is higher value
    expect(isTrivialRecapture(recapFen, 'c4d5', 'f6d5')).toBe(true);  // knight taking bishop on same square

    // 2. Blunder inside ply <= 6 must NOT be labeled 'book' and must break Last Book Move run
    const foolTree = importPgnToTree('1. f3 e5 2. g4 Qh4# 0-1')!;
    const foolMain = getMainlineNodes(foolTree);
    const evals: BatchEvalResultItem[] = [
      { nodeId: foolMain[0].id, fen: foolMain[0].fen, scoreCp: 20, scoreMate: null, bestMoveUci: 'e2e4' },
      { nodeId: foolMain[1].id, fen: foolMain[1].fen, scoreCp: -55, scoreMate: null, bestMoveUci: 'e7e5' },
      { nodeId: foolMain[2].id, fen: foolMain[2].fen, scoreCp: -60, scoreMate: null, bestMoveUci: 'd2d4' },
      { nodeId: foolMain[3].id, fen: foolMain[3].fen, scoreCp: null, scoreMate: -1, bestMoveUci: 'd8h4' },
      { nodeId: foolMain[4].id, fen: foolMain[4].fen, scoreCp: null, scoreMate: -1, bestMoveUci: null },
    ];
    const reviewed = classifyGameEvaluations(foolTree, evals);
    const reviewedMain = getMainlineNodes(reviewed.tree);
    expect(reviewedMain[3].classification).toBe('blunder');
    const pts = reviewedMain.map((node, idx) => ({
      node,
      idx,
      x: idx * 250,
      y: 50,
      hasEval: true,
      moveLabel: node.san || 'Start',
      evalLabel: '0.00',
    }));
    const lastBook = findLastBookMoveIndex(pts, reviewedMain);
    expect(lastBook === null || lastBook < 3).toBe(true);

    // 3. Unique great (!) with MultiPV=2 gap >= 150cp and <= 3 cap across game
    const qGame = importPgnToTree('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. a4 Ba7 8. Re1 O-O')!;
    const qMain = getMainlineNodes(qGame);
    const qEvals: BatchEvalResultItem[] = qMain.map((n, idx) => {
      const next = qMain[idx + 1];
      return {
        nodeId: n.id,
        fen: n.fen,
        scoreCp: 35,
        scoreMate: null,
        bestMoveUci: next ? next.uci : null,
        ...(idx >= 7 && idx <= 13
          ? {
              // White-POV second-best must be worse for the side to move (idx even=White, odd=Black)
              secondBestCp: idx % 2 === 0 ? -170 : 240,
              secondBestMate: null,
              secondBestMoveUci: 'a2a3',
            }
          : {}),
      };
    });
    const qReviewed = classifyGameEvaluations(qGame, qEvals);
    const totalHighlights =
      qReviewed.counts.w.great +
      qReviewed.counts.b.great +
      qReviewed.counts.w.brilliant +
      qReviewed.counts.b.brilliant;
    expect(totalHighlights).toBeLessThanOrEqual(3);
    expect(totalHighlights).toBeGreaterThanOrEqual(1);
  });
});
