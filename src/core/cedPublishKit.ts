import { getPositionFromFen } from './chessRules';
import {
  computeMatchStats,
  computeSprtStatus,
  computeTournamentCrosstable,
  formatContenderDisplayLabel,
  type EngineMatchState,
  type TournamentGameRecord,
} from './engineMatch';
import { getMainlineNodes, importPgnToTree } from './gameTree';
import { formatTimeControlPgnHeader } from './timeControl';

export interface OnlineRatingListLink {
  id: string;
  label: string;
  category: string;
  url: string;
}

export const ONLINE_RATING_LISTS: readonly OnlineRatingListLink[] = [
  {
    id: 'ccrl-4015',
    label: 'CCRL 40/15',
    category: '40/15 CPU',
    url: 'https://computerchess.org.uk/4040/rating_list_all.html',
  },
  {
    id: 'ccrl-blitz',
    label: 'CCRL Blitz',
    category: '2+1 Blitz',
    url: 'https://computerchess.org.uk/404/rating_list_all.html',
  },
  {
    id: 'cedr',
    label: 'CEDR (Diary)',
    category: 'CEDR',
    url: 'https://chessengines.blogspot.com/p/rating-jcer.html',
  },
  {
    id: 'ccrl-960',
    label: 'CCRL Chess960',
    category: 'Chess960',
    url: 'https://computerchess.org.uk/404FRC/rating_list_all.html',
  },
  {
    id: 'mcerl',
    label: 'MCERL',
    category: 'MCERL',
    url: 'https://www.chessengeria.eu/mcerl',
  },
];

/**
 * Parses an EPD/FEN opening suite or multi-game PGN text into deduplicated, validated FEN positions.
 * For PGN snippets, walks up to 16 plies to extract balanced opening starting positions.
 */
