/**
 * Canonical evaluation and WDL formatters shared across panels,
 * EvalGraph, Story, and Mind-Replay views.
 */

export function formatCanonicalEval(
  scoreCp?: number | null,
  scoreMate?: number | null
): string {
  if (typeof scoreMate === 'number' && Number.isFinite(scoreMate) && scoreMate !== 0) {
    return `${scoreMate > 0 ? '+' : '-'}M${Math.abs(Math.round(scoreMate))}`;
  }
  if (typeof scoreCp === 'number' && Number.isFinite(scoreCp)) {
    if (Math.abs(scoreCp) >= 28000) {
      const mateIn = Math.max(1, 29000 - Math.abs(Math.round(scoreCp)));
      return `${scoreCp >= 0 ? '+' : '-'}M${mateIn}`;
    }
    const pawns = scoreCp / 100;
    if (Math.abs(pawns) < 0.005) return '0.00';
    return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
  }
  return '—';
}

export interface CanonicalWdlResult {
  winPct: string;
  drawPct: string;
  lossPct: string;
  /** Exact integer tenths summing to 1000 (100.0%) via Largest Remainder Method. */
  tenths: [number, number, number];
}

export function formatCanonicalWdl(
  wdl: [number, number, number]
): CanonicalWdlResult {
  const safe: [number, number, number] = [
    Math.max(0, Number.isFinite(wdl[0]) ? wdl[0] : 0),
    Math.max(0, Number.isFinite(wdl[1]) ? wdl[1] : 0),
    Math.max(0, Number.isFinite(wdl[2]) ? wdl[2] : 0),
  ];
  const total = safe[0] + safe[1] + safe[2];
  if (total <= 0) {
    return {
      winPct: '0.0',
      drawPct: '100.0',
      lossPct: '0.0',
      tenths: [0, 1000, 0],
    };
  }

  const exact = safe.map((v) => (v / total) * 1000);
  const floors = exact.map((e) => Math.floor(e)) as [number, number, number];
  let remainder = 1000 - (floors[0] + floors[1] + floors[2]);

  const order = [0, 1, 2]
    .map((idx) => ({ idx, frac: exact[idx] - floors[idx] }))
    .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.idx - b.idx));

  let cursor = 0;
  while (remainder > 0 && cursor < 3) {
    floors[order[cursor].idx] += 1;
    remainder -= 1;
    cursor += 1;
  }

  return {
    winPct: (floors[0] / 10).toFixed(1),
    drawPct: (floors[1] / 10).toFixed(1),
    lossPct: (floors[2] / 10).toFixed(1),
    tenths: floors,
  };
}

export function formatCanonicalNps(nps: number): string {
  if (!Number.isFinite(nps) || nps <= 0) return '0 N/s';
  if (nps >= 1_000_000) return `${(nps / 1_000_000).toFixed(2)} MN/s`;
  if (nps >= 1_000) return `${Math.round(nps / 1_000)} kN/s`;
  return `${Math.round(nps)} N/s`;
}
