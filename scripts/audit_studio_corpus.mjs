/**
 * Live Shamata-NNUE SHAMATA_JSON + Shamata Studio Semantic Corpus Audit
 *
 * Usage:
 *   node scripts/audit_studio_corpus.mjs
 *
 * Bundles src/core/shamataStory.ts, positionTelemetry.ts, and electron/uci/uciParsers.ts
 * in-memory via esbuild, drives resources/engines/shamata.exe across 32 curated legal positions,
 * and fails non-zero if any semantic or telemetry invariant regresses.
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const runnerSource = `
import { spawn } from 'node:child_process';
import path from 'node:path';
import { buildShamataMoveStory } from './src/core/shamataStory';
import { lintAnalysisProse } from './src/core/analysisProseLinter';
import { analyzePositionTelemetry } from './src/core/positionTelemetry';
import { getPositionFromFen } from './src/core/chessRules';
import { getMainlineNodes, importPgnToTree } from './src/core/gameTree';
import { buildBroadcastAnalysisReport, DEFAULT_BROADCAST_ANALYSIS_CONFIG } from './src/core/broadcastAnalysis';
import { detectTacticalMotifs } from './src/core/motifTagger';
import {
  detectPositionalMotifs,
  formatPositionalSignal,
  hasDrawishOppositeColoredBishops,
} from './src/core/positionalMotifs';
import { parseShamataStudioJson, parseUciInfoLine } from './electron/uci/uciParsers';
import { GOLDEN_GM_CORPUS } from './scripts/fixtures/golden_gm_corpus.mjs';
import type { BatchEvalResultItem, PvLine, ShamataStudioReport } from './src/types/chess';

const CORPUS = [
  { id: 'U1_user_24_nxa5', cat: 'live', fen: '1brr2k1/5pp1/1q2b2p/np2p3/4N3/2RPPNP1/5PBP/1Q1R2K1 w - - 0 25' },
  { id: 'U2_user_25_rxc8', cat: 'recapture', fen: '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25' },
  { id: '01_giuoco_quiet', cat: 'quiet', fen: 'r1bqk2r/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w kq - 0 7' },
  { id: '02_qgd_black', cat: 'quiet', fen: 'rnbqk2r/ppp1bppp/4pn2/3p4/2PP1B2/2N2N2/PP2PPPP/R2QKB1R b KQkq - 3 5' },
  { id: '03_reti_flank', cat: 'quiet', fen: 'rnbq1rk1/pp2bppp/4pn2/2pp4/8/3P1NP1/PPPNPPBP/R1BQ1RK1 w - - 0 7' },
  { id: '04_rook_recap_chk', cat: 'recapture', fen: 'r2R2k1/pp3ppp/2p2n2/4p3/4P3/2P2N2/PP3PPP/4R1K1 b - - 0 18' },
  { id: '05_queen_recap', cat: 'recapture', fen: 'r3r1k1/pp3ppp/2n5/3q4/8/5N2/PP3PPP/3RR1K1 w - - 0 18' },
  { id: '06_minor_recap', cat: 'recapture', fen: 'r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4' },
  { id: '07_pawn_recap', cat: 'recapture', fen: 'rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4' },
  { id: '08_only_move_def', cat: 'only_move', fen: 'r3r1k1/pb3ppp/1pq5/8/3p4/Q1P5/PP3PPP/R1B2RK1 w - - 0 18' },
  { id: '09_only_move_h6', cat: 'only_move', fen: 'r2q1rk1/ppp2ppp/1bnp4/4p1NQ/4P3/3P4/PPP2PPP/R1B2RK1 b - - 0 11' },
  { id: '10_smothered_m3', cat: 'mate', fen: 'r4rk1/ppp2Npp/q7/8/8/1Q6/PPP2PPP/R5K1 w - - 0 18' },
  { id: '11_in_check_kd1', cat: 'only_move', fen: '4r1k1/pp3ppp/8/1b6/8/5N2/PP1Q1PPP/R3K2R w - - 0 18' },
  { id: '12_poisoned_pawn', cat: 'sharp', fen: 'rnb1kb1r/1p3ppp/pq1ppn2/6B1/3NPP2/2N5/PPP3PP/R2QKB1R w KQkq - 1 8' },
  { id: '13_traxler_trap', cat: 'sharp', fen: 'r1bqk2r/pppp1Npp/2n2n2/2b1p3/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5' },
  { id: '14_damiano_f6', cat: 'diag', fen: 'rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3' },
  { id: '15_f3_weak_diag', cat: 'diag', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5P2/PPPP2PP/RNBQKBNR b KQkq - 0 2' },
  { id: '16_greek_gift', cat: 'split', fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/2PB1N2/PP3PPP/RNBQ1RK1 w - - 1 9' },
  { id: '17_marshall', cat: 'split', fen: 'r1bq1rk1/2p1bppp/p7/1p1nR3/8/1BP5/PP1P1PPP/RNBQ2K1 b - - 0 11' },
  { id: '18_carlsbad_pin', cat: 'balanced', fen: 'r2q1rk1/pp1nbppp/2p1pn2/3p2B1/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 2 9' },
  { id: '19_quiet_promo', cat: 'promo', fen: '1k6/p3P3/5K2/8/8/8/P7/7r w - - 0 50' },
  { id: '20_underpromo_fork', cat: 'promo', fen: 'R7/6kp/6p1/8/8/1Q6/2p1K1PP/8 b - - 0 42' },
  { id: '21_doubled_kp', cat: 'endgame', fen: '8/6pp/4k3/p3P3/P2KP3/8/6PP/8 w - - 0 38' },
  { id: '22_rook_blocked', cat: 'endgame', fen: '8/6k1/8/8/8/2p4p/5P1P/r2R2K1 b - - 0 40' },
  { id: '23_berlin_qtrade', cat: 'qtrade', fen: 'r1bqkb1r/ppp2ppp/2p5/4Pn2/8/5N2/PPP2PPP/RNBQ1RK1 w kq - 1 8' },
  { id: '24_lone_queen', cat: 'lone_q', fen: 'r4rk1/pp3ppp/2b5/8/Q7/8/PP3PPP/3R2K1 w - - 0 24' },
  { id: '25_bishop_pair', cat: 'bpair', fen: 'r2q1rk1/pp2bppp/2npb3/6N1/3P4/3B4/PPP2PPP/R1BQ1RK1 w - - 0 11' },
  { id: '26_mate_in_1', cat: 'mate1', fen: 'r4rk1/ppq2ppp/2n5/3pP3/8/2PQ4/PPB2PPP/R4RK1 w - - 0 18' },
  { id: '27_royal_fork', cat: 'fork', fen: 'r1bq1rk1/ppp2ppp/3p4/4p2Q/1nBPP3/5N2/PPP2PPP/R1B1K2R b KQ - 2 9' },
  { id: '28_en_passant', cat: 'ep', fen: 'r1b1kbnr/1pq2ppp/p1n1p3/3pP3/3N4/2N1B3/PPP2PPP/R2QKB1R w KQkq d6 0 8' },
  { id: '29_genuine_sac', cat: 'sac', fen: 'r4rk1/ppq1bppp/2n1b3/3p4/2BP1N2/8/PPP2PPP/R2QR1K1 w - - 0 14' },
  { id: '30_hanging_see', cat: 'see', fen: 'r1b2rk1/p4ppp/2qp1n2/1p6/Q3P3/1B1P4/PPP2PPP/RNB2RK1 b - - 0 11' }
];

async function run(engineExe: string) {
  const proc = spawn(engineExe, [], { stdio: ['pipe', 'pipe', 'pipe'] });
  const listeners: Array<(line: string) => void> = [];
  let buf = '';
  proc.stdout.on('data', (d) => {
    buf += d.toString();
    const parts = buf.split(/\\r?\\n/);
    buf = parts.pop() || '';
    for (const p of parts) {
      const l = p.trim();
      if (l) for (const fn of [...listeners]) fn(l);
    }
  });
  const send = (c: string) => proc.stdin.write(c + '\\n');
  const waitFor = (pred: (l: string) => boolean) => new Promise<string>((resolve) => {
    const fn = (l: string) => { if (pred(l)) { listeners.splice(listeners.indexOf(fn), 1); resolve(l); } };
    listeners.push(fn);
  });

  send('uci'); await waitFor((l) => l === 'uciok');
  for (const o of ['Threads value 1','Hash value 64','MultiPV value 3','UCI_ShowWDL value true','HumanMode value true','BroadcastJson value true','Style value Practical']) {
    send('setoption name ' + o);
  }
  send('isready'); await waitFor((l) => l === 'readyok');

  const isFullMode = process.argv.includes('--full');
  const NODE_BUDGET = isFullMode ? 35000 : 22000;

  const hits: Record<string, string[]> = {};
  const add = (k: string, m: string) => { (hits[k] ||= []).push(m); };

  const t30 = analyzePositionTelemetry(CORPUS[CORPUS.length - 1].fen, 'en');
  if (!t30?.squares['a4']?.isHanging) add('INV14_SEE_MISSES_EN_PRISE_QUEEN', '30_hanging_see Qa4');
  if (t30?.squares['e4']?.isHanging) add('INV14_SEE_FALSE_HANGING_PAWN', '30_hanging_see e4');
  const t21 = analyzePositionTelemetry(CORPUS.find((c) => c.id === '21_doubled_kp')!.fen, 'en');
  if (t21?.pawns.whitePassed.includes('e4')) add('INV14_DOUBLED_TRAILING_PASSED', '21_doubled_kp e4');

  for (const item of CORPUS) {
    const pos = getPositionFromFen(item.fen);
    if (!pos) { add('INVALID_FEN', item.id); continue; }
    const turn = item.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const liveReports: ShamataStudioReport[] = [];
    let finalReport: ShamataStudioReport | null = null;
    const pvMap = new Map<number, PvLine>();

    const onLine = (line: string) => {
      if (line.startsWith('info string SHAMATA_JSON ')) {
        const rep = parseShamataStudioJson(line);
        if (rep) {
          if (rep.live === false) finalReport = rep;
          else liveReports.push(rep);
        }
      } else if (line.startsWith('info ')) {
        const p = parseUciInfoLine(line, turn);
        if (p && p.uciMoves?.length && p.depth && !p.isBound) {
          const mpv = p.multipv ?? 1;
          pvMap.set(mpv, { multipv: mpv, depth: p.depth, scoreCp: p.scoreCp ?? null, scoreMate: p.scoreMate ?? null, wdl: p.wdl, nodes: p.nodes ?? 0, nps: p.nps ?? 0, timeMs: p.timeMs ?? 0, uciMoves: p.uciMoves });
        }
      }
    };
    listeners.push(onLine);
    send('ucinewgame'); send('isready'); await waitFor((l) => l === 'readyok');
    send('position fen ' + item.fen); send('go nodes ' + NODE_BUDGET);
    await waitFor((l) => l.startsWith('bestmove '));
    listeners.splice(listeners.indexOf(onLine), 1);

    const rep = finalReport ?? liveReports[liveReports.length - 1];
    if (!rep) { add('MISSING_REPORT', item.id); continue; }
    const pvLines = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);
    const sEn = buildShamataMoveStory(rep, item.fen, 'en', pvLines, pvLines);
    const sNl = buildShamataMoveStory(rep, item.fen, 'nl', pvLines, pvLines);
    for (const pm of detectPositionalMotifs(item.fen)) {
      for (const v of lintAnalysisProse({ text: formatPositionalSignal(pm, 'en'), lang: 'en' })) add('POS_PROSE_' + v.rule, item.id + ' EN ' + pm.id + ': ' + v.excerpt);
      for (const v of lintAnalysisProse({ text: formatPositionalSignal(pm, 'nl'), lang: 'nl' })) add('POS_PROSE_' + v.rule, item.id + ' NL ' + pm.id + ': ' + v.excerpt);
    }
    const topCpW = pvLines[0]?.scoreCp ?? null;
    const topMateW = pvLines[0]?.scoreMate ?? null;
    for (const v of lintAnalysisProse({ text: sEn.headline, lang: 'en', evalCp: topCpW, evalMate: topMateW })) add('PROSE_' + v.rule, item.id + ' EN headline: ' + v.excerpt);
    for (const v of lintAnalysisProse({ text: sNl.headline, lang: 'nl', evalCp: topCpW, evalMate: topMateW })) add('PROSE_' + v.rule, item.id + ' NL headline: ' + v.excerpt);
    for (const c of sEn.candidateStories) {
      for (const v of lintAnalysisProse({ text: c.summary, lang: 'en' })) add('PROSE_' + v.rule, item.id + ' EN ' + c.moveSan + ': ' + v.excerpt);
    }
    for (const c of sNl.candidateStories) {
      for (const v of lintAnalysisProse({ text: c.summary, lang: 'nl' })) add('PROSE_' + v.rule, item.id + ' NL ' + c.moveSan + ': ' + v.excerpt);
    }

    if (pos.isCheck() && sEn.threatNote) add('INV01_THREAT_IN_CHECK', item.id);
    for (const c of sEn.candidateStories) {
      if (c.moveSan.endsWith('#') && !/(checkmate|\\bmate\\b)/i.test(c.summary)) add('INV02_CHECKMATE_CALLED_CHECK', item.id + ' ' + c.moveSan);
      if (item.cat === 'recapture' && /wins (a rook|a queen|a piece|the exchange)/i.test(c.summary)) add('INV03_RECAPTURE_WINS_MAT', item.id + ' ' + c.moveSan + ' -> ' + c.summary.slice(0, 120));
      if (c.moveSan.includes('=') && !/promot|queen|knight|rook|bishop/i.test(c.summary)) add('INV08_PROMO_NOT_MENTIONED', item.id + ' ' + c.moveSan);
      if (item.cat === 'ep' && /captures material/i.test(c.summary)) add('INV08_EP_CAPTURES_MATERIAL', item.id + ' ' + c.moveSan);
      if (/mobilization through [a-h][1-8]/i.test(c.summary)) add('INV08_AWKWARD_MOBILIZATION', item.id + ' ' + c.moveSan);
      if (/trades queens/i.test(c.summary) && /queen trade/i.test(c.summary)) add('INV11_DUP_QUEEN_TRADE_EN', item.id + ' ' + c.moveSan);
      if (item.cat === 'lone_q' && /queen trade|trades queens/i.test(c.summary)) add('INV11_LONE_QUEEN_FALSE_TRADE', item.id + ' ' + c.moveSan);
      if (turn === 'b' && c.summary.includes('(e.g. ') && !c.summary.includes('(e.g. ...')) add('INV13_BLACK_PV_NO_ELLIPSIS', item.id + ' ' + c.moveSan);
      if (/Low risk/i.test(c.summary) && /tightrope|little margin|highly volatile|extra precision/i.test(c.summary)) add('INV07_LOW_RISK_VS_DANGER_TEXT', item.id + ' ' + c.moveSan);
    }
    const bestObj = Math.max(...rep.candidates.map((c) => c.obj_cp));
    for (const c of sEn.candidateStories) {
      const cand = rep.candidates.find((x) => x.move === c.moveUci);
      if (cand && bestObj - cand.obj_cp >= 150) {
        if (/favorable terms|without conceding|typical engine resource|reveals its full strength|for dynamic compensation|Low risk|forces the opponent|tightrope/i.test(c.summary)) {
          add('INV04_BLUNDER_PRAISED', item.id + ' ' + c.moveSan + ' (-' + (bestObj - cand.obj_cp) + 'cp)');
        }
        if ((c.motifTags ?? []).some((t) => /Fork|Deflection|Attraction|Skewer|Pin|Interference|Trapped/i.test(t))) {
          add('INV04_BLUNDER_MOTIF_TAG', item.id + ' ' + c.moveSan + ' tags=' + JSON.stringify(c.motifTags));
        }
      }
      if (cand?.risk_tier === 'manageable' && /Low risk/i.test(c.summary)) {
        add('INV07_RISK_TIER_MISMATCH', item.id + ' ' + c.moveSan);
      }
    }
    if ((rep.sharpness_tier ?? '').toLowerCase() === 'balanced' && /without immediate tactical danger/i.test(sEn.headline)) {
      add('INV05_BALANCED_AS_CALM', item.id);
    }
    if (/without immediate tactical danger/i.test(sEn.headline) && (/tactics dominate/i.test(sEn.headline) || sEn.threatNote || (sEn.positionSignals ?? []).some((x) => /High position tension/i.test(x)))) {
      add('INV05_HEADLINE_CONTRADICTS_SIGNALS', item.id);
    }
    const objD = Math.round(rep.obj_wdl[1] / 10), humD = Math.round(rep.human_wdl[1] / 10);
    if (Math.abs(objD - humD) >= 8 && /closely align/i.test(sEn.practicalSummary)) {
      add('INV06_WDL_DRAW_DIFF_MISSED', item.id);
    }
    for (const c of sNl.candidateStories) {
      if (/een uitschakelen|een ingesloten/i.test(c.summary)) add('INV13_NL_BROKEN_GRAMMAR', item.id + ' ' + c.moveSan);
    }
  }
  // SECTION 2: Secondant / Pin Coherence probes on 4 real-game positions via live shamata.exe
  const bjTree = importPgnToTree(
    '1. Nf3 Nf6 2. c4 c6 3. g3 d5 4. Bg2 dxc4 5. O-O Nbd7 6. Na3 Nb6 7. Qc2 Be6 8. Ne5 Qd4 9. Nxc6 bxc6 10. Bxc6+ Nfd7 11. Bxa8 Nxa8 12. d3 Nab6 13. dxc4 Bh3 14. Rd1 Qf6 15. Qe4 e6 16. Nb5 Bc5 17. Be3 O-O 18. b3 Bf5 19. Qf4 Bxe3 20. Qxe3 a6 21. Nd6 Bg6 22. Rac1 Qb2 23. c5 Nd5 24. Qd2 Qa3 25. b4 N7f6 26. c6 Nc7 27. Rc5 Nfd5 28. Ra5 Qxb4 29. Rxd5 Qb6 30. Nc8 1-0'
  );
  const ktTree = importPgnToTree(
    '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0'
  );
  const bjMain = bjTree ? getMainlineNodes(bjTree) : [];
  const ktMain = ktTree ? getMainlineNodes(ktTree) : [];
  const SECONDNANT_PROBES = [
    { id: 'BJ_13_Bh3', fen: bjMain[25]?.fen, playedUci: 'e6h3', mustNotBePin: true },
    { id: 'BJ_27_Nfd5', fen: bjMain[53]?.fen, playedUci: 'f6d5', mustNotBePin: true },
    { id: 'KT_9_Qxh6', fen: ktMain[16]?.fen, playedUci: 'd2h6', mustNotBePin: true },
    { id: 'KT_22_Nbxd5', fen: ktMain[43]?.fen, playedUci: 'b6d5', mustNotBePin: true },
  ];
  for (const probe of SECONDNANT_PROBES) {
    if (!probe.fen) continue;
    const pTurn = probe.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const pPvMap = new Map<number, PvLine>();
    const onProbe = (line: string) => {
      if (line.startsWith('info ')) {
        const p = parseUciInfoLine(line, pTurn);
        if (p && p.uciMoves?.length && p.depth && !p.isBound) {
          const mpv = p.multipv ?? 1;
          pPvMap.set(mpv, { multipv: mpv, depth: p.depth, scoreCp: p.scoreCp ?? null, scoreMate: p.scoreMate ?? null, wdl: p.wdl, nodes: p.nodes ?? 0, nps: p.nps ?? 0, timeMs: p.timeMs ?? 0, uciMoves: p.uciMoves });
        }
      }
    };
    listeners.push(onProbe);
    send('ucinewgame'); send('isready'); await waitFor((l) => l === 'readyok');
    send('position fen ' + probe.fen); send('go nodes 18000 searchmoves ' + probe.playedUci);
    await waitFor((l) => l.startsWith('bestmove '));
    listeners.splice(listeners.indexOf(onProbe), 1);
    const pv = pPvMap.get(1)?.uciMoves ?? [];
    if (probe.mustNotBePin && pv.length > 0) {
      const m = detectTacticalMotifs(probe.fen, pv);
      if (m.some((x) => x.id === 'pin')) add('SECONDNANT_PHANTOM_PIN', probe.id + ' pv=' + pv.slice(0, 4).join(' '));
    }
  }
  // SECTION 3: Deterministic Golden GM Corpus Secondant sweep (--full runs all 25; default runs 6 smoke games)
  send('setoption name MultiPV value 1');
  send('isready'); await waitFor((l) => l === 'readyok');
  const gmSubset = isFullMode ? GOLDEN_GM_CORPUS : GOLDEN_GM_CORPUS.slice(0, 6);
  let gmChecked = 0;
  for (const game of gmSubset) {
    const gTree = importPgnToTree(game.pgn);
    if (!gTree) { add('GOLDEN_PGN_PARSE_FAIL', game.id); continue; }
    const gMain = getMainlineNodes(gTree);
    if (gMain.length < 2) { gmChecked += 1; continue; }
    const evals: BatchEvalResultItem[] = [];
    for (const node of gMain.slice(0, 26)) {
      const nTurn = node.fen.split(' ')[1] === 'b' ? 'b' : 'w';
      let lastCp: number | null = 0;
      let lastMate: number | null = null;
      let lastPv: string[] = [];
      let lastWdl: [number, number, number] | undefined;
      const onGm = (line: string) => {
        if (line.startsWith('info ')) {
          const p = parseUciInfoLine(line, nTurn);
          if (p && !p.isBound && (p.multipv === undefined || p.multipv === 1)) {
            if (p.scoreCp !== undefined && p.scoreCp !== null) { lastCp = p.scoreCp; lastMate = null; }
            if (p.scoreMate !== undefined && p.scoreMate !== null) { lastMate = p.scoreMate; lastCp = null; }
            if (p.wdl) lastWdl = p.wdl;
            if (p.uciMoves?.length) lastPv = p.uciMoves;
          }
        }
      };
      listeners.push(onGm);
      send('position fen ' + node.fen);
      send('go nodes ' + (isFullMode ? 12000 : 8000));
      const bm = await waitFor((l) => l.startsWith('bestmove '));
      listeners.splice(listeners.indexOf(onGm), 1);
      const bmUci = bm.split(/\\s+/)[1];
      evals.push({
        nodeId: node.id,
        fen: node.fen,
        scoreCp: lastCp,
        scoreMate: lastMate,
        bestMoveUci: bmUci && bmUci !== '(none)' ? bmUci : null,
        wdl: lastWdl,
        pvUci: lastPv.length > 0 ? lastPv : undefined,
      });
    }
    const cfg = { ...DEFAULT_BROADCAST_ANALYSIS_CONFIG, addBroadcastComments: true, addEvalTags: true };
    const repEn = buildBroadcastAnalysisReport(gTree, evals, cfg, 'en');
    const repNl = buildBroadcastAnalysisReport(gTree, evals, cfg, 'nl');
    for (const [langTag, rep] of [['en', repEn], ['nl', repNl]] as const) {
      for (const n of getMainlineNodes(rep.tree)) {
        if (n.comment) {
          for (const v of lintAnalysisProse({ text: n.comment, lang: langTag, isPdf: true })) {
            if (v.rule === 'LINT_PDF_SENTENCE_BUDGET') continue;
            add('GM_PROSE_' + v.rule, game.id + ' ' + langTag + ' ' + n.san + ': ' + v.excerpt);
          }
        }
      }
      if (game.id === '03_opening_book_quiet') {
        const earlyErrors = getMainlineNodes(rep.tree).filter((n) => n.ply >= 1 && n.ply <= 6 && (n.classification === 'inaccuracy' || n.classification === 'mistake' || n.classification === 'blunder'));
        if (earlyErrors.length > 0) add('GM_BOOK_FALSE_ERROR', game.id + ' ply=' + earlyErrors.map((x) => x.ply).join(','));
      }
      if (langTag === 'en') {
        const hlCount = rep.counts.brilliant + (rep.counts.great ?? 0);
        if (hlCount > 3) add('GM_HIGHLIGHT_CAP_BREACH', game.id + ' highlights=' + hlCount);
        if (game.id === '14_opposite_colored_bishops' && game.fen && !hasDrawishOppositeColoredBishops(game.fen)) {
          add('GM_OCB_GUARD_MISS', game.id);
        }
        if (game.id === '04_opening_blunder_fools_mate') {
          const g4Node = getMainlineNodes(rep.tree).find((n) => n.san === 'g4');
          if (g4Node && g4Node.classification === 'book') add('GM_OPENING_BLUNDER_AS_BOOK', game.id + ' g4');
        }
        if (game.id === '15_trivial_recapture_sequence') {
          const recapNode = getMainlineNodes(rep.tree).find((n) => n.san === 'Qxf3' || n.san === 'dxc6');
          if (recapNode && (recapNode.classification === 'great' || recapNode.classification === 'brilliant')) {
            add('GM_TRIVIAL_RECAP_PRAISED', game.id + ' ' + recapNode.san);
          }
        }
      }
    }
    gmChecked += 1;
  }
  send('quit');

  const keys = Object.keys(hits).sort((a, b) => hits[b].length - hits[a].length);
  let total = 0;
  for (const k of keys) {
    total += hits[k].length;
    console.log('[' + k + '] (' + hits[k].length + ' hits): ' + hits[k].slice(0, 5).join(', '));
  }
  console.log('CORPUS AUDIT COMPLETE (' + (isFullMode ? 'FULL' : 'SMOKE') + ', Threads=1, nodes=' + NODE_BUDGET + '): ' + CORPUS.length + ' Studio + ' + SECONDNANT_PROBES.length + ' Secondant + ' + gmChecked + ' Golden GM games, ' + total + ' invariant violations.');
  if (total > 0) process.exit(1);
}
export { run };
`;

const built = esbuild.buildSync({
  stdin: { contents: runnerSource, resolveDir: rootDir, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
});

const mod = { exports: {} };
const fn = new Function('require', 'module', 'exports', '__dirname', '__filename', built.outputFiles[0].text);
fn(require, mod, mod.exports, rootDir, path.join(rootDir, 'scripts', 'audit_studio_corpus.mjs'));

const engineExe = path.join(rootDir, 'resources', 'engines', process.platform === 'win32' ? 'shamata.exe' : 'shamata');
await mod.exports.run(engineExe);
