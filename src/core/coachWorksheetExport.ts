import { getBoardPieces, getTurnFromFen } from './chessRules';
import { formatCanonicalEval } from './evalFormat';
import { getMainlineNodes } from './gameTree';
import type { GameTree, LanguageId, MoveNode } from '../types/chess';

const UNICODE_PIECES: Readonly<Record<string, string>> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const ROLE_CODE: Readonly<Record<string, string>> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMiniBoardHtml(fen: string): string {
  const pieces = getBoardPieces(fen);
  const bySq = new Map(pieces.map((p) => [`${p.file},${p.rank}`, p]));
  let cells = '';
  for (let row = 7; row >= 0; row--) {
    for (let file = 0; file < 8; file++) {
      const isLight = (row + file) % 2 === 1;
      const p = bySq.get(`${file},${row}`);
      const glyph = p ? UNICODE_PIECES[`${p.color}${ROLE_CODE[p.role] ?? p.role[0]}`] ?? '' : '';
      cells += `<div class="sq ${isLight ? 'l' : 'd'}">${glyph}</div>`;
    }
  }
  return `<div class="board">${cells}</div>`;
}

export interface CoachWorksheetPuzzle {
  index: number;
  fen: string;
  moveNumber: number;
  turn: 'w' | 'b';
  playedSan: string;
  evalLabel: string;
  classification: string;
}

export function extractCoachWorksheetPuzzles(tree: GameTree, maxPuzzles = 6): CoachWorksheetPuzzle[] {
  const mainline = getMainlineNodes(tree);
  const candidates: Array<{ node: MoveNode; prevFen: string }> = [];

  for (let i = 1; i < mainline.length; i++) {
    const node = mainline[i];
    const prev = mainline[i - 1];
    if (
      node.classification === 'blunder' ||
      node.classification === 'mistake' ||
      node.classification === 'inaccuracy'
    ) {
      candidates.push({ node, prevFen: prev.fen });
    }
  }

  // Fallback to evenly spaced middlegame positions if game has not been batch-reviewed yet
  if (candidates.length === 0 && mainline.length > 6) {
    const step = Math.max(2, Math.floor((mainline.length - 4) / Math.min(4, maxPuzzles)));
    for (let i = 4; i < mainline.length && candidates.length < maxPuzzles; i += step) {
      candidates.push({ node: mainline[i], prevFen: mainline[i - 1].fen });
    }
  }

  return candidates.slice(0, maxPuzzles).map(({ node, prevFen }, idx) => ({
    index: idx + 1,
    fen: prevFen,
    moveNumber: node.moveNumber ?? 1,
    turn: getTurnFromFen(prevFen),
    playedSan: node.san,
    evalLabel: formatCanonicalEval(node.evalCp ?? null, node.evalMate ?? null),
    classification: node.classification ?? 'turning point',
  }));
}

/**
 * Generates a print-ready A4 Spoiler-Free Coach Worksheet HTML document.
 * Page 1 contains ONLY diagrams, side-to-move, and student answer boxes (ZERO evals or moves).
 * Page 2 (page-break-before: always) contains the separate Answer Key.
 */
export function buildCoachWorksheetHtml(tree: GameTree, lang: LanguageId): string {
  const isNl = lang === 'nl';
  const puzzles = extractCoachWorksheetPuzzles(tree, 6);
  const white = escapeHtml(tree.headers.White || (isNl ? 'Wit' : 'White'));
  const black = escapeHtml(tree.headers.Black || (isNl ? 'Zwart' : 'Black'));
  const title = isNl ? 'Spoilervrij Werkblad' : 'Spoiler-Free Coach Worksheet';

  const cardsHtml = puzzles
    .map(
      (p) => `
      <div class="card">
        <div class="card-head">
          <span class="num">#${p.index}</span>
          <span class="stm">${p.turn === 'w' ? (isNl ? 'Wit aan zet' : 'White to move') : (isNl ? 'Zwart aan zet' : 'Black to move')}</span>
        </div>
        ${renderMiniBoardHtml(p.fen)}
        <div class="answer-box">${isNl ? 'Jouw plan & zet:' : 'Your plan & move:'}</div>
      </div>`
    )
    .join('\n');

  const keyHtml = puzzles
    .map(
      (p) =>
        `<li><strong>#${p.index} (${p.moveNumber}${p.turn === 'w' ? '.' : '...'}):</strong> ${escapeHtml(p.playedSan)} — ${escapeHtml(p.classification)} (${escapeHtml(p.evalLabel)})</li>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${white} vs ${black}</title>
<style>
  body { font-family: Georgia, serif; color: #1E1A16; margin: 24px; background: #fff; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .meta { color: #665B4F; font-size: 12px; margin-bottom: 18px; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
  .card { border: 1px solid #C9BFB0; border-radius: 4px; padding: 10px; break-inside: avoid; }
  .card-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 8px; }
  .board { display: grid; grid-template-columns: repeat(8, 28px); grid-template-rows: repeat(8, 28px); border: 1px solid #3A3229; width: 224px; margin: 0 auto; }
  .sq { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-size: 21px; line-height: 1; }
  .sq.l { background: #F1E9DB; }
  .sq.d { background: #C2AA8C; }
  .answer-box { margin-top: 8px; border-top: 1px dashed #B5AA99; padding-top: 6px; font-size: 11px; color: #6D6256; height: 26px; }
  .answer-key { page-break-before: always; padding-top: 12px; }
  .answer-key li { margin-bottom: 6px; font-size: 13px; }
</style>
</head>
<body>
  <section class="student-sheet">
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">${white} — ${black} · ${puzzles.length} ${isNl ? 'opgaven' : 'exercises'}</div>
    <div class="grid">${cardsHtml}</div>
  </section>
  <section class="answer-key">
    <h2>${isNl ? 'Antwoordenblad' : 'Answer Key'}</h2>
    <ul>${keyHtml}</ul>
  </section>
</body>
</html>`;
}

export function downloadCoachWorksheetHtml(tree: GameTree, lang: LanguageId): void {
  const html = buildCoachWorksheetHtml(tree, lang);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `shamata-worksheet-${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
