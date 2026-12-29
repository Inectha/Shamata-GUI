import { describe, expect, it } from 'vitest';
import {
  formatTablebaseVerdict,
  invertTablebaseCategory,
  parseLichessTablebaseResponse,
} from '../tablebase';

describe('Syzygy tablebase |DTZ| & 50-move rule (offline CI fixtures)', () => {
  it('inverts child categories into the mover perspective including cursed-win and blessed-loss', () => {
    expect(invertTablebaseCategory('loss')).toBe('win');
    expect(invertTablebaseCategory('maybe-loss')).toBe('maybe-win');
    expect(invertTablebaseCategory('blessed-loss')).toBe('cursed-win');
    expect(invertTablebaseCategory('draw')).toBe('draw');
    expect(invertTablebaseCategory('cursed-win')).toBe('blessed-loss');
    expect(invertTablebaseCategory('maybe-win')).toBe('maybe-loss');
    expect(invertTablebaseCategory('win')).toBe('loss');
  });

  it('classifies halfmoveClock + |DTZ| > 100 as cursed-win / blessed-loss and resets on zeroing moves', () => {
    // FEN halfmove clock = 88; non-zeroing winning move with |DTZ| = 20 -> 89 + 20 = 109 > 100 -> cursed-win
    const fen88 = '8/8/8/8/4K3/8/1N1B4/6k1 w - - 88 120';
    const parsed = parseLichessTablebaseResponse(fen88, {
      category: 'win',
      dtz: -19,
      dtm: 35,
      moves: [
        { uci: 'e4f3', san: 'Kf3', category: 'loss', dtz: -20, dtm: 34, zeroing: false },
        { uci: 'b2d3', san: 'Nd3', category: 'loss', dtz: 18, dtm: 22, zeroing: true },
        { uci: 'e4e3', san: 'Ke3', category: 'win', dtz: 20, dtm: 30, zeroing: false },
      ],
    });

    expect(parsed.category).toBe('cursed-win');
    expect(parsed.dtz).toBe(19);
    expect(parsed.moves.find((m) => m.san === 'Kf3')?.category).toBe('cursed-win');
    // Zeroing move resets halfmove clock to 0 -> 18 <= 100 -> genuine win!
    expect(parsed.moves.find((m) => m.san === 'Nd3')?.category).toBe('win');
    // Opponent win -> mover loss -> blessed-loss under 50-move clock
    expect(parsed.moves.find((m) => m.san === 'Ke3')?.category).toBe('blessed-loss');

    const verdictEn = formatTablebaseVerdict(parsed, 'en');
    const verdictNl = formatTablebaseVerdict(parsed, 'nl');
    expect(verdictEn.badge).toContain('Draw (50m)');
    expect(verdictEn.badge).toContain('DTZ 19');
    expect(verdictEn.detail.toLowerCase()).toContain('50-move rule');
    expect(verdictNl.badge).toContain('Remise (50z)');
    expect(verdictNl.detail.toLowerCase()).toContain('50-zettenregel');
  });

  it('returns draw at exact halfmoveClock >= 100 boundary and explains DTZ != Mate-in-N', () => {
    const fen100 = '8/8/8/8/4K3/8/1N1B4/6k1 w - - 100 130';
    const parsed = parseLichessTablebaseResponse(fen100, {
      category: 'win',
      dtz: 12,
      moves: [],
    });
    expect(parsed.category).toBe('draw');

    const normalWin = parseLichessTablebaseResponse('7k/8/8/8/8/8/R7/K7 w - - 0 50', {
      category: 'win',
      dtz: 14,
      moves: [],
    });
    const v = formatTablebaseVerdict(normalWin, 'en');
    expect(v.detail.toLowerCase()).toContain('not mate-in-n');
  });
});
