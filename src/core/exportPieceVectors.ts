import standardRaw from '../../node_modules/cm-chessboard/assets/pieces/standard.svg?raw';
import { CHESSNUT_PIECES_SVG, CLASSICAL_PIECE_VIEWBOX } from './bundledClassicalPiecesSvg';
import { STORAGE_KEYS } from './storageKeys';
import type { PieceColor } from '../types/chess';

const ROLE_TO_CHAR: Record<string, string> = {
  king: 'K',
  k: 'K',
  queen: 'Q',
  q: 'Q',
  rook: 'R',
  r: 'R',
  bishop: 'B',
  b: 'B',
  knight: 'N',
  n: 'N',
  pawn: 'P',
  p: 'P',
};

const STANDARD_PIECE_KEYS = [
  'wK', 'wQ', 'wR', 'wB', 'wN', 'wP',
  'bK', 'bQ', 'bR', 'bB', 'bN', 'bP',
] as const;

const CUSTOM_SLUG_RE = /^custom:[a-z0-9_-]{1,48}$/;
const MAX_CUSTOM_EXPORT_SETS = 8;

export type BuiltinExportPieceStyle = 'ink_print' | 'chessnut';
export type ExportPieceStyle = BuiltinExportPieceStyle | `custom:${string}`;

export const DEFAULT_EXPORT_PIECE_STYLE: BuiltinExportPieceStyle = 'ink_print';

export interface ExportPieceStyleMeta {
  id: BuiltinExportPieceStyle;
  name: string;
  nameNl: string;
  subtitleEn: string;
  subtitleNl: string;
}

export interface CustomExportPieceSet {
  id: `custom:${string}`;
  name: string;
  images: Record<string, string>;
}

/**
 * Built-in export styles are strictly restricted to crisp, high-contrast,
 * print-ready archival chess-book piece sets. Users can add custom SVG/PNG
 * folders or promote installed Download Hub sets alongside these defaults.
 */
export const EXPORT_PIECE_STYLES: ExportPieceStyleMeta[] = [
  {
    id: 'ink_print',
    name: 'Ink Engraving',
    nameNl: 'Inktgravure',
    subtitleEn: 'Archival print linework (Default)',
    subtitleNl: 'Scherpe boekdruk-lijnvoering (Standaard)',
  },
  {
    id: 'chessnut',
    name: 'Chessnut',
    nameNl: 'Chessnut',
    subtitleEn: 'Crisp classical tournament vector',
    subtitleNl: 'Heldere klassieke toernooivector',
  },
];

const BUILTIN_EXPORT_STYLES = new Set<BuiltinExportPieceStyle>(['ink_print', 'chessnut']);

function normalizePieceKeyMap(raw: Record<string, string>): Record<string, string> {
  const byLower = new Map<string, string>();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== 'string') continue;
    const trimmed = v.trim();
    if (!trimmed.startsWith('data:image/')) continue;
    byLower.set(k.toLowerCase(), trimmed);
  }
  const out: Record<string, string> = {};
  for (const stdKey of STANDARD_PIECE_KEYS) {
    const val = byLower.get(stdKey.toLowerCase());
    if (val) out[stdKey] = val;
  }
  return out;
}

function toSafeCustomSlug(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || `set-${Date.now().toString(36)}`;
}

export function loadCustomExportPieceSets(): CustomExportPieceSet[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_EXPORT_PIECE_SETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: CustomExportPieceSet[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<CustomExportPieceSet>;
      if (typeof rec.id !== 'string' || !CUSTOM_SLUG_RE.test(rec.id)) continue;
      if (!rec.images || typeof rec.images !== 'object') continue;
      const normalized = normalizePieceKeyMap(rec.images);
      if (Object.keys(normalized).length === 0) continue;
      valid.push({
        id: rec.id as `custom:${string}`,
        name: typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim().slice(0, 48) : rec.id.slice(7),
        images: normalized,
      });
    }
    return valid.slice(0, MAX_CUSTOM_EXPORT_SETS);
  } catch {
    return [];
  }
}

function saveCustomExportPieceSets(sets: CustomExportPieceSet[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        STORAGE_KEYS.CUSTOM_EXPORT_PIECE_SETS,
        JSON.stringify(sets.slice(0, MAX_CUSTOM_EXPORT_SETS))
      );
    }
  } catch {
    // ignore storage quota or headless access errors
  }
}

export function addCustomExportPieceSet(
  name: string,
  rawImages: Record<string, string>,
  explicitSlug?: string
): CustomExportPieceSet | null {
  const images = normalizePieceKeyMap(rawImages);
  if (Object.keys(images).length === 0) return null;
  const slug = toSafeCustomSlug(explicitSlug ?? name);
  const entry: CustomExportPieceSet = {
    id: `custom:${slug}`,
    name: name.trim().slice(0, 48) || slug,
    images,
  };
  const existing = loadCustomExportPieceSets().filter((s) => s.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_CUSTOM_EXPORT_SETS);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_EXPORT_PIECE_SETS, JSON.stringify(next));
    }
  } catch {
    return null;
  }
  setExportPieceStyle(entry.id);
  return entry;
}

