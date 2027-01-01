import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { SPARRING_PERSONA_PRESETS } from '../../components/sparring/SparringPersonaSection';
import {
  SHAMATA_SPARRING_FOCUS_OPTIONS,
  SHAMATA_STYLE_OPTIONS,
} from '../shamataProfiles';
import { buildShamataMoveStory } from '../shamataStory';
import { buildEngineMatchPdfHtml } from '../pdfStudioDossiers';
import type { ShamataStudioReport } from '../../types/chess';
import {
  buildBroadcastAnalysisReport,
  DEFAULT_BROADCAST_ANALYSIS_CONFIG,
} from '../broadcastAnalysis';
import { getMainlineNodes, importPgnToTree, setNodeComment } from '../gameTree';
import {
  buildMatchDiagnosticsPayload,
  formatCedMarkdownTable,
  ONLINE_RATING_LISTS,
  parseOpeningSuite,
} from '../cedPublishKit';
import type { EngineMatchState } from '../engineMatch';
import {
  buildSplitIntentSummary,
  formatClockPressureClause,
  pickDeterministicOpener,
  summarizeTensionArc,
} from '../gmNarrativeHelpers';

function makeSampleMatchState(): EngineMatchState {
  return {
    matchId: 'match_test',
    status: 'finished',
    pauseAfterCurrentGame: false,
    config: {
      contenderA: { engineId: 'a', name: 'Shamata 1.1.0', eloLimit: null, contenderKey: 'A:a' },
      contenderB: { engineId: 'b', name: 'Opponent X', eloLimit: 2400, contenderKey: 'B:b' },
      totalGames: 4,
      swapColors: true,
      timeMode: 'clock',
      movetimeMs: 1000,
      clockInitialSec: 900,
      clockIncrementSec: 0,
      clockMovesInFirstStage: 40,
      clockRepeating: true,
      openingMode: 'suite',
      suiteFens: ['rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'],
      bookDepthPlies: 8,
      equalizeHardware: true,
      sharedThreads: 4,
      sharedHashMb: 256,
      ponder: false,
      clearHashPerGame: true,
      adjudicateDraw: true,
      adjudicateResign: true,
      sprt: { enabled: true, elo0: 0, elo1: 10, alpha: 0.05, beta: 0.05, minGames: 4 },
    },
    currentGameNumber: 4,
    currentWhiteContender: 'B',
    pairedOpeningFen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    pairedOpeningMovesUci: [],
    pairedOpeningMovesSan: [],
    games: [
      {
        gameNumber: 1,
        pairId: 0,
        pairSlot: 0,
        whiteContender: 'A',
        whiteName: 'Shamata 1.1.0',
        blackName: 'Opponent X',
        result: '1-0',
        winnerContender: 'A',
        terminationReason: 'checkmate',
        openingSummary: 'B20 Sicilian',
        plies: 54,
        durationMs: 4200,
        pgn: '[Result "1-0"] 1. e4 c5 1-0',
      },
      {
        gameNumber: 2,
        pairId: 0,
        pairSlot: 1,
        whiteContender: 'B',
        whiteName: 'Opponent X',
        blackName: 'Shamata 1.1.0',
        result: '1/2-1/2',
        winnerContender: 'draw',
        terminationReason: 'draw',
        openingSummary: 'B20 Sicilian',
        plies: 72,
        durationMs: 5100,
        pgn: '[Result "1/2-1/2"] 1. e4 c5 1/2-1/2',
      },
    ],
    telemetry: {
      thinkingContender: null,
      depth: 18,
      nps: 1_500_000,
      evalWhiteCp: 120,
      lastMoveSan: 'Qh5',
      whiteTimeMs: 300_000,
      blackTimeMs: 280_000,
    },
    startedAt: 1000,
  };
}

