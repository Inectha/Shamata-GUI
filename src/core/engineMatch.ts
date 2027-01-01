import { INITIAL_FEN, playUciOnFen } from './chessRules';
import type { PolyglotBookMove } from '../types/chess';

export interface EngineMatchContender {
  engineId: string;
  name: string;
  eloLimit: number | null;
  stylePreset?: string;
  /** Optional unique key for mirror/variant matches (same engineId, different Elo/style/UCI options). */
  contenderKey?: string;
}

export type EngineMatchTimeMode = 'movetime' | 'clock';
export type EngineMatchOpeningMode = 'startpos' | 'current' | 'book' | 'suite';
export type EngineMatchFormat = '1v1' | 'gauntlet' | 'round-robin';

export interface SprtConfig {
  enabled: boolean;
  elo0: number;
  elo1: number;
  alpha: number;
  beta: number;
  minGames?: number;
}

export interface SprtResult {
  llr: number;
  lowerBound: number;
  upperBound: number;
  status: 'running' | 'H1' | 'H0';
  pairsCount: number;
  pentanomialCounts: {
    ww: number;
    wd: number;
    wlOrDd: number;
    ld: number;
    ll: number;
  };
}

export interface DrawAdjudicationConfig {
  enabled: boolean;
  minPly: number;
  moveCount: number;
  maxCp: number;
}

export interface ResignAdjudicationConfig {
  enabled: boolean;
  minPly: number;
  moveCount: number;
  minCp: number;
}

export interface EngineMatchConfig {
  contenderA: EngineMatchContender;
  contenderB: EngineMatchContender;
  format?: EngineMatchFormat;
  tournamentContenders?: EngineMatchContender[];
  gamesPerPairing?: number;
  sprt?: SprtConfig;
  totalGames: number;
  swapColors: boolean;
  timeMode: EngineMatchTimeMode;
  movetimeMs: number;
  clockInitialSec: number;
  clockIncrementSec: number;
  /** Optional CED/CCRL multi-stage or cyclic clock fields */
  clockMovesInFirstStage?: number;
  clockSecondStageBonusSec?: number;
  clockRepeating?: boolean;
  openingMode: EngineMatchOpeningMode;
  customStartFen?: string;
  bookId?: string;
  bookName?: string;
  bookDepthPlies: number;
  suiteFens?: string[];
  suiteRandomOrder?: boolean;
  equalizeHardware: boolean;
  sharedThreads: number;
  sharedHashMb: number;
  /** CED/CCRL test-integrity defaults: Ponder off, Clear Hash per game on */
  ponder?: boolean;
  clearHashPerGame?: boolean;
  adjudicateDraw: boolean;
  adjudicateResign: boolean;
  drawAdjudication?: DrawAdjudicationConfig;
  resignAdjudication?: ResignAdjudicationConfig;
}

export interface EngineMatchGameRecord {
  gameNumber: number;
  /** Optional pair identifier for out-of-order safe pentanomial SPRT pairing. */
  pairId?: string | number;
  pairSlot?: 0 | 1;
  pairingIndex?: number;
  engineAId?: string;
  engineBId?: string;
  whiteContender: 'A' | 'B';
  whiteName: string;
  blackName: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  winnerContender: 'A' | 'B' | 'draw';
  terminationReason: string;
  openingSummary: string;
  plies: number;
  durationMs: number;
  pgn: string;
}

export interface EngineMatchStats {
  completedGames: number;
  winsA: number;
  draws: number;
  winsB: number;
  pointsA: number;
  pointsB: number;
  scorePctA: number;
  eloDiffA: number | null;
  eloErrorMargin: number | null;
  losPctA: number | null;
}

export interface EngineMatchLiveTelemetry {
  thinkingContender: 'A' | 'B' | null;
  depth: number;
  nps: number;
  evalWhiteCp: number | null;
  lastMoveSan: string;
  whiteTimeMs: number;
  blackTimeMs: number;
}

