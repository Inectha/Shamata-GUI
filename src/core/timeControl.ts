/**
 * Shared Time Control definitions, presets (FIDE / Lichess / CED / CCRL),
 * hours-aware clock formatting, and PGN TimeControl header formatting.
 */

export interface TimeControlValue {
  label: string;
  initialSec: number;
  incrementSec: number;
  /** Optional multi-stage (FIDE / CCRL cyclic) first phase */
  movesInFirstStage?: number;
  /** Bonus seconds added upon completing `movesInFirstStage` moves (e.g. 1800 for +30 min) */
  secondStageBonusSec?: number;
  /** If true, repeats `initialSec` every `movesInFirstStage` moves (e.g. CCRL 40/15 repeating) */
  repeating?: boolean;
}

export type TimeControlCategory =
  | 'casual'
  | 'bullet'
  | 'blitz'
  | 'rapid'
  | 'classical'
  | 'multistage'
  | 'custom';

export interface TimeControlPresetOption {
  id: string;
  labelEn: string;
  labelNl: string;
  category: TimeControlCategory;
  value: TimeControlValue | null;
}

export interface TimeControlPresetGroup {
  id: TimeControlCategory;
  labelEn: string;
  labelNl: string;
  options: TimeControlPresetOption[];
}

/**
 * Hours-aware clock formatter for Sparring, Engine Match, and Broadcast clocks.
 * Uses `Math.ceil` so `1ms` remaining still displays as `0:01` rather than premature `0:00`.
 */
