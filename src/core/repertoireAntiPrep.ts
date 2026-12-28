import type { GameTree, LanguageId, RepertoireChapter, RepertoireNoveltyScanResponse } from '../types/chess';
import { importPgnToTree } from './gameTree';

export interface RepertoireAntiPrepSummary {
  healthScore: number; // 0..100
  status: 'strong' | 'mixed' | 'exposed';
  predictableNodeIds: string[];
  totalCheckedNodes: number;
  pressureDeviationCount: number;
  coachingNote: string;
}

export function isHighAntiPrepRiskDeviation(dev: {
  games: number;
  maxElo: number;
  ply?: number;
}): boolean {
  if (dev.games >= 3) return true;
  if (dev.maxElo >= 2200 && dev.games >= 1) return true;
  return false;
}

export function analyzeRepertoireAntiPrep(
  chapter: RepertoireChapter,
  parsedTreeOrScan?: GameTree | RepertoireNoveltyScanResponse | null,
  scanResultMaybe?: RepertoireNoveltyScanResponse | null,
  lang: LanguageId = 'en'
): RepertoireAntiPrepSummary {
  const isNl = lang === 'nl';
  let parsedTree: GameTree | null = null;
  let scanResult: RepertoireNoveltyScanResponse | null = null;
  if (parsedTreeOrScan && 'nodes' in parsedTreeOrScan) {
    parsedTree = parsedTreeOrScan;
    scanResult = scanResultMaybe ?? null;
  } else {
    parsedTree = chapter.pgn ? importPgnToTree(chapter.pgn) : null;
    scanResult = (parsedTreeOrScan as RepertoireNoveltyScanResponse | null | undefined) ?? scanResultMaybe ?? null;
  }
  const nodes = parsedTree?.nodes ?? {};
  const predictableNodeIds: string[] = [];
  let totalCheckedNodes = 0;

  const isChapterWhite = chapter.side === 'w';
  for (const node of Object.values(nodes)) {
    if (!node || node.ply <= 0 || node.ply > 16) continue;
    const isOpponentMoveNext = isChapterWhite ? node.ply % 2 === 1 : node.ply % 2 === 0;
    if (!isOpponentMoveNext) continue;
    totalCheckedNodes += 1;
    // A repertoire line where only 1 reply is prepared early is easy to target with prep
    if (node.children.length === 1) {
      predictableNodeIds.push(node.id);
    }
  }

  const deviations = scanResult?.uncoveredDeviations ?? [];
  const pressureDeviationCount = deviations.filter((d) =>
    isHighAntiPrepRiskDeviation({ games: d.games, maxElo: d.maxElo })
  ).length;

  const narrowRatio = totalCheckedNodes > 0 ? predictableNodeIds.length / totalCheckedNodes : 0;
  const rawScore = 100 - Math.round(narrowRatio * 35) - Math.min(45, pressureDeviationCount * 10);
  const healthScore = Math.max(0, Math.min(100, rawScore));

  const status: RepertoireAntiPrepSummary['status'] =
    healthScore >= 78 ? 'strong' : healthScore >= 52 ? 'mixed' : 'exposed';

  const coachingNote = isNl
    ? status === 'strong'
      ? 'Gezond en goed gedekt repertoire met lage voorbereidingskwetsbaarheid.'
      : status === 'mixed'
        ? 'Enkele smalle lijnen of ongedekte afwijkingen — voeg bijkomende zijvarianten toe.'
        : 'Hoog anti-prep risico: dek eerst de meest gespeelde afwijkingen met hoge Elo.'
    : status === 'strong'
      ? 'Healthy, resilient repertoire with low opponent-prep exposure.'
      : status === 'mixed'
        ? 'A few narrow stems or uncovered replies — add a secondary sideline.'
        : 'High anti-prep exposure: plug the highest-frequency / high-Elo deviations first.';

  return {
    healthScore,
    status,
    predictableNodeIds,
    totalCheckedNodes,
    pressureDeviationCount,
    coachingNote,
  };
}
