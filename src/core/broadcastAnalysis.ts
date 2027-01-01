import type {
  BatchEvalResultItem,
  BoardArrow,
  GameTree,
  LanguageId,
  TimeTroubleRiskTier,
} from '../types/chess';
import { getCheckedKingSquare, playUciOnFen } from './chessRules';
import {
  appendUciLineToTree,
  classifyGameEvaluations,
  extractPgnCommentMeta,
  getMainlineNodes,
  setNodeComment,
} from './gameTree';
import { parseClockToSeconds } from './liveBroadcasts';
import {
  buildPositionFactBundle,
  detectTacticalMotifs,
  getMotifBadgeLabel,
  type MotifEvidence,
  type ShamataArchetypeId,
} from './motifTagger';
import { SecondantCommentaryTracker } from './secondantCommentary';
import { formatClockPressureClause, summarizeTensionArc } from './gmNarrativeHelpers';

export type BroadcastPresetId = 'fast' | 'standard' | 'deep' | 'custom';
export type BroadcastSideFilter = 'both' | 'w' | 'b';
export type RefutationThresholdId = 'inaccuracy' | 'mistake' | 'blunder';

export interface BroadcastAnalysisConfig {
  preset: BroadcastPresetId;
  movetimeMs: number;
  engineId?: string;
  side: BroadcastSideFilter;
  startMoveNumber: number;
  annotateNags: boolean;
  addBroadcastComments: boolean;
  addEvalTags: boolean;
  insertRefutations: boolean;
  refutationThreshold: RefutationThresholdId;
  preserveExistingComments: boolean;
}

export const DEFAULT_BROADCAST_ANALYSIS_CONFIG: BroadcastAnalysisConfig = {
  preset: 'standard',
  movetimeMs: 600,
  side: 'both',
  startMoveNumber: 1,
  annotateNags: true,
  addBroadcastComments: true,
  addEvalTags: true,
  insertRefutations: true,
  refutationThreshold: 'mistake',
  preserveExistingComments: true,
};

export interface BroadcastEvalItem {
  nodeId: string;
  fen: string;
  evalCp: number | null;
  evalMate: number | null;
  bestMoveUci?: string;
  pvSan?: string[];
}

export interface BroadcastRefutationPreview {
  fen: string;
  uciMoves: string[];
  sanMoves: string[];
  arrows: BoardArrow[];
  kind: 'refutation' | 'better-line';
}

export interface BroadcastTurningPoint {
  nodeId: string;
  beforeNodeId?: string;
  ply?: number;
  beforeFen?: string;
  playedUci?: string;
  bestMoveUci?: string;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  evalBeforeCp: number;
  evalAfterCp: number;
  lossCp: number;
  winLossPct?: number;
  classification: 'inaccuracy' | 'mistake' | 'blunder';
  headline: string;
  betterMoveSan?: string;
  refutation?: BroadcastRefutationPreview;
  betterLine?: BroadcastRefutationPreview;
  primaryMotifs?: MotifEvidence[];
  archetype?: ShamataArchetypeId | null;
}

export type TimeTroubleRiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export interface TimeTroubleRiskItem {
  nodeId: string;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  clockText: string;
  clockSeconds: number;
  sharpnessScore: number;
  riskScore: number;
  riskLevel: TimeTroubleRiskLevel;
  evalSwingCp: number;
  headline: string;
}

export interface BroadcastAnalysisReport {
  tree: GameTree;
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteAcpl: number;
  blackAcpl: number;
  rawCounts: ReturnType<typeof classifyGameEvaluations>['counts'];
  counts: {
    brilliant: number;
    great?: number;
    best: number;
    good: number;
    inaccuracy: number;
    mistake: number;
    blunder: number;
  };
  turningPoints: BroadcastTurningPoint[];
  timeTroubleRisks: TimeTroubleRiskItem[];
  hasClockData: boolean;
  peakTimeTroubleRisk: TimeTroubleRiskItem | null;
  summaryText: string;
  analyzedMoves: number;
}

const ARROW_STYLES: Array<{ color: string; opacity: number; width: number; dashed: boolean }> = [
  { color: '#C96B65', opacity: 0.9, width: 15, dashed: false },
  { color: '#C99A5B', opacity: 0.85, width: 13, dashed: true },
  { color: '#C96B65', opacity: 0.82, width: 12, dashed: true },
  { color: '#C99A5B', opacity: 0.78, width: 11, dashed: true },
];

