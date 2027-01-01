import { parseUci } from 'chessops';
import type { EnginePaceId } from '../types/chess';
import { getPositionFromFen } from './chessRules';

export type HumanThinkTier = 'reflex' | 'routine' | 'deliberate' | 'deep';

export interface HumanThinkTimeInput {
  fen: string;
  plyCount: number;
  enginePace: EnginePaceId;
  engineRemainingMs: number | null;
  incrementMs?: number;
  elapsedMs: number;
  enabled?: boolean;
  /** When true, native UCI HumanPacing owns pacing — return extraDelayMs: 0. */
  nativeHumanPacing?: boolean;
  /** Optional SAN of the opponent's previous move (e.g. "Bxf6") for recapture detection. */
  lastMoveSan?: string;
  /** Optional UCI of the opponent's previous move (e.g. "c1f6") for recapture detection. */
  lastMoveUci?: string;
  /** Optional UCI of the engine's chosen reply (e.g. "d8f6") for recapture/tactical detection. */
  chosenMoveUci?: string;
  /** Optional RNG returning [0, 1) for deterministic testing. */
  rng?: () => number;
}

export interface HumanThinkTimeResult {
  targetThinkMs: number;
  extraDelayMs: number;
  phase: 'opening' | 'middlegame' | 'endgame';
  tier: HumanThinkTier;
  inTimeTrouble: boolean;
}

interface PositionSignals {
  legalMoveCount: number;
  captureMoveCount: number;
  inCheck: boolean;
  isOnlyMove: boolean;
  isPureRecapture: boolean;
  isChosenMoveTactical: boolean;
}

function countNonKingPieces(fen: string): number {
  const placement = (fen || '').trim().split(/\s+/)[0] || '';
  let count = 0;
  for (const ch of placement) {
    if (
      ch === 'P' ||
      ch === 'N' ||
      ch === 'B' ||
      ch === 'R' ||
      ch === 'Q' ||
      ch === 'p' ||
      ch === 'n' ||
      ch === 'b' ||
      ch === 'r' ||
      ch === 'q'
    ) {
      count += 1;
    }
  }
  return count;
}

export function detectThinkPhase(
  fen: string,
  plyCount: number
): 'opening' | 'middlegame' | 'endgame' {
  const nonKingPieces = countNonKingPieces(fen);
  if (nonKingPieces <= 12) return 'endgame';
  if (plyCount < 14) return 'opening';
  return 'middlegame';
}

function extractPositionSignals(
  fen: string,
  lastMoveSan?: string,
  lastMoveUci?: string,
  chosenMoveUci?: string
): PositionSignals {
  const pos = getPositionFromFen(fen);
  if (!pos) {
    return {
      legalMoveCount: 20,
      captureMoveCount: 0,
      inCheck: false,
      isOnlyMove: false,
      isPureRecapture: false,
      isChosenMoveTactical: false,
    };
  }

  let legalMoveCount = 0;
  let captureMoveCount = 0;
  for (const [from, dests] of pos.allDests()) {
    const mover = pos.board.get(from);
    for (const to of dests) {
      legalMoveCount += 1;
      if (pos.board.get(to) !== undefined || (mover?.role === 'pawn' && pos.epSquare === to)) {
        captureMoveCount += 1;
      }
    }
  }

  const inCheck = pos.isCheck();
  const isOnlyMove = legalMoveCount === 1;
  const isPureRecapture =
    !inCheck &&
    Boolean(lastMoveSan?.includes('x')) &&
    Boolean(
      lastMoveUci &&
        lastMoveUci.length >= 4 &&
        chosenMoveUci &&
        chosenMoveUci.length >= 4 &&
        chosenMoveUci.slice(2, 4) === lastMoveUci.slice(2, 4)
    );

  let isChosenMoveTactical = false;
  if (chosenMoveUci) {
    const parsed = parseUci(chosenMoveUci);
    if (parsed && 'from' in parsed) {
      const mover = pos.board.get(parsed.from);
      const isCapture =
        pos.board.get(parsed.to) !== undefined ||
        (mover?.role === 'pawn' && pos.epSquare === parsed.to);
      const isPromo = Boolean(parsed.promotion);
      let givesCheck = false;
      if (pos.isLegal(parsed)) {
        const clone = pos.clone();
        clone.play(parsed);
        givesCheck = clone.isCheck();
      }
      isChosenMoveTactical = !isPureRecapture && (isCapture || isPromo || givesCheck);
    }
  }

  return {
    legalMoveCount,
    captureMoveCount,
    inCheck,
    isOnlyMove,
    isPureRecapture,
    isChosenMoveTactical,
  };
}