export function removeCustomExportPieceSet(id: string): void {
  const next = loadCustomExportPieceSets().filter((s) => s.id !== id);
  saveCustomExportPieceSets(next);
  if (getExportPieceStyle() === id) {
    setExportPieceStyle(DEFAULT_EXPORT_PIECE_STYLE);
  }
}

export function getCustomExportPieceDataUri(
  style: ExportPieceStyle,
  role: string,
  color: PieceColor
): string | null {
  if (!style.startsWith('custom:')) return null;
  const found = loadCustomExportPieceSets().find((s) => s.id === style);
  if (!found) return null;
  const ch = ROLE_TO_CHAR[role.toLowerCase()] ?? 'P';
  const uri = found.images[`${color}${ch}`];
  return uri && uri.startsWith('data:image/') ? uri : null;
}

export function getExportPieceStyle(): ExportPieceStyle {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_EXPORT_PIECE_STYLE;
    const raw = localStorage.getItem(STORAGE_KEYS.EXPORT_PIECE_SET);
    if (raw && BUILTIN_EXPORT_STYLES.has(raw as BuiltinExportPieceStyle)) {
      return raw as BuiltinExportPieceStyle;
    }
    if (raw && CUSTOM_SLUG_RE.test(raw)) {
      const exists = loadCustomExportPieceSets().some((s) => s.id === raw);
      if (exists) return raw as `custom:${string}`;
    }
  } catch {
    // ignore storage access errors in restricted/headless contexts
  }
  return DEFAULT_EXPORT_PIECE_STYLE;
}

export function setExportPieceStyle(style: ExportPieceStyle): void {
  const safeStyle: ExportPieceStyle =
    BUILTIN_EXPORT_STYLES.has(style as BuiltinExportPieceStyle) || CUSTOM_SLUG_RE.test(style)
      ? style
      : DEFAULT_EXPORT_PIECE_STYLE;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.EXPORT_PIECE_SET, safeStyle);
    }
  } catch {
    // ignore storage access errors
  }
}

export function getExportPieceViewBox(style: ExportPieceStyle = getExportPieceStyle()): string {
  if (style === 'chessnut') return CLASSICAL_PIECE_VIEWBOX.chessnut;
  if (style.startsWith('custom:')) return '0 0 45 45';
  return '0 0 40 40';
}

export function getExportPieceViewBoxSize(style: ExportPieceStyle = getExportPieceStyle()): number {
  const parts = getExportPieceViewBox(style).trim().split(/\s+/);
  const w = Number.parseFloat(parts[2] ?? '40');
  return Number.isFinite(w) && w > 0 ? w : 40;
}

/**
 * Pure depth-counting `<g id="wk">...</g>` sprite extractor (zero DOMParser dependency,
 * safe inside Node/Vitest, Chromium printToPDF, and HTML5 Canvas SVG data URIs).
 */
function extractSpriteGroupsPure(svgSource: string): Record<string, string> {
  const out: Record<string, string> = {};
  const ids = ['wk', 'wq', 'wb', 'wn', 'wr', 'wp', 'bk', 'bq', 'bb', 'bn', 'br', 'bp'];
  for (const id of ids) {
    const startRe = new RegExp(`<g\\b[^>]*\\bid="${id}"[^>]*>`, 'i');
    const match = startRe.exec(svgSource);
    if (!match) continue;
    const idx = match.index;
    let depth = 0;
    let endIdx = -1;
    const tagRe = /<g\b[^>]*>|<\/g>/gi;
    tagRe.lastIndex = idx;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = tagRe.exec(svgSource)) !== null) {
      if (tagMatch[0].startsWith('</')) {
        depth -= 1;
        if (depth === 0) {
          endIdx = tagMatch.index + tagMatch[0].length;
          break;
        }
      } else if (!tagMatch[0].endsWith('/>')) {
        depth += 1;
      }
    }
    if (endIdx > match.index) {
      const groupXml = svgSource
        .slice(match.index, endIdx)
        .replace(/\s+id="[^"]*"/gi, '');
      const colorPrefix = id[0].toLowerCase();
      const pieceChar = id[1].toUpperCase();
      out[`${colorPrefix}${pieceChar}`] = groupXml;
    }
  }
  return out;
}

let cachedInkPrintSet: Record<string, string> | null = null;

