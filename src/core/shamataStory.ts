import { parseSquare, squareFile, squareRank } from 'chessops';
import type {
  LanguageId,
  PvLine,
  ShamataStudioCandidate,
  ShamataStudioReport,
} from '../types/chess';
import { createNullMoveFen, getPositionFromFen, playUciOnFen, uciPvToSan } from './chessRules';
import { formatCanonicalWdl } from './evalFormat';
import { detectTacticalMotifs, getMotifBadgeLabel } from './motifTagger';
import {
  formatHumanEqualityWarning,
  formatMotifIndefiniteClause,
  formatOnlyMoveGapNote,
} from './motifGrammar';
import { detectPositionalMotifs, formatPositionalSignal } from './positionalMotifs';
import { analyzePositionTelemetry } from './positionTelemetry';
import { normalizePieceEvalSurplus, type PieceImpactBadge } from './pieceImpact';

export type CandidateBadgeKind = 'engine' | 'human' | 'both' | 'unbadged';

export interface CandidateBoardBadgeInfo {
  boardBadge: string;
  badgeKind: CandidateBadgeKind;
  multiPvRank: number | null;
  isHumanMove: boolean;
}

export interface TranslatedCandidateStory {
  moveSan: string;
  moveUci: string;
  riskLevel: 'low' | 'medium' | 'high';
  riskScore: number;
  computerMove: boolean;
  summary: string;
  boardBadge: string;
  badgeKind: CandidateBadgeKind;
  multiPvRank: number | null;
  isHumanMove: boolean;
  motifTags?: string[];
}

export interface ShamataMoveStory {
  headline: string;
  practicalSummary: string;
  choiceSummary: string;
  threatNote?: string | null;
  pieceImpactSummary?: string | null;
  pieceImpactBadges?: PieceImpactBadge[];
  positionSignals?: string[];
  sideToMove?: 'w' | 'b';
  candidateStories: TranslatedCandidateStory[];
}

const FILE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const CENTER_SQ_NAMES = ['d4', 'e4', 'd5', 'e5'] as const;
const DIAG_A2G8_SQ = new Set(['c4', 'f7']);
const DIAG_E8H5_SQ = new Set(['h5', 'g6']);
const DIAG_A7G1_SQ = new Set(['c5', 'f2']);
const DIAG_E1H4_SQ = new Set(['h4', 'g3']);
const TACTICAL_THEME_KEYS = new Set([
  'tactical',
  'tactics',
  'tactical_complication',
  'king_attack',
  'kingside_attack',
  'attack',
  'sacrifice',
  'tightrope',
]);

function hasQueenByColor(fen: string): { white: boolean; black: boolean } {
  const p = getPositionFromFen(fen);
  if (!p) return { white: false, black: false };
  let white = false;
  let black = false;
  for (const sq of p.board.occupied) {
    const pc = p.board.get(sq);
    if (pc?.role === 'queen') {
      if (pc.color === 'white') white = true;
      else black = true;
    }
  }
  return { white, black };
}

function promotionLabel(promoChar: string, isNl: boolean): string {
  const c = promoChar.toLowerCase();
  if (c === 'q') return isNl ? 'dame' : 'queen';
  if (c === 'r') return isNl ? 'toren' : 'rook';
  if (c === 'b') return isNl ? 'loper' : 'bishop';
  if (c === 'n') return isNl ? 'paard' : 'knight';
  return isNl ? 'stuk' : 'piece';
}

function formatMaterialWord(absDelta: number, isNl: boolean): string {
  if (absDelta >= 8) return isNl ? 'een dame' : 'a queen';
  if (absDelta === 7) return isNl ? 'een toren en licht stuk' : 'a rook and minor piece';
  if (absDelta >= 5) return isNl ? 'een toren' : 'a rook';
  if (absDelta === 4) return isNl ? 'een licht stuk en pion' : 'a minor piece and a pawn';
  if (absDelta === 3) return isNl ? 'een stuk' : 'a piece';
  if (absDelta === 2) return isNl ? 'de kwaliteit of twee pionnen' : 'the exchange or two pawns';
  return isNl ? 'een pion' : 'a pawn';
}

function formatDutchMotifClause(motifId: string, lang: LanguageId): string {
  return formatMotifIndefiniteClause(motifId, lang);
}

function isBlunderCandidate(cand: ShamataStudioCandidate, bestObjCp: number): boolean {
  if (!Number.isFinite(bestObjCp) || !Number.isFinite(cand.obj_cp)) return false;
  if (cand.obj_cp <= -25000 && bestObjCp > -25000) return true;
  return bestObjCp - cand.obj_cp >= 150;
}

function toSan(fen: string, uci: string): string {
  if (!uci) return '—';
  return playUciOnFen(fen, uci)?.san ?? uci;
}

/**
 * Inspects the actual board transition of a candidate move so each candidate receives
 * a concrete, non-repetitive grandmaster-style strategic or tactical characterization.
 */
