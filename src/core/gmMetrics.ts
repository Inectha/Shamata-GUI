import type { EngineLiveState, LanguageId, PvLine } from '../types/chess';
import { getPositionFromFen, playUciOnFen, uciPvToSan } from './chessRules';
import { detectTacticalMotifs, getMotifBadgeLabel, type MotifEvidence } from './motifTagger';
import { analyzePositionTelemetry } from './positionTelemetry';

export function formatEval(
  scoreCp: number | null | undefined,
  scoreMate: number | null | undefined
): string {
  if (scoreMate !== null && scoreMate !== undefined && scoreMate !== 0) {
    return scoreMate > 0 ? `+M${scoreMate}` : `-M${Math.abs(scoreMate)}`;
  }
  if (scoreCp === null || scoreCp === undefined) {
    return '—';
  }
  const pawns = scoreCp / 100;
  if (Math.abs(pawns) < 0.005) return '0.00';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

export function evalToWhiteBarPercent(
  scoreCp: number | null | undefined,
  scoreMate: number | null | undefined
): number {
  if (scoreMate !== null && scoreMate !== undefined && scoreMate !== 0) {
    return scoreMate > 0 ? 98 : 2;
  }
  if (scoreCp === null || scoreCp === undefined) return 50;
  const clamped = Math.max(-1200, Math.min(1200, scoreCp));
  const winProb = 50 + 50 * (2 / (1 + Math.exp(-0.0038 * clamped)) - 1);
  return Math.max(4, Math.min(96, Math.round(winProb * 10) / 10));
}

export interface SharpnessMetrics {
  score: number;
  label: string;
  isOnlyMove: boolean;
  secondBestGapCp: number | null;
  summary: string;
}

export function computePositionSharpness(
  lines: PvLine[],
  lang: LanguageId = 'en'
): SharpnessMetrics {
  const isNl = lang === 'nl';
  if (!lines || lines.length === 0) {
    return {
      score: 0,
      label: isNl ? 'Rustig' : 'Calm',
      isOnlyMove: false,
      secondBestGapCp: null,
      summary: isNl ? 'Wacht op engine-analyse...' : 'Waiting for engine analysis...',
    };
  }

  const best = lines[0];
  const second = lines.length > 1 ? lines[1] : null;

  let wdlTension = 25;
  if (best.wdl) {
    const [w, d, l] = best.wdl;
    const decisiveRatio = (w + l) / 1000;
    const balance = 1 - Math.abs(w - l) / 1000;
    const drawRate = d / 1000;
    wdlTension = Math.round(
      Math.min(100, (decisiveRatio * 55 + (1 - drawRate) * 35) * (0.45 + 0.55 * balance) * 1.35)
    );
  }

  let secondBestGapCp: number | null = null;
  let isOnlyMove = false;

  if (best && second) {
    const isMate1 = best.scoreMate !== null && best.scoreMate !== 0;
    const isMate2 = second.scoreMate !== null && second.scoreMate !== 0;
    const cp1 = isMate1
      ? best.scoreMate! > 0
        ? 15000 - Math.min(99, best.scoreMate!) * 100
        : -15000 + Math.min(99, Math.abs(best.scoreMate!)) * 100
      : (best.scoreCp ?? 0);
    const cp2 = isMate2
      ? second.scoreMate! > 0
        ? 15000 - Math.min(99, second.scoreMate!) * 100
        : -15000 + Math.min(99, Math.abs(second.scoreMate!)) * 100
      : (second.scoreCp ?? 0);
    secondBestGapCp = Math.abs(cp1 - cp2);
    const bestIsWinningMate = isMate1 && best.scoreMate! > 0;
    const secondIsWinningMate = isMate2 && second.scoreMate! > 0;
    if (
      (bestIsWinningMate && !secondIsWinningMate) ||
      (secondBestGapCp >= 115 && (Math.abs(cp1) < 900 || isMate1 !== isMate2))
    ) {
      isOnlyMove = true;
    }
  }

  const gapBoost = secondBestGapCp !== null ? Math.min(45, Math.round(secondBestGapCp / 5)) : 0;
  const score = Math.max(5, Math.min(100, Math.round(wdlTension * 0.65 + gapBoost)));

  let label = isNl ? 'Gebalanceerd' : 'Balanced';
  if (isOnlyMove && score >= 55) label = isNl ? 'Smal pad' : 'Narrow Path';
  else if (score >= 72) label = isNl ? 'Mes-scherp' : 'Razor-Sharp';
  else if (score >= 45) label = isNl ? 'Dynamisch' : 'Dynamic';
  else if (score < 22) label = isNl ? 'Rustig' : 'Calm';

  let summary = isNl
    ? 'Meerdere gelijkwaardige voortzettingen speelbaar.'
    : 'Multiple comparable continuations are playable.';

  if (isOnlyMove && secondBestGapCp !== null) {
    summary = isNl
      ? `Enige zet! Alternatieven kosten ${(secondBestGapCp / 100).toFixed(1)} pion.`
      : `Only move! Alternatives lose ${(secondBestGapCp / 100).toFixed(1)} pawns.`;
  } else if (score >= 72) {
    summary = isNl
      ? 'Hoge praktische foutkans en wederzijdse winstkansen.'
      : 'High practical error rate with mutual winning chances.';
  } else if (score >= 45) {
    summary = isNl
      ? 'Rijke strategische of tactische spanning in de stelling.'
      : 'Rich strategic or tactical tension in the position.';
  } else if (score < 22) {
    summary = isNl
      ? 'Stabiele stelling met hoge remisetendens.'
      : 'Stable position with a high draw tendency.';
  }

  return {
    score,
    label,
    isOnlyMove,
    secondBestGapCp,
    summary,
  };
}

export interface EngineDisagreement {
  hasDisagreement: boolean;
  severity: 'none' | 'move' | 'eval' | 'strong';
  bestMoveDiffers: boolean;
  evalDeltaCp: number;
  summary: string;
  reasoning?: string;
  bullets?: string[];
}

interface PvSimProfile {
  sanMoves: string[];
  fenByPly: string[];
  finalFen: string;
  hadCheck: boolean;
  tradedQueens: boolean;
  materialDelta: number;
  motifs: MotifEvidence[];
  newPassedPawns: string[];
  keptBishopPair: boolean;
  lostBishopPair: boolean;
  centerDelta: number;
}

const MAT_VAL: Record<string, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
};

