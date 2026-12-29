import { parseSquare, squareFile } from 'chessops';
import type {
  LanguageId,
  PvLine,
  ShamataStudioCandidate,
  ShamataStudioReport,
} from '../types/chess';
import { createNullMoveFen, getPositionFromFen, playUciOnFen, uciPvToSan } from './chessRules';
import { detectTacticalMotifs, getMotifBadgeLabel } from './motifTagger';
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
const KINGSIDE_WEAK_WHITE = new Set(['c5', 'b4', 'h4', 'g3', 'f2']);
const KINGSIDE_WEAK_BLACK = new Set(['c4', 'b5', 'h5', 'g6', 'f7']);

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

  // 1. Castling
  if (moveSan === 'O-O' || moveSan === 'O-O-O') {
    const longSide = moveSan === 'O-O-O';
    return isNl
      ? longSide
        ? 'brengt de koning naar de damevleugel en zet direct een toren op de centrale lijn'
        : 'brengt de koning in veiligheid en verbindt de zware stukken'
      : longSide
        ? 'tucks the king queenside while activating a rook on the central file'
        : 'secures king safety and brings the kingside rook into play';
  }

  // 2. Direct check
  if (moveSan.includes('#') || moveSan.includes('+')) {
    return isNl
      ? `geeft direct schaak vanaf ${played.to} en dwingt de vijandelijke koning tot concessies`
      : `delivers an immediate check from ${played.to}, forcing a concession from the enemy king`;
  }

  // 3. Captures
  if (capturedPiece || moveSan.includes('x')) {
    const roleLabel =
      capturedPiece?.role === 'pawn'
        ? isNl
          ? 'de pion'
          : 'the pawn'
        : capturedPiece?.role === 'knight'
          ? isNl
            ? 'het paard'
            : 'the knight'
          : capturedPiece?.role === 'bishop'
            ? isNl
              ? 'de loper'
              : 'the bishop'
            : capturedPiece?.role === 'rook'
              ? isNl
                ? 'de toren'
                : 'the rook'
              : capturedPiece?.role === 'queen'
                ? isNl
                  ? 'de dame'
                  : 'the queen'
                : isNl
                  ? 'materiaal'
                  : 'material';
    return isNl
      ? `slaat ${roleLabel} op ${played.to} om de structuur in eigen voordeel te verhelderen`
      : `captures ${roleLabel} on ${played.to} to clarify the tension on favorable terms`;
  }

  // 4. Exploiting a weakened enemy f2/f7 king diagonal (e.g. 1. e4 e5 2. f3 -> ...Bc5 / ...Qh4+)
  const enemyKingSq = beforePos.board.kingOf(enemyColor);
  const enemyFStartSq = isWhite ? parseSquare('f7') : parseSquare('f2');
  const enemyFPawnMissing =
    enemyFStartSq !== undefined && beforePos.board.get(enemyFStartSq)?.role !== 'pawn';
  const enemyUncastled = isWhite ? enemyKingSq === 60 : enemyKingSq === 4;
  if (
    (movedPiece.role === 'bishop' || movedPiece.role === 'queen') &&
    enemyFPawnMissing &&
    enemyUncastled &&
    (isWhite ? KINGSIDE_WEAK_BLACK.has(played.to) : KINGSIDE_WEAK_WHITE.has(played.to))
  ) {
    const diagLabel = isWhite ? 'a2–g8' : 'a7–g1';
    return isNl
      ? `bezet direct de verzwakte ${diagLabel}-diagonaal richting de kwetsbare koningsvleugel`
      : `seizes the weakened ${diagLabel} diagonal targeting the exposed enemy kingside`;
  }

  // 5. Developing minor pieces & contesting specific central squares / pawns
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
          ? `ontwikkelt actief naar ${played.to} met directe druk op de centrumpion op ${target}`
          : `develops actively to ${played.to} with immediate pressure against the ${target} pawn`;
      }
      if (defendedCenterPawns.length > 0 && controlledCenterSquares.length > 0) {
        return isNl
          ? `versterkt ${defendedCenterPawns[0]} en neemt het sleutelveld ${controlledCenterSquares[0]} onder controle`
          : `reinforces ${defendedCenterPawns[0]} while asserting control over the central ${controlledCenterSquares[0]} square`;
      }
      if (controlledCenterSquares.length > 0) {
        return isNl
          ? `ontwikkelt het paard naar ${played.to} voor extra greep op ${controlledCenterSquares.join(' en ')}`
          : `brings the knight to ${played.to} to contest ${controlledCenterSquares.join(' and ')}`;
      }
    }

    if (movedPiece.role === 'bishop') {
      if (attackedCenterPawns.length > 0 || controlledCenterSquares.length > 0) {
        const focusSq = attackedCenterPawns[0] ?? controlledCenterSquares[0];
        return isNl
          ? `activeert de loper via ${played.to} met zicht op het centrale veld ${focusSq}`
          : `activates the bishop along ${played.to} bearing down on the central ${focusSq} square`;
      }
    }
  }

  // 6. Central or passed pawn advance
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

  // 7. Rook claiming an open or half-open file
  if (movedPiece.role === 'rook') {
    const beforeTel = analyzePositionTelemetry(fen, isNl ? 'nl' : 'en');
    const destFile = FILE_LETTERS[squareFile(toSq)];
    if (beforeTel?.openFiles.includes(destFile)) {
      return isNl
        ? `bezet de open ${destFile}-lijn met de toren`
        : `claims the open ${destFile}-file with the rook`;
    }
    const halfOpen = isWhite ? beforeTel?.halfOpenWhiteFiles : beforeTel?.halfOpenBlackFiles;
    if (halfOpen?.includes(destFile)) {
      return isNl
        ? `zet druk langs de halfopen ${destFile}-lijn`
        : `aligns the rook along the half-open ${destFile}-file`;
    }
  }

  // 8. Varied GM-secondant positional fallback indexed by candidate slot (never repeats across 1..3)
  const fallbackPool = isNl
    ? [
        `verbetert de stukkencoördinatie vanuit ${played.to} zonder zwaktes te maken`,
        `houdt de structuur flexibel en bereidt verdere mobilisatie voor via ${played.to}`,
        `consolideert de eigen stelling met een geduldige opbouwzet naar ${played.to}`,
      ]
    : [
        `improves piece coordination via ${played.to} without conceding structural targets`,
        `keeps the structure flexible while preparing clean mobilization through ${played.to}`,
        `consolidates the position with a patient prophylactic regrouping to ${played.to}`,
      ];
  return fallbackPool[candidateIndex % fallbackPool.length];
}