function describeBoardMotif(
  fen: string,
  uci: string,
  moveSan: string,
  candidateIndex: number,
  isNl: boolean
): string | null {
  const beforePos = getPositionFromFen(fen);
  const played = playUciOnFen(fen, uci);
  if (!beforePos || !played) return null;
  const afterPos = getPositionFromFen(played.fen);
  if (!afterPos) return null;

  const fromSq = parseSquare(played.from);
  const toSq = parseSquare(played.to);
  if (fromSq === undefined || toSq === undefined) return null;

  const movedPiece = beforePos.board.get(fromSq);
  const capturedPiece = beforePos.board.get(toSq);
  if (!movedPiece) return null;

  const isWhite = movedPiece.color === 'white';
  const enemyColor = isWhite ? 'black' : 'white';

  // 1. Castling (including O-O+ / O-O# / O-O-O+)
  if (moveSan.startsWith('O-O-O') || moveSan.startsWith('O-O')) {
    const longSide = moveSan.startsWith('O-O-O');
    const withCheck = moveSan.includes('#')
      ? isNl ? ' met direct schaakmat' : ' delivering immediate checkmate'
      : moveSan.includes('+')
        ? isNl ? ' met schaak' : ' with check'
        : '';
    return isNl
      ? longSide
        ? `brengt de koning naar de damevleugel en zet direct een toren op de centrale lijn${withCheck}`
        : `brengt de koning in veiligheid en verbindt de zware stukken${withCheck}`
      : longSide
        ? `tucks the king queenside while activating a rook on the central file${withCheck}`
        : `secures king safety and brings the kingside rook into play${withCheck}`;
  }

  // 2. Immediate checkmate (#) — highest priority, never described as a mere check
  if (moveSan.includes('#')) {
    const promoMatch = moveSan.match(/=([QRBN])/i);
    if (promoMatch) {
      const pName = promotionLabel(promoMatch[1], isNl);
      return isNl
        ? `promoveert tot ${pName} op ${played.to} en zet direct schaakmat`
        : `promotes to a ${pName} on ${played.to} delivering immediate checkmate`;
    }
    return isNl
      ? `zet direct schaakmat op ${played.to}`
      : `delivers immediate checkmate on ${played.to}`;
  }

  // 3. Pawn promotion (with or without check / capture)
  const promoMatch = moveSan.match(/=([QRBN])/i);
  if (promoMatch) {
    const pName = promotionLabel(promoMatch[1], isNl);
    const checkSuffix = moveSan.includes('+')
      ? isNl ? ' met schaak' : ' with check'
      : '';
    const isUnderPromo = promoMatch[1].toUpperCase() !== 'Q';
    if (capturedPiece || moveSan.includes('x')) {
      return isNl
        ? `slaat op ${played.to} en ${isUnderPromo ? 'onderpromoveert' : 'promoveert'} tot ${pName}${checkSuffix}`
        : `captures on ${played.to} and ${isUnderPromo ? 'underpromotes' : 'promotes'} to a ${pName}${checkSuffix}`;
    }
    return isNl
      ? `${isUnderPromo ? 'onderpromoveert' : 'promoveert'} op ${played.to} tot ${pName}${checkSuffix}`
      : `${isUnderPromo ? 'underpromotes' : 'promotes'} on ${played.to} to a ${pName}${checkSuffix}`;
  }

  // 4. Direct check (+)
  if (moveSan.includes('+')) {
    return isNl
      ? `geeft direct schaak vanaf ${played.to} en dwingt de vijandelijke koning tot concessies`
      : `delivers an immediate check from ${played.to}, forcing a concession from the enemy king`;
  }

  // 5. Captures (including en passant)
  if (capturedPiece || moveSan.includes('x')) {
    const isEnPassant = movedPiece.role === 'pawn' && !capturedPiece && moveSan.includes('x');
    if (isEnPassant) {
      return isNl
        ? `slaat de pion en passant op ${played.to}`
        : `captures the pawn en passant on ${played.to}`;
    }
    const roleLabel =
      capturedPiece?.role === 'pawn'
        ? isNl ? 'de pion' : 'the pawn'
        : capturedPiece?.role === 'knight'
          ? isNl ? 'het paard' : 'the knight'
          : capturedPiece?.role === 'bishop'
            ? isNl ? 'de loper' : 'the bishop'
            : capturedPiece?.role === 'rook'
              ? isNl ? 'de toren' : 'the rook'
              : capturedPiece?.role === 'queen'
                ? isNl ? 'de dame' : 'the queen'
                : isNl ? 'materiaal' : 'material';
    return isNl
      ? `slaat ${roleLabel} op ${played.to} om de structuur in eigen voordeel te verhelderen`
      : `captures ${roleLabel} on ${played.to} to clarify the tension on favorable terms`;
  }

  // 6. Exploiting a weakened enemy f2/f7 or e1/e8 king diagonal (exact diagonal mapping)
  const enemyKingSq = beforePos.board.kingOf(enemyColor);
  const enemyFStartSq = isWhite ? parseSquare('f7') : parseSquare('f2');
  const enemyFPawnMissing =
    enemyFStartSq !== undefined && beforePos.board.get(enemyFStartSq)?.role !== 'pawn';
  const enemyUncastled = isWhite ? enemyKingSq === 60 : enemyKingSq === 4;
  if (
    (movedPiece.role === 'bishop' || movedPiece.role === 'queen') &&
    enemyFPawnMissing &&
    enemyUncastled
  ) {
    const onMainDiag = isWhite ? DIAG_A2G8_SQ.has(played.to) : DIAG_A7G1_SQ.has(played.to);
    const onSideDiag = isWhite ? DIAG_E8H5_SQ.has(played.to) : DIAG_E1H4_SQ.has(played.to);
    if (onMainDiag || onSideDiag) {
      const diagLabel = isWhite
        ? onMainDiag ? 'a2–g8' : 'e8–h5'
        : onMainDiag ? 'a7–g1' : 'e1–h4';
      return isNl
        ? `bezet direct de verzwakte ${diagLabel}-diagonaal richting de kwetsbare koningsvleugel`
        : `seizes the weakened ${diagLabel} diagonal targeting the exposed enemy kingside`;
    }
  }

  // 7. Developing / repositioning minor pieces & contesting specific central squares / pawns
  const fromRank = squareRank(fromSq);
  const toRank = squareRank(toSq);
  const isAdvancingOrDeveloping = isWhite
    ? toRank > fromRank || fromRank === 0
    : toRank < fromRank || fromRank === 7;
  if (movedPiece.role === 'knight' || movedPiece.role === 'bishop') {
    const attackedCenterPawns: string[] = [];
    const defendedCenterPawns: string[] = [];
    const controlledCenterSquares: string[] = [];

    for (const cName of CENTER_SQ_NAMES) {
      const cSq = parseSquare(cName);
      if (cSq === undefined) continue;
      const beforeAtt = beforePos
        .kingAttackers(cSq, movedPiece.color, beforePos.board.occupied)
        .size();
      const afterAtt = afterPos
        .kingAttackers(cSq, movedPiece.color, afterPos.board.occupied)
        .size();
      if (afterAtt > beforeAtt) {
        const occ = afterPos.board.get(cSq);
        if (occ && occ.color === enemyColor && occ.role === 'pawn') {
          attackedCenterPawns.push(cName);
        } else if (occ && occ.color === movedPiece.color && occ.role === 'pawn') {
          defendedCenterPawns.push(cName);
        } else {
          controlledCenterSquares.push(cName);
        }
      }
    }

    if (movedPiece.role === 'knight') {
      if (attackedCenterPawns.length > 0) {
        const target = attackedCenterPawns[0];
        return isNl
          ? `${isAdvancingOrDeveloping ? 'ontwikkelt actief' : 'hergroepeert het paard'} naar ${played.to} met directe druk op de centrumpion op ${target}`
          : `${isAdvancingOrDeveloping ? 'develops actively' : 'repositions the knight'} to ${played.to} with immediate pressure against the ${target} pawn`;
      }
      if (defendedCenterPawns.length > 0 && controlledCenterSquares.length > 0) {
        return isNl
          ? `versterkt ${defendedCenterPawns[0]} en neemt het sleutelveld ${controlledCenterSquares[0]} onder controle`
          : `reinforces ${defendedCenterPawns[0]} while asserting control over the central ${controlledCenterSquares[0]} square`;
      }
      if (controlledCenterSquares.length > 0) {
        return isNl
          ? `${isAdvancingOrDeveloping ? 'ontwikkelt het paard' : 'hergroepeert het paard'} naar ${played.to} voor extra greep op ${controlledCenterSquares.join(' en ')}`
          : `${isAdvancingOrDeveloping ? 'brings the knight' : 'repositions the knight'} to ${played.to} to contest ${controlledCenterSquares.join(' and ')}`;
      }
    }

    if (movedPiece.role === 'bishop') {
      if (attackedCenterPawns.length > 0 || controlledCenterSquares.length > 0) {
        const focusSq = attackedCenterPawns[0] ?? controlledCenterSquares[0];
        return isNl
          ? `${isAdvancingOrDeveloping ? 'activeert de loper' : 'hergroepeert de loper'} op ${played.to} met zicht op het centrale veld ${focusSq}`
          : `${isAdvancingOrDeveloping ? 'activates the bishop' : 'repositions the bishop'} on ${played.to} bearing down on the central ${focusSq} square`;
      }
    }
  }

  // 8. Central or passed pawn advance
  if (movedPiece.role === 'pawn') {
    if (CENTER_SQ_NAMES.includes(played.to as (typeof CENTER_SQ_NAMES)[number])) {
      return isNl
        ? `daagt het centrum direct uit met een actieve pionopmars naar ${played.to}`
        : `challenges the center directly with a thematic pawn strike on ${played.to}`;
    }
    const afterTel = analyzePositionTelemetry(played.fen, isNl ? 'nl' : 'en');
    const ownPassed = isWhite ? afterTel?.pawns.whitePassed : afterTel?.pawns.blackPassed;
    if (ownPassed?.includes(played.to)) {
      return isNl
        ? `zet de vrijpion door naar ${played.to} om vijandelijke stukken te binden`
        : `pushes the passed pawn to ${played.to} to tie down enemy defenders`;
    }
  }

  // 9. Rook claiming an open/half-open file or infiltrating along an already-occupied file
  if (movedPiece.role === 'rook') {
    const beforeTel = analyzePositionTelemetry(fen, isNl ? 'nl' : 'en');
    const srcFile = FILE_LETTERS[squareFile(fromSq)];
    const destFile = FILE_LETTERS[squareFile(toSq)];
    const isSeventh = isWhite ? toRank === 6 : toRank === 1;
    if (srcFile === destFile && isSeventh) {
      return isNl
        ? `dringt met de toren binnen op de ${isWhite ? 'zevende' : 'tweede'} rij (${played.to})`
        : `infiltrates with the rook to the ${isWhite ? '7th' : '2nd'} rank (${played.to})`;
    }
    if (srcFile !== destFile && beforeTel?.openFiles.includes(destFile)) {
      return isNl
        ? `bezet de open ${destFile}-lijn met de toren`
        : `claims the open ${destFile}-file with the rook`;
    }
    const halfOpen = isWhite ? beforeTel?.halfOpenWhiteFiles : beforeTel?.halfOpenBlackFiles;
    if (srcFile !== destFile && halfOpen?.includes(destFile)) {
      return isNl
        ? `zet druk langs de halfopen ${destFile}-lijn`
        : `aligns the rook along the half-open ${destFile}-file`;
    }
  }

  // 10. Role-aware GM positional fallbacks indexed by visible candidate slot
  let fallbackPool: string[];
  if (movedPiece.role === 'pawn') {
    fallbackPool = isNl
      ? [
          `wint ruimte en zet druk met de pionzet naar ${played.to}`,
          `versterkt de pionnenstructuur en ondersteunt de vleugel via ${played.to}`,
          `speelt een nuttige voorbereidende pionzet naar ${played.to}`,
        ]
      : [
          `gains space and probes the enemy structure with ${played.to}`,
          `reshapes the pawn structure to support the next plan via ${played.to}`,
          `makes a useful preparatory pawn push to ${played.to}`,
        ];
  } else if (movedPiece.role === 'king') {
    fallbackPool = isNl
      ? [
          `stelt de koning veiliger op ${played.to}`,
          `verplaatst de koning naar een actiever veld (${played.to})`,
          `haalt de koning uit tactische lijnen richting ${played.to}`,
        ]
      : [
          `tucks the king into a safer shelter on ${played.to}`,
          `steps the king toward a more active square on ${played.to}`,
          `moves the king off potential tactical lines to ${played.to}`,
        ];
  } else if (movedPiece.role === 'queen') {
    fallbackPool = isNl
      ? [
          `hergroepeert de dame actief naar ${played.to}`,
          `plaatst de dame flexibel op ${played.to} om beide vleugels te ondersteunen`,
          `versterkt de stukkencoördinatie met de dame op ${played.to}`,
        ]
      : [
          `repositions the queen actively to ${played.to}`,
          `places the queen flexibly on ${played.to} to support both flanks`,
          `improves piece coordination with the queen on ${played.to}`,
        ];
  } else if (movedPiece.role === 'rook') {
    fallbackPool = isNl
      ? [
          `plaatst de toren actief achter een sleutelveld op ${played.to}`,
          `brengt de toren via ${played.to} beter in het spel`,
          `versterkt de druk en onderlinge torenverbinding op ${played.to}`,
        ]
      : [
          `positions the rook actively behind key play on ${played.to}`,
          `lifts the rook to a more active post on ${played.to}`,
          `reinforces coordination along the rook's lines via ${played.to}`,
        ];
  } else {
    fallbackPool = isNl
      ? [
          `verbetert de stukkencoördinatie vanuit ${played.to}`,
          `hergroepeert flexibel richting ${played.to} om verdere druk op te bouwen`,
          `consolideert de eigen stelling via ${played.to}`,
        ]
      : [
          `improves piece coordination via ${played.to}`,
          `regroups flexibly toward ${played.to} to build further pressure`,
          `consolidates the position with a patient regrouping to ${played.to}`,
        ];
  }
  return fallbackPool[candidateIndex % fallbackPool.length];
}

