import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  getRelativeLuminance,
  getWcagContrastRatio,
  migrateLegacyPieceSet,
  PIECE_FINISHES,
  PIECE_SILHOUETTES,
  STUDIO_BUNDLES,
  UI_THEMES,
  validateAndClampAccent,
  VALID_BOARD_THEMES,
  VALID_PIECE_SETS,
  VALID_UI_THEMES,
} from '../themePresets';
import {
  CHESSNUT_PIECES_SVG,
  CLASSICAL_PIECE_VIEWBOX,
  SPATIAL_PIECES_SVG,
} from '../bundledClassicalPiecesSvg';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const REQUIRED_PIECES = ['wP', 'wR', 'wN', 'wB', 'wQ', 'wK', 'bP', 'bR', 'bN', 'bB', 'bQ', 'bK'];

describe('v3.1.0 WP5.5a/WP5.7 — Classical Offline SVG Sets, Palettes & Migration Gate', () => {
  it('exposes classical silhouettes and 6 finishes with sanitized permissive offline SVGs (0 external URLs)', () => {
    expect(PIECE_SILHOUETTES).toHaveLength(4);
    expect(PIECE_FINISHES).toHaveLength(6);

    const classicalSets = [
      { id: 'chessnut' as const, table: CHESSNUT_PIECES_SVG },
      { id: 'spatial' as const, table: SPATIAL_PIECES_SVG },
    ];

    for (const s of classicalSets) {
      expect(VALID_PIECE_SETS.has(s.id)).toBe(true);
      expect(CLASSICAL_PIECE_VIEWBOX[s.id]).toMatch(/^\d+\s+\d+\s+\d+(\.\d+)?\s+\d+(\.\d+)?$/);
      for (const pieceKey of REQUIRED_PIECES) {
        const svg = s.table[pieceKey];
        expect(svg, `Missing ${pieceKey} in ${s.id}`).toBeTruthy();
        expect(svg).not.toMatch(/<script|<foreignObject|javascript:|https?:\/\//i);
      }
    }
  });

  it('migrates legacy v1 and deprecated pieceSet IDs safely to classical sets', () => {
    expect(migrateLegacyPieceSet('royal_wood')).toEqual({
      pieceSet: 'royal_wood',
      silhouette: 'staunty',
      finish: 'boxwood_rosewood',
    });
    expect(migrateLegacyPieceSet('obsidian_gold')).toEqual({
      pieceSet: 'obsidian_gold',
      silhouette: 'staunty',
      finish: 'obsidian_gold',
    });
    expect(migrateLegacyPieceSet('nordic_frost')).toEqual({
      pieceSet: 'nordic_frost',
      silhouette: 'staunty',
      finish: 'porcelain_slate',
    });
    expect(migrateLegacyPieceSet('custom_tint')).toEqual({
      pieceSet: 'custom_tint',
      silhouette: 'staunty',
      finish: 'custom',
    });
    expect(migrateLegacyPieceSet('book').pieceSet).toBe('chessnut');
    expect(migrateLegacyPieceSet('editorial').pieceSet).toBe('atelier');
    expect(migrateLegacyPieceSet('neo').pieceSet).toBe('spatial');
    expect(migrateLegacyPieceSet('minimal').pieceSet).toBe('atelier');
    expect(migrateLegacyPieceSet('hub:merida').pieceSet).toBe('hub:merida');
    expect(migrateLegacyPieceSet('corrupt-or-removed-id').pieceSet).toBe('atelier');
    expect(migrateLegacyPieceSet(null).pieceSet).toBe('atelier');
  });

  it('keeps the top 3 Flagship bundles bracket-free and mapped to classical piece sets', () => {
    const flagships = STUDIO_BUNDLES.slice(0, 3);
    expect(flagships.map((b) => b.name)).toEqual([
      'Grandmaster Salon',
      'Grandmaster Daylight',
      'Tournament Matte',
    ]);
    expect(flagships.map((b) => b.pieceSet)).toEqual(['atelier', 'atelier', 'ink_print']);
    for (const b of STUDIO_BUNDLES) {
      expect(b.name).not.toMatch(/[()]/);
      expect(b.nameNl).not.toMatch(/[()]/);
      expect(VALID_UI_THEMES.has(b.uiTheme)).toBe(true);
      expect(VALID_BOARD_THEMES.has(b.boardTheme)).toBe(true);
      expect(VALID_PIECE_SETS.has(b.pieceSet as never)).toBe(true);
    }
  });

  it('ensures Light-theme elevated cards are lighter than panels and clamps bright custom accents', () => {
    const css = fs.readFileSync(path.join(REPO_ROOT, 'src', 'index.css'), 'utf8');
    // Warm Parchment: panel #FAF7F1 < elevated #FFFDF9
    expect(getRelativeLuminance('#FFFDF9')).toBeGreaterThan(getRelativeLuminance('#FAF7F1'));
    // Cool Porcelain: panel #F4F7FB < elevated #FAFCFF
    expect(getRelativeLuminance('#FAFCFF')).toBeGreaterThan(getRelativeLuminance('#F4F7FB'));
    // Botanical Linen: panel #F4F7F3 < elevated #F9FBF9
    expect(getRelativeLuminance('#F9FBF9')).toBeGreaterThan(getRelativeLuminance('#F4F7F3'));
    // Burgundy accent no longer uses dusty pastel pink #F2A7B5
    expect(css).not.toContain('--sh-accent-text: #F2A7B5');
    expect(css).toContain('--sh-accent-text: #F0BCA9');
    expect(css).toContain('@media (prefers-contrast: more)');
    expect(css).toContain('.btn-ghost');

    for (const theme of UI_THEMES) {
      for (const bright of ['#38BDF8', '#E0A24F', '#C99A5B']) {
        const res = validateAndClampAccent(bright, theme.id);
        const panelBg = theme.swatches[1];
        expect(
          getWcagContrastRatio(res.safeTextHex, panelBg),
          `${theme.id} ${bright} -> ${res.safeTextHex} on ${panelBg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
