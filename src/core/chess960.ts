import { makeFen, parseFen } from 'chessops/fen';
import { INITIAL_FEN } from './chessRules';

const BACK_RANK_LEN = 8;

/**
 * Generates the White back rank (8 uppercase piece letters) for Scharnagl
 * starting position #0..#959. #518 === "RNBQKBNR".
 */
export function generateChess960BackRank(spIndex: number): string {
  const n0 = Math.max(0, Math.min(959, Math.floor(spIndex)));
  const board: string[] = new Array(BACK_RANK_LEN).fill('');

  // Light-squared bishop (odd files: b=1, d=3, f=5, h=7)
  const n1 = Math.floor(n0 / 4);
  const b1 = (n0 % 4) * 2 + 1;
  board[b1] = 'B';

  // Dark-squared bishop (even files: a=0, c=2, e=4, g=6)
  const n2 = Math.floor(n1 / 4);
  const b2 = (n1 % 4) * 2;
  board[b2] = 'B';

  // Queen on remaining 6 empty squares
  const n3 = Math.floor(n2 / 6);
  const qIdx = n2 % 6;
  const emptyAfterBishops = board
    .map((p, i) => (p === '' ? i : -1))
    .filter((i) => i >= 0);
  board[emptyAfterBishops[qIdx]] = 'Q';

  // Two knights on remaining 5 empty squares (10 combinations)
  const KNIGHT_PAIRS: ReadonlyArray<[number, number]> = [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [1, 2], [1, 3], [1, 4],
    [2, 3], [2, 4],
    [3, 4],
  ];
  const emptyAfterQueen = board
    .map((p, i) => (p === '' ? i : -1))
    .filter((i) => i >= 0);
  const [k1, k2] = KNIGHT_PAIRS[n3 % 10];
  board[emptyAfterQueen[k1]] = 'N';
  board[emptyAfterQueen[k2]] = 'N';

  // Remaining 3 empty squares are always R - K - R
  const remaining = board
    .map((p, i) => (p === '' ? i : -1))
    .filter((i) => i >= 0);
  board[remaining[0]] = 'R';
  board[remaining[1]] = 'K';
  board[remaining[2]] = 'R';

  return board.join('');
}

/**
 * Generates canonical X-FEN / Chess960 FEN for Scharnagl index #0..#959.
 * Position #518 returns standard INITIAL_FEN with standard KQkq castling rights.
 */
export function generateChess960Fen(spIndex: number): string {
  const idx = Math.max(0, Math.min(959, Math.floor(spIndex)));
  if (idx === 518) return INITIAL_FEN;

  const whiteRank = generateChess960BackRank(idx);
  const blackRank = whiteRank.toLowerCase();

  // Compute X-FEN file-letter castling rights (outer rook files)
  const rookFiles: string[] = [];
  for (let i = 0; i < 8; i++) {
    if (whiteRank[i] === 'R') rookFiles.push(String.fromCharCode(65 + i));
  }
  const castlingUpper = rookFiles.length === 2 ? `${rookFiles[1]}${rookFiles[0]}` : 'KQkq';
  const castling = `${castlingUpper}${castlingUpper.toLowerCase()}`;
  const rawFen = `${blackRank}/pppppppp/8/8/8/8/PPPPPPPP/${whiteRank} w ${castling} - 0 1`;
  const parsed = parseFen(rawFen);
  if (parsed.isOk) {
    return makeFen(parsed.unwrap());
  }
  return rawFen;
}

export function randomChess960Sp(): number {
  return Math.floor(Math.random() * 960);
}

const BACK_RANK_CACHE: Map<string, number> = (() => {
  const m = new Map<string, number>();
  for (let i = 0; i < 960; i++) {
    m.set(generateChess960BackRank(i), i);
  }
  return m;
})();

/**
 * Identifies the Scharnagl starting position number (#0..#959) from a starting FEN.
 * Returns null if the position is not a symmetric Chess960 starting position.
 */
export function identifyChess960Sp(fen: string): number | null {
  if (!fen) return null;
  const placement = fen.trim().split(/\s+/)[0];
  if (!placement) return null;
  const ranks = placement.split('/');
  if (ranks.length !== 8) return null;
  if (ranks[1] !== 'pppppppp' || ranks[6] !== 'PPPPPPPP') return null;
  if (ranks[2] !== '8' || ranks[3] !== '8' || ranks[4] !== '8' || ranks[5] !== '8') return null;
  if (ranks[0] !== ranks[7].toLowerCase()) return null;
  const sp = BACK_RANK_CACHE.get(ranks[7]);
  return sp !== undefined ? sp : null;
}

export function isChess960Game(
  headers?: Record<string, string | undefined>,
  startFen?: string
): boolean {
  const v = (headers?.Variant ?? '').trim().toLowerCase();
  if (v === 'chess960' || v === 'fide960' || v === 'chess 960') return true;
  if (v.includes('960')) return true;

  const candidateFen = (startFen || headers?.FEN || '').trim();
  if (!candidateFen) return false;
  const parts = candidateFen.split(/\s+/);
  const castling = parts[2] ?? '';
  // X-FEN file-letter castling rights (A-H / a-h) unambiguously indicate Chess960
  if (/[A-Ha-h]/.test(castling)) return true;

  const sp = identifyChess960Sp(candidateFen);
  return sp !== null && sp !== 518;
}
