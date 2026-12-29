import type { LanguageId, PieceColor } from '../types/chess';
import { getBoardPieces, getTurnFromFen } from './chessRules';
import {
  getCustomExportPieceDataUri,
  getExportPieceInnerSvg,
  getExportPieceStyle,
  getExportPieceViewBoxSize,
  type ExportPieceStyle,
} from './exportPieceVectors';
import { escHtml } from './pdfPrintTheme';

let diagramUidSeq = 1;
function nextDiagramUid(prefix: string): string {
  diagramUidSeq += 1;
  return `${prefix}-${diagramUidSeq}`;
}

/**
 * Crisp archival vector SVG pieces following the user's selected Export Piece Set
 * (defaults to `ink_print` / Ink Engraving). Zero dependency on OS Unicode chess glyphs!
 */
function renderPieceVectorSvg(
  role: string,
  color: PieceColor,
  style: ExportPieceStyle,
  uniquePrefix: string
): string {
  return getExportPieceInnerSvg(role, color, style, uniquePrefix);
}

export interface MiniBoardPdfArrow {
  from: string;
  to: string;
  color?: string;
  /** Distinguishes mainline plan arrows (solid, filled triangle) from refutation/threat arrows (dashed, open V). */
  kind?: 'plan' | 'refutation';
  dashed?: boolean;
  /** Optional 1..4 circular badge printed with a 1.5px white halo near the arrow origin. */
  badgeNumber?: number;
}

export interface MiniBoardPdfOptions {
  sizePx?: number;
  orientation?: PieceColor;
  highlightSquares?: string[];
  showCoordinates?: boolean;
  arrows?: MiniBoardPdfArrow[];
  showTurnIndicator?: boolean;
  lang?: LanguageId;
  /** B&W laser-safe editorial palette (`#FFFFFF` / `#D9D4CC`). */
  editorialBwPalette?: boolean;
  /** Optional CSS class applied to the root `<svg>` element (e.g. `diagram-svg`). */
  svgClassName?: string;
  /** Optional explicit piece style override; defaults to user's Export Piece Set setting (`ink_print`). */
  pieceStyle?: ExportPieceStyle;
}

function squareToCenter(
  square: string,
  orientation: PieceColor,
  margin: number,
  sq: number
): { x: number; y: number } | null {
  const s = square.trim().toLowerCase();
  if (!/^[a-h][1-8]$/.test(s)) return null;
  const fileIdx = s.charCodeAt(0) - 97;
  const rankIdx = s.charCodeAt(1) - 49;
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? 7 - rankIdx : rankIdx;
  return {
    x: margin + col * sq + sq / 2,
    y: row * sq + sq / 2,
  };
}

/**
 * Pure vector-SVG chess diagram with coordinates, board orientation, last-move highlighting,
 * optional vector arrows, and optional side-to-move pill.
 */