export function formatClockMs(ms: number): string {
  const safeSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  if (hours > 0) {
    return `${hours}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/**
 * Classifies a Fischer time control using Lichess/FIDE estimated game duration (`initial + 40 * inc`).
 */
export function classifyTimeControl(
  initialSec: number,
  incrementSec: number
): 'bullet' | 'blitz' | 'rapid' | 'classical' {
  const est = Math.max(0, initialSec) + 40 * Math.max(0, incrementSec);
  if (est < 180) return 'bullet';
  if (est < 480) return 'blitz';
  if (est < 1500) return 'rapid';
  return 'classical';
}

/**
 * Formats a PGN-standard `TimeControl` header value:
 * - Fischer: `600+5`
 * - Multi-stage bonus: `40/5400:1800+30`
 * - Cyclic repeating (CCRL): `40/900`
 */
export function formatTimeControlPgnHeader(tc: TimeControlValue | null | undefined): string | null {
  if (!tc) return null;
  const init = Math.max(0, Math.round(tc.initialSec * 10) / 10);
  const inc = Math.max(0, Math.round(tc.incrementSec * 10) / 10);
  if (tc.movesInFirstStage && tc.movesInFirstStage > 0) {
    const moves = Math.floor(tc.movesInFirstStage);
    if (tc.repeating) {
      return inc > 0 ? `${moves}/${init}+${inc}` : `${moves}/${init}`;
    }
    const bonus = Math.max(0, Math.round(tc.secondStageBonusSec ?? 0));
    const incPart = inc > 0 ? `+${inc}` : '';
    return bonus > 0 ? `${moves}/${init}:${bonus}${incPart}` : `${moves}/${init}${incPart}`;
  }
  return `${init}+${inc}`;
}

/**
 * Computes bonus time (in ms) when a player finishes move `completedMoveNumber`
 * under a multi-stage or cyclic CCRL time control.
 */
export function getStageBonusMs(
  tc: TimeControlValue | null | undefined,
  completedMoveNumber: number
): number {
  if (!tc || !tc.movesInFirstStage || tc.movesInFirstStage <= 0 || completedMoveNumber <= 0) {
    return 0;
  }
  const m = Math.floor(tc.movesInFirstStage);
  if (tc.repeating) {
    return completedMoveNumber % m === 0 ? Math.max(0, tc.initialSec) * 1000 : 0;
  }
  if (completedMoveNumber === m && tc.secondStageBonusSec && tc.secondStageBonusSec > 0) {
    return tc.secondStageBonusSec * 1000;
  }
  return 0;
}

export const SPARRING_TIME_CONTROL_GROUPS: TimeControlPresetGroup[] = [
  {
    id: 'casual',
    labelEn: 'Casual',
    labelNl: 'Ontspannen',
    options: [
      {
        id: 'none',
        labelEn: 'No Clock (Study)',
        labelNl: 'Geen klok (Studie)',
        category: 'casual',
        value: null,
      },
    ],
  },
  {
    id: 'bullet',
    labelEn: 'Bullet',
    labelNl: 'Bullet',
    options: [
      { id: '1+0', labelEn: '1 + 0 Bullet', labelNl: '1 + 0 Bullet', category: 'bullet', value: { label: '1+0', initialSec: 60, incrementSec: 0 } },
      { id: '1+1', labelEn: '1 + 1 Bullet', labelNl: '1 + 1 Bullet', category: 'bullet', value: { label: '1+1', initialSec: 60, incrementSec: 1 } },
      { id: '2+1', labelEn: '2 + 1 Bullet', labelNl: '2 + 1 Bullet', category: 'bullet', value: { label: '2+1', initialSec: 120, incrementSec: 1 } },
    ],
  },
  {
    id: 'blitz',
    labelEn: 'Blitz',
    labelNl: 'Blitz',
    options: [
      { id: '3+0', labelEn: '3 + 0 Blitz', labelNl: '3 + 0 Blitz', category: 'blitz', value: { label: '3+0', initialSec: 180, incrementSec: 0 } },
      { id: '3+2', labelEn: '3 + 2 Blitz', labelNl: '3 + 2 Blitz', category: 'blitz', value: { label: '3+2', initialSec: 180, incrementSec: 2 } },
      { id: '3+3', labelEn: '3 + 3 Blitz (CEDR)', labelNl: '3 + 3 Blitz (CEDR)', category: 'blitz', value: { label: '3+3', initialSec: 180, incrementSec: 3 } },
      { id: '5+0', labelEn: '5 + 0 Blitz', labelNl: '5 + 0 Blitz', category: 'blitz', value: { label: '5+0', initialSec: 300, incrementSec: 0 } },
      { id: '5+3', labelEn: '5 + 3 Blitz', labelNl: '5 + 3 Blitz', category: 'blitz', value: { label: '5+3', initialSec: 300, incrementSec: 3 } },
    ],
  },
  {
    id: 'rapid',
    labelEn: 'Rapid',
    labelNl: 'Rapid',
    options: [
      { id: '10+0', labelEn: '10 + 0 Rapid', labelNl: '10 + 0 Rapid', category: 'rapid', value: { label: '10+0', initialSec: 600, incrementSec: 0 } },
      { id: '10+5', labelEn: '10 + 5 Rapid', labelNl: '10 + 5 Rapid', category: 'rapid', value: { label: '10+5', initialSec: 600, incrementSec: 5 } },
      { id: '15+10', labelEn: '15 + 10 Rapid', labelNl: '15 + 10 Rapid', category: 'rapid', value: { label: '15+10', initialSec: 900, incrementSec: 10 } },
      { id: '25+10', labelEn: '25 + 10 Rapid', labelNl: '25 + 10 Rapid', category: 'rapid', value: { label: '25+10', initialSec: 1500, incrementSec: 10 } },
    ],
  },
  {
    id: 'classical',
    labelEn: 'Classical',
    labelNl: 'Klassiek',
    options: [
      { id: '30+0', labelEn: '30 + 0 Classical', labelNl: '30 + 0 Klassiek', category: 'classical', value: { label: '30+0', initialSec: 1800, incrementSec: 0 } },
      { id: '30+20', labelEn: '30 + 20 Classical', labelNl: '30 + 20 Klassiek', category: 'classical', value: { label: '30+20', initialSec: 1800, incrementSec: 20 } },
      { id: '45+15', labelEn: '45 + 15 Classical', labelNl: '45 + 15 Klassiek', category: 'classical', value: { label: '45+15', initialSec: 2700, incrementSec: 15 } },
      { id: '60+30', labelEn: '60 + 30 Classical', labelNl: '60 + 30 Klassiek', category: 'classical', value: { label: '60+30', initialSec: 3600, incrementSec: 30 } },
      { id: '90+30', labelEn: '90 + 30 Classical', labelNl: '90 + 30 Klassiek', category: 'classical', value: { label: '90+30', initialSec: 5400, incrementSec: 30 } },
    ],
  },
  {
    id: 'multistage',
    labelEn: 'FIDE Multi-stage',
    labelNl: 'FIDE Meerstaps',
    options: [
      {
        id: '40/90+30+30',
        labelEn: '40/90 + 30 + 30s',
        labelNl: '40/90 + 30 + 30s',
        category: 'multistage',
        value: {
          label: '40/90+30+30s',
          initialSec: 5400,
          incrementSec: 30,
          movesInFirstStage: 40,
          secondStageBonusSec: 1800,
        },
      },
      {
        id: '40/120+30',
        labelEn: '40/120 + 30s',
        labelNl: '40/120 + 30s',
        category: 'multistage',
        value: {
          label: '40/120+30s',
          initialSec: 7200,
          incrementSec: 30,
          movesInFirstStage: 40,
          secondStageBonusSec: 0,
          repeating: true,
        },
      },
    ],
  },
];

export const MATCH_CLOCK_GROUPS: TimeControlPresetGroup[] = [
  {
    id: 'bullet',
    labelEn: 'Bullet',
    labelNl: 'Bullet',
    options: [
      { id: '0.5+0.5', labelEn: '30s + 0.5s', labelNl: '30s + 0.5s', category: 'bullet', value: { label: '0.5+0.5', initialSec: 30, incrementSec: 0.5 } },
      { id: '1+0', labelEn: '1m + 0s', labelNl: '1m + 0s', category: 'bullet', value: { label: '1+0', initialSec: 60, incrementSec: 0 } },
      { id: '1+1', labelEn: '1m + 1s', labelNl: '1m + 1s', category: 'bullet', value: { label: '1+1', initialSec: 60, incrementSec: 1 } },
      { id: '2+1', labelEn: '2m + 1s', labelNl: '2m + 1s', category: 'bullet', value: { label: '2+1', initialSec: 120, incrementSec: 1 } },
    ],
  },
  {
    id: 'blitz',
    labelEn: 'Blitz',
    labelNl: 'Blitz',
    options: [
      { id: '3+0', labelEn: '3m + 0s', labelNl: '3m + 0s', category: 'blitz', value: { label: '3+0', initialSec: 180, incrementSec: 0 } },
      { id: '3+2', labelEn: '3m + 2s', labelNl: '3m + 2s', category: 'blitz', value: { label: '3+2', initialSec: 180, incrementSec: 2 } },
      { id: '5+0', labelEn: '5m + 0s', labelNl: '5m + 0s', category: 'blitz', value: { label: '5+0', initialSec: 300, incrementSec: 0 } },
      { id: '5+3', labelEn: '5m + 3s', labelNl: '5m + 3s', category: 'blitz', value: { label: '5+3', initialSec: 300, incrementSec: 3 } },
    ],
  },
  {
    id: 'rapid',
    labelEn: 'Rapid',
    labelNl: 'Rapid',
    options: [
      { id: '10+0', labelEn: '10m + 0s', labelNl: '10m + 0s', category: 'rapid', value: { label: '10+0', initialSec: 600, incrementSec: 0 } },
      { id: '10+5', labelEn: '10m + 5s', labelNl: '10m + 5s', category: 'rapid', value: { label: '10+5', initialSec: 600, incrementSec: 5 } },
      { id: '15+10', labelEn: '15m + 10s', labelNl: '15m + 10s', category: 'rapid', value: { label: '15+10', initialSec: 900, incrementSec: 10 } },
      { id: '25+10', labelEn: '25m + 10s', labelNl: '25m + 10s', category: 'rapid', value: { label: '25+10', initialSec: 1500, incrementSec: 10 } },
    ],
  },
  {
    id: 'classical',
    labelEn: 'Classical',
    labelNl: 'Klassiek',
    options: [
      { id: '30+0', labelEn: '30m + 0s', labelNl: '30m + 0s', category: 'classical', value: { label: '30+0', initialSec: 1800, incrementSec: 0 } },
      { id: '30+20', labelEn: '30m + 20s', labelNl: '30m + 20s', category: 'classical', value: { label: '30+20', initialSec: 1800, incrementSec: 20 } },
      { id: '60+30', labelEn: '60m + 30s', labelNl: '60m + 30s', category: 'classical', value: { label: '60+30', initialSec: 3600, incrementSec: 30 } },
      { id: '90+30', labelEn: '90m + 30s', labelNl: '90m + 30s', category: 'classical', value: { label: '90+30', initialSec: 5400, incrementSec: 30 } },
    ],
  },
  {
    id: 'multistage',
    labelEn: 'CEDR / CCRL Standards',
    labelNl: 'CEDR / CCRL Standaarden',
    options: [
      {
        id: '3+3',
        labelEn: '3m + 3s (CEDR Standard)',
        labelNl: '3m + 3s (CEDR Standaard)',
        category: 'blitz',
        value: { label: '3+3', initialSec: 180, incrementSec: 3 },
      },
      {
        id: '3+1',
        labelEn: '3m + 1s (CEDR Fast)',
        labelNl: '3m + 1s (CEDR Snel)',
        category: 'blitz',
        value: { label: '3+1', initialSec: 180, incrementSec: 1 },
      },
      {
        id: '40/4',
        labelEn: '40 / 4m (CCRL Blitz)',
        labelNl: '40 / 4m (CCRL Blitz)',
        category: 'multistage',
        value: { label: '40/4', initialSec: 240, incrementSec: 0, movesInFirstStage: 40, repeating: true },
      },
      {
        id: '40/15',
        labelEn: '40 / 15m (CCRL 40/15)',
        labelNl: '40 / 15m (CCRL 40/15)',
        category: 'multistage',
        value: { label: '40/15', initialSec: 900, incrementSec: 0, movesInFirstStage: 40, repeating: true },
      },
      {
        id: '40/40',
        labelEn: '40 / 40m (CED Classic)',
        labelNl: '40 / 40m (CED Klassiek)',
        category: 'multistage',
        value: { label: '40/40', initialSec: 2400, incrementSec: 0, movesInFirstStage: 40, repeating: true },
      },
      {
        id: '40/120',
        labelEn: '40 / 120m (Tournament)',
        labelNl: '40 / 120m (Toernooi)',
        category: 'multistage',
        value: { label: '40/120', initialSec: 7200, incrementSec: 0, movesInFirstStage: 40, repeating: true },
      },
      {
        id: '40/90+30+30',
        labelEn: '40/90 + 30 + 30s (FIDE)',
        labelNl: '40/90 + 30 + 30s (FIDE)',
        category: 'multistage',
        value: {
          label: '40/90+30+30s',
          initialSec: 5400,
          incrementSec: 30,
          movesInFirstStage: 40,
          secondStageBonusSec: 1800,
        },
      },
    ],
  },
];

export function findTimeControlPreset(
  groups: TimeControlPresetGroup[],
  id: string
): TimeControlPresetOption | undefined {
  for (const g of groups) {
    const found = g.options.find((o) => o.id === id);
    if (found) return found;
  }
  return undefined;
}
