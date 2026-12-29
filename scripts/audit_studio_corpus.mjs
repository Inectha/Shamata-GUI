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
import { analyzePositionTelemetry } from './src/core/positionTelemetry';
import { getPositionFromFen } from './src/core/chessRules';
import { parseShamataStudioJson, parseUciInfoLine } from './electron/uci/uciParsers';
import type { PvLine, ShamataStudioReport } from './src/types/chess';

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
  for (const o of ['Threads value 2','Hash value 64','MultiPV value 3','UCI_ShowWDL value true','HumanMode value true','BroadcastJson value true','Style value Practical']) {
    send('setoption name ' + o);
  }
  send('isready'); await waitFor((l) => l === 'readyok');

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
    send('position fen ' + item.fen); send('go depth 11');
    await waitFor((l) => l.startsWith('bestmove '));
    listeners.splice(listeners.indexOf(onLine), 1);

    const rep = finalReport ?? liveReports[liveReports.length - 1];
    if (!rep) { add('MISSING_REPORT', item.id); continue; }
    const pvLines = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);
    const sEn = buildShamataMoveStory(rep, item.fen, 'en', pvLines, pvLines);
    const sNl = buildShamataMoveStory(rep, item.fen, 'nl', pvLines, pvLines);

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
  send('quit');

  const keys = Object.keys(hits).sort((a, b) => hits[b].length - hits[a].length);
  let total = 0;
  for (const k of keys) {
    total += hits[k].length;
    console.log('[' + k + '] (' + hits[k].length + ' hits): ' + hits[k].slice(0, 5).join(', '));
  }
  console.log('CORPUS AUDIT COMPLETE: ' + CORPUS.length + ' positions, ' + total + ' invariant violations.');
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