export function buildRefutationBoardArrows(
  fen: string,
  pvUci: string[],
  maxMoves = 3
): { sanMoves: string[]; arrows: BoardArrow[] } {
  const sanMoves: string[] = [];
  const arrows: BoardArrow[] = [];
  const limit = Math.max(0, Math.min(maxMoves, pvUci.length));
  let curFen = fen;

  for (let idx = 0; idx < limit; idx++) {
    const uci = (pvUci[idx] ?? '').trim();
    if (!uci) break;
    const played = playUciOnFen(curFen, uci);
    if (!played) break;
    sanMoves.push(played.san);
    const style = ARROW_STYLES[idx] ?? ARROW_STYLES[ARROW_STYLES.length - 1];
    arrows.push({
      from: played.from,
      to: played.to,
      color: style.color,
      opacity: style.opacity,
      width: style.width,
      dashed: style.dashed,
      label: String(idx + 1),
    });
    curFen = played.fen;
  }

  return { sanMoves, arrows };
}

export function computeBatchPositionSharpness(params: {
  fen: string;
  wdl?: [number, number, number];
  prevCp?: number | null;
  currCp: number | null;
  currMate: number | null;
  san?: string;
}): number {
  const effCurr =
    params.currMate !== null && params.currMate !== 0
      ? params.currMate > 0
        ? 1200
        : -1200
      : (params.currCp ?? 0);

  let baseTension: number;
  if (params.wdl) {
    const [w, d, l] = params.wdl;
    const decisiveRatio = (w + l) / 1000;
    const balance = 1 - Math.abs(w - l) / 1000;
    const drawRate = d / 1000;
    baseTension = Math.round(
      Math.min(100, (decisiveRatio * 55 + (1 - drawRate) * 35) * (0.45 + 0.55 * balance) * 1.35)
    );
  } else {
    const absCp = Math.abs(effCurr);
    baseTension = absCp <= 120 ? 45 : absCp <= 350 ? 30 : 15;
  }

  const effPrev = typeof params.prevCp === 'number' ? params.prevCp : effCurr;
  const volBoost = Math.min(25, Math.round(Math.abs(effCurr - effPrev) / 8));
  const sanBoost = params.san && /[+x=]/.test(params.san) ? 10 : 0;
  const checkBoost = getCheckedKingSquare(params.fen) ? 8 : 0;

  return Math.max(5, Math.min(100, Math.round(baseTension + volBoost + sanBoost + checkBoost)));
}

export function computeTimeTroubleRiskScore(
  clockSeconds: number,
  sharpnessScore: number
): { riskScore: number; riskLevel: TimeTroubleRiskLevel } {
  const timePressure =
    clockSeconds <= 300
      ? Math.min(1, Math.max(0, (300 - clockSeconds) / 270))
      : Math.max(0, Math.min(0.12, (600 - clockSeconds) / 2500));
  const riskScore = Math.max(
    0,
    Math.min(100, Math.round(100 * timePressure * (0.35 + 0.65 * (sharpnessScore / 100))))
  );
  const riskLevel: TimeTroubleRiskLevel =
    riskScore >= 75
      ? 'critical'
      : riskScore >= 50
        ? 'high'
        : riskScore >= 25
          ? 'moderate'
          : 'low';
  return { riskScore, riskLevel };
}

export type { TimeTroubleRiskTier };

export interface TimeTroubleRiskInput {
  clockSeconds: number | null | undefined;
  timeControlRaw: string | null | undefined;
  opponentClockSeconds?: number | null;
  sharpnessScore?: number | null;
  bestSecondBestGapCp?: number | null;
  legalMoveCount?: number | null;
}

export function parseTimeControlHeader(
  raw: string | null | undefined
): { baseSeconds: number; incrementSeconds: number } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '?' || trimmed === '-' || trimmed === '*') {
    return null;
  }

  // Handle multi-stage PGN TimeControl headers such as "40/5400+30:1800+30"
  const firstStage = trimmed.split(':')[0]?.trim() ?? '';
  if (!firstStage) return null;

  let timePart = firstStage;
  const slashIdx = firstStage.indexOf('/');
  if (slashIdx !== -1) {
    const movesPart = firstStage.slice(0, slashIdx).trim();
    if (!/^\d+$/.test(movesPart) || Number(movesPart) <= 0) {
      return null;
    }
    timePart = firstStage.slice(slashIdx + 1).trim();
  }

  const match = /^(\d+(?:\.\d+)?)(?:\+(\d+(?:\.\d+)?))?$/.exec(timePart);
  if (!match) return null;

  const baseSeconds = Number(match[1]);
  const incrementSeconds = match[2] !== undefined ? Number(match[2]) : 0;
  if (
    !Number.isFinite(baseSeconds) ||
    !Number.isFinite(incrementSeconds) ||
    baseSeconds < 0 ||
    incrementSeconds < 0 ||
    (baseSeconds <= 0 && incrementSeconds <= 0)
  ) {
    return null;
  }

  return { baseSeconds, incrementSeconds };
}