export interface EngineMatchState {
  matchId: string;
  status: 'running' | 'paused' | 'finished' | 'stopped';
  pauseAfterCurrentGame: boolean;
  config: EngineMatchConfig;
  currentGameNumber: number;
  currentWhiteContender: 'A' | 'B';
  tournamentPairings?: TournamentPairing[];
  currentPairingIndex?: number;
  activeContenderA?: EngineMatchContender;
  activeContenderB?: EngineMatchContender;
  pairedOpeningFen: string;
  pairedOpeningMovesUci: string[];
  pairedOpeningMovesSan: string[];
  games: EngineMatchGameRecord[];
  telemetry: EngineMatchLiveTelemetry;
  startedAt: number;
}

/**
 * Standard normal cumulative distribution function Phi(z) (Abramowitz & Stegun 7.1.26).
 */
function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return 0.5;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

function scoreToEloDiff(scoreFraction: number): number {
  // Clamp extreme 0.0 / 1.0 fractions to [0.005, 0.995] so +/- infinity is bounded cleanly (~ +/- 920 Elo)
  const clamped = Math.max(0.005, Math.min(0.995, scoreFraction));
  return -400 * Math.log10(1 / clamped - 1);
}

/**
 * Computes W/D/L, points, score %, Elo difference, 95% trinomial error bar, and Likelihood of Superiority (LOS %).
 */
export function computeMatchStats(games: EngineMatchGameRecord[]): EngineMatchStats {
  let winsA = 0;
  let draws = 0;
  let winsB = 0;

  for (const g of games) {
    if (g.winnerContender === 'A') winsA += 1;
    else if (g.winnerContender === 'B') winsB += 1;
    else draws += 1;
  }

  const completedGames = games.length;
  const pointsA = winsA + draws * 0.5;
  const pointsB = winsB + draws * 0.5;

  if (completedGames === 0) {
    return {
      completedGames: 0,
      winsA: 0,
      draws: 0,
      winsB: 0,
      pointsA: 0,
      pointsB: 0,
      scorePctA: 50,
      eloDiffA: null,
      eloErrorMargin: null,
      losPctA: null,
    };
  }

  const mean = pointsA / completedGames;
  const scorePctA = Math.round(mean * 1000) / 10;
  const eloDiffA = Math.round(scoreToEloDiff(mean));

  let eloErrorMargin: number | null = null;
  if (completedGames >= 4) {
    const wFrac = winsA / completedGames;
    const dFrac = draws / completedGames;
    const lFrac = winsB / completedGames;
    const variance =
      wFrac * Math.pow(1 - mean, 2) +
      dFrac * Math.pow(0.5 - mean, 2) +
      lFrac * Math.pow(0 - mean, 2);
    const stdErr = Math.sqrt(Math.max(1e-6, variance) / completedGames);
    const lowElo = scoreToEloDiff(mean - 1.96 * stdErr);
    const highElo = scoreToEloDiff(mean + 1.96 * stdErr);
    eloErrorMargin = Math.max(1, Math.round((highElo - lowElo) / 2));
  }

  let losPctA: number | null = null;
  const decisive = winsA + winsB;
  if (decisive >= 1) {
    const z = (winsA - winsB) / Math.sqrt(decisive);
    losPctA = Math.round(normalCdf(z) * 1000) / 10;
  } else if (completedGames >= 2) {
    losPctA = 50;
  }

  return {
    completedGames,
    winsA,
    draws,
    winsB,
    pointsA,
    pointsB,
    scorePctA,
    eloDiffA,
    eloErrorMargin,
    losPctA,
  };
}

/**
 * Evaluates match adjudication rules (supports custom CED/CCRL thresholds with safe defaults):
 * - Draw adjudication default: after ply >= 80 (move 40), 6 consecutive plies within |eval| <= 10 cp.
 * - Resign adjudication default: after ply >= 24 (move 12), 4 consecutive plies >= +750 cp or <= -750 cp.
 */
