import { getBoardPieces, getTurnFromFen } from './chessRules';
import { getExportPieceDataUri, getExportPieceStyle } from './exportPieceVectors';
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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawShamataCrownIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isDark: boolean
): void {
  const s = size / 44;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Outer seal frame (matches getInlineFallbackLogoSvg geometry)
  drawRoundedRectPath(ctx, 0, 0, 44, 44, 12);
  ctx.fillStyle = isDark ? '#231F1B' : '#F5F0E6';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = isDark ? '#8C6B3D' : '#B69973';
  ctx.stroke();

  // Inner hairline frame
  drawRoundedRectPath(ctx, 3.5, 3.5, 37, 37, 9);
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = isDark ? '#C99A5B' : '#7A5218';
  ctx.stroke();

  // Shamata crown mark + base bar
  ctx.beginPath();
  ctx.moveTo(13, 27.5);
  ctx.lineTo(10.5, 17.5);
  ctx.lineTo(17.2, 21.5);
  ctx.lineTo(22, 13.5);
  ctx.lineTo(26.8, 21.5);
  ctx.lineTo(33.5, 17.5);
  ctx.lineTo(31, 27.5);
  ctx.closePath();
  ctx.lineWidth = 2.3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = isDark ? '#C99A5B' : '#6B4718';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, 31);
  ctx.lineTo(30, 31);
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawMuseumFrameAndCoords(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  opts: MuseumGameCardOptions
): { boardX: number; boardY: number; boardSize: number; sqSize: number; flip: boolean; accent: string; textMuted: string } {
  const isDark = Boolean(opts.darkTheme);
  const matBg = isDark ? '#161514' : '#F6F1E7';
  const cardBorder = isDark ? '#544A3D' : '#CFC3AF';
  const textPrimary = isDark ? '#F3ECE0' : '#1E1A16';
  const textMuted = isDark ? '#ACA397' : '#574E44';
  const accent = isDark ? '#C99A5B' : '#8A5D1F';
  const lightSq = isDark ? '#E5DAC8' : '#EFE7D8';
  const darkSq = isDark ? '#8E7255' : '#9E7F61';
  const coordColor = isDark ? '#B9AE9E' : '#4A433B';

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
  const headerLine = `${opts.whiteName || (opts.lang === 'nl' ? 'Wit' : 'White')}  —  ${opts.blackName || (opts.lang === 'nl' ? 'Zwart' : 'Black')}${opts.moveLabel ? `   ·   ${opts.moveLabel}` : ''}`;
  ctx.fillText(headerLine, 540, 232);

  // 8x8 Board (800x800 centered with room for crisp a-h / 1-8 gallery coordinates)
  const boardX = 140;
  const boardY = 276;
  const boardSize = 800;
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

  // Board coordinates (a-h / 1-8) so flipped Black-to-move positions remain crystal clear
  const flip = getTurnFromFen(opts.fen) === 'b';
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  ctx.fillStyle = coordColor;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let col = 0; col < 8; col++) {
    const fileChar = files[flip ? 7 - col : col];
    ctx.fillText(fileChar, boardX + col * sqSize + sqSize / 2, boardY + boardSize + 34);
  }
  for (let row = 0; row < 8; row++) {
    const rankNum = String(flip ? row + 1 : 8 - row);
    ctx.fillText(rankNum, boardX - 34, boardY + row * sqSize + sqSize / 2);
  }

  // Footer with full FEN (preserving castling & en-passant rights)
  ctx.fillStyle = textMuted;
  ctx.font = '400 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  const coreFen = opts.fen.split(/\s+/).slice(0, 4).join(' ');
  ctx.fillText(coreFen.slice(0, 56), boardX, 1185);

  if (opts.includeSignature !== false) {
    drawShamataCrownIcon(ctx, boardX + boardSize - 42, 1164, 42, isDark);
  }

  return { boardX, boardY, boardSize, sqSize, flip, accent, textMuted };
}

function drawContactShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, sqSize: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 18, 16, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + sqSize * 0.34, sqSize * 0.31, sqSize * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Synchronous canvas builder for unit tests and fast metadata previews (zero OS Unicode glyphs).
 * For PNG downloads in Electron/Chromium, prefer `renderMuseumGameCardCanvasAsync()` which
 * rasterizes crisp Apache-2.0 classical Chessnut SVG pieces via `data:image/svg+xml;base64,...`.
 */
export function renderMuseumGameCardCanvas(opts: MuseumGameCardOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const { boardX, boardY, sqSize, flip } = drawMuseumFrameAndCoords(ctx, canvas, opts);
  const pieces = getBoardPieces(opts.fen);
  for (const p of pieces) {
    const col = flip ? 7 - p.file : p.file;
    const row = flip ? p.rank : 7 - p.rank;
    const cx = boardX + col * sqSize + sqSize / 2;
    const cy = boardY + row * sqSize + sqSize / 2;
    drawContactShadow(ctx, cx, cy, sqSize);
  }
  return canvas;
}

function loadDataUriImage(dataUri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUri;
  });
}

/**
 * High-DPI 1080x1350 "Museumdruk" PNG game card renderer using classical vector SVG pieces
 * rasterized safely from in-memory data URIs (zero OS Unicode, zero file:// canvas taint).
 */
export async function renderMuseumGameCardCanvasAsync(
  opts: MuseumGameCardOptions
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.catch(
      () => undefined
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const { boardX, boardY, sqSize, flip } = drawMuseumFrameAndCoords(ctx, canvas, opts);
  const pieces = getBoardPieces(opts.fen);
  const imgCache = new Map<string, HTMLImageElement>();

  const exportStyle = getExportPieceStyle();
  const uniqueKeys = new Set(pieces.map((p) => `${p.color}-${p.role}`));
  await Promise.all(
    Array.from(uniqueKeys).map(async (k) => {
      const [color, role] = k.split('-') as ['w' | 'b', string];
      const uri = getExportPieceDataUri(role, color, exportStyle, `mc-${color}-${role}`);
      const img = await loadDataUriImage(uri);
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => undefined);
      }
      imgCache.set(k, img);
    })
  );

  for (const p of pieces) {
    const col = flip ? 7 - p.file : p.file;
    const row = flip ? p.rank : 7 - p.rank;
    const x = boardX + col * sqSize;
    const y = boardY + row * sqSize;
    drawContactShadow(ctx, x + sqSize / 2, y + sqSize / 2, sqSize);
    const img = imgCache.get(`${p.color}-${p.role}`);
    if (img) {
      const pad = sqSize * 0.05;
      ctx.drawImage(img, x + pad, y + pad, sqSize - pad * 2, sqSize - pad * 2);
    }
  }

  return canvas;
}

export async function downloadMuseumGameCardPng(opts: MuseumGameCardOptions): Promise<string> {
  const canvas = await renderMuseumGameCardCanvasAsync(opts);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `shamata-card-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return getMuseumCardAltText(opts);
}
