import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_FEN, getTurnFromFen } from '../core/chessRules';
import { formatBroadcastClockHms } from '../core/liveBroadcasts';
import {
  appendUciLineToTree,
  createEmptyGameTree,
  importPgnToTree,
  stepToEnd,
  updateNodeEvaluation,
} from '../core/gameTree';
import { createDefaultLichessBotConfig } from '../core/lichessBotConfig';
import {
  computeLichessBotSoundAction,
  type LichessSoundTrackerState,
} from '../core/lichessBotSound';
import { playChessSound } from '../core/soundEffects';
import {
  formatTodayPgnDate,
  sanitizePgnFilenamePart,
  type TransitionStudioModeFn,
} from '../core/storageKeys';
import type {
  GameTree,
  LanguageId,
  LichessBotConfig,
  LichessBotSnapshot,
  LichessCompletedGameRecord,
  LichessLiveGameState,
  WorkspacePresetId,
} from '../types/chess';

export interface UseLichessBotControllerDeps {
  lang: LanguageId;
  langRef: React.MutableRefObject<LanguageId>;
  activePreset: WorkspacePresetId;
  soundEnabled: boolean;
  setTree: React.Dispatch<React.SetStateAction<GameTree>>;
  setFlipped: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAnalyzing: React.Dispatch<React.SetStateAction<boolean>>;
  applyWorkspacePreset: (preset: WorkspacePresetId) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  transitionStudioModeRef: React.MutableRefObject<TransitionStudioModeFn>;
  onExternalControlChange?: (paused: boolean) => void;
}

export interface UseLichessBotControllerResult {
  lichessBotSnapshot: LichessBotSnapshot;
  selectedLichessLiveGameId: string | null;
  liveBotClocks: {
    white?: string;
    black?: string;
    activeTurn?: 'w' | 'b';
    whiteMs?: number;
    blackMs?: number;
  } | null;
  isBotExternalControlActive: boolean;
  handleSelectLichessLiveGame: (game: LichessLiveGameState) => void;
  handleOpenLichessCompletedInAnalysis: (game: LichessCompletedGameRecord) => void;
  handleExportLichessCompletedPgn: (game: LichessCompletedGameRecord) => Promise<void>;
  handleLichessSaveToken: (token: string) => Promise<{ ok: boolean; error?: string }>;
  handleLichessClearToken: () => Promise<void>;
  handleLichessRefreshAccount: () => Promise<void>;
  handleLichessUpgradeAccount: () => Promise<{ ok: boolean; error?: string }>;
  handleLichessUpdateConfig: (patch: Partial<LichessBotConfig>) => Promise<void>;
  handleLichessConnect: () => Promise<{ ok: boolean; error?: string }>;
  handleLichessDisconnect: () => Promise<void>;
  handleLichessTogglePauseChallenges: (paused: boolean) => Promise<void>;
  handleLichessRespondChallenge: (challengeId: string, accept: boolean) => Promise<void>;
  handleLichessCreateChallenge: (payload: {
    username: string;
    rated: boolean;
    clockLimitSec: number;
    clockIncrementSec: number;
    color: 'random' | 'white' | 'black';
  }) => Promise<{ ok: boolean; error?: string }>;
  handleLichessChallengeAi: (payload: {
    level: number;
    clockLimitSec: number;
    clockIncrementSec: number;
    color: 'random' | 'white' | 'black';
  }) => Promise<{ ok: boolean; error?: string }>;
  handleLichessAbortOrResign: (gameId: string) => Promise<void>;
  handleLichessSendChat: (gameId: string, text: string) => Promise<void>;
  handleLichessClearLogs: () => Promise<void>;
}

/**
 * Computes interpolated live clocks for a Lichess Bot game.
 * Only subtracts wall-clock time once both players have moved (uciMoves.length >= 2)
 * and the game is still active ('started' or 'created').
 */
export function computeInterpolatedBotClocks(
  game: Pick<LichessLiveGameState, 'currentFen' | 'uciMoves' | 'wtimeMs' | 'btimeMs' | 'status' | 'clockUpdatedAt'>,
  nowMs: number,
  fallbackAnchorMs?: number
): {
  wtimeMs: number;
  btimeMs: number;
  activeTurn: 'w' | 'b';
} {
  const activeTurn = getTurnFromFen(game.currentFen);
  const isRunning =
    (game.status === 'started' || game.status === 'created') && game.uciMoves.length >= 2;
  const anchorMs = game.clockUpdatedAt ?? fallbackAnchorMs ?? nowMs;
  const elapsedMs = isRunning ? Math.max(0, nowMs - anchorMs) : 0;
  return {
    wtimeMs: activeTurn === 'w' ? Math.max(0, game.wtimeMs - elapsedMs) : Math.max(0, game.wtimeMs),
    btimeMs: activeTurn === 'b' ? Math.max(0, game.btimeMs - elapsedMs) : Math.max(0, game.btimeMs),
    activeTurn,
  };
}

