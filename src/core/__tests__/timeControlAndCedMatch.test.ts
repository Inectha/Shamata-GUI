import { describe, expect, it } from 'vitest';
import {
  classifyTimeControl,
  findTimeControlPreset,
  formatClockMs,
  formatTimeControlPgnHeader,
  getStageBonusMs,
  MATCH_CLOCK_GROUPS,
  SPARRING_TIME_CONTROL_GROUPS,
} from '../timeControl';
import {
  checkMatchAdjudication,
  computeSprtStatus,
  computeTournamentCrosstable,
  computeTournamentStandings,
  type EngineMatchContender,
  type EngineMatchGameRecord,
  type EngineMatchState,
  type TournamentGameRecord,
} from '../engineMatch';
import { formatCedTournamentMarkdown } from '../cedPublishKit';
import { computeEngineMovetimeMs } from '../../hooks/sparring/sparringHelpers';

describe('timeControl', () => {
  it('formats hours-aware clocks cleanly', () => {
    expect(formatClockMs(0)).toBe('0:00');
    expect(formatClockMs(1)).toBe('0:01');
    expect(formatClockMs(59_000)).toBe('0:59');
    expect(formatClockMs(3_599_000)).toBe('59:59');
    expect(formatClockMs(3_600_000)).toBe('1:00:00');
    expect(formatClockMs(5_400_000)).toBe('1:30:00');
    expect(formatClockMs(7_265_000)).toBe('2:01:05');
  });

  it('classifies FIDE/Lichess time controls accurately (15+10 is Rapid)', () => {
    expect(classifyTimeControl(60, 0)).toBe('bullet');
    expect(classifyTimeControl(60, 1)).toBe('bullet');
    expect(classifyTimeControl(180, 2)).toBe('blitz');
    expect(classifyTimeControl(300, 3)).toBe('blitz');
    expect(classifyTimeControl(600, 5)).toBe('rapid');
    expect(classifyTimeControl(900, 10)).toBe('rapid');
    expect(classifyTimeControl(1800, 20)).toBe('classical');
    expect(classifyTimeControl(5400, 30)).toBe('classical');
  });

  it('formats PGN TimeControl headers for Fischer, FIDE multi-stage, and CCRL cyclic', () => {
    expect(formatTimeControlPgnHeader(null)).toBeNull();
    expect(formatTimeControlPgnHeader({ label: '10+5', initialSec: 600, incrementSec: 5 })).toBe('600+5');
    expect(
      formatTimeControlPgnHeader({
        label: '40/90+30+30s',
        initialSec: 5400,
        incrementSec: 30,
        movesInFirstStage: 40,
        secondStageBonusSec: 1800,
      })
    ).toBe('40/5400:1800+30');
    expect(
      formatTimeControlPgnHeader({
        label: '40/15',
        initialSec: 900,
        incrementSec: 0,
        movesInFirstStage: 40,
        repeating: true,
      })
    ).toBe('40/900');
  });

  it('computes multi-stage and repeating CCRL stage bonuses accurately', () => {
    const fide = findTimeControlPreset(SPARRING_TIME_CONTROL_GROUPS, '40/90+30+30')?.value;
    expect(getStageBonusMs(fide, 39)).toBe(0);
    expect(getStageBonusMs(fide, 40)).toBe(1800 * 1000);
    expect(getStageBonusMs(fide, 80)).toBe(0);

    const ccrl = findTimeControlPreset(MATCH_CLOCK_GROUPS, '40/15')?.value;
    expect(getStageBonusMs(ccrl, 39)).toBe(0);
    expect(getStageBonusMs(ccrl, 40)).toBe(900 * 1000);
    expect(getStageBonusMs(ccrl, 80)).toBe(900 * 1000);
  });

  it('exposes complete CEDR/CCRL match presets and Rapid-labeled 15+10', () => {
    const rapid = SPARRING_TIME_CONTROL_GROUPS.find((g) => g.id === 'rapid');
    expect(rapid?.options.some((o) => o.id === '15+10')).toBe(true);
    const blitz = SPARRING_TIME_CONTROL_GROUPS.find((g) => g.id === 'blitz');
    expect(blitz?.options.some((o) => o.id === '3+3')).toBe(true);

    const cedrStd = findTimeControlPreset(MATCH_CLOCK_GROUPS, '3+3')?.value;
    expect(cedrStd).toBeDefined();
    expect(formatTimeControlPgnHeader(cedrStd)).toBe('180+3');
    const cedrFast = findTimeControlPreset(MATCH_CLOCK_GROUPS, '3+1')?.value;
    expect(cedrFast).toBeDefined();
    expect(formatTimeControlPgnHeader(cedrFast)).toBe('180+1');

    expect(findTimeControlPreset(MATCH_CLOCK_GROUPS, '40/4')).toBeDefined();
    expect(findTimeControlPreset(MATCH_CLOCK_GROUPS, '40/15')).toBeDefined();
    expect(findTimeControlPreset(MATCH_CLOCK_GROUPS, '40/40')).toBeDefined();
    expect(findTimeControlPreset(MATCH_CLOCK_GROUPS, '40/120')).toBeDefined();
  });

  it('scales Follow clock movetime proportionally from Blitz to Classical', () => {
    expect(computeEngineMovetimeMs('clock', null)).toBe(1500);
    expect(computeEngineMovetimeMs('clock', 60_000)).toBeLessThanOrEqual(4500);
    expect(computeEngineMovetimeMs('clock', 600_000)).toBe(8000);
    expect(computeEngineMovetimeMs('clock', 5_400_000)).toBe(15000);
  });
});

