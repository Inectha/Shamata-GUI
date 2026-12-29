import { makeSquare, parseSquare, squareFile, squareRank } from 'chessops';
import type { LanguageId, PieceColor } from '../types/chess';
import { getPositionFromFen } from './chessRules';

export type PositionalMotifId =
  | 'outpost'
  | 'rookSeventhRank'
  | 'rookOpenFile'
  | 'badBishopVsGoodKnight'
  | 'exposedKing'
  | 'activeEndgameKing'
  | 'oppositeColoredBishops';

export interface PositionalMotifEvidence {
  id: PositionalMotifId;
  side: PieceColor;
  squares: string[];
  fortressDrawish?: boolean;
  priority: number;
}

export interface PositionalMotifGrammar {
  badge: string;
  indefinite: string;
  clause: string;
}

const POSITIONAL_GRAMMAR_EN: Record<PositionalMotifId, PositionalMotifGrammar> = {
  outpost: {
    badge: 'outpost',
    indefinite: 'an outpost',
    clause: 'establishes a protected outpost',
  },
  rookSeventhRank: {
    badge: 'rook on the 7th rank',
    indefinite: 'a rook on the 7th rank',
    clause: 'activates a rook on the 7th rank',
  },
  rookOpenFile: {
    badge: 'open file',
    indefinite: 'an open file',
    clause: 'controls the open file',
  },
  badBishopVsGoodKnight: {
    badge: 'bad bishop vs. knight',
    indefinite: 'a bad bishop against a good knight',
    clause: 'faces a restricted bishop against an active knight',
  },
  exposedKing: {
    badge: 'exposed king',
    indefinite: 'an exposed king',
    clause: 'leaves the king exposed',
  },
  activeEndgameKing: {
    badge: 'active endgame king',
    indefinite: 'an active endgame king',
    clause: 'centralizes the king for the endgame',
  },
  oppositeColoredBishops: {
    badge: 'opposite-colored bishops',
    indefinite: 'an opposite-colored bishops endgame',
    clause: 'enters an opposite-colored bishops endgame with drawing chances',
  },
};

const POSITIONAL_GRAMMAR_NL: Record<PositionalMotifId, PositionalMotifGrammar> = {
  outpost: {
    badge: 'steunpunt',
    indefinite: 'een steunpunt',
    clause: 'bezet een sterk gedekt steunpunt',
  },
  rookSeventhRank: {
    badge: 'toren op de zevende rij',
    indefinite: 'een toren op de zevende rij',
    clause: 'activeert de toren op de zevende rij',
  },
  rookOpenFile: {
    badge: 'open lijn',
    indefinite: 'een open lijn',
    clause: 'beheerst de open lijn',
  },
  badBishopVsGoodKnight: {
    badge: 'slechte loper tegen sterk paard',
    indefinite: 'een slechte loper tegen een sterk paard',
    clause: 'kampt met een beperkte loper tegen een actief paard',
  },
  exposedKing: {
    badge: 'kwetsbare koning',
    indefinite: 'een kwetsbare koning',
    clause: 'laat de koning kwetsbaar achter',
  },
  activeEndgameKing: {
    badge: 'actieve eindspelkoning',
    indefinite: 'een actieve eindspelkoning',
    clause: 'centraliseert de koning sterk in het eindspel',
  },
  oppositeColoredBishops: {
    badge: 'ongelijke lopers',
    indefinite: 'een eindspel met ongelijke lopers',
    clause: 'komt in een eindspel met ongelijke lopers en extra remisekansen',
  },
};

const FILE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function squareColor(sq: number): 0 | 1 {
  return ((squareFile(sq) + squareRank(sq)) % 2) as 0 | 1;
}

export function formatPositionalMotifPhrase(
  motif: PositionalMotifEvidence,
  lang: LanguageId,
  form: 'badge' | 'indefinite' | 'clause' = 'badge'
): string {
  const table = lang === 'nl' ? POSITIONAL_GRAMMAR_NL : POSITIONAL_GRAMMAR_EN;
  const text = table[motif.id][form];
  const sq = motif.squares[0];
  if (!sq || motif.id === 'oppositeColoredBishops') return text;
  if (motif.id === 'rookOpenFile') {
    const file = sq[0];
    if (form === 'clause') {
      return lang === 'nl'
        ? `beheerst de open ${file}-lijn`
        : `controls the open ${file}-file`;
    }
    return lang === 'nl' ? `${text} (${file})` : `${text} (${file})`;
  }
  return `${text} (${sq})`;
}