export function renderMiniBoardSvgHtml(
  fen: string,
  sizePx?: number,
  options?: MiniBoardPdfOptions
): string;
export function renderMiniBoardSvgHtml(
  fen: string,
  options?: MiniBoardPdfOptions
): string;
export function renderMiniBoardSvgHtml(
  fen: string,
  sizeOrOptions: number | MiniBoardPdfOptions = 220,
  maybeOptions?: MiniBoardPdfOptions
): string {
  const options: MiniBoardPdfOptions | undefined =
    typeof sizeOrOptions === 'object' ? sizeOrOptions : maybeOptions;
  const rawSize =
    typeof sizeOrOptions === 'number' ? sizeOrOptions : sizeOrOptions?.sizePx;
  const sizePx =
    typeof rawSize === 'number' && Number.isFinite(rawSize)
      ? Math.max(48, rawSize)
      : 220;

  const orientation: PieceColor = options?.orientation ?? 'w';
  const showCoords = options?.showCoordinates !== false;
  const highlightSet = new Set(
    (options?.highlightSquares ?? []).map((s) => s.toLowerCase())
  );

  const pieces = getBoardPieces(fen);
  const bySq = new Map(pieces.map((p) => [p.square.toLowerCase(), p]));
  const margin = showCoords ? Math.max(12, Math.round(sizePx * 0.065)) : 0;
  const boardPx = sizePx - margin;
  const sq = boardPx / 8;
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const rects: string[] = [];
  const pieceSvgs: string[] = [];
  const coordSvgs: string[] = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const fileIdx = orientation === 'w' ? col : 7 - col;
      const rankIdx = orientation === 'w' ? 7 - row : row;
      const sqName = `${files[fileIdx]}${rankIdx + 1}`;
      const isLight = (fileIdx + rankIdx) % 2 === 1;
      const isHighlighted = highlightSet.has(sqName);

      const isBw = Boolean(options?.editorialBwPalette);
      const fill = isHighlighted
        ? isBw
          ? isLight
            ? '#EAE6DE'
            : '#C4BEB3'
          : isLight
            ? '#F2D88F'
            : '#D4AC58'
        : isBw
          ? isLight
            ? '#FFFFFF'
            : '#D9D4CC'
          : isLight
            ? '#F1EADF'
            : '#B89D7E';

      const x = margin + col * sq;
      const y = row * sq;
      rects.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${sq.toFixed(2)}" height="${sq.toFixed(2)}" fill="${fill}" />`
      );

      const piece = bySq.get(sqName);
      if (piece) {
        const pieceStyle = options?.pieceStyle ?? getExportPieceStyle();
        const customUri = getCustomExportPieceDataUri(pieceStyle, piece.role, piece.color);
        if (customUri) {
          const pad = sq * 0.04;
          pieceSvgs.push(
            `<image href="${customUri.replace(/"/g, '&quot;')}" x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${(sq - pad * 2).toFixed(2)}" height="${(sq - pad * 2).toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`
          );
        } else {
          const scale = sq / getExportPieceViewBoxSize(pieceStyle);
          const pUid = `pdfp-${diagramUidSeq}-${sqName}`;
          pieceSvgs.push(
            `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(5)})">${renderPieceVectorSvg(piece.role, piece.color, pieceStyle, pUid)}</g>`
          );
        }
      }
    }
  }

  if (showCoords) {
    const fontSize = Math.max(8, Math.round(margin * 0.65));
    for (let col = 0; col < 8; col++) {
      const fileIdx = orientation === 'w' ? col : 7 - col;
      const cx = margin + col * sq + sq / 2;
      const cy = boardPx + margin * 0.78;
      coordSvgs.push(
        `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-family="JetBrains Mono, Consolas, monospace" font-size="${fontSize}" text-anchor="middle" fill="#4A433B">${files[fileIdx]}</text>`
      );
    }
    for (let row = 0; row < 8; row++) {
      const rankIdx = orientation === 'w' ? 7 - row : row;
      const cx = margin * 0.44;
      const cy = row * sq + sq / 2 + fontSize * 0.35;
      coordSvgs.push(
        `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-family="JetBrains Mono, Consolas, monospace" font-size="${fontSize}" text-anchor="middle" fill="#4A433B">${rankIdx + 1}</text>`
      );
    }
  }

  const arrowDefs: string[] = [];
  const arrowEls: string[] = [];
  const badgeEls: string[] = [];
  const arrows = options?.arrows ?? [];
  if (arrows.length > 0) {
    const uid = nextDiagramUid('mb');
    const markerByKey = new Map<string, string>();
    const isBw = Boolean(options?.editorialBwPalette);

    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      const p1 = squareToCenter(a.from, orientation, margin, sq);
      const p2 = squareToCenter(a.to, orientation, margin, sq);
      if (!p1 || !p2) continue;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;

      const isRefutation = a.kind === 'refutation' || Boolean(a.dashed);
      const defaultColor = isBw
        ? isRefutation
          ? '#5A5A5A'
          : '#1F1F1F'
        : isRefutation
          ? '#9E2A22'
          : '#1F6E4A';
      const rawColor = (a.color || defaultColor).trim();
      const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : defaultColor;
      const effectiveColor = isBw
        ? isRefutation
          ? '#5A5A5A'
          : '#1F1F1F'
        : color;

      const markerKey = `${isRefutation ? 'ref' : 'plan'}:${effectiveColor}`;
      let markerId = markerByKey.get(markerKey);
      if (!markerId) {
        markerId = `${uid}-${isRefutation ? 'ref' : 'plan'}-${markerByKey.size}`;
        markerByKey.set(markerKey, markerId);
        if (isRefutation) {
          arrowDefs.push(
            `<marker id="${markerId}" markerWidth="4.6" markerHeight="4.6" refX="3.1" refY="2.3" orient="auto" markerUnits="strokeWidth"><path d="M 0.5,0.5 L 3.9,2.3 L 0.5,4.1" fill="none" stroke="${effectiveColor}" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/></marker>`
          );
        } else {
          arrowDefs.push(
            `<marker id="${markerId}" markerWidth="4.2" markerHeight="4.2" refX="2.8" refY="2.1" orient="auto" markerUnits="strokeWidth"><path d="M 0,0.3 L 3.8,2.1 L 0,3.9 z" fill="${effectiveColor}" fill-opacity="0.9"/></marker>`
          );
        }
      }

      const strokeW = isRefutation ? Math.max(2.2, sq * 0.115) : Math.max(2.6, sq * 0.135);
      const ux = dx / dist;
      const uy = dy / dist;
      const sx = p1.x + ux * (sq * 0.14);
      const sy = p1.y + uy * (sq * 0.14);
      const ex = p2.x - ux * (sq * 0.24);
      const ey = p2.y - uy * (sq * 0.24);
      const dashAttr = isRefutation ? ' stroke-dasharray="5 3"' : '';

      arrowEls.push(
        `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${effectiveColor}" stroke-width="${strokeW.toFixed(2)}" stroke-opacity="0.9" stroke-linecap="round"${dashAttr} marker-end="url(#${markerId})" />`
      );

      if (typeof a.badgeNumber === 'number' && a.badgeNumber >= 1 && a.badgeNumber <= 4) {
        const bx = sx + ux * (sq * 0.22);
        const by = sy + uy * (sq * 0.22);
        const r = Math.max(6.2, sq * 0.24);
        badgeEls.push(
          `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${r.toFixed(1)}" fill="${effectiveColor}" stroke="#FFFFFF" stroke-width="1.5" /><text x="${bx.toFixed(1)}" y="${(by + r * 0.36).toFixed(1)}" font-family="Inter, Segoe UI, sans-serif" font-size="${(r * 1.12).toFixed(1)}" font-weight="700" text-anchor="middle" fill="#FFFFFF">${a.badgeNumber}</text>`
        );
      }
    }
  }

  let extraFooterH = 0;
  let turnSvg = '';
  if (options?.showTurnIndicator) {
    extraFooterH = 20;
    const turn = getTurnFromFen(fen);
    const isNl = options.lang === 'nl';
    const label =
      turn === 'w'
        ? isNl
          ? 'Wit aan zet'
          : 'White to move'
        : isNl
          ? 'Zwart aan zet'
          : 'Black to move';
    const pillW = Math.min(sizePx - 8, 126);
    const pillX = (sizePx - pillW) / 2;
    const pillY = sizePx + 2;
    const dotFill = turn === 'w' ? '#FFFDF8' : '#231F1C';
    turnSvg = `
      <rect x="${pillX.toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="15" rx="7.5" fill="#F2ECE1" stroke="#C9B9A2" stroke-width="0.9" />
      <circle cx="${(pillX + 10).toFixed(1)}" cy="${pillY + 7.5}" r="4" fill="${dotFill}" stroke="#574F46" stroke-width="1" />
      <text x="${(pillX + pillW / 2 + 5).toFixed(1)}" y="${pillY + 10.5}" font-family="Inter, Segoe UI, sans-serif" font-size="8.5" font-weight="600" text-anchor="middle" fill="#1A1612">${escHtml(label)}</text>
    `;
  }

  const totalH = sizePx + extraFooterH;
  const defsBlock = arrowDefs.length > 0 ? `<defs>${arrowDefs.join('')}</defs>` : '';
  const classAttr = options?.svgClassName ? ` class="${escHtml(options.svgClassName)}"` : '';
  const borderColor = options?.editorialBwPalette ? '#6B665E' : '#967D5E';
  const frameStroke = options?.editorialBwPalette ? '#3D3A35' : '#7A6347';
  const svgBg = options?.editorialBwPalette ? '#FFFFFF' : '#FAF6F0';

  return `<svg xmlns="http://www.w3.org/2000/svg"${classAttr} width="${sizePx}" height="${totalH}" viewBox="0 0 ${sizePx} ${totalH}" style="background:${svgBg};border:1.5px solid ${borderColor};border-radius:4px;display:block;">
    ${defsBlock}
    ${rects.join('')}
    <rect x="${margin}" y="0" width="${boardPx}" height="${boardPx}" fill="none" stroke="${frameStroke}" stroke-width="1"/>
    ${pieceSvgs.join('')}
    ${arrowEls.join('')}
    ${badgeEls.join('')}
    ${coordSvgs.join('')}
    ${turnSvg}
  </svg>`;
}