export function computeTimeTroubleRiskBadge(
  input: TimeTroubleRiskInput
): { tier: TimeTroubleRiskTier; effectiveBufferSec: number; reasonKey: string } | null {
  if (
    typeof input.clockSeconds !== 'number' ||
    !Number.isFinite(input.clockSeconds) ||
    input.clockSeconds < 0
  ) {
    return null;
  }

  const tc = parseTimeControlHeader(input.timeControlRaw);
  if (!tc) {
    return null;
  }

  const clockSeconds = input.clockSeconds;
  const effectiveBufferSec = clockSeconds + tc.incrementSeconds * 2;
  const sharpness =
    typeof input.sharpnessScore === 'number' && Number.isFinite(input.sharpnessScore)
      ? Math.max(0, Math.min(100, input.sharpnessScore))
      : 45;

  const oppClock =
    typeof input.opponentClockSeconds === 'number' &&
    Number.isFinite(input.opponentClockSeconds) &&
    input.opponentClockSeconds >= 0
      ? input.opponentClockSeconds
      : null;
  const oppGap = oppClock !== null ? oppClock - clockSeconds : 0;

  let basePressure: number;
  if (effectiveBufferSec <= 25) basePressure = 82;
  else if (effectiveBufferSec <= 45) basePressure = 66;
  else if (effectiveBufferSec <= 90) basePressure = 48;
  else if (effectiveBufferSec <= 180) basePressure = 28;
  else if (effectiveBufferSec <= 360) basePressure = 14;
  else basePressure = 4;

  // In ultra-short bullet games (base <= 120s), having >= 50% of base time left shouldn't look critical
  if (tc.baseSeconds > 0 && tc.baseSeconds <= 120 && effectiveBufferSec / tc.baseSeconds >= 0.5) {
    basePressure = Math.min(basePressure, 25);
  }

  const sharpnessDelta = sharpness >= 75 ? 16 : sharpness >= 55 ? 8 : sharpness < 25 ? -10 : 0;
  const suddenDeathDelta = tc.incrementSeconds === 0 && clockSeconds <= 45 ? 8 : 0;

  let oppDelta = 0;
  if (oppGap >= 120) {
    oppDelta = 18;
  } else if (oppClock !== null && oppClock < 60 && oppGap <= -60) {
    oppDelta = -14;
  }

  const score = basePressure + sharpnessDelta + suddenDeathDelta + oppDelta;

  let tier: TimeTroubleRiskTier = score >= 75 ? 'Crit' : score >= 45 ? 'High' : 'Low';

  const isSingularMove =
    input.legalMoveCount === 1 ||
    (typeof input.bestSecondBestGapCp === 'number' &&
      Number.isFinite(input.bestSecondBestGapCp) &&
      input.bestSecondBestGapCp >= 250 &&
      effectiveBufferSec >= Math.max(15, tc.incrementSeconds * 1.5));

  let mitigatedBySingularity = false;
  if (isSingularMove) {
    if (tier === 'Crit') {
      tier = 'High';
      mitigatedBySingularity = true;
    } else if (tier === 'High') {
      tier = 'Low';
      mitigatedBySingularity = true;
    }
  }

  let reasonKey = 'timeTroubleReasonComfortable';
  if (mitigatedBySingularity) {
    reasonKey = 'timeTroubleReasonForcedMove';
  } else if (oppGap >= 120 && tier !== 'Low') {
    reasonKey = 'timeTroubleReasonOppAdvantage';
  } else if (tier === 'Crit' || (tier === 'High' && sharpness >= 55)) {
    reasonKey = 'timeTroubleReasonSharpLowClock';
  } else if (tier === 'High') {
    reasonKey = 'timeTroubleReasonLowBuffer';
  }

  return {
    tier,
    effectiveBufferSec,
    reasonKey,
  };
}

function scoreToCp(evalCp: number | null | undefined, evalMate: number | null | undefined): number {
  if (typeof evalMate === 'number' && evalMate !== 0) {
    return evalMate > 0 ? 1200 : -1200;
  }
  if (typeof evalCp === 'number' && Number.isFinite(evalCp)) {
    return Math.max(-1200, Math.min(1200, evalCp));
  }
  return 0;
}

function formatEvalShort(cp: number): string {
  if (Math.abs(cp) < 0.5) return '0.00';
  const clamped = Math.max(-9900, Math.min(9900, cp));
  const pawns = (clamped / 100).toFixed(2);
  return clamped > 0 ? `+${pawns}` : pawns;
}

function formatEvalDisplay(
  evalCp: number | null | undefined,
  evalMate: number | null | undefined
): string {
  if (typeof evalMate === 'number' && evalMate !== 0) {
    return evalMate > 0 ? `#${evalMate}` : `-#${Math.abs(evalMate)}`;
  }
  if (typeof evalCp === 'number' && Number.isFinite(evalCp)) {
    return formatEvalShort(evalCp);
  }
  return '0.00';
}

