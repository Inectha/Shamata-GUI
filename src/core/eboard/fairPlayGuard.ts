import type { EBoardLedIntent } from './types';

export interface BoardPlayEligibility {
  ok: boolean;
  reason?: string;
}

/**
 * Validates Lichess Board API (human-on-wood) time control & token scope rules.
 * Strictly separates `board:play` (Rapid/Classical/Correspondence) from `bot:play`.
 */
export function validateBoardPlayEligibility(opts: {
  tokenScopes: ReadonlyArray<string>;
  clockLimitSec: number;
  clockIncrementSec: number;
  isCorrespondence?: boolean;
}): BoardPlayEligibility {
  const hasBoardScope = opts.tokenScopes.includes('board:play');
  const hasBotScope = opts.tokenScopes.includes('bot:play');

  if (!hasBoardScope) {
    return {
      ok: false,
      reason: hasBotScope
        ? 'Token has bot:play scope only — use a dedicated human board:play token for Online on Wood.'
        : 'Missing board:play token scope.',
    };
  }
  if (hasBotScope) {
    return {
      ok: false,
      reason: 'Bot accounts cannot use the human Board API. Use a separate personal token.',
    };
  }

  if (opts.isCorrespondence) return { ok: true };
  const estimatedSec = opts.clockLimitSec + 40 * opts.clockIncrementSec;
  if (estimatedSec < 600) {
    return {
      ok: false,
      reason: 'Online on Wood allows Rapid, Classical, or Correspondence only (estimated >= 10 minutes).',
    };
  }
  return { ok: true };
}

export interface FairPlayKillswitchState {
  active: boolean;
  blockAllEngines: boolean;
  blockEvalBar: boolean;
  blockArrows: boolean;
  blockPieceEval: boolean;
  blockHints: boolean;
  allowedLedIntents: ReadonlyArray<EBoardLedIntent>;
}

/**
 * Fail-closed Fair-Play killswitch during live human online/OTB games.
 * Blocks ALL engines, eval bars, arrows, hints, and piece-impact overlays.
 */
export function computeFairPlayKillswitch(isLiveHumanGame: boolean): FairPlayKillswitchState {
  if (!isLiveHumanGame) {
    return {
      active: false,
      blockAllEngines: false,
      blockEvalBar: false,
      blockArrows: false,
      blockPieceEval: false,
      blockHints: false,
      allowedLedIntents: ['move', 'hint', 'error', 'desync', 'sync', 'eval', 'promote'],
    };
  }
  return {
    active: true,
    blockAllEngines: true,
    blockEvalBar: true,
    blockArrows: true,
    blockPieceEval: true,
    blockHints: true,
    allowedLedIntents: ['move', 'error', 'desync', 'sync'],
  };
}