function boardMaterialForColor(fen: string, color: 'white' | 'black'): number {
  const pos = getPositionFromFen(fen);
  if (!pos) return 0;
  let total = 0;
  for (const sq of pos.board.occupied) {
    const p = pos.board.get(sq);
    if (!p || p.role === 'king') continue;
    const v = MAT_VAL[p.role] ?? 0;
    total += p.color === color ? v : -v;
  }
  return total;
}

function hasQueenOnBoard(fen: string): { white: boolean; black: boolean } {
  const pos = getPositionFromFen(fen);
  if (!pos) return { white: false, black: false };
  let white = false;
  let black = false;
  for (const sq of pos.board.occupied) {
    const p = pos.board.get(sq);
    if (p?.role === 'queen') {
      if (p.color === 'white') white = true;
      else black = true;
    }
  }
  return { white, black };
}

function simulatePvProfile(fen: string, uciMoves: string[], lang: LanguageId, maxPlies = 6): PvSimProfile | null {
  const startPos = getPositionFromFen(fen);
  if (!startPos || uciMoves.length === 0) return null;
  const moverColor = startPos.turn;
  const startMat = boardMaterialForColor(fen, moverColor);
  const startQueens = hasQueenOnBoard(fen);
  const startTel = analyzePositionTelemetry(fen, lang);

  let curFen = fen;
  const sanMoves: string[] = [];
  const fenByPly: string[] = [fen];
  let hadCheck = false;
  for (const uci of uciMoves.slice(0, maxPlies)) {
    const res = playUciOnFen(curFen, uci);
    if (!res) break;
    sanMoves.push(res.san);
    if (res.san.includes('+') || res.san.includes('#')) hadCheck = true;
    curFen = res.fen;
    fenByPly.push(curFen);
  }
  if (sanMoves.length === 0) return null;

  const endMat = boardMaterialForColor(curFen, moverColor);
  const endQueens = hasQueenOnBoard(curFen);
  const tradedQueens =
    startQueens.white && startQueens.black && !endQueens.white && !endQueens.black;
  const endTel = analyzePositionTelemetry(curFen, lang);

  const prevPassed = new Set(
    startTel ? (moverColor === 'white' ? startTel.pawns.whitePassed : startTel.pawns.blackPassed) : []
  );
  const newPassedPawns = endTel
    ? (moverColor === 'white' ? endTel.pawns.whitePassed : endTel.pawns.blackPassed).filter(
        (sq) => !prevPassed.has(sq)
      )
    : [];

  const startBp = startTel
    ? moverColor === 'white'
      ? startTel.bishopPair.white
      : startTel.bishopPair.black
    : false;
  const startOppBp = startTel
    ? moverColor === 'white'
      ? startTel.bishopPair.black
      : startTel.bishopPair.white
    : false;
  const endBp = endTel
    ? moverColor === 'white'
      ? endTel.bishopPair.white
      : endTel.bishopPair.black
    : false;
  const endOppBp = endTel
    ? moverColor === 'white'
      ? endTel.bishopPair.black
      : endTel.bishopPair.white
    : false;
  const startCenter = startTel
    ? moverColor === 'white'
      ? startTel.centerControl.white - startTel.centerControl.black
      : startTel.centerControl.black - startTel.centerControl.white
    : 0;
  const endCenter = endTel
    ? moverColor === 'white'
      ? endTel.centerControl.white - endTel.centerControl.black
      : endTel.centerControl.black - endTel.centerControl.white
    : 0;

  const motifs = detectTacticalMotifs(fen, uciMoves.slice(0, 6));
  return {
    sanMoves,
    fenByPly,
    finalFen: curFen,
    hadCheck,
    tradedQueens,
    materialDelta: endMat - startMat,
    motifs,
    newPassedPawns,
    keptBishopPair: startBp && startOppBp && endBp && !endOppBp,
    lostBishopPair: startBp && !endBp,
    centerDelta: endCenter - startCenter,
  };
}