describe('CED/CCRL engineMatch upgrades', () => {
  it('supports custom draw and resign adjudication thresholds with EN reason codes', () => {
    const drawRes = checkMatchAdjudication([5, -4, 3, 0, -2, 1], 80, {
      adjudicateDraw: true,
      adjudicateResign: true,
      draw: { enabled: true, minPly: 60, moveCount: 4, maxCp: 8 },
    });
    expect(drawRes.adjudicated).toBe(true);
    expect(drawRes.result).toBe('1/2-1/2');
    expect(drawRes.reasonCode).toBe('adjudication_draw');

    const winRes = checkMatchAdjudication([520, 540, 560], 30, {
      adjudicateDraw: false,
      adjudicateResign: true,
      resign: { enabled: true, minPly: 20, moveCount: 3, minCp: 500 },
    });
    expect(winRes.adjudicated).toBe(true);
    expect(winRes.result).toBe('1-0');
    expect(winRes.reasonCode).toBe('adjudication_win_white');
  });

  it('keeps mirror/variant contenders distinct via contenderKey in standings', () => {
    const contenders: EngineMatchContender[] = [
      { engineId: 'shamata', name: 'Shamata (Full)', eloLimit: null, contenderKey: 'A:full' },
      { engineId: 'shamata', name: 'Shamata (2000)', eloLimit: 2000, contenderKey: 'B:2000' },
    ];
    const games: TournamentGameRecord[] = [
      {
        gameNumber: 1,
        engineAId: 'A:full',
        engineBId: 'B:2000',
        whiteContender: 'A',
        whiteName: 'Shamata (Full)',
        blackName: 'Shamata (2000)',
        result: '1-0',
        winnerContender: 'A',
        terminationReason: 'checkmate',
        openingSummary: 'e4 e5',
        plies: 60,
        durationMs: 1000,
        pgn: '',
      },
    ];
    const standings = computeTournamentStandings(contenders, games);
    expect(standings[0].games).toBe(1);
    expect(standings[0].points).toBe(1);
    expect(standings[1].games).toBe(1);
    expect(standings[1].points).toBe(0);
  });

  it('pairs pentanomial SPRT by pairId even when games finish out of order', () => {
    const games: EngineMatchGameRecord[] = [
      { gameNumber: 1, pairId: 'p1', pairSlot: 0, whiteContender: 'A', whiteName: 'A', blackName: 'B', result: '1-0', winnerContender: 'A', terminationReason: '', openingSummary: '', plies: 40, durationMs: 100, pgn: '' },
      { gameNumber: 2, pairId: 'p2', pairSlot: 0, whiteContender: 'A', whiteName: 'A', blackName: 'B', result: '1/2-1/2', winnerContender: 'draw', terminationReason: '', openingSummary: '', plies: 40, durationMs: 100, pgn: '' },
      { gameNumber: 3, pairId: 'p1', pairSlot: 1, whiteContender: 'B', whiteName: 'B', blackName: 'A', result: '0-1', winnerContender: 'A', terminationReason: '', openingSummary: '', plies: 40, durationMs: 100, pgn: '' },
      { gameNumber: 4, pairId: 'p2', pairSlot: 1, whiteContender: 'B', whiteName: 'B', blackName: 'A', result: '1/2-1/2', winnerContender: 'draw', terminationReason: '', openingSummary: '', plies: 40, durationMs: 100, pgn: '' },
    ];
    const res = computeSprtStatus(games, { enabled: true, elo0: 0, elo1: 10, alpha: 0.05, beta: 0.05, minGames: 20 }, true);
    expect(res.pairsCount).toBe(2);
    expect(res.pentanomialCounts.ww).toBe(1);
    expect(res.pentanomialCounts.wlOrDd).toBe(1);
  });

  it('builds symmetric N×N crosstable and CED Markdown for Gauntlet & Round-Robin', () => {
    const contenders: EngineMatchContender[] = [
      { engineId: 'shamata', name: 'Shamata', eloLimit: null, contenderKey: 'var:shamata:full' },
      { engineId: 'shamata', name: 'Shamata', eloLimit: 2400, stylePreset: 'Defense', contenderKey: 'var:shamata:2400:Defense' },
      { engineId: 'sf', name: 'Challenger', eloLimit: null, contenderKey: 'eng:sf' },
    ];
    const games: TournamentGameRecord[] = [
      { gameNumber: 1, pairingIndex: 0, engineAId: 'var:shamata:full', engineBId: 'var:shamata:2400:Defense', whiteContender: 'A', whiteName: 'Shamata', blackName: 'Shamata · 2400 Elo · Defense', result: '1-0', winnerContender: 'A', terminationReason: 'checkmate', openingSummary: 'C65', plies: 60, durationMs: 100, pgn: '' },
      { gameNumber: 2, pairingIndex: 0, engineAId: 'var:shamata:full', engineBId: 'var:shamata:2400:Defense', whiteContender: 'B', whiteName: 'Shamata · 2400 Elo · Defense', blackName: 'Shamata', result: '1/2-1/2', winnerContender: 'draw', terminationReason: 'draw', openingSummary: 'C65', plies: 80, durationMs: 100, pgn: '' },
      { gameNumber: 3, pairingIndex: 1, engineAId: 'var:shamata:full', engineBId: 'eng:sf', whiteContender: 'A', whiteName: 'Shamata', blackName: 'Challenger', result: '0-1', winnerContender: 'B', terminationReason: 'checkmate', openingSummary: 'B90', plies: 72, durationMs: 100, pgn: '' },
    ];

    const table = computeTournamentCrosstable(contenders, games);
    expect(table.standings).toHaveLength(3);
    expect(table.cells['var:shamata:full']['var:shamata:2400:Defense'].points).toBe(1.5);
    expect(table.cells['var:shamata:2400:Defense']['var:shamata:full'].points).toBe(0.5);
    expect(table.cells['var:shamata:full']['var:shamata:2400:Defense'].symbols).toEqual(['1', '½']);
    expect(table.cells['var:shamata:2400:Defense']['var:shamata:full'].symbols).toEqual(['0', '½']);

    const mockState: EngineMatchState = {
      matchId: 't1',
      status: 'finished',
      pauseAfterCurrentGame: false,
      config: {
        format: 'round-robin',
        tournamentContenders: contenders,
        gamesPerPairing: 2,
        contenderA: contenders[0],
        contenderB: contenders[1],
        totalGames: 3,
        swapColors: true,
        timeMode: 'clock',
        movetimeMs: 1000,
        clockInitialSec: 180,
        clockIncrementSec: 3,
        openingMode: 'book',
        bookName: 'gm2001.bin',
        bookDepthPlies: 8,
        equalizeHardware: true,
        sharedThreads: 2,
        sharedHashMb: 256,
        adjudicateDraw: true,
        adjudicateResign: true,
      },
      currentGameNumber: 3,
      currentWhiteContender: 'A',
      pairedOpeningFen: '',
      pairedOpeningMovesUci: [],
      pairedOpeningMovesSan: [],
      games,
      telemetry: { thinkingContender: null, depth: 0, nps: 0, evalWhiteCp: null, lastMoveSan: '', whiteTimeMs: 0, blackTimeMs: 0 },
      startedAt: 0,
    };

    const md = formatCedTournamentMarkdown(mockState);
    expect(md).toContain('### Shamata Round-Robin Tournament');
    expect(md).toContain('`180+3`');
    expect(md).toContain('gm2001.bin');
    expect(md).toContain('| × |');
    expect(md).toContain('1½');
  });
});