function translateEngineReason(
  reason: string | undefined,
  boardMotif: string | null,
  candidateIndex: number,
  isNl: boolean,
  ownGap = 0,
  oppGap = 0
): string {
  const r = (reason ?? '').toLowerCase();
  if (r.includes('deep tactical')) {
    return boardMotif
      ? isNl
        ? `${boardMotif}, ondersteund door een diepe tactische pointe`
        : `${boardMotif}, backed by a deep tactical point`
      : isNl
        ? 'berust op diepe tactische rekenvarianten'
        : 'relies on deep tactical calculation';
  }
  if (r.includes('only-move')) {
    const isMoverOnlyDefense = ownGap >= 80 && oppGap < 80;
    if (isMoverOnlyDefense) {
      return boardMotif
        ? isNl
          ? `${boardMotif} als enige volwaardige verdediging`
          : `${boardMotif} as the only sound continuation`
        : isNl
          ? 'is de enige volwaardige verdedigende zet'
          : 'is the only sound defensive move';
    }
    return boardMotif
      ? isNl
        ? `${boardMotif} en dwingt de tegenstander tot een smalle enige verdediging`
        : `${boardMotif} and forces the opponent onto a narrow only-move defense`
      : isNl
        ? 'dwingt de tegenstander tot een smalle enige verdediging'
        : 'forces the opponent onto a narrow only-move defense';
  }
  if (r.includes('tightrope')) {
    return boardMotif
      ? isNl
        ? `${boardMotif} op een smal tactisch koord`
        : `${boardMotif}, walking a narrow tactical tightrope requiring exact follow-ups`
      : isNl
        ? 'vraagt uiterste precisie op een smal tactisch koord'
        : 'walks a narrow tactical tightrope requiring exact follow-ups';
  }
  if (r.includes('material') || r.includes('exchange')) {
    return (
      boardMotif ??
      (isNl
        ? 'draait om concreet materiaalvoordeel of een gunstige afruil'
        : 'centers on concrete material gain or a favorable exchange')
    );
  }
  if (r.includes('sharp')) {
    return boardMotif
      ? isNl
        ? `${boardMotif} en opent scherpe verwikkelingen`
        : `${boardMotif} while inviting sharp complications`
      : isNl
        ? 'opent scherpe, concrete verwikkelingen'
        : 'opens sharp, concrete complications';
  }
  if (r.includes('king attack') || r.includes('check')) {
    return (
      boardMotif ??
      (isNl
        ? 'richt zich op een directe aanval tegen de vijandelijke koning'
        : 'targets a direct initiative against the enemy king')
    );
  }
  if (boardMotif) {
    return boardMotif;
  }
  const solidFallbacks = isNl
    ? [
        'behoudt gezonde harmonie tussen de stukken',
        'bouwt het initiatief gecontroleerd en zonder onnodig risico uit',
        'biedt een solide, overzichtelijke stellingvoering',
      ]
    : [
        'maintains healthy harmony across all pieces',
        'builds the initiative smoothly without structural risk',
        'offers a clean, well-controlled strategic continuation',
      ];
  return solidFallbacks[candidateIndex % solidFallbacks.length];
}

