import { getBoardPieces, getTurnFromFen } from './chessRules';
import type { LanguageId } from '../types/chess';

export interface MuseumGameCardOptions {
  fen: string;
  lang: LanguageId;
  whiteName: string;
  blackName: string;
  moveLabel?: string;
  event?: string;
  includeSignature?: boolean;
  darkTheme?: boolean;
}

const SOLID_GLYPH: Readonly<Record<string, string>> = {
  pawn: '♟',
  knight: '♞',
  bishop: '♝',
  rook: '♜',
  queen: '♛',
  king: '♚',
};

export function getMuseumCardPrompt(fen: string, lang: LanguageId): string {
  const turn = getTurnFromFen(fen);
  if (lang === 'nl') {
    return turn === 'w' ? 'Wat speel jij met Wit?' : 'Wat speel jij met Zwart?';
  }
  return turn === 'w' ? 'What would you play as White?' : 'What would you play as Black?';
}

export function getMuseumCardAltText(opts: MuseumGameCardOptions): string {
  const prompt = getMuseumCardPrompt(opts.fen, opts.lang);
  return `${prompt} — ${opts.whiteName} vs ${opts.blackName}${opts.moveLabel ? ` (${opts.moveLabel})` : ''}`;
}

/**
 * Renders a high-DPI 1080x1350 "Museumdruk" PNG game card using HTML5 Canvas.
 * Offline-first: zero network requests, optional subtle corner signature ("Shamata · free").
 */
export function renderMuseumGameCardCanvas(opts: MuseumGameCardOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isDark = Boolean(opts.darkTheme);
  const matBg = isDark ? '#161514' : '#F6F1E7';
  const cardBorder = isDark ? '#544A3D' : '#CFC3AF';
  const textPrimary = isDark ? '#F3ECE0' : '#1E1A16';
  const textMuted = isDark ? '#ACA397' : '#655A4D';
  const accent = isDark ? '#C99A5B' : '#8C5B20';
  const lightSq = isDark ? '#E5DAC8' : '#EFE7D8';
  const darkSq = isDark ? '#8E7255' : '#9E7F61';

  // Background museum mat
  ctx.fillStyle = matBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle double gallery border
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 996, 1266);
  ctx.lineWidth = 1;
  ctx.strokeRect(54, 54, 972, 1242);

  // Header prompt (Cormorant Garamond serif)
  ctx.fillStyle = accent;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText((opts.event || 'CRITICAL MOMENT').toUpperCase(), 540, 118);

  ctx.fillStyle = textPrimary;
  ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(getMuseumCardPrompt(opts.fen, opts.lang), 540, 184);

  // Player strip
  ctx.fillStyle = textMuted;
  ctx.font = '500 26px "Inter", "Segoe UI", sans-serif';
  const headerLine = `${opts.whiteName || 'White'}  —  ${opts.blackName || 'Black'}${opts.moveLabel ? `   ·   ${opts.moveLabel}` : ''}`;
  ctx.fillText(headerLine, 540, 232);

  // 8x8 Board (840x840 centered at x=120, y=276)
  const boardX = 120;
  const boardY = 276;
  const boardSize = 840;
  const sqSize = boardSize / 8;

  ctx.fillStyle = isDark ? '#2B241D' : '#4A3B2D';
  ctx.fillRect(boardX - 10, boardY - 10, boardSize + 20, boardSize + 20);

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const isLight = (r + f) % 2 === 0;
      ctx.fillStyle = isLight ? lightSq : darkSq;
      ctx.fillRect(boardX + f * sqSize, boardY + r * sqSize, sqSize, sqSize);
    }
  }

  // Pieces with subtle material-bound contact shadows (auto-flipped when Black to move)
  const pieces = getBoardPieces(opts.fen);
  const flip = getTurnFromFen(opts.fen) === 'b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(sqSize * 0.78)}px "Segoe UI Symbol", "Apple Symbols", serif`;

  for (const p of pieces) {
    const col = flip ? 7 - p.file : p.file;
    const row = flip ? p.rank : 7 - p.rank;
    const cx = boardX + col * sqSize + sqSize / 2;
    const cy = boardY + row * sqSize + sqSize / 2 + 2;
    const glyph = SOLID_GLYPH[p.role] ?? '';

    // Contact shadow ellipse
    ctx.save();
    ctx.fillStyle = 'rgba(20, 18, 16, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + sqSize * 0.27, sqSize * 0.28, sqSize * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.lineJoin = 'round';
    ctx.fillStyle = p.color === 'w' ? '#FFFDF9' : '#191614';
    ctx.strokeStyle = p.color === 'w' ? '#241F1A' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = p.color === 'w' ? 3 : 1.5;
    ctx.strokeText(glyph, cx, cy);
    ctx.fillText(glyph, cx, cy);
  }

  // Footer
  ctx.fillStyle = textMuted;
  ctx.font = '400 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  const shortFen = opts.fen.split(/\s+/).slice(0, 2).join(' ');
  ctx.fillText(shortFen.slice(0, 48), 120, 1185);

  if (opts.includeSignature !== false) {
    ctx.fillStyle = accent;
    ctx.font = '500 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(opts.lang === 'nl' ? 'Shamata · gratis' : 'Shamata · free', 960, 1185);
  }

  return canvas;
}

export async function downloadMuseumGameCardPng(opts: MuseumGameCardOptions): Promise<string> {
  const canvas = renderMuseumGameCardCanvas(opts);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `shamata-card-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return getMuseumCardAltText(opts);
}