/**
 * Formats a concise human-readable positional signal line for Shamata Studio (EN/NL).
 */
export function formatPositionalSignal(
  motif: PositionalMotifEvidence,
  lang: LanguageId
): string {
  const isNl = lang === 'nl';
  const sideLabel = isNl
    ? motif.side === 'w' ? 'Wit' : 'Zwart'
    : motif.side === 'w' ? 'White' : 'Black';
  const sq = motif.squares[0];
  switch (motif.id) {
    case 'outpost':
      return isNl
        ? `Steunpunt voor ${sideLabel} op ${sq} — niet door vijandelijke pionnen te verdrijven.`
        : `Protected outpost for ${sideLabel} on ${sq} — cannot be chased away by enemy pawns.`;
    case 'rookSeventhRank':
      return isNl
        ? `Toreninfiltratie van ${sideLabel} op de ${motif.side === 'w' ? 'zevende' : 'tweede'} rij (${sq}).`
        : `Rook infiltration for ${sideLabel} on the ${motif.side === 'w' ? '7th' : '2nd'} rank (${sq}).`;
    case 'rookOpenFile':
      return isNl
        ? `${sideLabel} bezet de open ${sq[0]}-lijn met de toren (${sq}).`
        : `${sideLabel} claims the open ${sq[0]}-file with the rook (${sq}).`;
    case 'badBishopVsGoodKnight':
      return isNl
        ? `Slechte loper van ${sideLabel} (${sq}) wordt beperkt door eigen pionnen tegenover een actief paard.`
        : `${sideLabel}'s bishop on ${sq} is hemmed in by own pawns against an active enemy knight.`;
    case 'exposedKing':
      return isNl
        ? `Kwetsbare koningsstelling voor ${sideLabel} rond ${sq} — koningsveiligheid vraagt aandacht.`
        : `Exposed king for ${sideLabel} around ${sq} — king safety deserves priority.`;
    case 'activeEndgameKing':
      return isNl
        ? `Actieve eindspelkoning voor ${sideLabel} in het centrum (${sq}).`
        : `Active centralized endgame king for ${sideLabel} on ${sq}.`;
    case 'oppositeColoredBishops':
      return isNl
        ? 'Ongelijke lopers — sterke remisetendens en verhoogde vestingkansen.'
        : 'Opposite-colored bishops — strong drawing tendency and fortress resources.';
  }
}

/**
 * Deterministic, board-verified positional motif scanner (0 allocations/heuristics outside chessops).
 */