function inspectCandidatePvConsequences(
  fen: string,
  rawPv: string[],
  isNl: boolean,
  isBlunder = false,
  candObjCp?: number
): { notes: string[]; motifTags: string[] } {
  const notes: string[] = [];
  const motifTags: string[] = [];
  const lang: LanguageId = isNl ? 'nl' : 'en';
  if (!rawPv || rawPv.length < 2) return { notes, motifTags };

  const startPos = getPositionFromFen(fen);
  if (!startPos) return { notes, motifTags };
  const moverColor = startPos.turn;
  const matVal: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
  const countMat = (f: string) => {
    const p = getPositionFromFen(f);
    if (!p) return 0;
    let t = 0;
    for (const sq of p.board.occupied) {
      const pc = p.board.get(sq);
      if (!pc || pc.role === 'king') continue;
      t += pc.color === moverColor ? matVal[pc.role] ?? 0 : -(matVal[pc.role] ?? 0);
    }
    return t;
  };
  const startQueens = hasQueenByColor(fen);

  if (!isBlunder) {
    const motifs = detectTacticalMotifs(fen, rawPv.slice(0, 6));
    const nonQuiet = motifs.filter((m) => m.id !== 'quietMove');
    for (const m of nonQuiet.slice(0, 2)) {
      motifTags.push(getMotifBadgeLabel(m.id, lang));
    }
    if (nonQuiet.length > 0) {
      const lead = nonQuiet[0];
      const lbl = formatDutchMotifClause(lead.id, lang);
      const targets = lead.targetSquares.slice(0, 2).join('/');
      notes.push(
        isNl
          ? `bevat ${lbl}${targets ? ` richting ${targets}` : ''} binnen de variant`
          : `features ${lbl}${targets ? ` targeting ${targets}` : ''} along the line`
      );
    }
  }

  const pvSteps: Array<{ fen: string; isCapture: boolean; toSq: string }> = [];
  let curFen = fen;
  for (const uci of rawPv.slice(0, 6)) {
    const res = playUciOnFen(curFen, uci);
    if (!res) break;
    pvSteps.push({ fen: res.fen, isCapture: res.san.includes('x'), toSq: res.to });
    curFen = res.fen;
  }
  const plies = pvSteps.length;
  if (plies >= 2) {
    // Choose a settled frame (avoid unreciprocated odd-ply capture right at the PV horizon)
    let settledIdx = plies - 1;
    if (settledIdx % 2 === 0 && pvSteps[settledIdx].isCapture && settledIdx >= 1) {
      const settledPos = getPositionFromFen(pvSteps[settledIdx].fen);
      const sqIdx = parseSquare(pvSteps[settledIdx].toSq);
      const oppColor = moverColor === 'white' ? 'black' : 'white';
      if (
        settledPos &&
        sqIdx !== undefined &&
        !settledPos.kingAttackers(sqIdx, oppColor, settledPos.board.occupied).isEmpty()
      ) {
        settledIdx -= 1;
      }
    }
    const settledFen = pvSteps[settledIdx].fen;

    // Recapture guard: when side-to-move starts mid-exchange down material and ply 1 merely recaptures,
    // measure material change from after ply 1 rather than calling the recapture "wins a rook/piece/pawn"!
    const matStart = countMat(fen);
    const matAfterPly1 = countMat(pvSteps[0].fen);
    const isMidExchangeRecapture =
      pvSteps[0].isCapture && matStart < 0 && matAfterPly1 <= 0;
    const matDelta = countMat(settledFen) - (isMidExchangeRecapture ? matAfterPly1 : matStart);

    if (!isBlunder && matDelta >= 1) {
      const gainWord = formatMaterialWord(matDelta, isNl);
      const settledMat = countMat(settledFen);
      const isRecovery = matStart < 0 && settledMat <= 0;
      notes.push(
        isRecovery
          ? isNl
            ? `herwint op termijn ${gainWord}`
            : `recovers ${gainWord} along the forced line`
          : isNl
            ? `verovert op termijn ${gainWord}`
            : `wins ${gainWord} along the forced line`
      );
    } else if (!isBlunder && matDelta <= -1) {
      const sacWord = formatMaterialWord(Math.abs(matDelta), isNl);
      if (typeof candObjCp === 'number' && candObjCp <= -250) {
        notes.push(
          isNl
            ? `verliest ${sacWord} onder zware druk`
            : `drops ${sacWord} under heavy pressure`
        );
      } else {
        notes.push(
          isNl
            ? `offert ${sacWord} voor dynamische compensatie`
            : `sacrifices ${sacWord} for dynamic compensation`
        );
      }
    }

    const startTel = analyzePositionTelemetry(fen, lang);
    const endTel = analyzePositionTelemetry(settledFen, lang);
    if (startTel && endTel && !isBlunder) {
      const prevPassedList =
        moverColor === 'white' ? startTel.pawns.whitePassed : startTel.pawns.blackPassed;
      const prevPassedFiles = new Set(prevPassedList.map((s) => s[0]));
      const prevPassedRankByFile = new Map(prevPassedList.map((s) => [s[0], Number(s[1])]));
      const endPassedList =
        moverColor === 'white' ? endTel.pawns.whitePassed : endTel.pawns.blackPassed;
      const brandNewPassed = endPassedList.filter((sq) => !prevPassedFiles.has(sq[0]));
      const advancedPassed = endPassedList.filter((sq) => {
        const prevRank = prevPassedRankByFile.get(sq[0]);
        if (prevRank === undefined) return false;
        const curRank = Number(sq[1]);
        return moverColor === 'white' ? curRank > prevRank : curRank < prevRank;
      });
      if (brandNewPassed.length > 0 && notes.length < 2) {
        notes.push(
          isNl
            ? `creëert een gevaarlijke vrijpion op ${brandNewPassed[0]}`
            : `creates a dangerous passed pawn on ${brandNewPassed[0]}`
        );
      } else if (advancedPassed.length > 0 && notes.length < 2) {
        notes.push(
          isNl
            ? `schuift de vrijpion op naar ${advancedPassed[0]}`
            : `advances the passed pawn to ${advancedPassed[0]}`
        );
      }
      const hadOwnBp = moverColor === 'white' ? startTel.bishopPair.white : startTel.bishopPair.black;
      const keepsOwnBp = moverColor === 'white' ? endTel.bishopPair.white : endTel.bishopPair.black;
      const hadOppBp = moverColor === 'white' ? startTel.bishopPair.black : startTel.bishopPair.white;
      const keepsOppBp = moverColor === 'white' ? endTel.bishopPair.black : endTel.bishopPair.white;
      if (hadOwnBp && keepsOwnBp && hadOppBp && !keepsOppBp && notes.length < 2) {
        notes.push(isNl ? 'verovert het loperpaar' : 'secures the bishop pair');
      }
    }

    const endQueens = hasQueenByColor(settledFen);
    if (startQueens.white && startQueens.black && !endQueens.white && !endQueens.black && notes.length < 2) {
      notes.push(
        isNl
          ? 'vereenvoudigt via dameruil naar een overzichtelijk eindspel'
          : 'simplifies via queen trade into a cleaner endgame'
      );
    }
  }
  return { notes: notes.slice(0, 2), motifTags };
}