export function parseOpeningSuite(text: string): string[] {
  const raw = (text || '').trim();
  if (!raw) return [];

  const seen = new Set<string>();
  const results: string[] = [];

  const addFen = (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) return;
    // Strip EPD operations (everything after the 4th or 6th field if opcode present)
    const parts = trimmed.split(/\s+/);
    if (parts.length < 4) return;
    let fen = parts.slice(0, 4).join(' ');
    if (parts.length >= 6 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5])) {
      fen = parts.slice(0, 6).join(' ');
    } else {
      fen = `${fen} 0 1`;
    }
    if (!getPositionFromFen(fen)) return;
    const key = parts.slice(0, 4).join(' ');
    if (seen.has(key)) return;
    seen.add(key);
    results.push(fen);
  };

  const looksLikePgn =
    /^\s*\[[A-Za-z]+\s+"/.test(raw) || /^\s*1\.\s*[A-Za-z]/.test(raw);

  if (looksLikePgn) {
    const blocks = raw
      .split(/\n(?=\s*\[Event\s+")/i)
      .map((b) => b.trim())
      .filter(Boolean);
    for (const block of blocks) {
      const tree = importPgnToTree(block);
      if (!tree) continue;
      const mainline = getMainlineNodes(tree);
      if (mainline.length === 0) continue;
      const targetIdx = Math.min(mainline.length - 1, 16);
      const node = mainline[targetIdx];
      if (node?.fen) addFen(node.fen);
    }
    if (results.length > 0) return results;
  }

  for (const line of raw.split(/\r?\n/)) {
    const cleaned = line.trim();
    if (!cleaned || cleaned.startsWith('#') || cleaned.startsWith(';') || cleaned.startsWith('//')) {
      continue;
    }
    addFen(cleaned);
  }

  return results;
}

function formatMatchTimeControlLabel(state: EngineMatchState): string {
  const cfg = state.config;
  return cfg.timeMode === 'clock'
    ? formatTimeControlPgnHeader({
        label: '',
        initialSec: cfg.clockInitialSec,
        incrementSec: cfg.clockIncrementSec,
        movesInFirstStage: cfg.clockMovesInFirstStage,
        secondStageBonusSec: cfg.clockSecondStageBonusSec,
        repeating: cfg.clockRepeating,
      }) ?? `${cfg.clockInitialSec}+${cfg.clockIncrementSec}`
    : `movetime ${cfg.movetimeMs}ms`;
}

function formatOpeningLabel(state: EngineMatchState): string {
  const cfg = state.config;
  if (cfg.openingMode === 'book') {
    return `book${cfg.bookName ? ` (${cfg.bookName}, ${cfg.bookDepthPlies}p)` : ` (${cfg.bookDepthPlies}p)`}`;
  }
  if (cfg.openingMode === 'suite') {
    return `suite (${cfg.suiteFens?.length ?? 0} pos)`;
  }
  return cfg.openingMode;
}

/**
 * Formats a CED-style multi-engine tournament standings & N×N crosstable as Markdown.
 */
export function formatCedTournamentMarkdown(state: EngineMatchState): string {
  const cfg = state.config;
  const contenders = cfg.tournamentContenders ?? [];
  const tournamentGames: TournamentGameRecord[] = state.games
    .filter((g) => Boolean(g.engineAId && g.engineBId))
    .map((g) => ({
      ...g,
      engineAId: g.engineAId!,
      engineBId: g.engineBId!,
    }));
  const { standings, cells } = computeTournamentCrosstable(contenders, tournamentGames);
  const formatTitle =
    cfg.format === 'gauntlet' ? 'Shamata Gauntlet Tournament' : 'Shamata Round-Robin Tournament';
  const tcHeader = formatMatchTimeControlLabel(state);

  const lines: string[] = [];
  lines.push(`### ${formatTitle}`);
  lines.push('');
  lines.push('| Setting | Value |');
  lines.push('| :--- | :--- |');
  lines.push(`| Format | ${cfg.format ?? 'round-robin'} (${contenders.length} engines) |`);
  lines.push(`| Games | ${state.games.length} / ${cfg.totalGames} (${state.status}) |`);
  lines.push(`| Time Control | \`${tcHeader}\` |`);
  lines.push(
    `| Hardware | ${cfg.equalizeHardware ? `${cfg.sharedThreads}T / ${cfg.sharedHashMb} MB Hash` : 'Per-engine default'} |`
  );
  lines.push(
    `| Integrity | Paired swap: ${cfg.swapColors ? 'on' : 'off'} · Clear Hash: ${
      cfg.clearHashPerGame !== false ? 'on' : 'off'
    } · Ponder: ${cfg.ponder ? 'on' : 'off'} |`
  );
  lines.push(`| Opening | ${formatOpeningLabel(state)} |`);
  lines.push('');

  const headerCols = [
    '#',
    'Engine',
    'Pts',
    '%',
    'W-D-L',
    'ΔElo',
    ...standings.map((_, idx) => String(idx + 1)),
  ];
  const sepCols = [
    ':---',
    ':---',
    '---:',
    '---:',
    ':---:',
    '---:',
    ...standings.map(() => ':---:'),
  ];
  lines.push(`| ${headerCols.join(' | ')} |`);
  lines.push(`| ${sepCols.join(' | ')} |`);

  standings.forEach((row, idx) => {
    const rowKey = row.contenderKey ?? row.engineId;
    const eloStr = row.games > 0 ? (row.elo >= 0 ? `+${row.elo}` : String(row.elo)) : '—';
    const crossCells = standings.map((opp, oppIdx) => {
      if (idx === oppIdx) return '×';
      const oppKey = opp.contenderKey ?? opp.engineId;
      const cell = cells[rowKey]?.[oppKey];
      if (!cell || cell.games === 0) return '·';
      return cell.symbols.length <= 6 ? cell.symbols.join('') : `${cell.points}/${cell.games}`;
    });
    const cols = [
      String(idx + 1),
      row.name.replace(/\|/g, '/'),
      `${row.points}/${row.games}`,
      `${row.scorePct.toFixed(1)}%`,
      `+${row.wins}=${row.draws}-${row.losses}`,
      eloStr,
      ...crossCells,
    ];
    lines.push(`| ${cols.join(' | ')} |`);
  });

  return lines.join('\n');
}

/**
 * Formats a clean Markdown match table & metadata block suitable for
 * Chess Engines Diary (CED), CCRL, and r/ComputerChess posts.
 */
export function formatCedMarkdownTable(state: EngineMatchState): string {
  const cfg = state.config;
  if (cfg.format && cfg.format !== '1v1' && (cfg.tournamentContenders?.length ?? 0) >= 2) {
    return formatCedTournamentMarkdown(state);
  }
  const stats = computeMatchStats(state.games);
  const labelA = formatContenderDisplayLabel(cfg.contenderA);
  const labelB = formatContenderDisplayLabel(cfg.contenderB);
  const tcHeader = formatMatchTimeControlLabel(state);

  const lines: string[] = [];
  lines.push(`### Engine Match: ${labelA} vs ${labelB}`);
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| :--- | :--- |');
  lines.push(`| Games | ${stats.completedGames} / ${cfg.totalGames} (${state.status}) |`);
  lines.push(`| Score (A) | ${stats.pointsA} - ${stats.pointsB} (${stats.scorePctA.toFixed(1)}%) |`);
  lines.push(`| W / D / L (A) | +${stats.winsA} =${stats.draws} -${stats.winsB} |`);
  if (stats.eloDiffA !== null) {
    const eloStr = `${stats.eloDiffA >= 0 ? `+${stats.eloDiffA}` : stats.eloDiffA}${
      stats.eloErrorMargin !== null ? ` ± ${stats.eloErrorMargin}` : ''
    }`;
    lines.push(`| ΔElo (95%) | ${eloStr} |`);
  }
  if (stats.losPctA !== null) {
    lines.push(`| LOS (A) | ${stats.losPctA.toFixed(1)}% |`);
  }
  lines.push(`| Time Control | \`${tcHeader}\` |`);
  lines.push(
    `| Hardware | ${cfg.equalizeHardware ? `${cfg.sharedThreads}T / ${cfg.sharedHashMb} MB Hash` : 'Per-engine default'} |`
  );
  lines.push(
    `| Integrity | Paired swap: ${cfg.swapColors ? 'on' : 'off'} · Clear Hash: ${
      cfg.clearHashPerGame !== false ? 'on' : 'off'
    } · Ponder: ${cfg.ponder ? 'on' : 'off'} |`
  );
  lines.push(`| Opening | ${formatOpeningLabel(state)} |`);

  if (cfg.sprt?.enabled) {
    const sprt = computeSprtStatus(state.games, cfg.sprt, cfg.swapColors);
    const p = sprt.pentanomialCounts;
    lines.push(
      `| SPRT [${cfg.sprt.elo0}, ${cfg.sprt.elo1}] | LLR ${sprt.llr.toFixed(2)} [${sprt.lowerBound.toFixed(2)}, ${sprt.upperBound.toFixed(2)}] · ${sprt.status} |`
    );
    lines.push(
      `| Pentanomial (${sprt.pairsCount}p) | WW ${p.ww} · WD ${p.wd} · WL/DD ${p.wlOrDd} · LD ${p.ld} · LL ${p.ll} |`
    );
  }

  return lines.join('\n');
}

/**
 * Produces a sanitized JSON diagnostics snapshot (no filesystem paths, tokens, or secrets)
 * for reproducible bug/time-forfeit reports on r/ComputerChess or GitHub Issues.
 */
export function buildMatchDiagnosticsPayload(state: EngineMatchState): string {
  const stats = computeMatchStats(state.games);
  const cfg = state.config;
  const terminations: Record<string, number> = {};
  for (const g of state.games) {
    const key = g.terminationReason || 'unknown';
    terminations[key] = (terminations[key] ?? 0) + 1;
  }

  const isTournament =
    Boolean(cfg.format && cfg.format !== '1v1') && (cfg.tournamentContenders?.length ?? 0) >= 2;
  const tournamentGames: TournamentGameRecord[] = isTournament
    ? state.games
        .filter((g) => Boolean(g.engineAId && g.engineBId))
        .map((g) => ({
          ...g,
          engineAId: g.engineAId!,
          engineBId: g.engineBId!,
        }))
    : [];
  const standings = isTournament
    ? computeTournamentCrosstable(cfg.tournamentContenders ?? [], tournamentGames).standings
    : null;

  const payload = {
    schema: 'shamata-match-diagnostics-v1',
    generatedAt: new Date().toISOString(),
    status: state.status,
    config: {
      format: cfg.format ?? '1v1',
      contendersCount: isTournament ? (cfg.tournamentContenders?.length ?? 0) : 2,
      pairingsCount: state.tournamentPairings?.length ?? 1,
      contenderA: {
        name: cfg.contenderA.name,
        eloLimit: cfg.contenderA.eloLimit,
        stylePreset: cfg.contenderA.stylePreset ?? null,
      },
      contenderB: {
        name: cfg.contenderB.name,
        eloLimit: cfg.contenderB.eloLimit,
        stylePreset: cfg.contenderB.stylePreset ?? null,
      },
      totalGames: cfg.totalGames,
      gamesPerPairing: cfg.gamesPerPairing ?? cfg.totalGames,
      swapColors: cfg.swapColors,
      timeMode: cfg.timeMode,
      movetimeMs: cfg.movetimeMs,
      clockInitialSec: cfg.clockInitialSec,
      clockIncrementSec: cfg.clockIncrementSec,
      clockMovesInFirstStage: cfg.clockMovesInFirstStage ?? null,
      clockSecondStageBonusSec: cfg.clockSecondStageBonusSec ?? null,
      clockRepeating: cfg.clockRepeating ?? false,
      openingMode: cfg.openingMode,
      bookName: cfg.bookName ?? null,
      bookDepthPlies: cfg.bookDepthPlies,
      suiteSize: cfg.suiteFens?.length ?? 0,
      equalizeHardware: cfg.equalizeHardware,
      sharedThreads: cfg.sharedThreads,
      sharedHashMb: cfg.sharedHashMb,
      ponder: Boolean(cfg.ponder),
      clearHashPerGame: cfg.clearHashPerGame !== false,
      adjudicateDraw: cfg.adjudicateDraw,
      adjudicateResign: cfg.adjudicateResign,
      sprt: cfg.sprt ?? null,
    },
    stats,
    standings,
    sprt: !isTournament && cfg.sprt?.enabled ? computeSprtStatus(state.games, cfg.sprt, cfg.swapColors) : null,
    terminations,
    recentGames: state.games.slice(-5).map((g) => ({
      gameNumber: g.gameNumber,
      pairId: g.pairId ?? null,
      pairSlot: g.pairSlot ?? null,
      whiteName: g.whiteName,
      blackName: g.blackName,
      result: g.result,
      plies: g.plies,
      durationMs: g.durationMs,
      terminationReason: g.terminationReason,
      openingSummary: g.openingSummary,
    })),
  };

  return JSON.stringify(payload, null, 2);
}