describe('cedPublishKit (v3.3.0)', () => {
  it('parses EPD/FEN suites, ignores comments/invalid lines, and deduplicates positions', () => {
    const epd = [
      '# Comment line',
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - bm c5;',
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      'not a valid fen line',
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    ].join('\n');
    const fens = parseOpeningSuite(epd);
    expect(fens).toHaveLength(2);
    expect(fens[0]).toContain('4P3');
    expect(fens[1]).toContain('4p3');
  });

  it('parses multi-game PGN snippets into valid starting FENs', () => {
    const pgn = `[Event "Test 1"]
[Result "*"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 *

[Event "Test 2"]
[Result "*"]

1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 *`;
    const fens = parseOpeningSuite(pgn);
    expect(fens).toHaveLength(2);
  });

  it('formats CED/CCRL Markdown scoreboard with LOS 1-decimal and pentanomial counts', () => {
    const md = formatCedMarkdownTable(makeSampleMatchState());
    expect(md).toContain('Shamata 1.1.0');
    expect(md).toContain('40/900');
    expect(md).toContain('Pentanomial');
    expect(md).toContain('LOS (A)');
    expect(md).toMatch(/LOS \(A\) \| \d+\.\d%/);
    expect(ONLINE_RATING_LISTS.length).toBe(5);
    for (const item of ONLINE_RATING_LISTS) {
      expect(item.url.startsWith('https://')).toBe(true);
      expect(item.url).not.toContain('cegt.net');
    }
    expect(ONLINE_RATING_LISTS.find((l) => l.id === 'cedr')?.url).toContain('rating-jcer.html');
    expect(ONLINE_RATING_LISTS.find((l) => l.id === 'ccrl-4015')?.url).toContain('rating_list_all.html');
    expect(ONLINE_RATING_LISTS.find((l) => l.id === 'ccrl-blitz')?.url).toContain('rating_list_all.html');
    expect(ONLINE_RATING_LISTS.find((l) => l.id === 'ccrl-960')?.url).toContain('404FRC/rating_list_all.html');
  });

  it('builds sanitized JSON diagnostics without local filesystem paths', () => {
    const raw = buildMatchDiagnosticsPayload(makeSampleMatchState());
    const parsed = JSON.parse(raw) as { schema: string; config: { clearHashPerGame: boolean; ponder: boolean } };
    expect(parsed.schema).toBe('shamata-match-diagnostics-v1');
    expect(parsed.config.clearHashPerGame).toBe(true);
    expect(parsed.config.ponder).toBe(false);
    expect(raw).not.toMatch(/[A-Za-z]:\\/);
  });
});

describe('gmNarrativeHelpers (v3.3.0)', () => {
  it('formats clock pressure clauses in NL and EN', () => {
    expect(formatClockPressureClause(300, true)).toBeNull();
    expect(formatClockPressureClause(20, true)).toContain('acute tijdnood');
    expect(formatClockPressureClause(45, false)).toContain('heavy clock pressure');
    expect(formatClockPressureClause(125, false)).toContain('2:05');
  });

  it('detects sustained high-tension buildup across 3+ plies', () => {
    expect(summarizeTensionArc([40, 70, 75], true)).toBeNull();
    expect(summarizeTensionArc([62, 68, 74, 80], true)).toContain('4 zetten');
    expect(summarizeTensionArc([62, 68, 74], false)).toContain('3 consecutive plies');
  });

  it('rotates openers deterministically without randomness', () => {
    const vars = ['A', 'B', 'C'] as const;
    const first = pickDeterministicOpener('ply', vars, 12);
    const second = pickDeterministicOpener('ply', vars, 12);
    expect(first).toBe(second);
    expect(vars).toContain(first);
  });

  it('builds Split-Intent summaries for aligned, narrow-escape, gamble, and practical cases', () => {
    expect(
      buildSplitIntentSummary({ engineSan: 'Kd2', humanSan: 'Kd2', engineRisk: 40, humanRisk: 40, gapCp: 220, isNl: false }).kind
    ).toBe('narrow_escape');
    expect(
      buildSplitIntentSummary({ engineSan: 'Nf3', humanSan: 'Nxe5', engineRisk: 25, humanRisk: 55, gapCp: 20, isNl: true }).kind
    ).toBe('sharp_gamble');
    expect(
      buildSplitIntentSummary({ engineSan: 'Qh5', humanSan: 'Be2', engineRisk: 65, humanRisk: 25, gapCp: 15, isNl: false }).kind
    ).toBe('cleaner_practical');
    expect(
      buildSplitIntentSummary({ engineSan: 'e4', humanSan: 'e4', engineRisk: 10, humanRisk: 10, gapCp: 10, isNl: true }).kind
    ).toBe('aligned');
  });
});