function describeCandidate(
  cand: ShamataStudioCandidate,
  candidateIndex: number,
  fen: string,
  isNl: boolean,
  badgeInfo: CandidateBoardBadgeInfo,
  reportDepth?: number,
  pvLine?: PvLine,
  threatMove?: string,
  totalCandidateRootNodes?: number,
  bestObjCp?: number,
  bestSan?: string
): TranslatedCandidateStory {
  const moveSan = toSan(fen, cand.move);
  const sideIsBlack = getPositionFromFen(fen)?.turn === 'black';
  const rawPv = pvLine?.uciMoves?.length ? pvLine.uciMoves : cand.pv ?? [];
  const pvSans =
    rawPv && rawPv.length >= 2 ? uciPvToSan(fen, rawPv.slice(0, 3)).sanMoves : [];
  const pvPrefix = sideIsBlack ? '...' : '';
  const pvHint =
    pvSans.length >= 2
      ? isNl
        ? ` (bijv. ${pvPrefix}${pvSans.join(' ')})`
        : ` (e.g. ${pvPrefix}${pvSans.join(' ')})`
      : '';

  // Blunder gate: never praise clearly inferior PV #2/#3 candidates or assign winning motifs / Low risk
  const isBlunder = typeof bestObjCp === 'number' && isBlunderCandidate(cand, bestObjCp);
  if (isBlunder && !moveSan.includes('#')) {
    const dropCp = Math.max(0, Math.round((bestObjCp ?? cand.obj_cp) - cand.obj_cp));
    const promoMatch = moveSan.match(/=([QRBN])/i);
    const promoClause = promoMatch
      ? isNl
        ? ` (${promoMatch[1].toUpperCase() === 'Q' ? 'promotie' : 'onderpromotie'} tot ${promotionLabel(promoMatch[1], true)})`
        : ` (${promoMatch[1].toUpperCase() === 'Q' ? 'promoting' : 'underpromoting'} to a ${promotionLabel(promoMatch[1], false)})`
      : '';
    const lossStr =
      cand.obj_cp <= -25000
        ? isNl ? 'leidt tot gedwongen mat' : 'runs into forced checkmate'
        : isNl
          ? `${(dropCp / 100).toFixed(2)} pion achter ${bestSan || 'de beste zet'}`
          : `${(dropCp / 100).toFixed(2)} pawns behind ${bestSan || 'the top move'}`;
    const summary = isNl
      ? `${moveSan}${promoClause} is duidelijk minder (${lossStr})${pvHint} — geeft beslissend materiaal of initiatief weg. Hoog risico.`
      : `${moveSan}${promoClause} is clearly inferior (${lossStr})${pvHint} — concedes decisive material or initiative. High risk.`;
    return {
      moveSan,
      moveUci: cand.move,
      riskLevel: 'high',
      riskScore: cand.risk,
      computerMove: false,
      summary,
      ...badgeInfo,
    };
  }

  let riskLevel: 'low' | 'medium' | 'high' =
    cand.risk_tier === 'tightrope' || cand.risk_tier === 'risky' || cand.risk >= 65
      ? 'high'
      : cand.risk_tier === 'manageable' || cand.risk_tier === 'moderate' || cand.risk >= 35
        ? 'medium'
        : 'low';
  const boardMotif = describeBoardMotif(fen, cand.move, moveSan, candidateIndex, isNl);
  const isImmediateMate = moveSan.includes('#');
  const reasonText = isImmediateMate
    ? boardMotif ?? (isNl ? 'zet direct schaakmat' : 'delivers immediate checkmate')
    : translateEngineReason(
        cand.reason,
        boardMotif,
        candidateIndex,
        isNl,
        cand.own_gap ?? 0,
        cand.opp_gap ?? 0
      );

  const startQueens = hasQueenByColor(fen);
  const bothSidesHaveQueens = startQueens.white && startQueens.black;
  const extras: string[] = [];
  if (cand.trades_queen && bothSidesHaveQueens && !isImmediateMate) {
    extras.push(
      isNl
        ? 'ruilt de dames om het tegenspel te neutraliseren'
        : 'trades queens to simplify and neutralize counterplay'
    );
  }
  if (cand.computer_move && !isImmediateMate) {
    extras.push(
      isNl
        ? 'typische computerzet die aan het bord lastig zuiver te berekenen is'
        : 'typical engine resource that is demanding to calculate over the board'
    );
  }
  if (cand.depth_jump >= 40 && !isImmediateMate) {
    const d = pvLine?.depth ?? reportDepth;
    const depthLabel = d
      ? isNl ? `diepte ${d}` : `depth ${d}`
      : isNl ? 'grotere rekendiepte' : 'deeper search';
    extras.push(
      isNl
        ? `toont zijn volle kracht pas rond ${depthLabel}`
        : `reveals its full strength only around ${depthLabel}`
    );
  }
  if (cand.opp_gap >= 80 && !isImmediateMate && cand.obj_cp > -300) {
    extras.push(
      isNl
        ? 'stelt de tegenstander voor lastige praktische keuzes'
        : 'poses awkward practical decisions for the opponent'
    );
  }
  if (
    typeof cand.fragility === 'number' &&
    cand.fragility >= 55 &&
    !isImmediateMate &&
    !/tightrope|smal tactisch koord|smalle tactische koers/i.test(reasonText)
  ) {
    extras.push(
      isNl
        ? 'vereist nauwkeurige vervolgzetten zonder foutmarge'
        : 'demands accurate follow-up moves with little margin for error'
    );
  }
  if (
    !isImmediateMate &&
    typeof cand.own_gap === 'number' &&
    cand.own_gap >= 80 &&
    (badgeInfo.multiPvRank === 1 || candidateIndex === 0)
  ) {
    extras.push(
      isNl
        ? 'enige volwaardige zet — alternatieven leveren direct veel voordeel in'
        : 'only-move lifeline — alternatives drop off sharply'
    );
  }
  if (typeof cand.volatility_cp === 'number' && cand.volatility_cp >= 70 && !isImmediateMate) {
    extras.push(
      isNl
        ? 'sterk schommelende variant met grote evaluatiesprongen'
        : 'highly volatile line with wide evaluation swings'
    );
  }
  if (typeof cand.tension_cp === 'number' && cand.tension_cp >= 75 && !isImmediateMate) {
    extras.push(
      isNl
        ? 'houdt hoge tactische spanning op het bord'
        : 'maintains high tactical tension on the board'
    );
  }
  if (
    !isImmediateMate &&
    candidateIndex > 0 &&
    totalCandidateRootNodes &&
    totalCandidateRootNodes > 0 &&
    (cand.root_nodes ?? 0) / totalCandidateRootNodes >= 0.35
  ) {
    extras.push(
      isNl
        ? 'trok opvallend veel rekentijd als serieus betwist alternatief'
        : 'drew heavy search effort as a serious contested alternative'
    );
  }

  // Deep 4–6 ply PV motif & consequence analysis (for both White and Black!)
  const pvInsights = isImmediateMate
    ? { notes: [], motifTags: [] }
    : inspectCandidatePvConsequences(fen, rawPv, isNl, isBlunder, cand.obj_cp);
  const mergedMotifTags = [...pvInsights.motifTags];
  const candThemeKey = (cand.theme ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (candThemeKey && candThemeKey !== 'positional' && candThemeKey !== 'quiet' && !isImmediateMate) {
    const mappedTheme = mapThemeClause(cand.theme, isNl);
    if (
      mappedTheme &&
      !mergedMotifTags.some((existing) => existing.toLowerCase() === mappedTheme.toLowerCase())
    ) {
      mergedMotifTags.push(mappedTheme);
    }
  }
  const finalMotifTags = mergedMotifTags.slice(0, 3);
  for (const n of pvInsights.notes) {
    const isQueenTradeNote = /dameruil|queen trade/i.test(n);
    if (isQueenTradeNote && extras.some((ex) => /dames|queen/i.test(ex))) continue;
    extras.push(n);
  }

  // Neutralizing opponent's direct threat (only if threat is legal in nullFen and move is NOT a check!)
  if (threatMove && rawPv.length >= 1 && !isImmediateMate) {
    const nullFen = createNullMoveFen(fen);
    const threatLegalInNull = nullFen ? Boolean(playUciOnFen(nullFen, threatMove)) : false;
    const afterRes = playUciOnFen(fen, cand.move);
    if (threatLegalInNull && afterRes && !afterRes.san.includes('+') && !afterRes.san.includes('#')) {
      const stillLegal = playUciOnFen(afterRes.fen, threatMove);
      if (!stillLegal) {
        extras.push(
          isNl
            ? 'schakelt de directe dreiging van de tegenstander uit'
            : 'directly prevents the opponent’s immediate threat'
        );
      }
    }
  }

  // Objective vs practical cp nuance
  if (
    !isImmediateMate &&
    typeof cand.obj_cp === 'number' &&
    typeof cand.practical_cp === 'number' &&
    Math.abs(cand.obj_cp - cand.practical_cp) >= 25
  ) {
    const gap = (Math.abs(cand.obj_cp - cand.practical_cp) / 100).toFixed(2);
    extras.push(
      cand.practical_cp > cand.obj_cp
        ? isNl
          ? `praktisch makkelijker te spelen (+${gap} bonus aan het bord)`
          : `easier to handle over the board (+${gap} practical edge)`
        : isNl
          ? `vraagt extra rekenwerk (-${gap} praktisch t.o.v. objectief)`
          : `demands extra precision (-${gap} practical vs. objective)`
    );
  }

  const visibleExtras = extras.slice(0, 3);
  const body =
    visibleExtras.length > 0
      ? `${moveSan} ${reasonText}${pvHint}; ${visibleExtras.join(', ')}.`
      : `${moveSan} ${reasonText}${pvHint}.`;

  // Never emit "Low risk" beside tightrope / little-margin / volatile / precision warnings!
  if (
    riskLevel === 'low' &&
    /tightrope|koord|little margin|zonder foutmarge|highly volatile|sterk schommelende|extra precision|extra rekenwerk/i.test(
      body
    )
  ) {
    riskLevel = 'medium';
  }

  const riskText =
    isImmediateMate
      ? ''
      : riskLevel === 'high'
        ? isNl ? ' Hoog risico.' : ' High risk.'
        : riskLevel === 'medium'
          ? isNl ? ' Beheersbaar risico.' : ' Manageable risk.'
          : isNl ? ' Laag risico.' : ' Low risk.';

  const summary = `${body}${riskText}`;

  return {
    moveSan,
    moveUci: cand.move,
    riskLevel,
    riskScore: cand.risk,
    computerMove: cand.computer_move,
    summary,
    ...(finalMotifTags.length > 0 ? { motifTags: finalMotifTags } : {}),
    ...badgeInfo,
  };
}

/**
 * Resolves the effective top engine move, preferring live MultiPV 1 when it is
 * at least as deep as (or newer than) the last completed SHAMATA_JSON snapshot.
 */
export function resolveEffectiveEngineMove(
  report: ShamataStudioReport,
  pvLines?: PvLine[]
): string {
  const liveTop = pvLines?.[0]?.uciMoves?.[0];
  if (
    liveTop &&
    ((pvLines?.[0]?.depth ?? 0) >= (report.depth ?? 0) || !report.engine_move)
  ) {
    return liveTop;
  }
  return report.engine_move;
}

/**
 * Maps a candidate UCI move to the exact badge rendered on the chessboard arrows:
 * '1'/'2'/'3' for objective MultiPV arrows, 'H' for practical human move,
 * '1·H'..'3·H' when both overlap, or '•' when unbadged.
 */
export function resolveCandidateBoardBadge(params: {
  moveUci: string;
  effectiveEngineMove?: string;
  humanMove?: string;
  numberedLines?: PvLine[];
}): CandidateBoardBadgeInfo {
  const { moveUci, effectiveEngineMove, humanMove, numberedLines } = params;
  let multiPvRank: number | null = null;
  if (numberedLines && numberedLines.length > 0) {
    const pvIdx = numberedLines.slice(0, 3).findIndex((l) => l.uciMoves[0] === moveUci);
    multiPvRank = pvIdx >= 0 ? pvIdx + 1 : null;
  } else if (effectiveEngineMove && moveUci === effectiveEngineMove) {
    multiPvRank = 1;
  }
  const isHumanMove = Boolean(humanMove && moveUci === humanMove);

  if (multiPvRank !== null && isHumanMove) {
    return {
      boardBadge: `${multiPvRank}·H`,
      badgeKind: 'both',
      multiPvRank,
      isHumanMove: true,
    };
  }
  if (multiPvRank !== null) {
    return {
      boardBadge: String(multiPvRank),
      badgeKind: 'engine',
      multiPvRank,
      isHumanMove: false,
    };
  }
  if (isHumanMove) {
    return {
      boardBadge: 'H',
      badgeKind: 'human',
      multiPvRank: null,
      isHumanMove: true,
    };
  }
  return {
    boardBadge: '•',
    badgeKind: 'unbadged',
    multiPvRank: null,
    isHumanMove: false,
  };
}

function mapThemeClause(theme: string | undefined, isNl: boolean): string | null {
  if (!theme) return null;
  const key = theme.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const map: Record<string, [string, string]> = {
    king_attack: ['Directe aanval op de koning', 'Direct king attack'],
    kingside_attack: ['Aanval op de koningsvleugel', 'Kingside attack'],
    attack: ['Aanvalsspel op het bord', 'Attacking initiative'],
    central_control: ['Centrumcontrole en ruimte', 'Central control and space'],
    tactical: ['Tactisch motief staat centraal', 'Concrete tactics dominate'],
    tactics: ['Tactisch motief staat centraal', 'Concrete tactics dominate'],
    endgame: ['Eindspeltechniek en activiteit', 'Endgame technique and king activity'],
    passed_pawn: ['Vrijpion als hoofdthema', 'Passed pawn drives the position'],
    space: ['Ruimtevoordeel en binding', 'Space advantage and restriction'],
    prophylaxis: ['Profylaxe en controle', 'Prophylaxis and control'],
    simplification: ['Vereenvoudiging naar gunstige structuur', 'Simplification into a cleaner structure'],
    positional: ['Rustige positionele opbouw', 'Calm positional maneuvering'],
    piece_activity: ['Actief stukkenspel voorop', 'Piece activity takes priority'],
    counterplay: ['Actief tegenspel zoeken', 'Seeking active counterplay'],
    center: ['Strijd om het centrum', 'Central tension and control'],
    defense: ['Stevige verdediging en neutralisatie', 'Solid defense and neutralization'],
    initiative: ['Initiatief en druk opbouwen', 'Building initiative and pressure'],
    development: ['Snelle ontwikkeling en harmonie', 'Rapid development and harmony'],
    structure: ['Pionnenstructuur als leidraad', 'Pawn structure guides the plan'],
    sacrifice: ['Offer voor dynamische compensatie', 'Sacrifice for dynamic compensation'],
    king_safety: ['Koningsveiligheid staat voorop', 'King safety takes priority'],
    open_file: ['Strijd om de open lijn', 'Battle for the open file'],
    exchange: ['Gunstige afruil of kwaliteit', 'Favorable exchange or trade'],
    material: ['Materiaalbalans beslist', 'Material balance is decisive'],
    quiet: ['Rustige, evenwichtige stelling', 'Quiet, balanced position'],
  };
  if (map[key]) return isNl ? map[key][0] : map[key][1];
  const tokens = key.split('_');
  if (tokens.includes('no') && tokens.includes('tactics')) return null;
  for (const [k, pair] of Object.entries(map)) {
    if (k === 'attack' && key.includes('counterattack')) continue;
    if (k.includes('_')) {
      if (key.includes(k)) return isNl ? pair[0] : pair[1];
    } else if (tokens.includes(k)) {
      return isNl ? pair[0] : pair[1];
    }
  }
  return null;
}

function mapSparringFocusLabel(focus: string | undefined, isNl: boolean): string | null {
  if (!focus) return null;
  const key = focus.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!key || key === 'normal' || key === 'default') return null;
  const map: Record<string, [string, string]> = {
    tactics: ['Tactiek', 'Tactics'],
    tactical: ['Tactiek', 'Tactics'],
    endgame: ['Eindspel', 'Endgame'],
    endgames: ['Eindspel', 'Endgame'],
    attack: ['Aanval', 'Attack'],
    attacking: ['Aanval', 'Attack'],
    defense: ['Verdediging', 'Defense'],
    defensive: ['Verdediging', 'Defense'],
    positional: ['Positioneel', 'Positional'],
    opening: ['Opening', 'Opening'],
    structure: ['Structuur', 'Structure'],
    king_safety: ['Koningsveiligheid', 'King safety'],
  };
  if (map[key]) return isNl ? map[key][0] : map[key][1];
  return focus;
}

