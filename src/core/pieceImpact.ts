import { getPositionFromFen } from './chessRules';
import type { ShamataPieceEval } from '../types/chess';

export const BASE_PIECE_MATERIAL_CP: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export interface PieceImpactBadge {
  sq: string;
  color: 'w' | 'b';
  piece: string;
  surplusCp: number;
  kind: 'mvp' | 'liability';
}

function isPureKingAndPawnEndgame(fen: string): boolean {
  const placement = (fen || '').trim().split(/\s+/)[0] || '';
  return !/[nbrqNBRQ]/.test(placement);
}

function isAdvancedPassedPawn(sq: string, color: 'w' | 'b', piece: string): boolean {
  if (piece.toLowerCase() !== 'p' || sq.length < 2) return false;
  const rank = Number(sq[1]);
  if (!Number.isFinite(rank)) return false;
  return color === 'w' ? rank >= 6 : rank <= 3;
}

/**
 * Normalizes raw remove-piece delta_cp values from Shamata-NNUE SHAMATA_JSON v2
 * into clamped positional surplus ([-250, +250] cp), eliminating Queen-bias.
 *
 * Returns at most 2 MVP ('▲') and 2 Liability ('▼') badges.
 * Suppressed during checkmate nets, forced mates, extreme evals, checks, and pure KP endgames.
 */
export function normalizePieceEvalSurplus(
  fen: string,
  entries: ShamataPieceEval[] | undefined,
  evalCp?: number | null,
  evalMate?: number | null
): PieceImpactBadge[] {
  if (!entries || entries.length === 0) return [];
  if (typeof evalMate === 'number' && evalMate !== 0) return [];
  if (typeof evalCp === 'number' && Math.abs(evalCp) >= 2500) return [];
  if (isPureKingAndPawnEndgame(fen)) return [];

  const pos = getPositionFromFen(fen);
  if (!pos || pos.isCheck()) return [];

  const mvps: PieceImpactBadge[] = [];
  const liabilities: PieceImpactBadge[] = [];

  for (const entry of entries) {
    const role = entry.piece.toLowerCase();
    if (role === 'k') continue;
    const base = BASE_PIECE_MATERIAL_CP[role];
    if (base === undefined) continue;

    // delta_cp is typically from White's perspective or signed piece value; normalize sign for owner color
    const absDelta = Math.abs(entry.delta_cp);
    const rawSurplus = Math.round(absDelta - base);
    const surplusCp = Math.max(-250, Math.min(250, rawSurplus));

    if (surplusCp >= 45) {
      mvps.push({
        sq: entry.sq,
        color: entry.color,
        piece: entry.piece,
        surplusCp,
        kind: 'mvp',
      });
    } else if (surplusCp <= -45) {
      if (isAdvancedPassedPawn(entry.sq, entry.color, entry.piece)) continue;
      liabilities.push({
        sq: entry.sq,
        color: entry.color,
        piece: entry.piece,
        surplusCp,
        kind: 'liability',
      });
    }
  }

  mvps.sort((a, b) => b.surplusCp - a.surplusCp);
  liabilities.sort((a, b) => a.surplusCp - b.surplusCp);

  return [...mvps.slice(0, 2), ...liabilities.slice(0, 2)];
}
