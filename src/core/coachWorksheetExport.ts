import { getTurnFromFen } from './chessRules';
import { formatCanonicalEval } from './evalFormat';
import { getMainlineNodes } from './gameTree';
import { renderMiniBoardSvgHtml } from './pdfDiagrams';
import { escHtml, formatSanToFanHtml, wrapDossierDocument } from './pdfPrintTheme';
import type { GameTree, LanguageId, MoveNode } from '../types/chess';

export interface CoachWorksheetPuzzle {
  index: number;
  ply: number;
  fen: string;
  moveNumber: number;
  turn: 'w' | 'b';
  playedSan: string;
  bestSan: string | null;
  evalLabel: string;
  classification: string;
}

function extractBestMoveHint(tree: GameTree, prevNode: MoveNode, playedNode: MoveNode): string | null {
  // Prefer a stronger sibling variation if one exists at prevNode
  const siblingIds = prevNode.children ?? [];
  for (const childId of siblingIds) {
    if (childId === playedNode.id) continue;
    const sib = tree.nodes[childId];
    if (sib && sib.san) return sib.san;
  }
  const comment = playedNode.comment || '';
  const match = /\b(?:best|better|beter)\s*[:=]?\s*([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O-O|O-O)/i.exec(
    comment
  );
  if (match?.[1]) return match[1];
  return null;
}

export function extractCoachWorksheetPuzzles(tree: GameTree, maxPuzzles = 6): CoachWorksheetPuzzle[] {
  const mainline = getMainlineNodes(tree);
  const candidates: Array<{ node: MoveNode; prev: MoveNode; ply: number }> = [];

  // Respect opening theory threshold (ply > 6) so early openings are never flagged as blunders
  for (let i = 7; i < mainline.length; i++) {
    const node = mainline[i];
    const prev = mainline[i - 1];
    const nags = node.nags ?? [];
    const nagCls = nags.includes(4)
      ? 'blunder'
      : nags.includes(2)
        ? 'mistake'
        : nags.includes(6)
          ? 'inaccuracy'
          : nags.includes(3)
            ? 'brilliant'
            : nags.includes(1)
              ? 'great'
              : undefined;
    const effectiveCls =
      node.classification === 'blunder' ||
      node.classification === 'mistake' ||
      node.classification === 'inaccuracy' ||
      node.classification === 'brilliant' ||
      node.classification === 'great'
        ? node.classification
        : nagCls;
    if (effectiveCls) {
      candidates.push({ node: { ...node, classification: effectiveCls }, prev, ply: i });
    }
  }

  // Fallback to evenly spaced middlegame positions if game has not been batch-reviewed yet
  if (candidates.length === 0 && mainline.length > 8) {
    const start = 7;
    const step = Math.max(2, Math.floor((mainline.length - start) / Math.min(4, maxPuzzles)));
    for (let i = start; i < mainline.length && candidates.length < maxPuzzles; i += step) {
      candidates.push({ node: mainline[i], prev: mainline[i - 1], ply: i });
    }
  }

  return candidates.slice(0, maxPuzzles).map(({ node, prev, ply }, idx) => ({
    index: idx + 1,
    ply,
    fen: prev.fen,
    moveNumber: node.moveNumber ?? Math.ceil(ply / 2),
    turn: getTurnFromFen(prev.fen),
    playedSan: node.san,
    bestSan:
      node.classification === 'brilliant' || node.classification === 'great'
        ? node.san
        : extractBestMoveHint(tree, prev, node),
    evalLabel: formatCanonicalEval(node.evalCp ?? null, node.evalMate ?? null),
    classification: node.classification ?? 'turning point',
  }));
}

function localizeClassification(cls: string, isNl: boolean): string {
  switch (cls) {
    case 'blunder':
      return isNl ? 'Blunder (??)' : 'Blunder (??)';
    case 'mistake':
      return isNl ? 'Fout (?)' : 'Mistake (?)';
    case 'inaccuracy':
      return isNl ? 'Onnauwkeurigheid (?!)' : 'Inaccuracy (?!)';
    case 'brilliant':
      return isNl ? 'Briljant (!!)' : 'Brilliant (!!)';
    case 'great':
      return isNl ? 'Sterke zet (!)' : 'Great Move (!)';
    default:
      return isNl ? 'Keerpunt' : 'Turning Point';
  }
}

/**
 * Generates a print-ready A4 Spoiler-Free Coach Worksheet using the shared Warm Atelier
 * print theme and crisp classical vector-SVG diagrams (zero OS Unicode glyphs).
 * Page 1 contains ONLY diagrams (auto-flipped for Black to move with coordinates) and
 * student answer boxes. Page 2 holds the separate Answer Key highlighting played mistake vs. better continuation.
 */
export function buildCoachWorksheetHtml(tree: GameTree, lang: LanguageId): string {
  const isNl = lang === 'nl';
  const puzzles = extractCoachWorksheetPuzzles(tree, 6);
  const white = escHtml(tree.headers.White || (isNl ? 'Wit' : 'White'));
  const black = escHtml(tree.headers.Black || (isNl ? 'Zwart' : 'Black'));
  const title = isNl ? 'Spoilervrij Werkblad' : 'Spoiler-Free Coach Worksheet';
  const exWord = isNl
    ? puzzles.length === 1 ? 'opgave' : 'opgaven'
    : puzzles.length === 1 ? 'exercise' : 'exercises';
  const subtitle = `${white} — ${black} · ${puzzles.length} ${exWord}`;

  const cardsHtml =
    puzzles.length === 0
      ? `<div class="callout-box"><div class="callout-body">${
          isNl
            ? 'Geen opgaven gevonden na zet 3. Voeg eerst een langere of geanalyseerde partij in.'
            : 'No exercises found after move 3. Load a longer or analyzed game first.'
        }</div></div>`
      : puzzles
          .map(
            (p) => `
      <div class="ws-card">
        <div class="ws-card-head">
          <span class="ws-num">#${p.index}</span>
          <span class="ws-stm">${
            p.turn === 'w'
              ? isNl
                ? 'Wit aan zet'
                : 'White to move'
              : isNl
                ? 'Zwart aan zet'
                : 'Black to move'
          }</span>
        </div>
        <div class="ws-board-wrap">
          ${renderMiniBoardSvgHtml(p.fen, 208, {
            orientation: p.turn,
            showCoordinates: true,
            editorialBwPalette: true,
            showTurnIndicator: true,
            lang,
          })}
        </div>
        <div class="ws-answer-box">
          <div class="ws-answer-label">${isNl ? 'Jouw plan &amp; beste zet:' : 'Your plan &amp; best move:'}</div>
          <div class="ws-line"></div>
          <div class="ws-line"></div>
        </div>
      </div>`
          )
          .join('\n');

  const keyRowsHtml = puzzles
    .map((p) => {
      const moveTag = `${p.moveNumber}${p.turn === 'w' ? '.' : '...'}`;
      const playedFan = formatSanToFanHtml(p.playedSan);
      const bestCell = p.bestSan
        ? `<strong>${formatSanToFanHtml(p.bestSan)}</strong>`
        : `<span style="color:#4A433B;">${isNl ? 'Zoek sterkere variant in Studio' : 'Review stronger line in Studio'}</span>`;
      return `<tr>
        <td class="num mono"><strong>#${p.index}</strong></td>
        <td class="mono">${escHtml(moveTag)}</td>
        <td>${playedFan} <span style="color:#4A433B;">— ${escHtml(localizeClassification(p.classification, isNl))}</span></td>
        <td>${bestCell}</td>
        <td class="num mono">${escHtml(p.evalLabel)}</td>
      </tr>`;
    })
    .join('\n');

  const bodyHtml = `
    <style>
      .ws-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 10px; }
      .ws-card { border: 1px solid #C9BFB0; border-radius: 3px; padding: 10px; background: #FFFFFF; break-inside: avoid; }
      .ws-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding-bottom: 4px; border-bottom: 1px solid #E2D8C8; }
      .ws-num { font-family: "JetBrains Mono", Consolas, monospace; font-size: 12px; font-weight: 700; color: #1A1612; }
      .ws-stm { font-size: 11px; font-weight: 600; color: #4A433B; }
      .ws-board-wrap { display: flex; justify-content: center; margin: 4px 0 8px; }
      .ws-answer-box { margin-top: 4px; }
      .ws-answer-label { font-size: 10px; font-weight: 600; color: #4A433B; margin-bottom: 8px; }
      .ws-line { border-bottom: 1px dashed #B5AA99; height: 14px; margin-bottom: 4px; }
      .ws-key { page-break-before: always; break-before: page; padding-top: 8px; }
    </style>
    <section class="student-sheet">
      <div class="callout-box">
        <div class="callout-body">${
          isNl
            ? 'Spoilervrij leerlingblad — evaluaties en gespeelde fouten staan pas op het losse antwoordenblad op pagina 2.'
            : 'Spoiler-free student sheet — evaluations and played mistakes appear only on the separate Answer Key on page 2.'
        }</div>
      </div>
      <div class="ws-grid">${cardsHtml}</div>
    </section>
    <section class="ws-key">
      <h2>${isNl ? 'Antwoordenblad' : 'Answer Key'}</h2>
      <table>
        <thead>
          <tr>
            <th class="num">#</th>
            <th>${isNl ? 'Zet' : 'Move'}</th>
            <th>${isNl ? 'Gespeelde zet (fout)' : 'Played Move (issue)'}</th>
            <th>${isNl ? 'Beter alternatief' : 'Better Continuation'}</th>
            <th class="num">${isNl ? 'Eval' : 'Eval'}</th>
          </tr>
        </thead>
        <tbody>${keyRowsHtml}</tbody>
      </table>
    </section>
  `;

  return wrapDossierDocument({
    lang,
    title,
    subtitle,
    bodyHtml,
  });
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