function getInkPrintSpriteSet(): Record<string, string> {
  if (cachedInkPrintSet) return cachedInkPrintSet;

  const rawStandard = extractSpriteGroupsPure(standardRaw);
  const ink_print: Record<string, string> = {};
  for (const [k, xml] of Object.entries(rawStandard)) {
    const isWhite = k.startsWith('w');
    ink_print[k] = isWhite
      ? xml.replace(/#FFFFFF/gi, '#FAF7F1').replace(/#000000/gi, '#151515')
      : xml
          .replace(/fill="#000000"/gi, 'fill="#1A1816"')
          .replace(/stroke="#000000"/gi, 'stroke="#111111"')
          .replace(/#FFFFFF/gi, '#F2EFE9');
  }
  cachedInkPrintSet = ink_print;
  return cachedInkPrintSet;
}

/**
 * Returns sanitized, ID-scoped classical vector SVG markup for a single chess piece.
 * Works identically in Electron Chromium, PDF print windows, HTML5 Canvas data URIs,
 * and Node/Vitest (zero DOMParser dependency, zero OS Unicode glyphs).
 */
export function getExportPieceInnerSvg(
  role: string,
  color: PieceColor,
  style: ExportPieceStyle = getExportPieceStyle(),
  uniquePrefix?: string
): string {
  const ch = ROLE_TO_CHAR[role.toLowerCase()] ?? 'P';
  const key = `${color}${ch}`;
  let markup = style === 'chessnut'
    ? CHESSNUT_PIECES_SVG[key] ?? ''
    : getInkPrintSpriteSet()[key] ?? '';
  if (!markup) {
    markup = getInkPrintSpriteSet()[key] ?? CHESSNUT_PIECES_SVG[key] ?? '';
  }
  if (uniquePrefix) {
    const safePrefix = uniquePrefix.replace(/[^a-zA-Z0-9_-]/g, '');
    const ids = new Set<string>();
    for (const m of markup.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1]);
    for (const id of ids) {
      const nextId = `${safePrefix}-${id}`;
      const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      markup = markup.replace(new RegExp(`\\bid="${esc}"`, 'g'), `id="${nextId}"`);
      markup = markup.replace(new RegExp(`url\\(#${esc}\\)`, 'g'), `url(#${nextId})`);
      markup = markup.replace(new RegExp(`href="#${esc}"`, 'g'), `href="#${nextId}"`);
    }
  }
  return markup;
}

/**
 * Builds a complete standalone SVG document string for rendering a piece cleanly onto Canvas
 * via `data:image/svg+xml;base64,...` (zero file:// taint, zero OS Unicode glyphs).
 */
export function buildStandalonePieceSvg(
  role: string,
  color: PieceColor,
  style: ExportPieceStyle = getExportPieceStyle(),
  uniquePrefix?: string
): string {
  const vb = style.startsWith('custom:') ? '0 0 40 40' : getExportPieceViewBox(style);
  const inner = getExportPieceInnerSvg(role, color, style, uniquePrefix);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="128" height="128">${inner}</svg>`;
}

/**
 * Returns an offline `data:image/...` URI for either a user custom export piece set
 * or one of the built-in archival vector sets.
 */
export function getExportPieceDataUri(
  role: string,
  color: PieceColor,
  style: ExportPieceStyle = getExportPieceStyle(),
  uniquePrefix?: string
): string {
  const customUri = getCustomExportPieceDataUri(style, role, color);
  if (customUri) return customUri;
  const svg = buildStandalonePieceSvg(role, color, style, uniquePrefix);
  const b64 =
    typeof btoa === 'function'
      ? btoa(unescape(encodeURIComponent(svg)))
      : Buffer.from(svg, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${b64}`;
}

/**
 * Builds hidden `<defs><symbol id="fan-*">` glyphs matching the active export piece style.
 */
export function buildClassicalFanSymbolDefsSvg(
  style: ExportPieceStyle = getExportPieceStyle()
): string {
  const isCustom = style.startsWith('custom:');
  const vb = getExportPieceViewBox(style);
  const defs = (['K', 'Q', 'R', 'B', 'N'] as const)
    .map((letter) => {
      if (isCustom) {
        const uri = getCustomExportPieceDataUri(style, letter, 'b');
        if (uri) {
          return `<symbol id="fan-${letter}" viewBox="0 0 45 45"><image href="${uri.replace(/"/g, '&quot;')}" x="0" y="0" width="45" height="45" preserveAspectRatio="xMidYMid meet"/></symbol>`;
        }
        const fallbackInner = getExportPieceInnerSvg(letter, 'b', 'ink_print', `fan-${letter}`);
        return `<symbol id="fan-${letter}" viewBox="0 0 40 40">${fallbackInner}</symbol>`;
      }
      const inner = getExportPieceInnerSvg(letter, 'b', style, `fan-${letter}`);
      return `<symbol id="fan-${letter}" viewBox="${vb}">${inner}</symbol>`;
    })
    .join('');
  return `<svg style="display:none" aria-hidden="true" width="0" height="0" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs></svg>`;
}