export function checkMatchAdjudication(
  evalHistoryWhiteCp: Array<number | null>,
  plyCount: number,
  options: {
    adjudicateDraw: boolean;
    adjudicateResign: boolean;
    draw?: Partial<DrawAdjudicationConfig>;
    resign?: Partial<ResignAdjudicationConfig>;
  }
): {
  adjudicated: boolean;
  result?: '1-0' | '0-1' | '1/2-1/2';
  winnerColor?: 'w' | 'b' | 'draw';
  reasonCode?: 'adjudication_win_white' | 'adjudication_win_black' | 'adjudication_draw';
  reason?: string;
} {
  const resignEnabled = options.resign?.enabled ?? options.adjudicateResign;
  const resignMinPly = Math.max(0, Math.floor(options.resign?.minPly ?? 24));
  const resignMoves = Math.max(1, Math.floor(options.resign?.moveCount ?? 4));
  const resignMinCp = Math.max(50, Math.floor(options.resign?.minCp ?? 750));

  if (resignEnabled && plyCount >= resignMinPly && evalHistoryWhiteCp.length >= resignMoves) {
    const tail = evalHistoryWhiteCp.slice(-resignMoves);
    const pawns = (resignMinCp / 100).toFixed(2);
    if (tail.every((v): v is number => typeof v === 'number' && v >= resignMinCp)) {
      return {
        adjudicated: true,
        result: '1-0',
        winnerColor: 'w',
        reasonCode: 'adjudication_win_white',
        reason: `Adjudicated win (White >= +${pawns} for ${resignMoves} plies)`,
      };
    }
    if (tail.every((v): v is number => typeof v === 'number' && v <= -resignMinCp)) {
      return {
        adjudicated: true,
        result: '0-1',
        winnerColor: 'b',
        reasonCode: 'adjudication_win_black',
        reason: `Adjudicated win (Black <= -${pawns} for ${resignMoves} plies)`,
      };
    }
  }

  const drawEnabled = options.draw?.enabled ?? options.adjudicateDraw;
  const drawMinPly = Math.max(0, Math.floor(options.draw?.minPly ?? 80));
  const drawMoves = Math.max(1, Math.floor(options.draw?.moveCount ?? 6));
  const drawMaxCp = Math.max(0, Math.floor(options.draw?.maxCp ?? 10));

  if (drawEnabled && plyCount >= drawMinPly && evalHistoryWhiteCp.length >= drawMoves) {
    const tail = evalHistoryWhiteCp.slice(-drawMoves);
    const pawns = (drawMaxCp / 100).toFixed(2);
    if (tail.every((v): v is number => typeof v === 'number' && Math.abs(v) <= drawMaxCp)) {
      return {
        adjudicated: true,
        result: '1/2-1/2',
        winnerColor: 'draw',
        reasonCode: 'adjudication_draw',
        reason: `Adjudicated draw (|eval| <= ${pawns} for ${drawMoves} plies after ply ${drawMinPly})`,
      };
    }
  }

  return { adjudicated: false };
}

/**
 * Samples a weighted Polyglot opening line up to `maxPlies` so paired games share the exact same book line with reversed colors.
 */
export async function samplePairedBookOpening(
  startFen: string,
  maxPlies: number,
  queryBookFn: (fen: string) => Promise<PolyglotBookMove[]>,
  rng: () => number = Math.random
): Promise<{
  finalFen: string;
  uciMoves: string[];
  sanMoves: string[];
}> {
  let fen = startFen || INITIAL_FEN;
  const uciMoves: string[] = [];
  const sanMoves: string[] = [];
  const safeMax = Math.max(0, Math.min(24, Math.floor(maxPlies)));

  for (let ply = 0; ply < safeMax; ply++) {
    let candidates: PolyglotBookMove[] = [];
    try {
      candidates = await queryBookFn(fen);
    } catch {
      break;
    }
    if (!Array.isArray(candidates) || candidates.length === 0) break;

    const validCandidates = candidates.filter((c) => c && c.uci && Math.max(1, c.weight) > 0);
    if (validCandidates.length === 0) break;

    const totalWeight = validCandidates.reduce((acc, c) => acc + Math.max(1, c.weight), 0);
    let pick = rng() * totalWeight;
    let chosen = validCandidates[0];
    for (const cand of validCandidates) {
      pick -= Math.max(1, cand.weight);
      if (pick <= 0) {
        chosen = cand;
        break;
      }
    }

    const applied = playUciOnFen(fen, chosen.uci);
    if (!applied) break;

    fen = applied.fen;
    uciMoves.push(applied.uci);
    sanMoves.push(applied.san);
  }

  return {
    finalFen: fen,
    uciMoves,
    sanMoves,
  };
}

