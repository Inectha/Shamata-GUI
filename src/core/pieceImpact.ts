import { parseSquare, squareFile, squareRank, type Chess } from 'chessops';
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

const ROLE_TO_LETTER: Record<string, string> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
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

function isAdvancedPassedPawn(pos: Chess, sq: string, color: 'w' | 'b', piece: string): boolean {
  if (piece.toLowerCase() !== 'p' || sq.length < 2) return false;
  const parsed = parseSquare(sq);
  if (parsed === undefined) return false;
  const file = squareFile(parsed);
  const rank = squareRank(parsed); // 0..7
  const isAdvanced = color === 'w' ? rank >= 5 : rank <= 2;
  if (!isAdvanced) return false;

  const oppColor = color === 'w' ? 'black' : 'white';
  for (const occSq of pos.board.occupied) {
    const opp = pos.board.get(occSq);
    if (!opp || opp.color !== oppColor || opp.role !== 'pawn') continue;
    const of = squareFile(occSq);
    const or = squareRank(occSq);
    if (Math.abs(of - file) <= 1 && (color === 'w' ? or > rank : or < rank)) {
      return false;
    }
  }
  return true;
}

/**
 * Normalizes raw remove-piece delta_cp values from Shamata-NNUE SHAMATA_JSON v2
 * into clamped positional surplus ([-250, +250] cp), eliminating Queen-bias.
 *
 * Returns at most 2 MVP ('▲') and 2 Liability ('▼') badges.
 * Suppressed during checkmate nets, forced mates, extreme/saturated evals, checks, and pure KP endgames.
 */
export function normalizePieceEvalSurplus(
  fen: string,
  entries: ShamataPieceEval[] | undefined,
  evalCp?: number | null,
  evalMate?: number | null
): PieceImpactBadge[] {
  if (!entries || entries.length === 0) return [];
  if (typeof evalMate === 'number' && evalMate !== 0) return [];
  if (typeof evalCp === 'number' && Math.abs(evalCp) >= 1000) return [];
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

    // Validate piece still occupies `entry.sq` on the current board (guards stale reports)
    const sqIdx = parseSquare(entry.sq);
    if (sqIdx === undefined) continue;
    const boardPiece = pos.board.get(sqIdx);
    if (!boardPiece) continue;
    const boardColor = boardPiece.color === 'white' ? 'w' : 'b';
    const boardLetter = ROLE_TO_LETTER[boardPiece.role];
    if (boardColor !== entry.color || boardLetter !== role) continue;

    // delta_cp is in White's perspective; sign-normalize for owner color (never Math.abs!)
    const ownerDeltaCp = entry.color === 'w' ? entry.delta_cp : -entry.delta_cp;
    const rawSurplus = Math.round(ownerDeltaCp - base);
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
      if (isAdvancedPassedPawn(pos, entry.sq, entry.color, entry.piece)) continue;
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