describe('broadcastAnalysis clean-game fallback summary (v3.3.0)', () => {
  it('writes summary prose on the last analyzed node in EN/NL without duplicating or losing telemetry', () => {
    const baseTree = importPgnToTree('[Event "Round-Robin"]\n[Result "*"]\n\n1. d4 Nf6 2. Nf3 d5 3. c4 e6 *');
    expect(baseTree).not.toBeNull();
    const mainline0 = getMainlineNodes(baseTree!);
    const last0 = mainline0[mainline0.length - 1];
    const treeWithTelemetry = setNodeComment(baseTree!, last0.id, '0.28/d13/1.8s');

    const evals = getMainlineNodes(treeWithTelemetry).map((n) => ({
      nodeId: n.id,
      fen: n.fen,
      scoreCp: 22,
      scoreMate: null,
      bestMoveUci: n.uci || 'd2d4',
      pvUci: [n.uci || 'd2d4'],
    }));

    const cfg = {
      ...DEFAULT_BROADCAST_ANALYSIS_CONFIG,
      addBroadcastComments: true,
      addEvalTags: true,
      preserveExistingComments: true,
    };

    const repEn = buildBroadcastAnalysisReport(treeWithTelemetry, evals, cfg, 'en');
    const lastEnComment = repEn.tree.nodes[last0.id].comment ?? '';
    expect(lastEnComment).toContain('0.28/d13/1.8s');
    expect(lastEnComment).toContain('Very solid game without major errors');

    // Re-run in EN: must not duplicate the summary sentence
    const repEnAgain = buildBroadcastAnalysisReport(repEn.tree, evals, cfg, 'en');
    const lastEnAgainComment = repEnAgain.tree.nodes[last0.id].comment ?? '';
    const occurrences = lastEnAgainComment.match(/Very solid game without major errors/g) ?? [];
    expect(occurrences).toHaveLength(1);

    // Run in NL: replaces EN summary cleanly
    const repNl = buildBroadcastAnalysisReport(repEn.tree, evals, cfg, 'nl');
    const lastNlComment = repNl.tree.nodes[last0.id].comment ?? '';
    expect(lastNlComment).toContain('0.28/d13/1.8s');
    expect(lastNlComment).toContain('Zeer solide partij zonder grote fouten');
    expect(lastNlComment).not.toContain('Very solid game without major errors');
  });
});