export function formatContenderDisplayLabel(c: EngineMatchContender): string {
  const parts = [c.name.trim() || 'Engine'];
  if (c.eloLimit) parts.push(`${c.eloLimit} Elo`);
  if (c.stylePreset) parts.push(c.stylePreset);
  return parts.join(' · ');
}

/**
 * Exports all completed games of an Engine Match as a clean multi-game `.pgn` archive.
 */
export function exportEngineMatchPgn(state: EngineMatchState): string {
  if (state.games.length === 0) return '';
  return state.games
    .map((g) => g.pgn.trim())
    .filter(Boolean)
    .join('\n\n');
}

function eloToExpectedScore(eloDiff: number): number {
  return 1 / (1 + Math.pow(10, -eloDiff / 400));
}

/**
 * Computes Pentanomial SPRT (when paired games exist) or Trinomial SPRT LLR and Wald bounds.
 * Enforces `elo0 < elo1` and only triggers early stopping after `minGames` (default 20) on a completed pair.
 */
export function computeSprtStatus(
  games: EngineMatchGameRecord[],
  sprt: SprtConfig,
  paired: boolean = true
): SprtResult {
  const alpha = Math.max(1e-4, Math.min(0.49, sprt.alpha || 0.05));
  const beta = Math.max(1e-4, Math.min(0.49, sprt.beta || 0.05));
  const upperBound = Math.log((1 - beta) / alpha);
  const lowerBound = Math.log(beta / (1 - alpha));
  const minGames = Math.max(2, sprt.minGames ?? 20);

  const pentanomialCounts = { ww: 0, wd: 0, wlOrDd: 0, ld: 0, ll: 0 };

  if (sprt.elo0 >= sprt.elo1 || games.length === 0) {
    return {
      llr: 0,
      lowerBound,
      upperBound,
      status: 'running',
      pairsCount: 0,
      pentanomialCounts,
    };
  }

  const s0 = eloToExpectedScore(sprt.elo0);
  const s1 = eloToExpectedScore(sprt.elo1);
  let llr = 0;
  let pairsCount = 0;

  if (paired) {
    const pairs: Array<[EngineMatchGameRecord, EngineMatchGameRecord]> = [];
    const hasPairIds = games.some((g) => g.pairId !== undefined);
    if (hasPairIds) {
      const grouped = new Map<string | number, EngineMatchGameRecord[]>();
      for (const g of games) {
        if (g.pairId === undefined) continue;
        const arr = grouped.get(g.pairId);
        if (arr) arr.push(g);
        else grouped.set(g.pairId, [g]);
      }
      for (const arr of grouped.values()) {
        if (arr.length >= 2) {
          pairs.push([arr[0], arr[1]]);
        }
      }
    } else {
      const completePairs = Math.floor(games.length / 2);
      for (let i = 0; i < completePairs; i++) {
        pairs.push([games[2 * i], games[2 * i + 1]]);
      }
    }
    pairsCount = pairs.length;
    const pairScores: number[] = [];
    for (const [g1, g2] of pairs) {
      const p1 = g1.winnerContender === 'A' ? 1 : g1.winnerContender === 'draw' ? 0.5 : 0;
      const p2 = g2.winnerContender === 'A' ? 1 : g2.winnerContender === 'draw' ? 0.5 : 0;
      const total = p1 + p2; // in {0, 0.5, 1, 1.5, 2}
      pairScores.push(total / 2); // normalized in [0, 1]
      if (total === 2) pentanomialCounts.ww += 1;
      else if (total === 1.5) pentanomialCounts.wd += 1;
      else if (total === 1) pentanomialCounts.wlOrDd += 1;
      else if (total === 0.5) pentanomialCounts.ld += 1;
      else pentanomialCounts.ll += 1;
    }
    if (pairsCount > 0) {
      const mean = pairScores.reduce((a, b) => a + b, 0) / pairsCount;
      const empVar =
        pairScores.reduce((acc, s) => acc + (s - mean) * (s - mean), 0) / pairsCount;
      // Floor variance slightly to prevent division by zero on 100% identical pairs
      const variance = Math.max(0.015, empVar);
      llr = (pairsCount * (s1 - s0) * (2 * mean - s0 - s1)) / (2 * variance);
    }
  } else {
    const scores: number[] = games.map((g) =>
      g.winnerContender === 'A' ? 1 : g.winnerContender === 'draw' ? 0.5 : 0
    );
    const n = scores.length;
    const mean = scores.reduce((a, b) => a + b, 0) / n;
    const empVar = scores.reduce((acc, s) => acc + (s - mean) * (s - mean), 0) / n;
    const variance = Math.max(0.015, empVar);
    llr = (n * (s1 - s0) * (2 * mean - s0 - s1)) / (2 * variance);
  }

  let status: 'running' | 'H1' | 'H0' = 'running';
  const canStop =
    sprt.enabled &&
    games.length >= minGames &&
    (!paired || games.length % 2 === 0);
  if (canStop) {
    if (llr >= upperBound) status = 'H1';
    else if (llr <= lowerBound) status = 'H0';
  }

  return {
    llr,
    lowerBound,
    upperBound,
    status,
    pairsCount,
    pentanomialCounts,
  };
}