function translateEngineReason(
  reason: string | undefined,
  boardMotif: string | null,
  candidateIndex: number,
  isNl: boolean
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
    return isNl
      ? 'dwingt de tegenstander tot een smalle enige verdediging'
      : 'forces the opponent onto a narrow only-move defense';
  }
  if (r.includes('tightrope')) {
    return isNl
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
  isNl: boolean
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
  const hasQueen = (f: string) => {
    const p = getPositionFromFen(f);
    if (!p) return false;
    for (const sq of p.board.occupied) {
      if (p.board.get(sq)?.role === 'queen') return true;
    }
    return false;
  };

  const motifs = detectTacticalMotifs(fen, rawPv.slice(0, 6));
  const nonQuiet = motifs.filter((m) => m.id !== 'quietMove');
  for (const m of nonQuiet.slice(0, 2)) {
    motifTags.push(getMotifBadgeLabel(m.id, lang));
  }
  if (nonQuiet.length > 0) {
    const lead = nonQuiet[0];
    const lbl = getMotifBadgeLabel(lead.id, lang).toLowerCase();
    const targets = lead.targetSquares.slice(0, 2).join('/');
    notes.push(
      isNl
        ? `bevat een ${lbl}${targets ? ` richting ${targets}` : ''} binnen de variant`
        : `features a ${lbl}${targets ? ` targeting ${targets}` : ''} along the line`
    );
  }

  let curFen = fen;
  let plies = 0;
  for (const uci of rawPv.slice(0, 6)) {
    const res = playUciOnFen(curFen, uci);
    if (!res) break;
    curFen = res.fen;
    plies += 1;
  }
  if (plies >= 2) {
    const matDelta = countMat(curFen) - countMat(fen);
    if (matDelta >= 1) {
      const gainWord =
        matDelta >= 8
          ? isNl ? 'een dame' : 'a queen'
          : matDelta >= 4
            ? isNl ? 'een toren' : 'a rook'
            : matDelta >= 3
              ? isNl ? 'een stuk' : 'a piece'
              : matDelta === 2
                ? isNl ? 'de kwaliteit of twee pionnen' : 'the exchange or two pawns'
                : isNl ? 'een pion' : 'a pawn';
      notes.push(
        isNl ? `verovert op termijn ${gainWord}` : `wins ${gainWord} along the forced line`
      );
    } else if (matDelta <= -1) {
      const sacWord =
        matDelta <= -4
          ? isNl ? 'materiaal/kwaliteit' : 'heavy material'
          : matDelta <= -3
            ? isNl ? 'een stuk' : 'a piece'
            : isNl ? 'een pion' : 'a pawn';
      notes.push(
        isNl
          ? `offert ${sacWord} voor dynamische compensatie`
          : `sacrifices ${sacWord} for dynamic compensation`
      );
    }

    const startTel = analyzePositionTelemetry(fen, lang);
    const endTel = analyzePositionTelemetry(curFen, lang);
    if (startTel && endTel) {
      const prevPassed = new Set(
        moverColor === 'white' ? startTel.pawns.whitePassed : startTel.pawns.blackPassed
      );
      const newPassed = (
        moverColor === 'white' ? endTel.pawns.whitePassed : endTel.pawns.blackPassed
      ).filter((sq) => !prevPassed.has(sq));
      if (newPassed.length > 0 && notes.length < 2) {
        notes.push(
          isNl
            ? `creëert een gevaarlijke vrijpion op ${newPassed[0]}`
            : `creates a dangerous passed pawn on ${newPassed[0]}`
        );
      }
      const hadBp = moverColor === 'white' ? startTel.bishopPair.white : startTel.bishopPair.black;
      const keepsBp = moverColor === 'white' ? endTel.bishopPair.white : endTel.bishopPair.black;
      if (!hadBp && keepsBp && notes.length < 2) {
        notes.push(isNl ? 'verovert het loperpaar' : 'secures the bishop pair');
      }
    }

    if (hasQueen(fen) && !hasQueen(curFen) && notes.length < 2) {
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
  totalCandidateRootNodes?: number
): TranslatedCandidateStory {
  const moveSan = toSan(fen, cand.move);
  const riskLevel: 'low' | 'medium' | 'high' =
    cand.risk >= 65 ? 'high' : cand.risk >= 35 ? 'medium' : 'low';
  const boardMotif = describeBoardMotif(fen, cand.move, moveSan, candidateIndex, isNl);
  const reasonText = translateEngineReason(cand.reason, boardMotif, candidateIndex, isNl);

  const extras: string[] = [];
  if (cand.trades_queen) {
    extras.push(
      isNl
        ? 'ruilt de dames om het tegenspel te neutraliseren'
        : 'trades queens to simplify and clarify the endgame'
    );
  }
  if (cand.computer_move) {
    extras.push(
      isNl
        ? 'typische computerzet die aan het bord lastig zuiver te berekenen is'
        : 'typical engine resource that is demanding to calculate over the board'
    );
  }
  if (cand.depth_jump >= 40) {
    const d = pvLine?.depth ?? reportDepth;
    const depthLabel = d
      ? isNl
        ? `diepte ${d}`
        : `depth ${d}`
      : isNl
        ? 'grotere rekendiepte'
        : 'deeper search';
    extras.push(
      isNl
        ? `toont zijn volle kracht pas rond ${depthLabel}`
        : `reveals its full strength only around ${depthLabel}`
    );
  }
  if (cand.opp_gap >= 80) {
    extras.push(
      isNl
        ? 'stelt de tegenstander voor lastige praktische keuzes'
        : 'poses awkward practical decisions for the opponent'
    );
  }
  if (typeof cand.fragility === 'number' && cand.fragility >= 55) {
    extras.push(
      isNl
        ? 'vereist nauwkeurige vervolgzetten zonder foutmarge'
        : 'demands accurate follow-up moves with little margin for error'
    );
  }
  if (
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
  if (typeof cand.volatility_cp === 'number' && cand.volatility_cp >= 70) {
    extras.push(
      isNl
        ? 'sterk schommelende variant met grote evaluatiesprongen'
        : 'highly volatile line with wide evaluation swings'
    );
  }
  if (typeof cand.tension_cp === 'number' && cand.tension_cp >= 75) {
    extras.push(
      isNl
        ? 'houdt hoge tactische spanning op het bord'
        : 'maintains high tactical tension on the board'
    );
  }
  if (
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
  const rawPv = pvLine?.uciMoves?.length ? pvLine.uciMoves : cand.pv ?? [];
  const pvInsights = inspectCandidatePvConsequences(fen, rawPv, isNl);
  const mergedMotifTags = [...pvInsights.motifTags];
  const candThemeKey = (cand.theme ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (candThemeKey && candThemeKey !== 'positional' && candThemeKey !== 'quiet') {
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
    if (!extras.some((ex) => ex.includes('dames') && n.includes('dameruil'))) {
      extras.push(n);
    }
  }

  // Neutralizing opponent's direct threat (prophylaxis)
  if (threatMove && rawPv.length >= 1) {
    const afterRes = playUciOnFen(fen, cand.move);
    if (afterRes) {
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

  // Optional short concrete continuation preview (2-3 plies) when available
  const pvSans =
    rawPv && rawPv.length >= 2 ? uciPvToSan(fen, rawPv.slice(0, 3)).sanMoves : [];
  const pvHint =
    pvSans.length >= 2
      ? isNl
        ? ` (bijv. ${pvSans.join(' ')})`
        : ` (e.g. ${pvSans.join(' ')})`
      : '';

  const riskText =
    riskLevel === 'high'
      ? isNl
        ? 'Hoog risico'
        : 'High risk'
      : riskLevel === 'medium'
        ? isNl
          ? 'Beheersbaar risico'
          : 'Manageable risk'
        : isNl
          ? 'Laag risico'
          : 'Low risk';

  const visibleExtras = extras.slice(0, 3);
  const summary =
    visibleExtras.length > 0
      ? `${moveSan} ${reasonText}${pvHint}; ${visibleExtras.join(', ')}. ${riskText}.`
      : `${moveSan} ${reasonText}${pvHint}. ${riskText}.`;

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
  for (const [k, pair] of Object.entries(map)) {
    if (key.includes(k)) return isNl ? pair[0] : pair[1];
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

  let headline: string;
  if (tier === 'critical' || (!tier && s >= 75)) {
    headline = isNl
      ? `Kritieke stelling voor ${sideLabel} — één onnauwkeurigheid kan direct beslissend zijn.`
      : `Critical knife-edge position for ${sideLabel} — a single inaccuracy can decide the game immediately.`;
  } else if (tier === 'sharp' || (!tier && s >= 55)) {
    headline = isNl
      ? `Scherpe, tactische strijd (${sideLabel} aan zet) — concrete rekenvarianten wegen zwaarder dan algemene principes.`
      : `Sharp tactical struggle (${sideLabel} to move) — concrete calculation outweighs general positional rules.`;
  } else if (tier === 'dynamic' || (!tier && s >= 30)) {
    headline = isNl
      ? `Dynamisch evenwicht (${sideLabel} aan zet) — strategische planvorming gaat hand in hand met tactische alertheid.`
      : `Dynamic balance (${sideLabel} to move) — strategic planning goes hand in hand with tactical alertness.`;
  } else {
    headline = isNl
      ? `Beheerste, positionele stelling (${sideLabel} aan zet) — gezonde structuur zonder onmiddellijke tactische dreigingen.`
      : `Controlled positional phase (${sideLabel} to move) — sound structure without immediate tactical danger.`;
  }

  const fallbackCandThemeRaw = report.candidates[0]?.theme;
  const fallbackCandThemeKey = (fallbackCandThemeRaw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const effectiveTheme =
    report.theme ??
    (fallbackCandThemeKey && fallbackCandThemeKey !== 'positional' && fallbackCandThemeKey !== 'quiet'
      ? fallbackCandThemeRaw
      : undefined);
  const themeNote = mapThemeClause(effectiveTheme, isNl);
  if (themeNote) {
    headline = `${headline} ${themeNote}.`;
  }

  let threatNote: string | null = null;
  if (report.threat_move && startPos) {
    const nullFen = createNullMoveFen(fen);
    const threatSan = nullFen
      ? playUciOnFen(nullFen, report.threat_move)?.san ?? report.threat_move
      : report.threat_move;
    threatNote = isNl
      ? `Dreiging van ${oppLabel}: let op ${threatSan} als ${sideLabel} passief blijft.`
      : `${oppLabel}'s threat: watch out for ${threatSan} if ${sideLabel} plays passively.`;
  }

  const pieceImpactBadges = normalizePieceEvalSurplus(
    fen,
    report.piece_eval,
    pvLines?.[0]?.scoreCp ?? report.candidates[0]?.obj_cp ?? null,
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
  const effectiveTension =
    typeof report.tension_cp === 'number'
      ? report.tension_cp
      : report.candidates.length > 0
        ? Math.max(0, ...report.candidates.map((c) => c.tension_cp ?? 0))
        : 0;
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

  const objW = Math.round(report.obj_wdl[0] / 10);
  const objD = Math.round(report.obj_wdl[1] / 10);
  const humW = Math.round(report.human_wdl[0] / 10);
  const humD = Math.round(report.human_wdl[1] / 10);
  const objL = Math.round(report.obj_wdl[2] / 10);
  const humL = Math.round(report.human_wdl[2] / 10);
  const winDiff = humW - objW;
  const lossDiff = humL - objL;

  let practicalSummary: string;
  if (Math.abs(winDiff) >= 8 || Math.abs(lossDiff) >= 8) {
    practicalSummary = isNl
      ? `Objectief ligt de verwachting op ${objW}% winst (${objD}% remise, ${objL}% verlies), maar aan het bord verschuift dit in praktisch spel naar ${humW}% winst (${humD}% remise, ${humL}% verlies).`
      : `Objectively the expectation stands at ${objW}% win (${objD}% draw, ${objL}% loss), yet over the board practical chances shift to ${humW}% win (${humD}% draw, ${humL}% loss).`;
  } else {
    practicalSummary = isNl
      ? `De objectieve evaluatie en de praktische menselijke kansen aan het bord lopen vrijwel gelijk op (${humW}% winst, ${humD}% remise, ${humL}% verlies).`
      : `Objective evaluation and practical over-the-board chances closely align (${humW}% win, ${humD}% draw, ${humL}% loss).`;
  }

  const effectiveEngineMove = resolveEffectiveEngineMove(report, pvLines);
  const engSan = toSan(fen, effectiveEngineMove);
  const humSan = toSan(fen, report.human_move);
  const engCandObj = report.candidates.find((c) => c.move === effectiveEngineMove);
  const humCandObj = report.candidates.find((c) => c.move === report.human_move);
  let choiceSummary: string;
  if (effectiveEngineMove && report.human_move && effectiveEngineMove !== report.human_move) {
    const riskGap =
      engCandObj && humCandObj ? Math.round(engCandObj.risk - humCandObj.risk) : 0;
    const riskDetail =
      riskGap >= 15
        ? isNl
          ? ` (${engSan} draagt ${riskGap} punten meer risico)`
          : ` (${engSan} carries +${riskGap} risk)`
        : '';
    choiceSummary = isNl
      ? `Objectief kiest de engine ${engSan}, maar voor praktisch partijspel verdient ${humSan} de voorkeur als stabielere voortzetting voor ${sideLabel}${riskDetail}.`
      : `Objectively the engine prefers ${engSan}, whereas ${humSan} offers the cleaner practical choice for ${sideLabel} over the board${riskDetail}.`;
  } else {
    choiceSummary = isNl
      ? `De objectieve hoofdvariant met ${engSan} is voor ${sideLabel} tegelijk ook de meest natuurlijke en betrouwbare praktische zet.`
      : `The objective top choice ${engSan} also stands out as the cleanest practical continuation for ${sideLabel}.`;
  }

  const numbered = boardNumberedLines ?? pvLines;
  const hasLiveLines = Boolean(numbered && numbered.length > 0);
  const candidatePool: ShamataStudioCandidate[] = [...report.candidates];
  if (
    pvLines &&
    pvLines.length > 0 &&
    effectiveEngineMove &&
    !candidatePool.some((c) => c.move === effectiveEngineMove)
  ) {
    candidatePool.unshift({
      move: effectiveEngineMove,
      obj_cp: pvLines[0].scoreCp ?? 0,
      practical_cp: pvLines[0].scoreCp ?? 0,
      risk: 35,
      depth_jump: 0,
      opp_gap: 0,
      computer_move: false,
      reason: '',
      pv: pvLines[0].uciMoves,
    });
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
    candidateStories: ordered.slice(0, 3).map(({ cand, originalIdx, badgeInfo }, visibleIdx) => {
      const line =
        numbered?.find((l) => l.uciMoves[0] === cand.move) ??
        pvLines?.find((l) => l.uciMoves[0] === cand.move);
      return describeCandidate(
        cand,
        visibleIdx === 0 ? 0 : originalIdx,
        fen,
        isNl,
        badgeInfo,
        report.depth,
        line,
        report.threat_move ?? undefined,
        totalCandidateRootNodes
      );
    }),
  };
}