export function detectPositionalMotifs(
  fen: string,
  focusSide?: PieceColor
): PositionalMotifEvidence[] {
  const pos = getPositionFromFen(fen);
  if (!pos) return [];

  const board = pos.board;
  const motifs: PositionalMotifEvidence[] = [];

  const pawnsByColor: Record<PieceColor, number[]> = { w: [], b: [] };
  const bishopsByColor: Record<PieceColor, number[]> = { w: [], b: [] };
  const knightsByColor: Record<PieceColor, number[]> = { w: [], b: [] };
  const rooksByColor: Record<PieceColor, number[]> = { w: [], b: [] };
  const queensByColor: Record<PieceColor, number[]> = { w: [], b: [] };
  let totalPieces = 0;
  let nonPawnCount = 0;

  for (const sq of board.occupied) {
    const piece = board.get(sq);
    if (!piece) continue;
    totalPieces += 1;
    const c: PieceColor = piece.color === 'white' ? 'w' : 'b';
    if (piece.role !== 'pawn') nonPawnCount += 1;
    switch (piece.role) {
      case 'pawn':
        pawnsByColor[c].push(sq);
        break;
      case 'bishop':
        bishopsByColor[c].push(sq);
        break;
      case 'knight':
        knightsByColor[c].push(sq);
        break;
      case 'rook':
        rooksByColor[c].push(sq);
        break;
      case 'queen':
        queensByColor[c].push(sq);
        break;
      default:
        break;
    }
  }

  const allPawns = [...pawnsByColor.w, ...pawnsByColor.b];
  const fileHasPawn = (fileIdx: number) => allPawns.some((pSq) => squareFile(pSq) === fileIdx);

  const isSideIncluded = (side: PieceColor) => !focusSide || focusSide === side;

  // 1. Opposite-colored bishops endgame (fortress / drawish guard)
  if (
    queensByColor.w.length === 0 &&
    queensByColor.b.length === 0 &&
    rooksByColor.w.length === 0 &&
    rooksByColor.b.length === 0 &&
    knightsByColor.w.length === 0 &&
    knightsByColor.b.length === 0 &&
    bishopsByColor.w.length === 1 &&
    bishopsByColor.b.length === 1 &&
    squareColor(bishopsByColor.w[0]) !== squareColor(bishopsByColor.b[0])
  ) {
    const pawnDiff = Math.abs(pawnsByColor.w.length - pawnsByColor.b.length);
    motifs.push({
      id: 'oppositeColoredBishops',
      side: focusSide ?? (pos.turn === 'white' ? 'w' : 'b'),
      squares: [makeSquare(bishopsByColor.w[0]), makeSquare(bishopsByColor.b[0])],
      fortressDrawish: pawnDiff <= 2,
      priority: 100,
    });
  }

  // 2. Outpost (protected knight or bishop on c..f, ranks 4-6 for White / 3-5 for Black)
  for (const side of ['w', 'b'] as PieceColor[]) {
    if (!isSideIncluded(side)) continue;
    const opp: PieceColor = side === 'w' ? 'b' : 'w';
    const ownPawns = pawnsByColor[side];
    const oppPawns = pawnsByColor[opp];
    for (const sq of [...knightsByColor[side], ...bishopsByColor[side]]) {
      const f = squareFile(sq);
      const r = squareRank(sq);
      if (f < 2 || f > 5) continue;
      if (side === 'w' ? r < 3 || r > 5 : r < 2 || r > 4) continue;
      const supportedByPawn = ownPawns.some((pSq) => {
        const pf = squareFile(pSq);
        const pr = squareRank(pSq);
        return Math.abs(pf - f) === 1 && (side === 'w' ? pr === r - 1 : pr === r + 1);
      });
      if (!supportedByPawn) continue;
      const chaseable = oppPawns.some((pSq) => {
        const pf = squareFile(pSq);
        const pr = squareRank(pSq);
        return Math.abs(pf - f) === 1 && (side === 'w' ? pr > r : pr < r);
      });
      if (!chaseable) {
        motifs.push({
          id: 'outpost',
          side,
          squares: [makeSquare(sq)],
          priority: 85,
        });
        break;
      }
    }
  }

  // 3. Rook on 7th/2nd rank & open file
  for (const side of ['w', 'b'] as PieceColor[]) {
    if (!isSideIncluded(side)) continue;
    const opp: PieceColor = side === 'w' ? 'b' : 'w';
    const seventhRank = side === 'w' ? 6 : 1;
    const oppKingSq = board.kingOf(opp === 'w' ? 'white' : 'black');
    const oppHasTargetsOnSeventh =
      (oppKingSq !== undefined && (side === 'w' ? squareRank(oppKingSq) >= 6 : squareRank(oppKingSq) <= 1)) ||
      pawnsByColor[opp].some((pSq) => squareRank(pSq) === seventhRank);

    for (const rSq of rooksByColor[side]) {
      if (squareRank(rSq) === seventhRank && oppHasTargetsOnSeventh) {
        motifs.push({
          id: 'rookSeventhRank',
          side,
          squares: [makeSquare(rSq)],
          priority: 80,
        });
        break;
      }
    }
    for (const rSq of rooksByColor[side]) {
      const f = squareFile(rSq);
      if (!fileHasPawn(f)) {
        motifs.push({
          id: 'rookOpenFile',
          side,
          squares: [makeSquare(rSq)],
          priority: 55,
        });
        break;
      }
    }
  }

  // 4. Bad bishop vs good knight
  for (const side of ['w', 'b'] as PieceColor[]) {
    if (!isSideIncluded(side)) continue;
    const opp: PieceColor = side === 'w' ? 'b' : 'w';
    if (bishopsByColor[side].length === 0 || knightsByColor[opp].length === 0) continue;
    for (const bSq of bishopsByColor[side]) {
      const bColor = squareColor(bSq);
      const blockedOwnPawns = pawnsByColor[side].filter((pSq) => squareColor(pSq) === bColor).length;
      const oppActiveKnight = knightsByColor[opp].find((nSq) => {
        const nf = squareFile(nSq);
        const nr = squareRank(nSq);
        return nf >= 2 && nf <= 5 && nr >= 2 && nr <= 5 && squareColor(nSq) !== bColor;
      });
      if (blockedOwnPawns >= 3 && oppActiveKnight !== undefined) {
        motifs.push({
          id: 'badBishopVsGoodKnight',
          side,
          squares: [makeSquare(bSq), makeSquare(oppActiveKnight)],
          priority: 72,
        });
        break;
      }
    }
  }

  // 5. Exposed king (uncastled in open center or shattered castled shield)
  for (const side of ['w', 'b'] as PieceColor[]) {
    if (!isSideIncluded(side)) continue;
    const opp: PieceColor = side === 'w' ? 'b' : 'w';
    const kSq = board.kingOf(side === 'w' ? 'white' : 'black');
    if (kSq === undefined) continue;
    const kFile = squareFile(kSq);
    const kRank = squareRank(kSq);
    const oppHeavy = queensByColor[opp].length > 0 && rooksByColor[opp].length + knightsByColor[opp].length + bishopsByColor[opp].length >= 1;
    if (!oppHeavy) continue;

    const homeCenter = side === 'w' ? kRank === 0 && kFile >= 3 && kFile <= 5 : kRank === 7 && kFile >= 3 && kFile <= 5;
    if (homeCenter && nonPawnCount >= 10 && !fileHasPawn(kFile)) {
      motifs.push({
        id: 'exposedKing',
        side,
        squares: [makeSquare(kSq)],
        priority: 78,
      });
      continue;
    }

    const castledKingside = side === 'w' ? kRank === 0 && kFile >= 6 : kRank === 7 && kFile >= 6;
    const castledQueenside = side === 'w' ? kRank === 0 && kFile <= 2 : kRank === 7 && kFile <= 2;
    if (castledKingside || castledQueenside) {
      const shieldFiles = castledKingside ? [5, 6, 7] : [0, 1, 2];
      const shieldCount = pawnsByColor[side].filter((pSq) => {
        const pf = squareFile(pSq);
        const pr = squareRank(pSq);
        const onShieldRank = side === 'w' ? pr === 1 || pr === 2 : pr === 6 || pr === 5;
        return shieldFiles.includes(pf) && onShieldRank;
      }).length;
      if (shieldCount <= 1) {
        motifs.push({
          id: 'exposedKing',
          side,
          squares: [makeSquare(kSq)],
          priority: 74,
        });
      }
    }
  }

  // 6. Active endgame king (queenless, <= 10 pieces, centralized ranks 4-6 / c..f)
  if (queensByColor.w.length === 0 && queensByColor.b.length === 0 && totalPieces <= 10) {
    for (const side of ['w', 'b'] as PieceColor[]) {
      if (!isSideIncluded(side)) continue;
      const kSq = board.kingOf(side === 'w' ? 'white' : 'black');
      if (kSq === undefined) continue;
      const kf = squareFile(kSq);
      const kr = squareRank(kSq);
      if (kf >= 2 && kf <= 5 && kr >= 3 && kr <= 5) {
        motifs.push({
          id: 'activeEndgameKing',
          side,
          squares: [makeSquare(kSq)],
          priority: 65,
        });
      }
    }
  }

  // Deduplicate by id + side and sort highest priority first
  const dedup = new Map<string, PositionalMotifEvidence>();
  for (const m of motifs) {
    const key = `${m.id}:${m.side}`;
    if (!dedup.has(key) || (dedup.get(key)!.priority < m.priority)) {
      dedup.set(key, m);
    }
  }
  return Array.from(dedup.values()).sort((a, b) => b.priority - a.priority);
}

/**
 * Convenience helper returning true when a position is a drawish opposite-colored bishop endgame.
 */
export function hasDrawishOppositeColoredBishops(fen: string): boolean {
  const motifs = detectPositionalMotifs(fen);
  return motifs.some((m) => m.id === 'oppositeColoredBishops' && m.fortressDrawish);
}

/**
 * Utility helper to inspect whether a named square contains a protected knight/bishop outpost.
 */
export function isOutpostSquare(fen: string, sqName: string, side: PieceColor): boolean {
  const sq = parseSquare(sqName);
  if (sq === undefined) return false;
  return detectPositionalMotifs(fen, side).some(
    (m) => m.id === 'outpost' && m.squares.includes(sqName)
  );
}

export const POSITIONAL_MOTIF_IDS: PositionalMotifId[] = [
  'outpost',
  'rookSeventhRank',
  'rookOpenFile',
  'badBishopVsGoodKnight',
  'exposedKing',
  'activeEndgameKing',
  'oppositeColoredBishops',
];

export { FILE_LETTERS as POSITIONAL_FILE_LETTERS };