function formatPgnEvalTag(
  evalCp: number | null | undefined,
  evalMate: number | null | undefined
): string {
  if (typeof evalMate === 'number' && evalMate !== 0) {
    return `[%eval #${evalMate}]`;
  }
  const cp =
    typeof evalCp === 'number' && Number.isFinite(evalCp)
      ? Math.max(-9900, Math.min(9900, evalCp))
      : 0;
  return `[%eval ${(cp / 100).toFixed(2)}]`;
}

const REFUTATION_THRESHOLD_RANK: Record<RefutationThresholdId, number> = {
  inaccuracy: 1,
  mistake: 2,
  blunder: 3,
};

const AUTOMATED_ENGINE_BOILERPLATE_RE =
  /^(?:Inaccuracy|Mistake|Blunder|Onnauwkeurigheid|Fout)\.\s+\S+\s+(?:was best|was beter)\.?$/i;
const AUTOMATED_MATE_BOILERPLATE_RE =
  /^(?:Checkmate is now unavoidable|Lost forced checkmate sequence)\b/i;
const AUTOMATED_SUMMARY_BOILERPLATE_RE =
  /^(?:Very solid game without major errors|Zeer solide partij zonder grote fouten)\b/i;

function stripAutomatedEngineBoilerplate(
  raw: string,
  replaceEvalTag: boolean
): { preservedTags: string[]; humanProse: string } {
  const preservedTags: string[] = [];
  const withoutTags = raw.replace(/\[%([a-zA-Z]+)\s+[^\]]+\]/g, (full, tagName: string) => {
    const lower = tagName.toLowerCase();
    if (!(replaceEvalTag && lower === 'eval')) {
      preservedTags.push(full);
    }
    return ' ';
  });
  const proseSegments = withoutTags
    .split(/\s*\|\s*/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length > 0 &&
        !AUTOMATED_ENGINE_BOILERPLATE_RE.test(s) &&
        !AUTOMATED_MATE_BOILERPLATE_RE.test(s) &&
        !AUTOMATED_SUMMARY_BOILERPLATE_RE.test(s)
    );
  return {
    preservedTags,
    humanProse: proseSegments.join(' | '),
  };
}