export function useLichessBotController(
  deps: UseLichessBotControllerDeps
): UseLichessBotControllerResult {
  const {
    lang,
    langRef,
    activePreset,
    soundEnabled,
    setTree,
    setFlipped,
    setIsAnalyzing,
    applyWorkspacePreset,
    showToast,
    transitionStudioModeRef,
    onExternalControlChange,
  } = deps;

  const [lichessBotSnapshot, setLichessBotSnapshot] = useState<LichessBotSnapshot>(() => ({
    hasSavedToken: false,
    encryptionAvailable: true,
    connectionStatus: 'disconnected',
    pauseNewChallenges: false,
    lastError: null,
    account: null,
    config: createDefaultLichessBotConfig(),
    activeGames: [],
    pendingChallenges: [],
    recentGames: [],
    logs: [],
  }));
  const [selectedLichessLiveGameId, setSelectedLichessLiveGameId] = useState<string | null>(null);
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());
  const localClockAnchorRef = useRef<{ sig: string; ts: number } | null>(null);
  const lastSyncedLichessMovesKeyRef = useRef<string>('');
  const lichessSoundTrackerRef = useRef<LichessSoundTrackerState | null>(null);

  const isBotExternalControlActive = lichessBotSnapshot.activeGames.length > 0;

  // Lightweight 1-second clock tick only while in Live & Bot with an active game
  useEffect(() => {
    if (activePreset !== 'live' || lichessBotSnapshot.activeGames.length === 0) return;
    setClockNowMs(Date.now());
    const timer = window.setInterval(() => setClockNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activePreset, lichessBotSnapshot.activeGames.length]);

  const liveBotClocks = useMemo(() => {
    if (activePreset !== 'live' || lichessBotSnapshot.activeGames.length === 0) return null;
    const g =
      lichessBotSnapshot.activeGames.find((item) => item.gameId === selectedLichessLiveGameId) ??
      lichessBotSnapshot.activeGames[0];
    if (!g) return null;
    const sig = `${g.gameId}:${g.uciMoves.length}:${g.wtimeMs}:${g.btimeMs}`;
    if (!localClockAnchorRef.current || localClockAnchorRef.current.sig !== sig) {
      localClockAnchorRef.current = { sig, ts: g.clockUpdatedAt ?? Date.now() };
    }
    const interp = computeInterpolatedBotClocks(g, clockNowMs, localClockAnchorRef.current.ts);
    return {
      white: formatBroadcastClockHms(interp.wtimeMs),
      black: formatBroadcastClockHms(interp.btimeMs),
      activeTurn: interp.activeTurn,
      whiteMs: interp.wtimeMs,
      blackMs: interp.btimeMs,
    };
  }, [activePreset, lichessBotSnapshot.activeGames, selectedLichessLiveGameId, clockNowMs]);
  const onExternalControlChangeRef = useRef(onExternalControlChange);
  onExternalControlChangeRef.current = onExternalControlChange;

  // Enforce hard PAUSED_EXTERNAL_CONTROL isolation whenever a Lichess Bot game is active
  useEffect(() => {
    onExternalControlChangeRef.current?.(isBotExternalControlActive);
    return () => {
      if (isBotExternalControlActive) {
        onExternalControlChangeRef.current?.(false);
      }
    };
  }, [isBotExternalControlActive]);

  // Subscribe to Lichess Bot snapshot IPC
  useEffect(() => {
    if (!window.shamata) return;

    window.shamata
      .lichessBotGetSnapshot?.()
      .then((snap) => {
        if (snap) setLichessBotSnapshot(snap);
      })
      .catch(() => {});

    const unsubLichess = window.shamata.onLichessBotUpdate
      ? window.shamata.onLichessBotUpdate((snap) => {
          setLichessBotSnapshot(snap);
        })
      : () => {};

    return () => {
      unsubLichess();
    };
  }, []);

  // Auto-follow selected live Lichess Bot game on the main board when inside Lichess Bot Studio
  useEffect(() => {
    const soundAction = computeLichessBotSoundAction({
      activePreset,
      activeGames: lichessBotSnapshot.activeGames,
      recentGames: lichessBotSnapshot.recentGames,
      selectedLiveGameId: selectedLichessLiveGameId,
      prev: lichessSoundTrackerRef.current,
    });
    lichessSoundTrackerRef.current = soundAction.nextState;
    if (soundAction.sound) {
      playChessSound(soundAction.sound, soundEnabled);
    }

    if (activePreset !== 'live' || lichessBotSnapshot.activeGames.length === 0) {
      return;
    }
    const targetGame =
      lichessBotSnapshot.activeGames.find((g) => g.gameId === selectedLichessLiveGameId) ??
      lichessBotSnapshot.activeGames[0];
    if (!targetGame) return;
    if (selectedLichessLiveGameId !== targetGame.gameId) {
      setSelectedLichessLiveGameId(targetGame.gameId);
    }
    const syncKey = `${targetGame.gameId}:${targetGame.uciMoves.join(' ')}`;
    if (lastSyncedLichessMovesKeyRef.current === syncKey) {
      if (targetGame.lastEvalWhiteCp !== null) {
        const botEvalCp = targetGame.lastEvalWhiteCp;
        setTree((prev) => {
          const node = prev.nodes[prev.currentNodeId];
          if (!node || node.fen !== targetGame.currentFen || node.evalCp === botEvalCp) {
            return prev;
          }
          return updateNodeEvaluation(prev, node.id, botEvalCp, null);
        });
      }
      return;
    }
    lastSyncedLichessMovesKeyRef.current = syncKey;

    const myName =
      lichessBotSnapshot.account?.username ||
      lichessBotSnapshot.config.engineName ||
      'ShamataBot';
    const startFen =
      !targetGame.initialFen || targetGame.initialFen === 'startpos'
        ? INITIAL_FEN
        : targetGame.initialFen;
    let liveTree = createEmptyGameTree(startFen, {
      Event: `Lichess ${targetGame.rated ? 'Rated' : 'Casual'} ${targetGame.speed}`,
      Site: `https://lichess.org/${targetGame.gameId}`,
      Date: formatTodayPgnDate(),
      White: targetGame.botColor === 'w' ? myName : targetGame.opponentName,
      Black: targetGame.botColor === 'b' ? myName : targetGame.opponentName,
      ...(targetGame.opponentRating
        ? targetGame.botColor === 'w'
          ? { BlackElo: String(targetGame.opponentRating) }
          : { WhiteElo: String(targetGame.opponentRating) }
        : {}),
    });
    if (targetGame.uciMoves.length > 0) {
      liveTree = appendUciLineToTree(liveTree, liveTree.rootId, targetGame.uciMoves);
      liveTree = stepToEnd(liveTree);
    }
    if (targetGame.lastEvalWhiteCp !== null) {
      liveTree = updateNodeEvaluation(
        liveTree,
        liveTree.currentNodeId,
        targetGame.lastEvalWhiteCp,
        null
      );
    }
    setFlipped(targetGame.botColor === 'b');
    setTree(liveTree);
  }, [
    activePreset,
    lichessBotSnapshot.activeGames,
    lichessBotSnapshot.recentGames,
    lichessBotSnapshot.account?.username,
    lichessBotSnapshot.config.engineName,
    selectedLichessLiveGameId,
    soundEnabled,
    setFlipped,
    setTree,
  ]);

  const handleSelectLichessLiveGame = useCallback((game: LichessLiveGameState) => {
    setSelectedLichessLiveGameId(game.gameId);
    lastSyncedLichessMovesKeyRef.current = '';
  }, []);

  const handleOpenLichessCompletedInAnalysis = useCallback(
    (game: LichessCompletedGameRecord) => {
      transitionStudioModeRef.current('analysis', () => {
        const imported = importPgnToTree(game.pgn);
        if (imported) {
          setFlipped(game.botColor === 'b');
          setTree(stepToEnd(imported));
          setIsAnalyzing(true);
          applyWorkspacePreset('analysis');
          showToast(
            lang === 'nl'
              ? `Lichess Bot-partij tegen @${game.opponentName} geopend in Analyse.`
              : `Opened Lichess Bot game vs @${game.opponentName} in Analysis.`,
            'success'
          );
        }
      });
    },
    [transitionStudioModeRef, applyWorkspacePreset, lang, showToast, setFlipped, setTree, setIsAnalyzing]
  );

  const handleExportLichessCompletedPgn = useCallback(
    async (game: LichessCompletedGameRecord) => {
      if (!window.shamata) return;
      const oppSlug = sanitizePgnFilenamePart(game.opponentName, 'opponent');
      const res = await window.shamata.savePgnFile({
        defaultName: `lichess-bot-vs-${oppSlug}-${game.gameId}.pgn`,
        content: game.pgn,
      });
      if (res.saved) {
        showToast(
          lang === 'nl' ? 'Bot-partij opgeslagen als .PGN.' : 'Bot game saved as .PGN.',
          'success'
        );
      } else if (!res.canceled && res.error) {
        showToast(res.error, 'error');
      }
    },
    [lang, showToast]
  );

  const handleLichessSaveToken = useCallback(
    async (token: string) => {
      if (!window.shamata?.lichessBotSaveToken) {
        return {
          ok: false,
          error:
            langRef.current === 'nl'
              ? 'Electron IPC niet beschikbaar.'
              : 'Electron IPC unavailable.',
        };
      }
      const res = await window.shamata.lichessBotSaveToken(token);
      const snap = await window.shamata.lichessBotGetSnapshot();
      if (snap) setLichessBotSnapshot(snap);
      return { ok: res.ok, error: res.error };
    },
    [langRef]
  );

  const handleLichessClearToken = useCallback(async () => {
    const snap = await window.shamata?.lichessBotClearToken();
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  const handleLichessRefreshAccount = useCallback(async () => {
    await window.shamata?.lichessBotVerifyAccount();
    const snap = await window.shamata?.lichessBotGetSnapshot();
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  const handleLichessUpgradeAccount = useCallback(async () => {
    if (!window.shamata?.lichessBotUpgradeAccount) {
      return {
        ok: false,
        error:
          langRef.current === 'nl'
            ? 'Electron IPC niet beschikbaar.'
            : 'Electron IPC unavailable.',
      };
    }
    const res = await window.shamata.lichessBotUpgradeAccount();
    const snap = await window.shamata.lichessBotGetSnapshot();
    if (snap) setLichessBotSnapshot(snap);
    return { ok: res.ok, error: res.error };
  }, [langRef]);

  const handleLichessUpdateConfig = useCallback(async (patch: Partial<LichessBotConfig>) => {
    const snap = await window.shamata?.lichessBotUpdateConfig(patch);
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  const handleLichessConnect = useCallback(async () => {
    if (!window.shamata?.lichessBotConnect) {
      return {
        ok: false,
        error:
          langRef.current === 'nl'
            ? 'Electron IPC niet beschikbaar.'
            : 'Electron IPC unavailable.',
      };
    }
    return window.shamata.lichessBotConnect();
  }, [langRef]);

  const handleLichessDisconnect = useCallback(async () => {
    const snap = await window.shamata?.lichessBotDisconnect();
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  const handleLichessTogglePauseChallenges = useCallback(async (paused: boolean) => {
    const snap = await window.shamata?.lichessBotSetPauseChallenges(paused);
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  const handleLichessRespondChallenge = useCallback(
    async (challengeId: string, accept: boolean) => {
      await window.shamata?.lichessBotRespondChallenge({ challengeId, accept });
    },
    []
  );

  const handleLichessCreateChallenge = useCallback(
    async (payload: {
      username: string;
      rated: boolean;
      clockLimitSec: number;
      clockIncrementSec: number;
      color: 'random' | 'white' | 'black';
    }) => {
      if (!window.shamata?.lichessBotCreateChallenge) {
        return {
          ok: false,
          error:
            langRef.current === 'nl'
              ? 'Electron IPC niet beschikbaar.'
              : 'Electron IPC unavailable.',
        };
      }
      return window.shamata.lichessBotCreateChallenge(payload);
    },
    [langRef]
  );

  const handleLichessChallengeAi = useCallback(
    async (payload: {
      level: number;
      clockLimitSec: number;
      clockIncrementSec: number;
      color: 'random' | 'white' | 'black';
    }) => {
      if (!window.shamata?.lichessBotChallengeAi) {
        return {
          ok: false,
          error:
            langRef.current === 'nl'
              ? 'Electron IPC niet beschikbaar.'
              : 'Electron IPC unavailable.',
        };
      }
      return window.shamata.lichessBotChallengeAi(payload);
    },
    [langRef]
  );

  const handleLichessAbortOrResign = useCallback(async (gameId: string) => {
    await window.shamata?.lichessBotAbortOrResign(gameId);
  }, []);

  const handleLichessSendChat = useCallback(async (gameId: string, text: string) => {
    await window.shamata?.lichessBotSendChat({ gameId, text });
  }, []);

  const handleLichessClearLogs = useCallback(async () => {
    const snap = await window.shamata?.lichessBotClearLogs();
    if (snap) setLichessBotSnapshot(snap);
  }, []);

  return {
    lichessBotSnapshot,
    selectedLichessLiveGameId,
    liveBotClocks,
    isBotExternalControlActive,
    handleSelectLichessLiveGame,
    handleOpenLichessCompletedInAnalysis,
    handleExportLichessCompletedPgn,
    handleLichessSaveToken,
    handleLichessClearToken,
    handleLichessRefreshAccount,
    handleLichessUpgradeAccount,
    handleLichessUpdateConfig,
    handleLichessConnect,
    handleLichessDisconnect,
    handleLichessTogglePauseChallenges,
    handleLichessRespondChallenge,
    handleLichessCreateChallenge,
    handleLichessChallengeAi,
    handleLichessAbortOrResign,
    handleLichessSendChat,
    handleLichessClearLogs,
  };
}