function describeMaterialShift(delta: number, isNl: boolean): string {
  const abs = Math.abs(delta);
  if (abs >= 8) return isNl ? 'een dame' : 'queen';
  if (abs >= 5) return isNl ? 'een toren' : 'rook';
  if (abs === 4) return isNl ? 'licht stuk + pion' : 'minor piece + pawn';
  if (abs === 3) return isNl ? 'een licht stuk' : 'minor piece';
  if (abs === 2) return isNl ? 'de kwaliteit / twee pionnen' : 'exchange / two pawns';
  return isNl ? 'een pion' : 'pawn';
}

function formatDutchMotifNoun(id: string, lang: LanguageId): string {
  if (lang !== 'nl') return getMotifBadgeLabel(id as Parameters<typeof getMotifBadgeLabel>[0], lang);
  if (id === 'capturingDefender') return 'het uitschakelen van een verdediger';
  if (id === 'trappedPiece') return 'een ingesloten stuk';
  return `een ${getMotifBadgeLabel(id as Parameters<typeof getMotifBadgeLabel>[0], lang).toLowerCase()}`;
}

function lineScoreCp(l: PvLine): number {
  return l.scoreMate !== null ? (l.scoreMate > 0 ? 1200 : -1200) : (l.scoreCp ?? 0);
}