function mergeComment(
  existing: string | undefined,
  addition: string,
  preserve: boolean,
  replaceEvalTag = false
): string {
  const cleanAdd = addition.trim();
  if (!cleanAdd) return existing ?? '';
  if (!existing || !existing.trim()) return cleanAdd;

  const { preservedTags, humanProse } = stripAutomatedEngineBoilerplate(existing, replaceEvalTag);
  if (!preserve) {
    const clockOrTimingTags = preservedTags.filter((tag) => /^\[%(?:clk|emt|mct)\b/i.test(tag));
    return [...clockOrTimingTags, cleanAdd].join(' ').trim();
  }

  const tagPrefix = preservedTags.length > 0 ? `${preservedTags.join(' ')} ` : '';
  if (!humanProse) {
    return `${tagPrefix}${cleanAdd}`.trim();
  }
  if (humanProse.includes(cleanAdd)) {
    return `${tagPrefix}${humanProse}`.trim();
  }
  return `${tagPrefix}${humanProse} | ${cleanAdd}`.trim();
}

export function buildBroadcastAnalysisReport(
  originalTree: GameTree,
  results: BatchEvalResultItem[],
  config: BroadcastAnalysisConfig,
  lang: LanguageId
): BroadcastAnalysisReport {
  const isNl = lang === 'nl';
  const reviewed = classifyGameEvaluations(originalTree, results);
  let workingTree = reviewed.tree;

  if (!config.annotateNags) {
    const nextNodes = { ...workingTree.nodes };
    for (const [id, orig] of Object.entries(originalTree.nodes)) {
      if (nextNodes[id]) {
        nextNodes[id] = { ...nextNodes[id], nags: [...(orig.nags ?? [])] };
      }
    }
    workingTree = { ...workingTree, nodes: nextNodes };
  }

  const evalByNodeId = new Map<string, BatchEvalResultItem>();
  for (const r of results) {
    evalByNodeId.set(r.nodeId, r);
  }

  const mainline = getMainlineNodes(workingTree);
  const startPly = Math.max(0, (Math.max(1, Math.round(config.startMoveNumber)) - 1) * 2);

  let whiteLossSum = 0;
  let whiteMovesCount = 0;
  let blackLossSum = 0;
  let blackMovesCount = 0;

  const counts = {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };

  const turningCandidates: BroadcastTurningPoint[] = [];
  const allRiskItems: TimeTroubleRiskItem[] = [];
  const commentaryTracker = new SecondantCommentaryTracker();
  let hasClockData = false;
  let peakTimeTroubleRisk: TimeTroubleRiskItem | null = null;
  let wroteProseCount = 0;
  let lastAnalyzedNodeId: string | null = null;
  const sharpnessHistory: number[] = [];
  let tensionArcNotesUsed = 0;

  for (let i = 0; i < mainline.length; i++) {
    const node = mainline[i];
    if (node.id === workingTree.rootId || node.ply === 0) continue;
    const moveIndex = node.ply - 1;
    if (moveIndex < startPly) continue;
    const isWhiteMove = node.ply % 2 === 1;
    const moveColor: 'w' | 'b' = isWhiteMove ? 'w' : 'b';
    if (config.side !== 'both' && config.side !== moveColor) continue;

    const prevNodeId = node.parentId ?? workingTree.rootId;
    const beforeEval = evalByNodeId.get(prevNodeId);
    const afterEval = evalByNodeId.get(node.id);
    if (!beforeEval || !afterEval) continue;
    lastAnalyzedNodeId = node.id;

    const beforeCp = scoreToCp(beforeEval.scoreCp ?? null, beforeEval.scoreMate ?? null);
    const afterCp = scoreToCp(afterEval.scoreCp ?? null, afterEval.scoreMate ?? null);
    const lossCp = Math.max(0, isWhiteMove ? beforeCp - afterCp : afterCp - beforeCp);

    if (isWhiteMove) {
      whiteLossSum += lossCp;
      whiteMovesCount += 1;
    } else {
      blackLossSum += lossCp;
      blackMovesCount += 1;
    }

    const moveNum = Math.floor(moveIndex / 2) + 1;
    let classification: 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' = 'good';
    const treeClass = node.classification;
    if (treeClass === 'blunder') {
      classification = 'blunder';
      counts.blunder += 1;
    } else if (treeClass === 'mistake') {
      classification = 'mistake';
      counts.mistake += 1;
    } else if (treeClass === 'inaccuracy') {
      classification = 'inaccuracy';
      counts.inaccuracy += 1;
    } else if (treeClass === 'brilliant') {
      classification = 'best';
      counts.brilliant += 1;
    } else if (treeClass === 'great') {
      classification = 'best';
      counts.great += 1;
    } else if (treeClass === 'best') {
      classification = 'best';
      counts.best += 1;
    } else if (treeClass === 'book' || treeClass === 'good') {
      classification = 'good';
      counts.good += 1;
    } else if (lossCp >= 200) {
      classification = 'blunder';
      counts.blunder += 1;
    } else if (lossCp >= 100) {
      classification = 'mistake';
      counts.mistake += 1;
    } else if (lossCp >= 50) {
      classification = 'inaccuracy';
      counts.inaccuracy += 1;
    } else if (lossCp <= 12) {
      classification = 'best';
      counts.best += 1;
    } else {
      counts.good += 1;
    }

    const beforeLabel = formatEvalDisplay(beforeEval.scoreCp, beforeEval.scoreMate);
    const afterLabel = formatEvalDisplay(afterEval.scoreCp, afterEval.scoreMate);

    const errorClass: 'inaccuracy' | 'mistake' | 'blunder' | null =
      classification === 'inaccuracy' ||
      classification === 'mistake' ||
      classification === 'blunder'
        ? classification
        : null;
    const isErrorMove = errorClass !== null;

    const moveSharpness = computeBatchPositionSharpness({
      fen: beforeEval.fen,
      wdl: beforeEval.wdl ?? afterEval.wdl,
      prevCp: beforeCp,
      currCp: afterEval.scoreCp ?? null,
      currMate: afterEval.scoreMate ?? null,
      san: node.san,
    });
    const priorSharpness = sharpnessHistory.slice();
    sharpnessHistory.push(moveSharpness);
    const tpSharpness =
      isErrorMove || (classification === 'best' && node.ply > 6) ? moveSharpness : 0;

    const punishMotifs =
      isErrorMove && afterEval.pvUci && afterEval.pvUci.length > 0
        ? detectTacticalMotifs(afterEval.fen, afterEval.pvUci)
        : [];
    const missedMotifs =
      isErrorMove &&
      beforeEval.pvUci &&
      beforeEval.pvUci.length >= 2 &&
      beforeEval.pvUci[0]?.trim().toLowerCase() !== node.uci.trim().toLowerCase()
        ? detectTacticalMotifs(beforeEval.fen, beforeEval.pvUci)
        : [];
    const factBundle = isErrorMove
      ? buildPositionFactBundle({
          beforeFen: beforeEval.fen,
          moveUci: node.uci,
          beforeCpWhite: beforeCp,
          afterCpWhite: afterCp,
          beforeMateWhite: beforeEval.scoreMate ?? null,
          afterMateWhite: afterEval.scoreMate ?? null,
          pvUciAfterMove: afterEval.pvUci,
          sharpness: tpSharpness,
        })
      : null;

    const secondantEval = errorClass
      ? commentaryTracker.evaluateMove(
          {
            ply: node.ply,
            moveNumber: moveNum,
            isWhiteMove,
            san: node.san,
            uci: node.uci,
            classification: errorClass,
            beforeFen: beforeEval.fen,
            afterFen: afterEval.fen,
            beforeCpWhite: beforeCp,
            afterCpWhite: afterCp,
            beforeMateWhite: beforeEval.scoreMate ?? null,
            afterMateWhite: afterEval.scoreMate ?? null,
            beforeLabel,
            afterLabel,
            lossCp,
            bestMoveUci: beforeEval.bestMoveUci ?? undefined,
            beforePvUci: beforeEval.pvUci,
            afterPvUci: afterEval.pvUci,
            punishMotifs,
            missedMotifs,
            archetype: factBundle?.archetype ?? null,
            sharpness: tpSharpness,
          },
          lang
        )
      : null;

    let strongMoveNote: string | null = null;
    const moverBeforeCp = isWhiteMove ? beforeCp : -beforeCp;
    const moverAfterCp = isWhiteMove ? afterCp : -afterCp;
    if (
      classification === 'best' &&
      node.ply > 6 &&
      lossCp <= 12 &&
      moverAfterCp >= -150 &&
      moverBeforeCp <= 450 &&
      config.addBroadcastComments &&
      beforeEval.pvUci &&
      beforeEval.pvUci.length >= 2 &&
      beforeEval.pvUci[0]?.trim().toLowerCase() === node.uci.trim().toLowerCase()
    ) {
      const strongMotifs = detectTacticalMotifs(beforeEval.fen, beforeEval.pvUci);
      const strongBundle = buildPositionFactBundle({
        beforeFen: beforeEval.fen,
        moveUci: node.uci,
        beforeCpWhite: beforeCp,
        afterCpWhite: afterCp,
        beforeMateWhite: beforeEval.scoreMate ?? null,
        afterMateWhite: afterEval.scoreMate ?? null,
        pvUciAfterMove: beforeEval.pvUci,
        sharpness: tpSharpness,
      });
      strongMoveNote = commentaryTracker.evaluateStrongMove(
        {
          ply: node.ply,
          moveNumber: moveNum,
          isWhiteMove,
          san: node.san,
          beforeFen: beforeEval.fen,
          pvUci: beforeEval.pvUci,
          motifs: strongMotifs,
          sharpness: tpSharpness,
          archetype: strongBundle.archetype,
          moverBeforeCp,
          moverAfterCp,
        },
        lang
      );
    }

    if (errorClass && secondantEval) {
      const headline = secondantEval.headline;

      const bestUci = beforeEval.bestMoveUci?.trim();
      const betterMoveSan = bestUci
        ? playUciOnFen(beforeEval.fen, bestUci)?.san ?? bestUci
        : undefined;

      let refutation: BroadcastRefutationPreview | undefined;
      if (afterEval.pvUci && afterEval.pvUci.length > 0) {
        const refSlice = afterEval.pvUci.slice(0, 4);
        const builtRef = buildRefutationBoardArrows(afterEval.fen, refSlice, 3);
        if (builtRef.arrows.length > 0) {
          refutation = {
            fen: afterEval.fen,
            uciMoves: refSlice.slice(0, builtRef.sanMoves.length),
            sanMoves: builtRef.sanMoves,
            arrows: builtRef.arrows,
            kind: 'refutation',
          };
        }
      }

      let betterLine: BroadcastRefutationPreview | undefined;
      const betterUciSource =
        beforeEval.pvUci && beforeEval.pvUci.length > 0
          ? beforeEval.pvUci.slice(0, 4)
          : bestUci
            ? [bestUci]
            : [];
      if (betterUciSource.length > 0) {
        const builtBetter = buildRefutationBoardArrows(beforeEval.fen, betterUciSource, 3);
        if (builtBetter.arrows.length > 0) {
          betterLine = {
            fen: beforeEval.fen,
            uciMoves: betterUciSource.slice(0, builtBetter.sanMoves.length),
            sanMoves: builtBetter.sanMoves,
            arrows: builtBetter.arrows,
            kind: 'better-line',
          };
        }
      }

      const resolvedMotifs =
        punishMotifs.length > 0 ? punishMotifs : factBundle?.primaryMotifs ?? [];

      turningCandidates.push({
        nodeId: node.id,
        beforeNodeId: prevNodeId,
        ply: node.ply,
        beforeFen: beforeEval.fen,
        playedUci: node.uci,
        ...(bestUci ? { bestMoveUci: bestUci } : {}),
        moveNumber: moveNum,
        color: moveColor,
        san: node.san,
        evalBeforeCp: beforeCp,
        evalAfterCp: afterCp,
        lossCp,
        winLossPct: secondantEval.winLossPct,
        classification: errorClass,
        headline,
        ...(betterMoveSan ? { betterMoveSan } : {}),
        ...(refutation ? { refutation } : {}),
        ...(betterLine ? { betterLine } : {}),
        ...(resolvedMotifs.length > 0 ? { primaryMotifs: resolvedMotifs } : {}),
        archetype: factBundle?.archetype ?? null,
      });
    }

    const rawNodeComment = originalTree.nodes[node.id]?.comment ?? node.comment;
    const { clockText } = extractPgnCommentMeta(rawNodeComment);
    const clockSeconds = clockText ? parseClockToSeconds(clockText) : null;
    if (clockText && clockSeconds !== null) {
      hasClockData = true;
      const sharpnessScore = computeBatchPositionSharpness({
        fen: afterEval.fen,
        wdl: afterEval.wdl ?? beforeEval.wdl,
        prevCp: beforeCp,
        currCp: afterEval.scoreCp ?? null,
        currMate: afterEval.scoreMate ?? null,
        san: node.san,
      });
      const { riskScore, riskLevel } = computeTimeTroubleRiskScore(
        clockSeconds,
        sharpnessScore
      );
      const evalSwingCp = Math.abs(afterCp - beforeCp);
      const moveLabel = `${moveNum}.${isWhiteMove ? '' : '..'} ${node.san}`;
      const headline = isNl
        ? `${moveLabel}: ${clockText} op klok · scherpte ${sharpnessScore}/100`
        : `${moveLabel}: ${clockText} remaining · sharpness ${sharpnessScore}/100`;

      const riskItem: TimeTroubleRiskItem = {
        nodeId: node.id,
        moveNumber: moveNum,
        color: moveColor,
        san: node.san,
        clockText,
        clockSeconds,
        sharpnessScore,
        riskScore,
        riskLevel,
        evalSwingCp,
        headline,
      };

      if (!peakTimeTroubleRisk || riskItem.riskScore > peakTimeTroubleRisk.riskScore) {
        peakTimeTroubleRisk = riskItem;
      }
      if (riskItem.riskScore >= 25) {
        allRiskItems.push(riskItem);
      }
    }

    // Build optional Shamata GM-Secondant commentary & standard PGN [%eval] tag
    const parts: string[] = [];
    if (config.addEvalTags) {
      parts.push(formatPgnEvalTag(afterEval.scoreCp, afterEval.scoreMate));
    }
    if (config.addBroadcastComments && secondantEval?.broadcastComment) {
      let enrichedComment = secondantEval.broadcastComment;
      if (clockSeconds !== null && lossCp >= 50) {
        const clockClause = formatClockPressureClause(clockSeconds, isNl);
        if (clockClause) {
          enrichedComment = `${enrichedComment} ${clockClause}.`;
        }
      }
      if (
        tensionArcNotesUsed < 2 &&
        node.ply > 10 &&
        (classification === 'mistake' || classification === 'blunder')
      ) {
        const arcNote = summarizeTensionArc(priorSharpness, isNl);
        if (arcNote) {
          enrichedComment = `${enrichedComment} ${arcNote}`;
          tensionArcNotesUsed += 1;
        }
      }
      parts.push(enrichedComment);
      wroteProseCount += 1;
    } else if (config.addBroadcastComments && strongMoveNote) {
      parts.push(strongMoveNote);
      wroteProseCount += 1;
    }
    const thresholdRank = REFUTATION_THRESHOLD_RANK[config.refutationThreshold] ?? 2;
    const classificationRank =
      classification === 'blunder'
        ? 3
        : classification === 'mistake'
          ? 2
          : classification === 'inaccuracy'
            ? 1
            : 0;
    if (
      config.insertRefutations &&
      classificationRank >= thresholdRank &&
      secondantEval?.refutationClause
    ) {
      parts.push(secondantEval.refutationClause);
    }

    if (parts.length > 0) {
      const existing = workingTree.nodes[node.id]?.comment;
      const merged = mergeComment(
        existing,
        parts.join(' '),
        config.preserveExistingComments,
        config.addEvalTags
      );
      workingTree = setNodeComment(workingTree, node.id, merged);
    }

    // Insert clickable 3-5 ply PGN variations into GameTree (never altering the mainline)
    if (config.insertRefutations && classificationRank >= thresholdRank) {
      const savedCurrentNodeId = workingTree.currentNodeId;

      const betterUciLine =
        beforeEval.pvUci && beforeEval.pvUci.length > 0
          ? beforeEval.pvUci.slice(0, 5)
          : beforeEval.bestMoveUci?.trim()
            ? [beforeEval.bestMoveUci.trim()]
            : [];
      if (
        betterUciLine.length > 0 &&
        betterUciLine[0].toLowerCase() !== node.uci.toLowerCase() &&
        (workingTree.nodes[prevNodeId]?.children.length ?? 0) > 0
      ) {
        const betterVarNote = isNl ? 'Sterkere lijn' : 'Stronger line';
        workingTree = appendUciLineToTree(workingTree, prevNodeId, betterUciLine, betterVarNote);
      }

      const refUciLine =
        afterEval.pvUci && afterEval.pvUci.length > 0 ? afterEval.pvUci.slice(0, 5) : [];
      const playedReplyId = workingTree.nodes[node.id]?.children[0];
      const playedReplyUci = playedReplyId ? workingTree.nodes[playedReplyId]?.uci : undefined;
      if (
        refUciLine.length > 0 &&
        playedReplyUci &&
        refUciLine[0].toLowerCase() !== playedReplyUci.toLowerCase()
      ) {
        const refVarNote = isNl
          ? `Weerlegging van ${moveNum}${isWhiteMove ? '.' : '...'} ${node.san}`
          : `Refutation of ${moveNum}${isWhiteMove ? '.' : '...'} ${node.san}`;
        workingTree = appendUciLineToTree(workingTree, node.id, refUciLine, refVarNote);
      }

      if (workingTree.currentNodeId !== savedCurrentNodeId) {
        workingTree = { ...workingTree, currentNodeId: savedCurrentNodeId };
      }
    }
  }

  turningCandidates.sort(
    (a, b) => (b.winLossPct ?? 0) - (a.winLossPct ?? 0) || b.lossCp - a.lossCp
  );
  const turningPoints = turningCandidates.slice(0, 3);

  allRiskItems.sort(
    (a, b) => b.riskScore - a.riskScore || a.clockSeconds - b.clockSeconds
  );
  const timeTroubleRisks = allRiskItems.slice(0, 5);

  const whiteAcpl = whiteMovesCount > 0 ? Math.round(whiteLossSum / whiteMovesCount) : 0;
  const blackAcpl = blackMovesCount > 0 ? Math.round(blackLossSum / blackMovesCount) : 0;
  const totalAnalyzed = whiteMovesCount + blackMovesCount;

  const motifCounts = new Map<string, number>();
  for (const tp of turningCandidates) {
    for (const m of tp.primaryMotifs ?? []) {
      if (m.id === 'quietMove') continue;
      const lbl = getMotifBadgeLabel(m.id, lang);
      motifCounts.set(lbl, (motifCounts.get(lbl) ?? 0) + 1);
    }
  }
  const topThemes = [...motifCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([lbl]) => lbl);
  const themeTail =
    topThemes.length > 0
      ? isNl
        ? ` Belangrijkste thema's: ${topThemes.join(', ')}.`
        : ` Key themes: ${topThemes.join(', ')}.`
      : '';

  const summaryText = isNl
    ? totalAnalyzed === 0
      ? 'Geen zetten geanalyseerd binnen het gekozen bereik.'
      : turningPoints.length === 0
        ? `Zeer solide partij zonder grote fouten (Wit ${reviewed.whiteAccuracy}% · ${whiteAcpl} ACPL, Zwart ${reviewed.blackAccuracy}% · ${blackAcpl} ACPL).`
        : `Wit noteerde ${reviewed.whiteAccuracy}% nauwkeurigheid (${whiteAcpl} ACPL) en Zwart ${reviewed.blackAccuracy}% (${blackAcpl} ACPL). Het grootste keerpunt viel bij ${turningPoints[0].headline}.${themeTail}`
    : totalAnalyzed === 0
      ? 'No moves analyzed inside the selected range.'
      : turningPoints.length === 0
        ? `Very solid game without major errors (White ${reviewed.whiteAccuracy}% · ${whiteAcpl} ACPL, Black ${reviewed.blackAccuracy}% · ${blackAcpl} ACPL).`
        : `White scored ${reviewed.whiteAccuracy}% accuracy (${whiteAcpl} ACPL) and Black ${reviewed.blackAccuracy}% (${blackAcpl} ACPL). The biggest turning point came at ${turningPoints[0].headline}.${themeTail}`;

  if (
    config.addBroadcastComments &&
    totalAnalyzed > 0 &&
    wroteProseCount === 0 &&
    lastAnalyzedNodeId
  ) {
    const existing = workingTree.nodes[lastAnalyzedNodeId]?.comment;
    const merged = mergeComment(existing, summaryText, config.preserveExistingComments, false);
    workingTree = setNodeComment(workingTree, lastAnalyzedNodeId, merged);
  }

  return {
    tree: workingTree,
    whiteAccuracy: reviewed.whiteAccuracy,
    blackAccuracy: reviewed.blackAccuracy,
    whiteAcpl,
    blackAcpl,
    rawCounts: reviewed.counts,
    counts,
    turningPoints,
    timeTroubleRisks,
    hasClockData,
    peakTimeTroubleRisk,
    summaryText,
    analyzedMoves: totalAnalyzed,
  };
}
