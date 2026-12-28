import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShamataStoryPanel } from '../../components/ShamataStoryPanel';
import {
  computeInterpolatedBroadcastClock,
  formatBroadcastClockHms,
  type BroadcastClockAnchor,
} from '../liveBroadcasts';
import {
  buildShamataMoveStory,
  resolveCandidateBoardBadge,
  resolveEffectiveEngineMove,
} from '../shamataStory';
import { computeInterpolatedBotClocks } from '../../hooks/useLichessBotController';
import type { EngineConfig, EngineLiveState, PvLine, ShamataStudioReport } from '../../types/chess';

const ROOT_SRC = path.resolve(__dirname, '..', '..');

describe('v3.0.1 Hotfix Regressions', () => {
  describe('Fix #1: Board arrow badge sync with Shamata Studio / Story', () => {
    // Screenshot 1 position: Pershina – Song after 31... Nxf4 (White to move)
    const fenAfterNxf4 = '2r2bk1/4p3/6pp/1pp1PqP1/1pN2n2/1P2QN2/2P4P/3R1K2 w - - 0 32';

    const report: ShamataStudioReport = {
      live: true,
      depth: 14,
      sharpness: 25,
      sharpness_label: 'Controlled',
      sharpness_tier: 'calm',
      obj_wdl: [9, 82, 909],
      human_wdl: [25, 70, 905],
      engine_move: 'h2h4',
      human_move: 'e5e6',
      candidates: [
        {
          move: 'e5e6',
          obj_cp: -590,
          practical_cp: -540,
          risk: 15,
          depth_jump: 0,
          opp_gap: 20,
          computer_move: false,
          reason: 'Solid positional',
        },
        {
          move: 'h2h4',
          obj_cp: -568,
          practical_cp: -580,
          risk: 38,
          depth_jump: 10,
          opp_gap: 30,
          computer_move: false,
          reason: 'Sharp complications',
        },
        {
          move: 'c4b6',
          obj_cp: -652,
          practical_cp: -640,
          risk: 42,
          depth_jump: 5,
          opp_gap: 85,
          computer_move: false,
          reason: 'Only-move defense',
        },
      ],
    };

    const livePvLines: PvLine[] = [
      {
        multipv: 1,
        depth: 16,
        scoreCp: -652,
        scoreMate: null,
        nodes: 100000,
        nps: 200000,
        timeMs: 500,
        uciMoves: ['c4b6', 'c8c7'],
        sanMoves: ['Nb6', 'Rc7'],
      },
      {
        multipv: 2,
        depth: 16,
        scoreCp: -568,
        scoreMate: null,
        nodes: 90000,
        nps: 200000,
        timeMs: 500,
        uciMoves: ['h2h4', 'h6g5'],
        sanMoves: ['h4', 'hxg5'],
      },
    ];

    it('synchronizes Position Story and Why These Moves Matter badges with live MultiPV arrows (1, 2, H)', () => {
      expect(resolveEffectiveEngineMove(report, livePvLines)).toBe('c4b6');
      expect(resolveEffectiveEngineMove(report, [{ ...livePvLines[0], depth: 10 }])).toBe('h2h4');

      const story = buildShamataMoveStory(report, fenAfterNxf4, 'en', livePvLines, livePvLines);
      expect(story.choiceSummary).toContain('Nb6');
      expect(story.choiceSummary).toContain('e6');
      expect(story.candidateStories.map((c) => [c.moveUci, c.boardBadge, c.badgeKind])).toEqual([
        ['c4b6', '1', 'engine'],
        ['h2h4', '2', 'engine'],
        ['e5e6', 'H', 'human'],
      ]);

      const cfg: EngineConfig = {
        id: 'shamata-1',
        name: 'Shamata NNUE 1.0.0',
        path: 'shamata.exe',
        color: '#C99A5B',
        enabled: true,
        threads: 1,
        hash: 64,
        multiPv: 3,
      };
      const st: EngineLiveState = {
        engineId: 'shamata-1',
        name: 'Shamata NNUE 1.0.0',
        color: '#C99A5B',
        status: 'analyzing',
        fen: fenAfterNxf4,
        depth: 16,
        nodes: 100000,
        nps: 200000,
        lines: livePvLines,
        infoStrings: [],
        studioReport: report,
      };
      const html = renderToStaticMarkup(
        React.createElement(ShamataStoryPanel, {
          lang: 'en',
          fen: fenAfterNxf4,
          engineConfigs: [cfg],
          engineStates: [st],
        })
      );
      expect(html).toContain('data-testid="story-candidate-badge-0"');
      expect(html).toContain('data-badge-kind="engine"');
      expect(html).toContain('data-badge-kind="human"');
      expect(html).toContain('>1<');
      expect(html).toContain('>2<');
      expect(html).toContain('>H<');
    });

    it('renders combined 1·H badge when MultiPV #1 equals human_move and preserves candidate order without live lines', () => {
      const overlap = resolveCandidateBoardBadge({
        moveUci: 'c4b6',
        effectiveEngineMove: 'c4b6',
        humanMove: 'c4b6',
        numberedLines: livePvLines,
      });
      expect(overlap).toEqual({
        boardBadge: '1·H',
        badgeKind: 'both',
        multiPvRank: 1,
        isHumanMove: true,
      });

      const unbadged = resolveCandidateBoardBadge({
        moveUci: 'a2a3',
        effectiveEngineMove: 'c4b6',
        humanMove: 'e5e6',
        numberedLines: livePvLines,
      });
      expect(unbadged.boardBadge).toBe('•');
      expect(unbadged.badgeKind).toBe('unbadged');

      const staticStory = buildShamataMoveStory(report, fenAfterNxf4, 'en');
      expect(staticStory.candidateStories.map((c) => c.moveUci)).toEqual([
        'e5e6',
        'h2h4',
        'c4b6',
      ]);
    });

    it('keeps live MultiPV #1 visible even if omitted from SHAMATA_JSON candidates[]', () => {
      const trimmedReport: ShamataStudioReport = {
        ...report,
        candidates: report.candidates.slice(0, 2),
      };
      const story = buildShamataMoveStory(trimmedReport, fenAfterNxf4, 'en', livePvLines, livePvLines);
      expect(story.candidateStories[0].moveUci).toBe('c4b6');
      expect(story.candidateStories[0].boardBadge).toBe('1');
    });
  });

  describe('Fix #2: ChessBoardPanel slidePhase remount/resize safety', () => {
    it('initializes prevLastMoveKeyRef from mount props, decouples resize deps, and clears slidePhase with watchdog', () => {
      const boardSrc = fs.readFileSync(
        path.join(ROOT_SRC, 'components', 'ChessBoardPanel.tsx'),
        'utf8'
      );
      const hookSrc = fs.readFileSync(
        path.join(ROOT_SRC, 'components', 'board', 'useBoardLayoutAndChrome.ts'),
        'utf8'
      );
      expect(boardSrc).toContain('useIncomingMoveSlide(');
      expect(hookSrc).toContain('makeLastMoveSlideKey(lastMove, fen)');
      expect(hookSrc).toContain(
        'useRef<string>(makeLastMoveSlideKey(lastMove, fen))'
      );
      expect(hookSrc).toContain('slideLayoutContextRef');
      expect(hookSrc).toContain('}, [squarePx, flipped, focusActive, broadcastPresentationActive]);');
      expect(hookSrc).toContain('}, [fen, lastMove?.from, lastMove?.to]);');
      expect(hookSrc).toContain('window.setTimeout(() => {');
      expect(hookSrc).toContain('window.clearTimeout(watchdog);');
    });
  });

  describe('Fix #3: Live 1-second clock interpolation & shadow-sync history guard', () => {
    const baseAnchor: BroadcastClockAnchor = {
      signature: '62|0:00:27|0:12:46|w|1',
      whiteBaseMs: 27_000,
      blackBaseMs: 12 * 60_000 + 46_000,
      activeTurn: 'w',
      ongoing: true,
      plyCount: 62,
      receivedAtMs: 1_000_000,
    };

    it('ticks only the side to move on ongoing games with ply >= 1 and clamps at 0:00:00', () => {
      expect(formatBroadcastClockHms(27_000)).toBe('0:00:27');

      const after5s = computeInterpolatedBroadcastClock(baseAnchor, 1_005_000, true);
      expect(after5s.white).toBe('0:00:22');
      expect(after5s.black).toBe('0:12:46');
      expect(after5s.activeTurn).toBe('w');

      const clamped = computeInterpolatedBroadcastClock(baseAnchor, 1_090_000, true);
      expect(clamped.white).toBe('0:00:00');
      expect(clamped.black).toBe('0:12:46');

      const paused = computeInterpolatedBroadcastClock(baseAnchor, 1_005_000, false);
      expect(paused.white).toBe('0:00:27');
      expect(paused.black).toBe('0:12:46');

      const finished = computeInterpolatedBroadcastClock(
        { ...baseAnchor, ongoing: false },
        1_005_000,
        true
      );
      expect(finished.white).toBe('0:00:27');

      const ply0 = computeInterpolatedBroadcastClock(
        { ...baseAnchor, plyCount: 0 },
        1_005_000,
        true
      );
      expect(ply0.white).toBe('0:00:27');
    });

    it('ticks Lichess Bot clocks only when status is active and uciMoves.length >= 2', () => {
      const fenBlackToMove = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
      const active = computeInterpolatedBotClocks(
        {
          currentFen: fenBlackToMove,
          uciMoves: ['e2e4', 'e7e5', 'g1f3'],
          wtimeMs: 180_000,
          btimeMs: 175_000,
          status: 'started',
          clockUpdatedAt: 500_000,
        },
        504_000
      );
      expect(active.activeTurn).toBe('b');
      expect(active.wtimeMs).toBe(180_000);
      expect(active.btimeMs).toBe(171_000);

      const waitingFirstMoves = computeInterpolatedBotClocks(
        {
          currentFen: fenBlackToMove,
          uciMoves: ['e2e4'],
          wtimeMs: 180_000,
          btimeMs: 180_000,
          status: 'started',
          clockUpdatedAt: 500_000,
        },
        504_000
      );
      expect(waitingFirstMoves.btimeMs).toBe(180_000);
    });

    it('gates live ticking broadcast clocks behind !s.liveShadowSync in StudioDockPanels.tsx', () => {
      const dockSrc = fs.readFileSync(
        path.join(ROOT_SRC, 'components', 'StudioDockPanels.tsx'),
        'utf8'
      );
      expect(dockSrc).toContain('if (s.liveClocks && !s.liveShadowSync) return s.liveClocks;');
    });
  });
});