function formatPieceBadgePhrase(badge: PieceImpactBadge, isNl: boolean): string {
  const role = badge.piece.toLowerCase();
  const isWhite = badge.color === 'w';
  let name: string;
  if (isNl) {
    const colorWord = isWhite
      ? role === 'n'
        ? 'wit'
        : 'witte'
      : role === 'n'
        ? 'zwart'
        : 'zwarte';
    const roleMap: Record<string, string> = {
      p: 'pion',
      n: 'paard',
      b: 'loper',
      r: 'toren',
      q: 'dame',
    };
    name = `${colorWord} ${roleMap[role] ?? 'stuk'}`;
  } else {
    const colorWord = isWhite ? 'White' : 'Black';
    const roleMap: Record<string, string> = {
      p: 'pawn',
      n: 'knight',
      b: 'bishop',
      r: 'rook',
      q: 'queen',
    };
    name = `${colorWord} ${roleMap[role] ?? 'piece'}`;
  }
  const signed = `${badge.surplusCp >= 0 ? '+' : ''}${(badge.surplusCp / 100).toFixed(2)}`;
  return isNl ? `${name} op ${badge.sq} (${signed})` : `${name} on ${badge.sq} (${signed})`;
}

export function buildShamataMoveStory(
  report: ShamataStudioReport,
  fen: string,
  lang: LanguageId,
  pvLines?: PvLine[],
  boardNumberedLines?: PvLine[]
): ShamataMoveStory {
  const isNl = lang === 'nl';
  const startPos = getPositionFromFen(fen);
  const sideToMove: 'w' | 'b' = startPos?.turn === 'black' ? 'b' : 'w';
  const sideLabel = isNl
    ? sideToMove === 'w' ? 'Wit' : 'Zwart'
    : sideToMove === 'w' ? 'White' : 'Black';
  const oppLabel = isNl
    ? sideToMove === 'w' ? 'Zwart' : 'Wit'
    : sideToMove === 'w' ? 'Black' : 'White';
  const tier = (report.sharpness_tier ?? '').trim().toLowerCase();
  const s = report.sharpness;

  const fallbackCandThemeRaw = report.candidates[0]?.theme;
  const fallbackCandThemeKey = (fallbackCandThemeRaw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const effectiveTheme =
    report.theme ??
    (fallbackCandThemeKey && fallbackCandThemeKey !== 'positional' && fallbackCandThemeKey !== 'quiet'
      ? fallbackCandThemeRaw
      : undefined);
  const themeNote = mapThemeClause(effectiveTheme, isNl);
  const isTacticalTheme = Boolean(
    effectiveTheme &&
      TACTICAL_THEME_KEYS.has(effectiveTheme.trim().toLowerCase().replace(/[\s-]+/g, '_'))
  );

  // Verify threat legality in nullFen and suppress when side-to-move is already in check
  let threatNote: string | null = null;
  if (report.threat_move && startPos && !startPos.isCheck()) {
    const nullFen = createNullMoveFen(fen);
    const threatPlay = nullFen ? playUciOnFen(nullFen, report.threat_move) : null;
    if (threatPlay) {
      threatNote = isNl
        ? `Dreiging van ${oppLabel}: let op ${threatPlay.san} als ${sideLabel} passief blijft.`
        : `${oppLabel}'s threat: watch out for ${threatPlay.san} if ${sideLabel} plays passively.`;
    }
  }

  // Filter legal candidates & compute bestObjCp for blunder gating (excluding blunders from tension!)
  const legalReportCandidates = report.candidates.filter((c) => Boolean(playUciOnFen(fen, c.move)));
  const numbered = boardNumberedLines ?? pvLines;
  const hasLiveLines = Boolean(numbered && numbered.length > 0);
  const effectiveEngineMove = resolveEffectiveEngineMove(report, pvLines);

  const candidatePool: ShamataStudioCandidate[] = [...legalReportCandidates];
  if (
    pvLines &&
    pvLines.length > 0 &&
    effectiveEngineMove &&
    playUciOnFen(fen, effectiveEngineMove) &&
    !candidatePool.some((c) => c.move === effectiveEngineMove)
  ) {
    const rawCp = pvLines[0].scoreCp ?? 0;
    const moverCp = sideToMove === 'w' ? rawCp : -rawCp;
    candidatePool.unshift({
      move: effectiveEngineMove,
      obj_cp: moverCp,
      practical_cp: moverCp,
      risk: 35,
      depth_jump: 0,
      opp_gap: 0,
      computer_move: false,
      reason: '',
      pv: pvLines[0].uciMoves,
    });
  }

  const bestObjCp =
    candidatePool.length > 0
      ? Math.max(...candidatePool.map((c) => c.obj_cp))
      : 0;
  const bestCand = candidatePool.find((c) => c.obj_cp === bestObjCp) ?? candidatePool[0];
  const bestSan = bestCand ? toSan(fen, bestCand.move) : '';

  const nonBlunderCandidates = candidatePool.filter((c) => !isBlunderCandidate(c, bestObjCp));
  const effectiveTension =
    typeof report.tension_cp === 'number'
      ? report.tension_cp
      : nonBlunderCandidates.length > 0
        ? Math.max(0, ...nonBlunderCandidates.map((c) => c.tension_cp ?? 0))
        : 0;

  const topLine = pvLines?.[0];
  const effectiveMoverMate =
    topLine?.scoreMate !== undefined && topLine?.scoreMate !== null && topLine.scoreMate !== 0
      ? sideToMove === 'w'
        ? topLine.scoreMate
        : -topLine.scoreMate
      : null;
  const effectiveMoverCp =
    topLine?.scoreCp !== undefined && topLine?.scoreCp !== null
      ? sideToMove === 'w'
        ? topLine.scoreCp
        : -topLine.scoreCp
      : bestObjCp;

  let headline: string;
  const isSharpTier = tier === 'critical' || tier === 'sharp' || (!tier && s >= 55);
  if (
    (effectiveMoverMate !== null && effectiveMoverMate > 0) ||
    effectiveMoverCp >= 250
  ) {
    headline = isSharpTier
      ? isNl
        ? `Winnend tactisch initiatief voor ${sideLabel} — concrete berekening beslist de partij.`
        : `Winning tactical initiative for ${sideLabel} — concrete calculation converts the advantage.`
      : isNl
        ? `Beslissend voordeel voor ${sideLabel} — focus op zuivere afwikkeling zonder tegenspel toe te laten.`
        : `Decisive advantage for ${sideLabel} — focus on clean conversion and denying counterplay.`;
  } else if (
    (effectiveMoverMate !== null && effectiveMoverMate < 0) ||
    effectiveMoverCp <= -250
  ) {
    headline = isNl
      ? `Zware verdedigende stelling voor ${sideLabel} — ${oppLabel} heeft een beslissend voordeel.`
      : `Difficult defensive position for ${sideLabel} — ${oppLabel} holds a decisive advantage.`;
  } else if (effectiveMoverCp >= 120) {
    headline = isNl
      ? `Duidelijk voordeel voor ${sideLabel} — zet de druk door en geef ${oppLabel} geen tegenspel.`
      : `Clear advantage for ${sideLabel} — press the initiative and deny ${oppLabel} counterplay.`;
  } else if (effectiveMoverCp <= -120) {
    headline = isNl
      ? `${sideLabel} staat onder druk — ${oppLabel} heeft een duidelijk voordeel.`
      : `${sideLabel} is under pressure — ${oppLabel} holds a clear advantage.`;
  } else if (tier === 'critical' || (!tier && s >= 75)) {
    headline = isNl
      ? `Kritieke stelling voor ${sideLabel} — één onnauwkeurigheid kan direct beslissend zijn.`
      : `Critical knife-edge position for ${sideLabel} — a single inaccuracy can decide the game immediately.`;
  } else if (isSharpTier) {
    headline = isNl
      ? `Scherpe, tactische strijd (${sideLabel} aan zet) — concrete rekenvarianten wegen zwaarder dan algemene principes.`
      : `Sharp tactical struggle (${sideLabel} to move) — concrete calculation outweighs general positional rules.`;
  } else if (tier === 'balanced' || tier === 'dynamic' || (!tier && s >= 30)) {
    headline = isNl
      ? `Dynamisch evenwicht (${sideLabel} aan zet) — strategische planvorming gaat hand in hand met tactische alertheid.`
      : `Dynamic balance (${sideLabel} to move) — strategic planning goes hand in hand with tactical alertness.`;
  } else if (effectiveTension >= 60 || Boolean(threatNote) || isTacticalTheme) {
    headline = isNl
      ? `Gestructureerde positionele strijd (${sideLabel} aan zet) — strategisch spel met concrete tactische aandachtspunten.`
      : `Structured positional battle (${sideLabel} to move) — strategic maneuvering with concrete tactical points to watch.`;
  } else {
    headline = isNl
      ? `Beheerste, positionele stelling (${sideLabel} aan zet) — gezonde structuur zonder onmiddellijke tactische dreigingen.`
      : `Controlled positional phase (${sideLabel} to move) — sound structure without immediate tactical danger.`;
  }
  if (themeNote) {
    headline = `${headline} ${themeNote}.`;
  }

  const pieceImpactBadges = normalizePieceEvalSurplus(
    fen,
    report.piece_eval,
    pvLines?.[0]?.scoreCp ?? (sideToMove === 'w' ? bestObjCp : -bestObjCp),
    pvLines?.[0]?.scoreMate ?? null
  );
  const mvpBadges = pieceImpactBadges.filter((b) => b.kind === 'mvp');
  const liabilityBadges = pieceImpactBadges.filter((b) => b.kind === 'liability');
  const impactParts: string[] = [];
  if (mvpBadges.length > 0) {
    const label = isNl
      ? mvpBadges.length === 1
        ? 'Sleutelstuk'
        : 'Sleutelstukken'
      : mvpBadges.length === 1
        ? 'Key piece'
        : 'Key pieces';
    impactParts.push(`${label}: ${mvpBadges.map((b) => formatPieceBadgePhrase(b, isNl)).join(', ')}`);
  }
  if (liabilityBadges.length > 0) {
    const label = isNl
      ? liabilityBadges.length === 1
        ? 'Passief stuk'
        : 'Passieve stukken'
      : liabilityBadges.length === 1
        ? 'Passive piece'
        : 'Passive pieces';
    impactParts.push(
      `${label}: ${liabilityBadges.map((b) => formatPieceBadgePhrase(b, isNl)).join(', ')}`
    );
  }
  const pieceImpactSummary = impactParts.length > 0 ? impactParts.join(' · ') : null;

  const positionSignals: string[] = [];
  if (report.tb_hit === true) {
    positionSignals.push(
      isNl
        ? 'Syzygy-tablebase actief — exacte eindspelwaardering'
        : 'Syzygy tablebase hit — exact endgame evaluation'
    );
  }
  if (effectiveTension >= 60) {
    positionSignals.push(
      isNl
        ? `Hoge stellingsspanning (${Math.round(effectiveTension)} cp) — overhaast afruilen kan de tegenstander ontlasten`
        : `High position tension (${Math.round(effectiveTension)} cp) — premature trades may relieve the opponent`
    );
  }
  if (typeof report.time_pressure === 'number' && report.time_pressure >= 35) {
    positionSignals.push(
      isNl
        ? `Tijdnood-model actief (${Math.round(report.time_pressure)}%) — praktische zetkeuze weegt eenvoud zwaarder`
        : `Time-pressure model active (${Math.round(report.time_pressure)}%) — practical selection favors clarity`
    );
  }
  const positionalSignals = detectPositionalMotifs(fen, sideToMove).slice(0, 2);
  for (const pm of positionalSignals) {
    positionSignals.push(formatPositionalSignal(pm, lang));
  }
  const focusLabel = mapSparringFocusLabel(report.sparring_focus, isNl);
  if (report.limit_strength === true) {
    const focusSuffix = focusLabel ? ` · ${focusLabel}` : '';
    positionSignals.push(
      isNl
        ? `Sterktebeperking actief (Elo ${report.elo ?? 2000}${focusSuffix})`
        : `Strength limit active (Elo ${report.elo ?? 2000}${focusSuffix})`
    );
  } else if (focusLabel) {
    positionSignals.push(
      isNl ? `Sparringfocus actief: ${focusLabel}` : `Sparring focus active: ${focusLabel}`
    );
  }

  // Exact Largest-Remainder rounding so W + D + L always sums to 100%
  const toWholePct = (wdl: [number, number, number]): [number, number, number] => {
    const norm = formatCanonicalWdl(wdl).tenths.map((v) => v / 10);
    const floors = norm.map((v) => Math.floor(v)) as [number, number, number];
    let rem = 100 - (floors[0] + floors[1] + floors[2]);
    const order = [0, 1, 2]
      .map((i) => ({ i, frac: norm[i] - floors[i] }))
      .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.i - b.i));
    for (let k = 0; k < rem && k < 3; k++) floors[order[k].i] += 1;
    return floors;
  };
  const [objW, objD, objL] = toWholePct(report.obj_wdl);
  const [humW, humD, humL] = toWholePct(report.human_wdl);
  const maxWdlDiff = Math.max(Math.abs(humW - objW), Math.abs(humD - objD), Math.abs(humL - objL));

  let practicalSummary: string;
  if (maxWdlDiff >= 8) {
    practicalSummary = isNl
      ? `Objectief heeft ${sideLabel} ${objW}% winst (${objD}% remise, ${objL}% verlies), maar aan het bord verschuift dit in praktisch spel naar ${humW}% winst (${humD}% remise, ${humL}% verlies).`
      : `Objectively ${sideLabel} stands at ${objW}% win (${objD}% draw, ${objL}% loss), yet over the board practical chances shift to ${humW}% win (${humD}% draw, ${humL}% loss).`;
  } else {
    practicalSummary = isNl
      ? `De objectieve evaluatie en de praktische menselijke kansen voor ${sideLabel} lopen vrijwel gelijk op (${humW}% winst, ${humD}% remise, ${humL}% verlies).`
      : `Objective evaluation and practical over-the-board chances for ${sideLabel} closely align (${humW}% win, ${humD}% draw, ${humL}% loss).`;
  }

  const engSan = toSan(fen, effectiveEngineMove);
  const humSan = toSan(fen, report.human_move);
  const engCandObj = candidatePool.find((c) => c.move === effectiveEngineMove);
  const humCandObj = candidatePool.find((c) => c.move === report.human_move);

  // GM depth (Dvoretsky/Nunn): append Only-Move / Cliff-Edge note or Human-Equality warning when warranted
  const secondBestObjCp = (() => {
    const others = candidatePool
      .filter((c) => c.move !== effectiveEngineMove && Number.isFinite(c.obj_cp))
      .map((c) => c.obj_cp)
      .sort((a, b) => b - a);
    return others.length > 0 ? others[0] : null;
  })();
  const topObjCp = engCandObj && Number.isFinite(engCandObj.obj_cp) ? engCandObj.obj_cp : null;
  const onlyMoveNote =
    topObjCp !== null && secondBestObjCp !== null
      ? formatOnlyMoveGapNote(engSan, topObjCp - secondBestObjCp, isNl)
      : null;
  const humanEqualityNote =
    !onlyMoveNote && topObjCp !== null
      ? formatHumanEqualityWarning(
          topObjCp,
          typeof report.sharpness === 'number' ? report.sharpness : 0,
          Math.round(engCandObj?.risk ?? 0),
          isNl
        )
      : null;
  if (onlyMoveNote) {
    practicalSummary = `${practicalSummary} ${onlyMoveNote}`;
  } else if (humanEqualityNote) {
    practicalSummary = `${practicalSummary} ${humanEqualityNote}`;
  }
  let choiceSummary: string;
  if (effectiveEngineMove && report.human_move && effectiveEngineMove !== report.human_move) {
    const engRisk = Math.round(engCandObj?.risk ?? 0);
    const humRisk = Math.round(humCandObj?.risk ?? 0);
    const riskGap = engCandObj && humCandObj ? engRisk - humRisk : 0;
    if (engCandObj && humCandObj && humRisk > engRisk + 10) {
      choiceSummary = isNl
        ? `Objectief kiest de engine ${engSan}, terwijl ${humSan} een scherpere praktische gok vormt voor ${sideLabel} (${humRisk} vs. ${engRisk}/100 risico).`
        : `Objectively the engine prefers ${engSan}, while ${humSan} represents a sharper practical gamble for ${sideLabel} (${humRisk} vs. ${engRisk}/100 risk).`;
    } else {
      const riskDetail =
        riskGap >= 15
          ? isNl
            ? ` (${engSan} heeft +${riskGap} meer risico: ${engRisk} vs. ${humRisk}/100)`
            : ` (${engSan} carries +${riskGap} higher risk: ${engRisk} vs. ${humRisk}/100)`
          : '';
      choiceSummary = isNl
        ? `Objectief kiest de engine ${engSan}, maar voor praktisch partijspel verdient ${humSan} de voorkeur als stabielere voortzetting voor ${sideLabel}${riskDetail}.`
        : `Objectively the engine prefers ${engSan}, whereas ${humSan} offers the cleaner practical choice for ${sideLabel} over the board${riskDetail}.`;
    }
  } else if ((engCandObj?.risk ?? 0) >= 65) {
    choiceSummary = isNl
      ? `Zowel engine als mens kiezen ${engSan}, al vraagt deze scherpe voortzetting uiterste nauwkeurigheid (${Math.round(engCandObj!.risk)}/100 risico).`
      : `Both engine and human favor ${engSan}, though this sharp continuation demands exact calculation (${Math.round(engCandObj!.risk)}/100 risk).`;
  } else {
    choiceSummary = isNl
      ? `De objectieve hoofdvariant met ${engSan} is voor ${sideLabel} tegelijk ook de meest natuurlijke en betrouwbare praktische zet.`
      : `The objective top choice ${engSan} also stands out as the cleanest practical continuation for ${sideLabel}.`;
    const alt = engCandObj
      ? candidatePool.find(
          (c) =>
            c.move !== effectiveEngineMove &&
            Number.isFinite(c.obj_cp) &&
            Number.isFinite(c.practical_cp) &&
            engCandObj.obj_cp - c.obj_cp <= 15 &&
            (c.practical_cp - engCandObj.practical_cp >= 15 || engCandObj.risk - c.risk >= 15)
        )
      : undefined;
    if (alt) {
      const altSan = toSan(fen, alt.move);
      choiceSummary += isNl
        ? ` Alternatief ${altSan} is objectief vrijwel gelijk en praktisch iets rustiger.`
        : ` Alternative ${altSan} is objectively nearly equal and slightly cleaner practically.`;
    }
  }

  const annotated = candidatePool.map((cand, originalIdx) => ({
    cand,
    originalIdx,
    badgeInfo: resolveCandidateBoardBadge({
      moveUci: cand.move,
      effectiveEngineMove,
      humanMove: report.human_move,
      numberedLines: numbered,
    }),
  }));

  const ordered = hasLiveLines
    ? [...annotated].sort((a, b) => {
        const aRank = a.badgeInfo.multiPvRank ?? Number.POSITIVE_INFINITY;
        const bRank = b.badgeInfo.multiPvRank ?? Number.POSITIVE_INFINITY;
        if (aRank !== bRank) return aRank - bRank;
        if (a.badgeInfo.isHumanMove !== b.badgeInfo.isHumanMove) {
          return a.badgeInfo.isHumanMove ? -1 : 1;
        }
        return a.originalIdx - b.originalIdx;
      })
    : annotated;

  const totalCandidateRootNodes = ordered
    .slice(0, 3)
    .reduce((sum, item) => sum + (typeof item.cand.root_nodes === 'number' && item.cand.root_nodes > 0 ? item.cand.root_nodes : 0), 0);

  return {
    headline,
    practicalSummary,
    choiceSummary,
    threatNote,
    pieceImpactSummary,
    pieceImpactBadges,
    positionSignals,
    sideToMove,
    candidateStories: ordered.slice(0, 3).map(({ cand, badgeInfo }, visibleIdx) => {
      const line =
        numbered?.find((l) => l.uciMoves[0] === cand.move) ??
        pvLines?.find((l) => l.uciMoves[0] === cand.move);
      return describeCandidate(
        cand,
        visibleIdx,
        fen,
        isNl,
        badgeInfo,
        report.depth,
        line,
        report.threat_move ?? undefined,
        totalCandidateRootNodes,
        bestObjCp,
        bestSan
      );
    }),
  };
}