export function computeEngineDisagreement(
  activeStates: EngineLiveState[],
  lang: LanguageId = 'en',
  fen?: string
): EngineDisagreement {
  const isNl = lang === 'nl';
  const ready = activeStates.filter((s) => s.lines.length > 0 && s.lines[0].uciMoves.length > 0);
  if (ready.length < 2) {
    return {
      hasDisagreement: false,
      severity: 'none',
      bestMoveDiffers: false,
      evalDeltaCp: 0,
      summary: '',
    };
  }

  // Pick the sharpest disagreeing pair across all 2+ active engines
  let e1 = ready[0];
  let e2 = ready[1];
  let bestPairRank = -1;
  for (let i = 0; i < ready.length; i++) {
    for (let j = i + 1; j < ready.length; j++) {
      const a = ready[i];
      const b = ready[j];
      const differs = a.lines[0].uciMoves[0] !== b.lines[0].uciMoves[0];
      const gap = Math.abs(lineScoreCp(a.lines[0]) - lineScoreCp(b.lines[0]));
      const score = (differs ? 10000 : 0) + gap;
      if (score > bestPairRank) {
        bestPairRank = score;
        e1 = a;
        e2 = b;
      }
    }
  }

  const l1 = e1.lines[0];
  const l2 = e2.lines[0];
  const move1 = l1.uciMoves[0];
  const move2 = l2.uciMoves[0];
  const san1 = l1.sanMoves?.[0] ?? (fen ? playUciOnFen(fen, move1)?.san : undefined) ?? move1;
  const san2 = l2.sanMoves?.[0] ?? (fen ? playUciOnFen(fen, move2)?.san : undefined) ?? move2;
  const bestMoveDiffers = move1 !== move2;

  const cp1 = lineScoreCp(l1);
  const cp2 = lineScoreCp(l2);
  const evalDeltaCp = Math.abs(cp1 - cp2);

  if (!bestMoveDiffers && evalDeltaCp < 40) {
    return {
      hasDisagreement: false,
      severity: 'none',
      bestMoveDiffers: false,
      evalDeltaCp,
      summary: isNl
        ? `${ready.map((r) => r.name).join(' & ')} zijn het eens over ${san1}.`
        : `${ready.map((r) => r.name).join(' & ')} agree on ${san1}.`,
    };
  }

  let severity: EngineDisagreement['severity'] = 'move';
  if (bestMoveDiffers && evalDeltaCp >= 50) severity = 'strong';
  else if (!bestMoveDiffers && evalDeltaCp >= 40) severity = 'eval';

  const deltaStr = `${(evalDeltaCp / 100).toFixed(2)}`;
  const summary = bestMoveDiffers
    ? isNl
      ? `${e1.name} kiest ${san1} (${formatEval(l1.scoreCp, l1.scoreMate)}), maar ${e2.name} verkiest ${san2} (${formatEval(l2.scoreCp, l2.scoreMate)}).`
      : `${e1.name} prefers ${san1} (${formatEval(l1.scoreCp, l1.scoreMate)}), while ${e2.name} chooses ${san2} (${formatEval(l2.scoreCp, l2.scoreMate)}).`
    : isNl
      ? `Zelfde topzet (${san1}), maar ${deltaStr} verschil in waardering (${formatEval(l1.scoreCp, l1.scoreMate)} vs. ${formatEval(l2.scoreCp, l2.scoreMate)}).`
      : `Same top move (${san1}), but ${deltaStr} evaluation gap (${formatEval(l1.scoreCp, l1.scoreMate)} vs. ${formatEval(l2.scoreCp, l2.scoreMate)}).`;

  const bullets: string[] = [];

  // 1. 3+ engine consensus vote
  if (ready.length >= 3 && bestMoveDiffers) {
    const counts = new Map<string, { san: string; count: number }>();
    for (const st of ready) {
      const u = st.lines[0].uciMoves[0];
      const s = st.lines[0].sanMoves?.[0] ?? (fen ? playUciOnFen(fen, u)?.san : undefined) ?? u;
      const cur = counts.get(u) ?? { san: s, count: 0 };
      cur.count += 1;
      counts.set(u, cur);
    }
    const topVote = [...counts.values()].sort((a, b) => b.count - a.count)[0];
    if (topVote && topVote.count >= 2) {
      bullets.push(
        isNl
          ? `Meerderheid: ${topVote.count} van ${ready.length} engines kiezen ${topVote.san}.`
          : `Consensus: ${topVote.count} of ${ready.length} engines prefer ${topVote.san}.`
      );
    }
  }

  // 2. Cross-MultiPV rank & exact internal cp gap
  if (bestMoveDiffers) {
    const m1InE2Idx = e2.lines.findIndex((ln) => ln.uciMoves[0] === move1);
    const m2InE1Idx = e1.lines.findIndex((ln) => ln.uciMoves[0] === move2);
    if (m1InE2Idx >= 1) {
      const internalGap = (Math.abs(lineScoreCp(e2.lines[0]) - lineScoreCp(e2.lines[m1InE2Idx])) / 100).toFixed(2);
      bullets.push(
        isNl
          ? `${e2.name} zet ${san1} zelf op #${m1InE2Idx + 1} (${internalGap} achter ${san2}).`
          : `${e2.name} also ranks ${san1} #${m1InE2Idx + 1} (${internalGap} behind ${san2}).`
      );
    } else if (m2InE1Idx >= 1) {
      const internalGap = (Math.abs(lineScoreCp(e1.lines[0]) - lineScoreCp(e1.lines[m2InE1Idx])) / 100).toFixed(2);
      bullets.push(
        isNl
          ? `${e1.name} zet ${san2} zelf op #${m2InE1Idx + 1} (${internalGap} achter ${san1}).`
          : `${e1.name} also ranks ${san2} #${m2InE1Idx + 1} (${internalGap} behind ${san1}).`
      );
    } else if (e2.lines.length >= 2) {
      bullets.push(
        isNl
          ? `${san1} valt buiten de top-${e2.lines.length} van ${e2.name} (echt horizon- of structuurverschil).`
          : `${san1} is absent from ${e2.name}'s top-${e2.lines.length} lines (true horizon or structural split).`
      );
    }
  }

  // 3. Concrete board-verified 4–6 ply PV simulation
  if (fen) {
    const p1 = simulatePvProfile(fen, l1.uciMoves, lang, 6);
    const p2 = simulatePvProfile(fen, l2.uciMoves, lang, 6);
    if (p1 && p2) {
      if (!bestMoveDiffers) {
        const minLen = Math.min(l1.uciMoves.length, l2.uciMoves.length);
        for (let k = 1; k < minLen; k++) {
          if (l1.uciMoves[k] !== l2.uciMoves[k]) {
            const div1 = p1.sanMoves[k] ?? uciPvToSan(fen, l1.uciMoves.slice(0, k + 1)).sanMoves[k] ?? l1.uciMoves[k];
            const div2 = p2.sanMoves[k] ?? uciPvToSan(fen, l2.uciMoves.slice(0, k + 1)).sanMoves[k] ?? l2.uciMoves[k];
            bullets.push(
              isNl
                ? `Splitsing op halve zet ${k + 1}: ${e1.name} ziet ${div1}, ${e2.name} vervolgt met ${div2}.`
                : `PV splits at ply ${k + 1}: ${e1.name} plays ${div1}, ${e2.name} continues ${div2}.`
            );
            break;
          }
        }
      }

      const m1 = p1.motifs.find((m) => m.id !== 'quietMove');
      const m2 = p2.motifs.find((m) => m.id !== 'quietMove');
      if (m1 && m1.id !== m2?.id) {
        const lbl = formatDutchMotifNoun(m1.id, lang);
        const sqText = m1.targetSquares.slice(0, 2).join('/');
        const linePrev = p1.sanMoves.slice(0, 3).join(' ');
        bullets.push(
          isNl
            ? `${e1.name} rekent ${lbl}${sqText ? ` (${sqText})` : ''} uit via ${linePrev}.`
            : `${e1.name} spots a ${lbl}${sqText ? ` (${sqText})` : ''} via ${linePrev}.`
        );
      } else if (m2 && m2.id !== m1?.id) {
        const lbl = formatDutchMotifNoun(m2.id, lang);
        const sqText = m2.targetSquares.slice(0, 2).join('/');
        const linePrev = p2.sanMoves.slice(0, 3).join(' ');
        bullets.push(
          isNl
            ? `${e2.name} rekent ${lbl}${sqText ? ` (${sqText})` : ''} uit via ${linePrev}.`
            : `${e2.name} spots a ${lbl}${sqText ? ` (${sqText})` : ''} via ${linePrev}.`
        );
      }

      // Compare material at a matched even ply so a 5-ply PV isn't contrasted with a 6-ply recapture
      const sharedMaxPly = Math.min(p1.fenByPly.length - 1, p2.fenByPly.length - 1);
      const matchedPly = sharedMaxPly >= 2 ? sharedMaxPly - (sharedMaxPly % 2) : sharedMaxPly;
      const mc: 'white' | 'black' = getPositionFromFen(fen)?.turn === 'black' ? 'black' : 'white';
      const matStart = boardMaterialForColor(fen, mc);
      const p1MatDelta =
        matchedPly >= 2
          ? boardMaterialForColor(p1.fenByPly[matchedPly], mc) - matStart
          : p1.materialDelta;
      const p2MatDelta =
        matchedPly >= 2
          ? boardMaterialForColor(p2.fenByPly[matchedPly], mc) - matStart
          : p2.materialDelta;

      if (Math.abs(p1MatDelta - p2MatDelta) >= 1) {
        const sacrificeSide = p1MatDelta < p2MatDelta ? e1 : e2;
        const solidSide = p1MatDelta < p2MatDelta ? e2 : e1;
        const matWord = describeMaterialShift(p1MatDelta - p2MatDelta, isNl);
        bullets.push(
          isNl
            ? `Materiaalbalans: ${sacrificeSide.name} gaat scherper (verschil ${matWord}) terwijl ${solidSide.name} materiaal vasthoudt.`
            : `Material contrast: ${sacrificeSide.name} accepts a sharper ${matWord} imbalance while ${solidSide.name} keeps it concrete.`
        );
      } else if (p1.tradedQueens !== p2.tradedQueens) {
        const tradeEng = p1.tradedQueens ? e1 : e2;
        const keepEng = p1.tradedQueens ? e2 : e1;
        bullets.push(
          isNl
            ? `Stellingstype: ${tradeEng.name} stuurt aan op dameruil/eindspel, ${keepEng.name} houdt de dames en aanval op het bord.`
            : `Character split: ${tradeEng.name} liquidates queens toward an endgame; ${keepEng.name} keeps queens and tension.`
        );
      } else if (p1.newPassedPawns.length > 0 && p2.newPassedPawns.length === 0) {
        bullets.push(
          isNl
            ? `Structuur: ${e1.name} creëert een vrijpion op ${p1.newPassedPawns[0]}.`
            : `Structure: ${e1.name} creates a passed pawn on ${p1.newPassedPawns[0]}.`
        );
      } else if (p2.newPassedPawns.length > 0 && p1.newPassedPawns.length === 0) {
        bullets.push(
          isNl
            ? `Structuur: ${e2.name} creëert een vrijpion op ${p2.newPassedPawns[0]}.`
            : `Structure: ${e2.name} creates a passed pawn on ${p2.newPassedPawns[0]}.`
        );
      } else if (p1.lostBishopPair !== p2.lostBishopPair) {
        const keepBp = p1.lostBishopPair ? e2 : e1;
        bullets.push(
          isNl
            ? `Structuur: ${keepBp.name} behoudt het loperpaar in deze variant.`
            : `Structure: ${keepBp.name} preserves the bishop pair in its main line.`
        );
      } else if (p1.hadCheck !== p2.hadCheck && bullets.length < 3) {
        const forceEng = p1.hadCheck ? e1 : e2;
        bullets.push(
          isNl
            ? `${forceEng.name} zoekt forcerende schaakzetten, de ander blijft rustiger.`
            : `${forceEng.name} pursues forcing checks while the other plays quietly.`
        );
      }
    }
  }

  // 4. Fallback / complementary meta heuristics (Obj vs Human WDL, Lc0 vs classical, depth)
  const e1Lower = e1.name.toLowerCase();
  const e2Lower = e2.name.toLowerCase();
  const involvesLc0 = e1Lower.includes('leela') || e1Lower.includes('lc0') || e2Lower.includes('leela') || e2Lower.includes('lc0');
  const depthDiff = Math.abs(l1.depth - l2.depth);
  const studioReport = e1.studioReport ?? e2.studioReport;

  if (studioReport && bullets.length < 3) {
    const winGap = Math.round(Math.abs(studioReport.human_wdl[0] - studioReport.obj_wdl[0]) / 10);
    const drawGap = Math.round(Math.abs(studioReport.human_wdl[1] - studioReport.obj_wdl[1]) / 10);
    const lossGap = Math.round(Math.abs(studioReport.human_wdl[2] - studioReport.obj_wdl[2]) / 10);
    const maxGap = Math.max(winGap, drawGap, lossGap);
    if (maxGap >= 8) {
      bullets.push(
        isNl
          ? `Praktische kloof: ${maxGap}% verschil tussen objectieve en menselijke WDL-kansen.`
          : `Practical gap: ${maxGap}% divergence between objective and human WDL chances.`
      );
    }
  }
  if (depthDiff >= 6 && bullets.length < 3) {
    bullets.push(
      isNl
        ? `Diepteverschil: d${l1.depth} (${e1.name}) vs. d${l2.depth} (${e2.name}).`
        : `Depth gap: d${l1.depth} (${e1.name}) vs. d${l2.depth} (${e2.name}).`
    );
  }

  const trimmedBullets = bullets.slice(0, 3);
  let reasoning: string;
  if (trimmedBullets.length > 0) {
    reasoning = trimmedBullets[0];
  } else if (bestMoveDiffers && evalDeltaCp < 40) {
    reasoning = isNl
      ? `Beide zetten (${san1} en ${san2}) worden nagenoeg gelijk gewaardeerd (verschil ${deltaStr}): het zijn gelijkwaardige alternatieven met een ander stellingstype.`
      : `Both moves (${san1} and ${san2}) are rated almost equally (${deltaStr} gap): they represent comparable plans with different pawn/piece dynamics.`;
  } else if (involvesLc0) {
    reasoning = isNl
      ? `Klassieke reken-engine vs. neuraal netwerk (Lc0): het verschil van ${deltaStr} duidt op een spanning tussen directe tactische varianten (${san1}) en langetermijn-compensatie of koningsveiligheid (${san2}).`
      : `Classical search vs. neural network (Lc0): the ${deltaStr} gap points to tension between concrete tactical lines (${san1}) and long-term positional compensation (${san2}).`;
  } else if (studioReport && studioReport.sharpness >= 55) {
    reasoning = isNl
      ? `In deze scherpe stelling (Sharpness ${studioReport.sharpness}/100) ziet één engine waarschijnlijk een diepe tactische rechtvaardiging of weerlegging op een andere rekendiepte.`
      : `In this sharp position (Sharpness ${studioReport.sharpness}/100), one engine likely spots a deep tactical justification or refutation at a different search horizon.`;
  } else {
    reasoning = isNl
      ? `Het waarderingsverschil van ${deltaStr} wijst op een strategisch keerpunt: laat beide engines iets dieper rekenen of start Horizon Minimax om de doorslaggevende variant te vinden.`
      : `The ${deltaStr} evaluation gap marks a critical turning point: let both engines search deeper or run Horizon Minimax to resolve the key line.`;
  }

  return {
    hasDisagreement: true,
    severity,
    bestMoveDiffers,
    evalDeltaCp,
    summary,
    reasoning,
    ...(trimmedBullets.length > 0 ? { bullets: trimmedBullets } : {}),
  };
}