/**
 * Computes a realistic human-like think time target and the remaining
 * extra delay (after subtracting actual engine search `elapsedMs`).
 * Uses clock-proportional budgets, chess-native position signals (forced
 * moves, pure recaptures, checks, tactical tension), and a right-skewed
 * distribution so most moves flow briskly while critical moments get real
 * deep thinks. Includes strict anti-flagging caps when clock time is low.
 */
export function computeHumanThinkTimeMs(
  input: HumanThinkTimeInput
): HumanThinkTimeResult {
  const plyCount = Math.max(0, input.plyCount);
  const phase = detectThinkPhase(input.fen, plyCount);
  const elapsedMs = Math.max(0, Math.round(input.elapsedMs || 0));
  const rem = input.engineRemainingMs;
  const incMs = Math.max(0, Math.round(input.incrementMs || 0));
  const enabled = input.enabled !== false;

  if (!enabled || input.nativeHumanPacing) {
    return {
      targetThinkMs: elapsedMs,
      extraDelayMs: 0,
      phase,
      tier: 'reflex',
      inTimeTrouble: rem !== null && rem < 15000,
    };
  }

  // Hard anti-flag safety: never add artificial delay with <= 2s remaining
  if (rem !== null && rem <= 2000) {
    return {
      targetThinkMs: elapsedMs,
      extraDelayMs: 0,
      phase,
      tier: 'reflex',
      inTimeTrouble: true,
    };
  }

  const rngFn = input.rng ?? Math.random;
  const u = Math.max(0, Math.min(0.999999, rngFn()));
  const v = Math.max(0, Math.min(0.999999, rngFn()));

  const signals = extractPositionSignals(
    input.fen,
    input.lastMoveSan,
    input.lastMoveUci,
    input.chosenMoveUci
  );
  const nonKingPieces = countNonKingPieces(input.fen);
  let inTimeTrouble = rem !== null && rem < 15000;

  let baseMedianMs: number;
  if (rem !== null) {
    const fullMovesPlayed = Math.floor(plyCount / 2);
    const estMovesLeft = Math.max(14, Math.min(36, 40 - fullMovesPlayed));
    const rawBudgetMs = (rem / estMovesLeft) * 0.38 + incMs * 0.45;
    const paceFactor =
      input.enginePace === 'fast'
        ? 0.55
        : input.enginePace === 'normal'
          ? 0.85
          : input.enginePace === 'clock'
            ? 1.0
            : 1.15;
    baseMedianMs = Math.max(500, rawBudgetMs * paceFactor);
  } else {
    baseMedianMs =
      input.enginePace === 'fast' ? 1200 : input.enginePace === 'deep' ? 5200 : 2800;
  }

  let tier: HumanThinkTier;
  let targetThinkMs: number;

  if (signals.isOnlyMove) {
    tier = 'reflex';
    targetThinkMs = Math.round(250 + v * 400);
  } else if (signals.isPureRecapture) {
    tier = 'reflex';
    const recapMax = rem !== null && rem < 60000 ? 850 : 1850;
    const recapFloor = rem !== null && rem < 60000 ? 250 : 400;
    const recapCenter = Math.max(recapFloor, Math.min(recapMax, baseMedianMs * 0.28));
    targetThinkMs = Math.round(
      Math.max(recapFloor, Math.min(recapMax, recapCenter * (0.65 + 0.55 * v)))
    );
  } else {
    let phaseMult: number;
    if (phase === 'endgame') {
      phaseMult = nonKingPieces <= 6 ? 0.5 : 0.72;
    } else if (plyCount <= 1) {
      phaseMult = 0.22;
    } else if (plyCount <= 5) {
      phaseMult = 0.34;
    } else if (plyCount <= 9) {
      phaseMult = 0.52;
    } else if (plyCount <= 13) {
      phaseMult = 0.76;
    } else {
      phaseMult = 1.0;
    }

    let complexityMult = 1.0;
    if (signals.legalMoveCount <= 4) {
      complexityMult *= 0.55;
    } else if (signals.legalMoveCount >= 35) {
      complexityMult *= 1.15;
    }
    if (signals.inCheck) {
      complexityMult *= signals.legalMoveCount <= 3 ? 0.5 : 0.85;
    }
    if (signals.captureMoveCount >= 4) {
      complexityMult *= 1.22;
    }
    if (signals.isChosenMoveTactical) {
      complexityMult *= 1.18;
    }
    complexityMult = Math.max(0.45, Math.min(1.55, complexityMult));

    const adjustedMedian = baseMedianMs * phaseMult * complexityMult;
    const isTactical = signals.captureMoveCount >= 4 || signals.isChosenMoveTactical;
    const allowDeep = !inTimeTrouble && plyCount >= 8 && signals.legalMoveCount > 4;
    const routineCutoff = isTactical ? 0.58 : 0.68;
    const deliberateCutoff = isTactical ? 0.86 : 0.91;

    if (u < routineCutoff) {
      tier = 'routine';
      targetThinkMs = Math.round(adjustedMedian * (0.38 + 0.47 * v));
    } else if (u < deliberateCutoff || !allowDeep) {
      tier = 'deliberate';
      targetThinkMs = Math.round(adjustedMedian * (0.9 + 0.65 * v));
    } else {
      tier = 'deep';
      targetThinkMs = Math.round(adjustedMedian * (1.65 + 1.05 * v));
    }

    targetThinkMs = Math.max(350, targetThinkMs);
  }

  if (rem !== null) {
    if (rem < 5000) {
      inTimeTrouble = true;
      const safeCap = Math.max(0, Math.min(450, rem - 1200));
      targetThinkMs = Math.min(targetThinkMs, safeCap);
    } else if (rem < 15000) {
      inTimeTrouble = true;
      const safeCap = Math.max(350, Math.min(1200, Math.round(rem * 0.14)));
      targetThinkMs = Math.min(targetThinkMs, safeCap);
    } else {
      // Scale upper cap proportionally for long classical time controls (30+0, 60+30, 90+30, FIDE 40/90+30+30s)
      const isLongClassical = rem >= 20 * 60 * 1000;
      const baseCapMs =
        input.enginePace === 'fast'
          ? 14000
          : input.enginePace === 'normal'
            ? 22000
            : input.enginePace === 'clock'
              ? 26000
              : 30000;
      const paceCapMs = isLongClassical
        ? Math.min(75000, Math.round(baseCapMs * (rem >= 45 * 60 * 1000 ? 2.5 : 1.75)))
        : baseCapMs;
      const clockSafeCapMs = Math.max(
        400,
        Math.min(rem - 2000, Math.round(rem * 0.14) + incMs)
      );
      targetThinkMs = Math.min(targetThinkMs, Math.min(paceCapMs, clockSafeCapMs));
    }
  } else {
    const noClockCapMs =
      input.enginePace === 'fast' ? 3500 : input.enginePace === 'deep' ? 14000 : 8500;
    targetThinkMs = Math.min(targetThinkMs, noClockCapMs);
  }

  const extraDelayMs = Math.max(0, targetThinkMs - elapsedMs);
  return {
    targetThinkMs,
    extraDelayMs,
    phase,
    tier,
    inTimeTrouble,
  };
}