export interface EvalGraphPoint {
  ply: number;
  evalPawns: number;
  moveNumber?: number;
  turn?: PieceColor;
  marker?: 'blunder' | 'mistake' | 'inaccuracy' | 'brilliant' | 'great';
  label?: string;
}

export interface EvalGraphOptions {
  width?: number;
  height?: number;
  activePly?: number | null;
  lang?: LanguageId;
}

/**
 * Multi-zone evaluation curve centered on 0.00 with +5/+2/0/-2/-5 y-ticks,
 * move-number x-ticks (1, M/2, M), turning-point markers, and optional active-ply cursor.
 */
export function renderEvalGraphSvg(
  points: EvalGraphPoint[],
  options?: EvalGraphOptions
): string {
  if (!points || points.length < 2) return '';

  const width = options?.width ?? 520;
  const height = options?.height ?? 124;
  const padLeft = 30;
  const padRight = 12;
  const padTop = 10;
  const padBottom = 18;
  const innerW = Math.max(40, width - padLeft - padRight);
  const innerH = Math.max(30, height - padTop - padBottom);
  const midY = padTop + innerH / 2;

  const yForEval = (val: number): number => {
    const clamped = Math.max(-5.5, Math.min(5.5, Number.isFinite(val) ? val : 0));
    return midY - (clamped / 5.5) * (innerH / 2);
  };

  const coords = points.map((p, idx) => {
    const x = padLeft + (idx / Math.max(1, points.length - 1)) * innerW;
    const y = yForEval(p.evalPawns);
    return { x, y, point: p };
  });

  const uid = nextDiagramUid('ev');
  const clipAboveId = `${uid}-above`;
  const clipBelowId = `${uid}-below`;

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPts = `${coords[0].x.toFixed(1)},${midY.toFixed(1)} ${linePts} ${coords[coords.length - 1].x.toFixed(1)},${midY.toFixed(1)}`;

  const yTicks: Array<{ val: number; label: string; isZero?: boolean }> = [
    { val: 5, label: '+5' },
    { val: 2, label: '+2' },
    { val: 0, label: '0', isZero: true },
    { val: -2, label: '-2' },
    { val: -5, label: '-5' },
  ];

  const yGridSvg = yTicks
    .map((t) => {
      const y = yForEval(t.val);
      const line = t.isZero
        ? `<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#8F806E" stroke-width="1"/>`
        : `<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#E3D9C8" stroke-width="0.8" stroke-dasharray="2 2"/>`;
      const text = `<text x="${padLeft - 4}" y="${(y + 3).toFixed(1)}" font-size="8" font-family="JetBrains Mono, Consolas, monospace" text-anchor="end" fill="#746A5E">${t.label}</text>`;
      return `${line}${text}`;
    })
    .join('');

  const minPly = points[0].ply;
  const maxPly = points[points.length - 1].ply;
  const firstMoveNum = points[0].moveNumber ?? Math.max(1, Math.ceil(minPly / 2));
  const lastMoveNum = points[points.length - 1].moveNumber ?? Math.max(firstMoveNum, Math.ceil(maxPly / 2));
  const midMoveNum = Math.round((firstMoveNum + lastMoveNum) / 2);

  const xTicks: Array<{ x: number; label: string; anchor: string }> = [
    { x: padLeft, label: `${firstMoveNum}`, anchor: 'start' },
  ];
  if (lastMoveNum - firstMoveNum >= 4) {
    xTicks.push({ x: padLeft + innerW / 2, label: `${midMoveNum}`, anchor: 'middle' });
  }
  if (lastMoveNum > firstMoveNum) {
    xTicks.push({ x: padLeft + innerW, label: `${lastMoveNum}`, anchor: 'end' });
  }

  const xLabelY = padTop + innerH + 12;
  const xTicksSvg = xTicks
    .map(
      (t) =>
        `<line x1="${t.x.toFixed(1)}" y1="${(padTop + innerH).toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${(padTop + innerH + 3).toFixed(1)}" stroke="#C9B9A2" stroke-width="1"/>` +
        `<text x="${t.x.toFixed(1)}" y="${xLabelY}" font-size="8" font-family="JetBrains Mono, Consolas, monospace" text-anchor="${t.anchor}" fill="#746A5E">${t.label}</text>`
    )
    .join('');

  const markersSvg = coords
    .map(({ x, y, point }) => {
      if (!point.marker) return '';
      if (point.marker === 'blunder') {
        return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="#FFF2F0" stroke="#9E2A22" stroke-width="1.5"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.5" fill="#9E2A22"/></g>`;
      }
      if (point.marker === 'mistake') {
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="#FDF6E8" stroke="#B45309" stroke-width="1.4"/>`;
      }
      if (point.marker === 'inaccuracy') {
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#FDF6E8" stroke="#9C6F34" stroke-width="1.2"/>`;
      }
      // brilliant / great emerald diamond
      const d = 4.2;
      return `<polygon points="${x.toFixed(1)},${(y - d).toFixed(1)} ${(x + d).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + d).toFixed(1)} ${(x - d).toFixed(1)},${y.toFixed(1)}" fill="#1F6E4A" stroke="#FFFDF9" stroke-width="1.1"/>`;
    })
    .join('');

  let cursorSvg = '';
  if (typeof options?.activePly === 'number' && Number.isFinite(options.activePly)) {
    let target = coords.find((c) => c.point.ply === options.activePly);
    if (!target) {
      const prior = coords.filter((c) => c.point.ply <= (options.activePly as number));
      target = prior[prior.length - 1] ?? coords[0];
    }
    if (target) {
      cursorSvg = `
        <line x1="${target.x.toFixed(1)}" y1="${padTop}" x2="${target.x.toFixed(1)}" y2="${(padTop + innerH).toFixed(1)}" stroke="#9C6F34" stroke-width="1.4" stroke-dasharray="3 2"/>
        <circle cx="${target.x.toFixed(1)}" cy="${target.y.toFixed(1)}" r="3.2" fill="#9C6F34" stroke="#FFFDF9" stroke-width="1.2"/>
      `;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;background:#FAF6F0;border:1px solid #DED3C3;border-radius:6px;display:block;">
    <defs>
      <clipPath id="${clipAboveId}">
        <rect x="${padLeft}" y="${padTop}" width="${innerW}" height="${(innerH / 2).toFixed(2)}" />
      </clipPath>
      <clipPath id="${clipBelowId}">
        <rect x="${padLeft}" y="${midY.toFixed(2)}" width="${innerW}" height="${(innerH / 2).toFixed(2)}" />
      </clipPath>
    </defs>
    ${yGridSvg}
    <polygon points="${areaPts}" fill="#C99A5B" fill-opacity="0.28" clip-path="url(#${clipAboveId})"/>
    <polygon points="${areaPts}" fill="#3D3833" fill-opacity="0.22" clip-path="url(#${clipBelowId})"/>
    <polyline fill="none" stroke="#8A5D1F" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="${linePts}"/>
    ${cursorSvg}
    ${markersSvg}
    ${xTicksSvg}
  </svg>`;
}

/**
 * Horizontal W/D/L proportion bar for Opponent Scouting and Engine Match dossiers.
 */
export function renderWdlBarHtml(
  winPct: number,
  drawPct: number,
  lossPct: number,
  lang: LanguageId = 'en'
): string {
  const isNl = lang === 'nl';
  const wRaw = Number.isFinite(winPct) ? Math.max(0, winPct) : 0;
  const dRaw = Number.isFinite(drawPct) ? Math.max(0, drawPct) : 0;
  const lRaw = Number.isFinite(lossPct) ? Math.max(0, lossPct) : 0;
  const sum = wRaw + dRaw + lRaw;

  const wNorm = sum > 0 ? (wRaw / sum) * 100 : 0;
  const dNorm = sum > 0 ? (dRaw / sum) * 100 : 0;
  const lNorm = sum > 0 ? Math.max(0, 100 - wNorm - dNorm) : 0;

  // Largest-Remainder rounding to tenths so displayed percentages sum to exact 100.0%
  const rawTenths = [wNorm * 10, dNorm * 10, lNorm * 10];
  const baseTenths = rawTenths.map((v) => Math.floor(v));
  let rem = sum > 0 ? 1000 - baseTenths.reduce((a, b) => a + b, 0) : 0;
  const order = rawTenths
    .map((v, i) => ({ i, frac: v - baseTenths[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem && k < order.length; k++) baseTenths[order[k].i] += 1;
  const [wDisp, dDisp, lDisp] = baseTenths.map((t) => (t / 10).toFixed(1));

  return `
    <div class="proportion-card">
      <div class="proportion-header">
        <span>${isNl ? 'Winst / Remise / Verlies Verdeling' : 'Win / Draw / Loss Distribution'}</span>
        <span class="mono">${wDisp}% / ${dDisp}% / ${lDisp}%</span>
      </div>
      <div class="wdl-bar" role="img" aria-label="${escHtml(isNl ? 'Winst Remise Verlies Balk' : 'Win Draw Loss Bar')}">
        <div class="wdl-seg-w" style="width:${wNorm.toFixed(2)}%;border-right:1px solid #FFFDF9;"></div>
        <div class="wdl-seg-d" style="width:${dNorm.toFixed(2)}%;border-right:1px solid #FFFDF9;"></div>
        <div class="wdl-seg-l" style="width:${lNorm.toFixed(2)}%;"></div>
      </div>
      <div class="proportion-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#1F6E4A;"></span>${isNl ? 'Winst' : 'Win'}: <strong>${wDisp}%</strong></span>
        <span class="legend-item"><span class="legend-swatch" style="background:#B8AD9E;"></span>${isNl ? 'Remise' : 'Draw'}: <strong>${dDisp}%</strong></span>
        <span class="legend-item"><span class="legend-swatch" style="background:#9E2A22;"></span>${isNl ? 'Verlies' : 'Loss'}: <strong>${lDisp}%</strong></span>
      </div>
    </div>
  `;
}

/**
 * Exclusive, 100%-clamped SRS mastery breakdown bar.
 * Because ChapterSrsSummary counts can overlap (dueCount may overlap lapsedCount/masteredCount),
 * partitions are mutually exclusive and guaranteed to sum to 100%.
 */
export function renderSrsMasteryBarHtml(
  mastered: number,
  due: number,
  lapsed: number,
  total: number,
  lang: LanguageId = 'en'
): string {
  const isNl = lang === 'nl';
  const safeInt = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  const safeTotal = safeInt(total);
  if (safeTotal === 0) {
    return `
      <div class="proportion-card">
        <div class="proportion-header">
          <span>${isNl ? 'SRS-Beheersing' : 'SRS Mastery Breakdown'}</span>
          <span class="mono">0 / 0</span>
        </div>
        <div class="srs-bar"></div>
      </div>
    `;
  }

  const masteredClamped = Math.min(safeTotal, safeInt(mastered));
  const lapsedClamped = Math.min(safeTotal - masteredClamped, safeInt(lapsed));
  const dueOther = Math.min(
    safeTotal - masteredClamped - lapsedClamped,
    Math.max(0, safeInt(due) - lapsedClamped)
  );
  const learning = Math.max(0, safeTotal - masteredClamped - lapsedClamped - dueOther);

  const pct = (n: number) => (n / safeTotal) * 100;
  const wMastered = pct(masteredClamped);
  const wDue = pct(dueOther);
  const wLapsed = pct(lapsedClamped);
  const wLearning = Math.max(0, 100 - wMastered - wDue - wLapsed);
  const masteredPct = Math.round((masteredClamped / safeTotal) * 100);

  return `
    <div class="proportion-card">
      <div class="proportion-header">
        <span>${isNl ? 'SRS-Beheersing' : 'SRS Mastery Breakdown'}</span>
        <span class="mono">${masteredClamped}/${safeTotal} (${masteredPct}%)</span>
      </div>
      <div class="srs-bar" role="img" aria-label="${escHtml(isNl ? 'SRS Beheersingsbalk' : 'SRS Mastery Bar')}">
        <div class="srs-seg-mastered" style="width:${wMastered.toFixed(2)}%;"></div>
        <div class="srs-seg-due" style="width:${wDue.toFixed(2)}%;"></div>
        <div class="srs-seg-lapsed" style="width:${wLapsed.toFixed(2)}%;"></div>
        <div class="srs-seg-learning" style="width:${wLearning.toFixed(2)}%;"></div>
      </div>
      <div class="proportion-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#1F6E4A;"></span>${isNl ? 'Beheerst' : 'Mastered'}: <strong>${masteredClamped}</strong></span>
        <span class="legend-item"><span class="legend-swatch" style="background:#C99A5B;"></span>${isNl ? 'Te herhalen' : 'Due'}: <strong>${dueOther}</strong></span>
        <span class="legend-item"><span class="legend-swatch" style="background:#9E2A22;"></span>${isNl ? 'Teruggevallen' : 'Lapsed'}: <strong>${lapsedClamped}</strong></span>
        <span class="legend-item"><span class="legend-swatch" style="background:#DFD6C7;"></span>${isNl ? 'In opbouw' : 'Learning'}: <strong>${learning}</strong></span>
      </div>
    </div>
  `;
}

/**
 * Likelihood of Superiority (LOS %) horizontal significance meter with 50% and 95% ticks.
 */
export function renderLosMeterHtml(
  losPct: number | null | undefined,
  lang: LanguageId = 'en'
): string {
  const isNl = lang === 'nl';
  const hasValue = typeof losPct === 'number' && Number.isFinite(losPct);
  const clamped = hasValue ? Math.max(0, Math.min(100, losPct)) : 0;
  const fillColor =
    !hasValue
      ? '#B8AD9E'
      : clamped >= 95
        ? '#1F6E4A'
        : clamped >= 50
          ? '#9C6F34'
          : '#746A5E';

  return `
    <div class="proportion-card">
      <div class="proportion-header">
        <span>${isNl ? 'Kans op Superioriteit (LOS)' : 'Likelihood of Superiority (LOS)'}</span>
        <span class="mono">${hasValue ? `${clamped.toFixed(1)}%` : '—'}</span>
      </div>
      <div class="los-meter">
        <div class="los-track" role="img" aria-label="${escHtml(isNl ? 'LOS Significantie Balk' : 'LOS Significance Meter')}">
          <div class="los-fill" style="width:${clamped.toFixed(2)}%;background:${fillColor};"></div>
          <div class="los-tick los-tick-50" style="left:50%;" title="50%"></div>
          <div class="los-tick los-tick-95" style="left:95%;" title="95%"></div>
        </div>
        <div class="proportion-legend" style="justify-content:space-between;margin-top:4px;">
          <span>0%</span>
          <span>50% (${isNl ? 'Gelijk' : 'Parity'})</span>
          <span>95% (${isNl ? 'Significant' : 'Significant'}) · 100%</span>
        </div>
      </div>
    </div>
  `;
}