export interface TournamentPairing {
  pairingIndex: number;
  contenderA: EngineMatchContender;
  contenderB: EngineMatchContender;
  gamesCount: number;
}

export interface TournamentGameRecord extends EngineMatchGameRecord {
  engineAId: string;
  engineBId: string;
}

export interface TournamentStanding {
  engineId: string;
  contenderKey?: string;
  name: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  scorePct: number;
  elo: number;
}

export interface TournamentCrosstableCell {
  points: number;
  games: number;
  symbols: string[];
}

export interface TournamentCrosstableData {
  standings: TournamentStanding[];
  cells: Record<string, Record<string, TournamentCrosstableCell>>;
}

/**
 * Generates pairings for 1v1, Gauntlet (contenders[0] vs all), or Round-Robin (all vs all).
 */
export function buildTournamentPairings(
  format: EngineMatchFormat,
  contenders: EngineMatchContender[],
  gamesPerPairing: number
): TournamentPairing[] {
  if (contenders.length < 2) return [];
  const safeGames = Math.max(1, Math.round(gamesPerPairing));
  const pairings: TournamentPairing[] = [];
  let idx = 0;

  if (format === '1v1') {
    pairings.push({
      pairingIndex: idx++,
      contenderA: contenders[0],
      contenderB: contenders[1],
      gamesCount: safeGames,
    });
  } else if (format === 'gauntlet') {
    for (let i = 1; i < contenders.length; i++) {
      pairings.push({
        pairingIndex: idx++,
        contenderA: contenders[0],
        contenderB: contenders[i],
        gamesCount: safeGames,
      });
    }
  } else {
    for (let i = 0; i < contenders.length; i++) {
      for (let j = i + 1; j < contenders.length; j++) {
        pairings.push({
          pairingIndex: idx++,
          contenderA: contenders[i],
          contenderB: contenders[j],
          gamesCount: safeGames,
        });
      }
    }
  }

  return pairings;
}

/**
 * Computes tournament standings and iterative Bradley-Terry / Logistic MLE ratings (mean-anchored at 0 Elo).
 */
