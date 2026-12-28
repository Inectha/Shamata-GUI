import type { LanguageId } from '../types/chess';
import { extractPgnCommentMeta, getMainlineNodes, importPgnToTree } from './gameTree';
import type { DiagnosticGameInput } from './playerDiagnosticReport';

export type ErrorPatternPhase = 'opening' | 'middlegame' | 'endgame';
export type ErrorClockBucket = 'comfortable' | 'pressure' | 'scramble';

export interface ErrorPatternCell {
  phase: ErrorPatternPhase;
  clockBucket: ErrorClockBucket;
  totalMoves: number;
  mistakes: number;
  blunders: number;
  errorRatePct: number;
}

export interface MultiGameErrorPatternReport {
  analyzedGames: number;
  totalMoves: number;
  cells: ErrorPatternCell[];
  worstCell: ErrorPatternCell | null;
  topLeakSummary: string;
}

const PHASES: ErrorPatternPhase[] = ['opening', 'middlegame', 'endgame'];
const BUCKETS: ErrorClockBucket[] = ['comfortable', 'pressure', 'scramble'];

function classifyPhaseByPly(ply: number): ErrorPatternPhase {
  if (ply <= 20) return 'opening';
  if (ply <= 60) return 'middlegame';
  return 'endgame';
}

function parseClockTextSeconds(text?: string): number | null {
  if (!text) return null;
  const parts = text.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts.length === 1 ? parts[0] : null;
}

function classifyClockBucket(clockSec: number | null | undefined): ErrorClockBucket {
  if (clockSec === null || clockSec === undefined || !Number.isFinite(clockSec)) {
    return 'comfortable';
  }
  if (clockSec < 60) return 'scramble';
  if (clockSec < 240) return 'pressure';
  return 'comfortable';
}

function phaseLabel(phase: ErrorPatternPhase, isNl: boolean): string {
  if (phase === 'opening') return isNl ? 'Opening' : 'Opening';
  if (phase === 'middlegame') return isNl ? 'Middenspel' : 'Middlegame';
  return isNl ? 'Eindspel' : 'Endgame';
}

function bucketLabel(bucket: ErrorClockBucket, isNl: boolean): string {
  if (bucket === 'scramble') return isNl ? 'tijdnood (<1m)' : 'scramble (<1m)';
  if (bucket === 'pressure') return isNl ? 'tijddruk (1–4m)' : 'pressure (1–4m)';
  return isNl ? 'comfortabele tijd' : 'comfortable clock';
}

export function analyzeMultiGameErrorPatterns(
  games: DiagnosticGameInput[],
  playerName: string,
  lang: LanguageId = 'en',
  maxGames = 50
): MultiGameErrorPatternReport {
  const isNl = lang === 'nl';
  const target = playerName.trim().toLowerCase();
  const sliced = games.slice(0, Math.max(1, maxGames));

  const grid = new Map<string, ErrorPatternCell>();
  for (const phase of PHASES) {
    for (const clockBucket of BUCKETS) {
      grid.set(`${phase}:${clockBucket}`, {
        phase,
        clockBucket,
        totalMoves: 0,
        mistakes: 0,
        blunders: 0,
        errorRatePct: 0,
      });
    }
  }

  let analyzedGames = 0;
  let totalMoves = 0;

  for (const game of sliced) {
    if (!game.pgn || !game.pgn.trim()) continue;
    const isWhite = !target || game.white.toLowerCase().includes(target);
    const isBlack = !target || game.black.toLowerCase().includes(target);
    if (!isWhite && !isBlack) continue;
    const trackColor: 'w' | 'b' | 'both' = isWhite && isBlack ? 'both' : isWhite ? 'w' : 'b';

    const tree = importPgnToTree(game.pgn);
    if (!tree) continue;
    const mainline = getMainlineNodes(tree);
    if (mainline.length <= 1) continue;
    analyzedGames += 1;

    const frameByPly = new Map<number, { clockSec?: number | null; deltaWinPct?: number }>();
    for (const f of game.shamataFrames ?? []) {
      frameByPly.set(f.ply, { clockSec: f.clockSec, deltaWinPct: f.deltaWinPct });
    }

    for (let i = 1; i < mainline.length; i++) {
      const node = mainline[i];
      const moverColor: 'w' | 'b' = node.ply % 2 === 1 ? 'w' : 'b';
      if (trackColor !== 'both' && moverColor !== trackColor) continue;

      const meta = extractPgnCommentMeta(node.comment ?? '');
      const frame = frameByPly.get(node.ply);
      const clockSec = frame?.clockSec ?? parseClockTextSeconds(meta.clockText);
      const phase = classifyPhaseByPly(node.ply);
      const clockBucket = classifyClockBucket(clockSec);
      const cell = grid.get(`${phase}:${clockBucket}`)!;

      cell.totalMoves += 1;
      totalMoves += 1;

      const nags = node.nags ?? [];
      const deltaLoss = typeof frame?.deltaWinPct === 'number' ? -frame.deltaWinPct : 0;
      const isBlunder = nags.includes(4) || deltaLoss >= 18;
      const isMistake = !isBlunder && (nags.includes(2) || nags.includes(6) || deltaLoss >= 9);

      if (isBlunder) cell.blunders += 1;
      else if (isMistake) cell.mistakes += 1;
    }
  }

  const cells = Array.from(grid.values()).map((c) => ({
    ...c,
    errorRatePct:
      c.totalMoves > 0
        ? Math.round(((c.mistakes + c.blunders) / c.totalMoves) * 1000) / 10
        : 0,
  }));

  const eligible = cells.filter((c) => c.totalMoves >= 3 && c.mistakes + c.blunders > 0);
  eligible.sort((a, b) => b.errorRatePct - a.errorRatePct || b.blunders - a.blunders);
  const worstCell = eligible[0] ?? null;

  const topLeakSummary = worstCell
    ? isNl
      ? `Grootste lek: ${phaseLabel(worstCell.phase, true)} in ${bucketLabel(worstCell.clockBucket, true)} (${worstCell.errorRatePct}% fouten over ${worstCell.totalMoves} zetten).`
      : `Top leak: ${phaseLabel(worstCell.phase, false)} under ${bucketLabel(worstCell.clockBucket, false)} (${worstCell.errorRatePct}% error rate across ${worstCell.totalMoves} moves).`
    : isNl
      ? `Geen opvallend foutenpatroon over ${analyzedGames} partijen.`
      : `No recurring error spike detected across ${analyzedGames} games.`;

  return {
    analyzedGames,
    totalMoves,
    cells,
    worstCell,
    topLeakSummary,
  };
}