describe('Shamata UCI Style / SparringFocus contract & practical nuance (v3.3.0)', () => {
  it('ensures all sparring persona presets match canonical SHAMATA_STYLE_OPTIONS and SHAMATA_SPARRING_FOCUS_OPTIONS', () => {
    for (const preset of SPARRING_PERSONA_PRESETS) {
      expect(SHAMATA_STYLE_OPTIONS).toContain(preset.style);
      expect(SHAMATA_SPARRING_FOCUS_OPTIONS).toContain(preset.focus);
    }
  });

  it('matches the live uci combo options exposed by resources/engines/shamata.exe', () => {
    const exePath = path.resolve(process.cwd(), 'resources/engines/shamata.exe');
    if (!fs.existsSync(exePath)) return;
    const res = spawnSync(exePath, [], { input: 'uci\nquit\n', encoding: 'utf8', timeout: 5000 });
    const stdout = res.stdout ?? '';
    const styleMatch = stdout.match(/^option name Style type combo .*$/m);
    const focusMatch = stdout.match(/^option name SparringFocus type combo .*$/m);
    expect(styleMatch).not.toBeNull();
    expect(focusMatch).not.toBeNull();
    const parseVars = (line: string) =>
      line
        .split(' var ')
        .slice(1)
        .map((v) => v.trim());
    expect(parseVars(styleMatch![0]).sort()).toEqual([...SHAMATA_STYLE_OPTIONS].sort());
    expect(parseVars(focusMatch![0]).sort()).toEqual([...SHAMATA_SPARRING_FOCUS_OPTIONS].sort());
  });

  it('mentions a nearly equal, safer practical alternative in choiceSummary without altering human_move', () => {
    const fen = 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 3 9';
    const report: ShamataStudioReport = {
      live: false,
      depth: 12,
      seldepth: 18,
      nodes: 100000,
      nps: 2000000,
      sharpness: 30,
      sharpness_label: 'Balanced',
      obj_wdl: [550, 300, 150],
      human_wdl: [560, 290, 150],
      engine_move: 'e1c1',
      human_move: 'e1c1',
      human_mode: true,
      style: 'Practical',
      time_pressure: 0,
      headline: 'HumanGM confirms e1c1',
      candidates: [
        {
          move: 'e1c1',
          obj_cp: 141,
          practical_cp: 124,
          risk: 23,
          depth_jump: 0,
          opp_gap: 2,
          computer_move: false,
          reason: 'Castling',
        },
        {
          move: 'h2h4',
          obj_cp: 141,
          practical_cp: 153,
          risk: 2,
          depth_jump: 0,
          opp_gap: 7,
          computer_move: false,
          reason: 'Space gain',
        },
      ],
    };

    const nlStory = buildShamataMoveStory(report, fen, 'nl');
    const enStory = buildShamataMoveStory(report, fen, 'en');
    expect(report.human_move).toBe('e1c1');
    expect(nlStory.choiceSummary).toContain('Alternatief h4');
    expect(enStory.choiceSummary).toContain('Alternative h4');
  });

  it('weaves Zeitnot clock pressure into broadcast/PDF turning-point commentary and renders pure-white N×N tournament PDF crosstables', () => {
    const baseTree = importPgnToTree('[Event "Club"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 *');
    expect(baseTree).not.toBeNull();
    const ml = getMainlineNodes(baseTree!);
    const blunderNode = ml[ml.length - 1];
    const clockedTree = setNodeComment(baseTree!, blunderNode.id, '[%clk 0:00:25]');
    const evals = getMainlineNodes(clockedTree).map((n, idx) => ({
      nodeId: n.id,
      fen: n.fen,
      scoreCp: idx === ml.length - 1 ? 450 : 20,
      scoreMate: null,
      bestMoveUci: n.uci || 'e2e4',
      pvUci: [n.uci || 'e2e4'],
    }));
    const repEn = buildBroadcastAnalysisReport(clockedTree, evals, {
      ...DEFAULT_BROADCAST_ANALYSIS_CONFIG,
      addBroadcastComments: true,
      addEvalTags: true,
      preserveExistingComments: true,
    }, 'en');
    expect(repEn.tree.nodes[blunderNode.id].comment ?? '').toContain('acute time trouble');

    const repNl = buildBroadcastAnalysisReport(clockedTree, evals, {
      ...DEFAULT_BROADCAST_ANALYSIS_CONFIG,
      addBroadcastComments: true,
      addEvalTags: true,
      preserveExistingComments: true,
    }, 'nl');
    expect(repNl.tree.nodes[blunderNode.id].comment ?? '').toContain('acute tijdnood');

    const baseState = makeSampleMatchState();
    const tournamentHtml = buildEngineMatchPdfHtml(
      {
        ...baseState,
        config: {
          ...baseState.config,
          format: 'round-robin',
          tournamentContenders: [
            { engineId: 'a', name: 'Shamata', eloLimit: null, contenderKey: 'eng:a' },
            { engineId: 'b', name: 'Opponent X', eloLimit: null, contenderKey: 'eng:b' },
          ],
          gamesPerPairing: 2,
          clockInitialSec: 180,
          clockIncrementSec: 3,
          clockMovesInFirstStage: undefined,
          clockRepeating: false,
        },
        games: baseState.games.map((g) => ({
          ...g,
          pairingIndex: 0,
          engineAId: 'eng:a',
          engineBId: 'eng:b',
        })),
      },
      'en'
    );
    expect(tournamentHtml).toContain('Round-Robin Tournament (2 Engines)');
    expect(tournamentHtml).toContain('N×N Crosstable');
    expect(tournamentHtml).toContain('180s + 3s');
    expect(tournamentHtml).toContain('#FFFFFF');
    expect(tournamentHtml).not.toMatch(/#FFFDF9|#FAF6F0|#F2EAE0|#F2ECE1/i);
  });
});