export function computeTournamentStandings(
  contenders: EngineMatchContender[],
  games: TournamentGameRecord[]
): TournamentStanding[] {
  const n = contenders.length;
  if (n === 0) return [];

  const indexByKey = new Map<string, number>();
  contenders.forEach((c, i) => indexByKey.set(c.contenderKey ?? c.engineId, i));

  const wins = new Array<number>(n).fill(0);
  const draws = new Array<number>(n).fill(0);
  const losses = new Array<number>(n).fill(0);
  const played = new Array<number>(n).fill(0);
  const points = new Array<number>(n).fill(0);
  const pairGames: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const pairScore: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (const g of games) {
    const ia = indexByKey.get(g.engineAId);
    const ib = indexByKey.get(g.engineBId);
    if (ia === undefined || ib === undefined || ia === ib) continue;

    played[ia] += 1;
    played[ib] += 1;
    pairGames[ia][ib] += 1;
    pairGames[ib][ia] += 1;

    if (g.winnerContender === 'A') {
      wins[ia] += 1;
      losses[ib] += 1;
      points[ia] += 1;
      pairScore[ia][ib] += 1;
    } else if (g.winnerContender === 'B') {
      wins[ib] += 1;
      losses[ia] += 1;
      points[ib] += 1;
      pairScore[ib][ia] += 1;
    } else {
      draws[ia] += 1;
      draws[ib] += 1;
      points[ia] += 0.5;
      points[ib] += 0.5;
      pairScore[ia][ib] += 0.5;
      pairScore[ib][ia] += 0.5;
    }
  }

  // Bradley-Terry iterative MM update with gentle Laplace prior (+0.5 draw equivalent) for disconnected/100% nodes
  const strengths = new Array<number>(n).fill(1);
  for (let iter = 0; iter < 60; iter++) {
    const next = new Array<number>(n).fill(1);
    for (let i = 0; i < n; i++) {
      let num = 0.5;
      let den = 0.5 / (strengths[i] + 1);
      for (let j = 0; j < n; j++) {
        if (i === j || pairGames[i][j] === 0) continue;
        num += pairScore[i][j];
        den += pairGames[i][j] / (strengths[i] + strengths[j]);
      }
      next[i] = Math.max(1e-4, Math.min(1e4, num / Math.max(1e-9, den)));
    }
    const geoMean = Math.exp(
      next.reduce((acc, s) => acc + Math.log(s), 0) / n
    );
    for (let i = 0; i < n; i++) {
      strengths[i] = next[i] / geoMean;
    }
  }

  return contenders
    .map((c, i) => ({
      engineId: c.engineId,
      contenderKey: c.contenderKey ?? c.engineId,
      name: formatContenderDisplayLabel(c),
      games: played[i],
      wins: wins[i],
      draws: draws[i],
      losses: losses[i],
      points: points[i],
      scorePct: played[i] > 0 ? (points[i] / played[i]) * 100 : 50,
      elo: played[i] > 0 ? Math.round((400 / Math.LN10) * Math.log(strengths[i])) : 0,
    }))
    .sort((a, b) => b.points - a.points || b.elo - a.elo || b.wins - a.wins || a.name.localeCompare(b.name));
}

/**
 * Builds tournament standings plus a symmetric N×N crosstable keyed by contenderKey (or engineId).
 */
export function computeTournamentCrosstable(
  contenders: EngineMatchContender[],
  games: TournamentGameRecord[]
): TournamentCrosstableData {
  const standings = computeTournamentStandings(contenders, games);
  const cells: Record<string, Record<string, TournamentCrosstableCell>> = {};

  for (const c of contenders) {
    const key = c.contenderKey ?? c.engineId;
    cells[key] = {};
    for (const o of contenders) {
      const oKey = o.contenderKey ?? o.engineId;
      if (key !== oKey) {
        cells[key][oKey] = { points: 0, games: 0, symbols: [] };
      }
    }
  }

  for (const g of games) {
    const aKey = g.engineAId;
    const bKey = g.engineBId;
    if (!aKey || !bKey || aKey === bKey) continue;
    const cellAB = cells[aKey]?.[bKey];
    const cellBA = cells[bKey]?.[aKey];
    if (!cellAB || !cellBA) continue;

    cellAB.games += 1;
    cellBA.games += 1;
    if (g.winnerContender === 'A') {
      cellAB.points += 1;
      cellAB.symbols.push('1');
      cellBA.symbols.push('0');
    } else if (g.winnerContender === 'B') {
      cellBA.points += 1;
      cellAB.symbols.push('0');
      cellBA.symbols.push('1');
    } else {
      cellAB.points += 0.5;
      cellBA.points += 0.5;
      cellAB.symbols.push('½');
      cellBA.symbols.push('½');
    }
  }

  return { standings, cells };
}
