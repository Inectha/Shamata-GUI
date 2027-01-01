import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  INITIAL_FEN,
  evaluateGameEnd,
  getSoundKindForSan,
  getTurnFromFen,
  playUciOnFen,
} from '../../core/chessRules';
import { normalizedScoreToWhiteCp } from '../../core/eloRating';
import {
  buildTournamentPairings,
  checkMatchAdjudication,
  computeSprtStatus,
  exportEngineMatchPgn,
  formatContenderDisplayLabel,
  samplePairedBookOpening,
  type EngineMatchConfig,
  type EngineMatchGameRecord,
  type EngineMatchState,
  type TournamentPairing,
} from '../../core/engineMatch';

const LAST_MATCH_SNAPSHOT_KEY = 'shamata_last_engine_match_v1';

function persistMatchSnapshot(state: EngineMatchState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(LAST_MATCH_SNAPSHOT_KEY);
      return;
    }
    const cappedGames = state.games.slice(-200);
    localStorage.setItem(
      LAST_MATCH_SNAPSHOT_KEY,
      JSON.stringify({ ...state, games: cappedGames })
    );
  } catch {
    // ignore storage quota errors
  }
}
import {
  addMoveAtNode,
  appendUciLineToTree,
  createEmptyGameTree,
  exportTreeToPgn,
  getMainlineNodes,
  importPgnToTree,
  setNodeComment,
  stepToEnd,
  updateGameHeaders,
  updateNodeEvaluation,
} from '../../core/gameTree';
import { detectOpeningForFenSequence } from '../../core/openings';
import { buildEngineMatchPdfHtml } from '../../core/pdfExport';
import { playChessSound } from '../../core/soundEffects';
import {
  formatTodayPgnDate,
  sanitizePgnFilenamePart,
  type TransitionStudioModeFn,
} from '../../core/storageKeys';
import { formatTimeControlPgnHeader, getStageBonusMs } from '../../core/timeControl';
import type { EngineConfig, GameTree, LanguageId, UserPlayerProfile } from '../../types/chess';

export interface UseEngineMatchControllerDeps {
  lang: LanguageId;
  langRef: React.MutableRefObject<LanguageId>;
  engineConfigsRef: React.MutableRefObject<EngineConfig[]>;
  userProfile: UserPlayerProfile;
  soundEnabled: boolean;
  transitionStudioModeRef: React.MutableRefObject<TransitionStudioModeFn>;
  setTree: React.Dispatch<React.SetStateAction<GameTree>>;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export function useEngineMatchController(deps: UseEngineMatchControllerDeps) {
  const {
    lang,
    langRef,
    engineConfigsRef,
    userProfile,
    soundEnabled,
    transitionStudioModeRef,
    setTree,
    showToast,
  } = deps;

  const [engineMatch, setEngineMatch] = useState<EngineMatchState | null>(null);
  const engineMatchRef = useRef<EngineMatchState | null>(null);
  useEffect(() => {
    engineMatchRef.current = engineMatch;
  }, [engineMatch]);
  const engineMatchRunIdRef = useRef(0);

  const updateEngineMatchSync = useCallback(
    (updater: (prev: EngineMatchState | null) => EngineMatchState | null) => {
      const next = updater(engineMatchRef.current);
      engineMatchRef.current = next;
      setEngineMatch(next);
      return next;
    },
    []
  );

  const stopActiveEngineMatchNow = useCallback(() => {
    engineMatchRunIdRef.current += 1;
    window.shamata?.cancelPlayMove('match_a');
    window.shamata?.cancelPlayMove('match_b');
    window.shamata?.disposePlayEngine('match_a');
    window.shamata?.disposePlayEngine('match_b');
    updateEngineMatchSync((prev) =>
      prev && prev.status === 'running' ? { ...prev, status: 'stopped' } : prev
    );
  }, [updateEngineMatchSync]);

  const handleStartEngineMatch = useCallback(
    (config: EngineMatchConfig) => {
      if (!window.shamata) return;
      const format = config.format ?? '1v1';
      const isTournament =
        format !== '1v1' &&
        Array.isArray(config.tournamentContenders) &&
        config.tournamentContenders.length >= 2;
      const pairings: TournamentPairing[] = isTournament
        ? buildTournamentPairings(
            format,
            config.tournamentContenders!,
            config.gamesPerPairing ?? config.totalGames
          )
        : [
            {
              pairingIndex: 0,
              contenderA: config.contenderA,
              contenderB: config.contenderB,
              gamesCount: config.totalGames,
            },
          ];

      if (pairings.length === 0) {
        showToast(
          lang === 'nl'
            ? 'Voeg minimaal 2 engines toe voor een toernooi.'
            : 'Add at least 2 engines to start a tournament.',
          'error'
        );
        return;
      }

      for (const p of pairings) {
        const engA = engineConfigsRef.current.find((e) => e.id === p.contenderA.engineId);
        const engB = engineConfigsRef.current.find((e) => e.id === p.contenderB.engineId);
        if (!engA || !engB) {
          showToast(
            lang === 'nl'
              ? 'Selecteer geldige lokale UCI-engines voor alle deelnemers.'
              : 'Select valid local UCI engines for all contenders.',
            'error'
          );
          return;
        }
      }

      const totalScheduledGames = pairings.reduce((sum, p) => sum + p.gamesCount, 0);
      const effectiveConfig: EngineMatchConfig = {
        ...config,
        format,
        totalGames: totalScheduledGames,
      };

      transitionStudioModeRef.current('engine_match', () => {
        const runId = ++engineMatchRunIdRef.current;
        const matchId = `match_${Date.now().toString(36)}`;
        const initClockMs = Math.max(5000, Math.round(effectiveConfig.clockInitialSec * 1000));
        const incMs = Math.max(0, Math.round(effectiveConfig.clockIncrementSec * 1000));
        const firstPairing = pairings[0];

        const initialMatchState: EngineMatchState = {
          matchId,
          status: 'running',
          pauseAfterCurrentGame: false,
          config: effectiveConfig,
          currentGameNumber: 1,
          currentWhiteContender: 'A',
          tournamentPairings: pairings,
          currentPairingIndex: 0,
          activeContenderA: firstPairing.contenderA,
          activeContenderB: firstPairing.contenderB,
          pairedOpeningFen: INITIAL_FEN,
          pairedOpeningMovesUci: [],
          pairedOpeningMovesSan: [],
          games: [],
          telemetry: {
            thinkingContender: 'A',
            depth: 0,
            nps: 0,
            evalWhiteCp: null,
            lastMoveSan: '',
            whiteTimeMs: initClockMs,
            blackTimeMs: initClockMs,
          },
          startedAt: Date.now(),
        };
        engineMatchRef.current = initialMatchState;
        setEngineMatch(initialMatchState);
        persistMatchSnapshot(initialMatchState);

        void (async () => {
          const suiteList =
            effectiveConfig.openingMode === 'suite' &&
            Array.isArray(effectiveConfig.suiteFens) &&
            effectiveConfig.suiteFens.length > 0
              ? effectiveConfig.suiteRandomOrder
                ? [...effectiveConfig.suiteFens].sort(() => Math.random() - 0.5)
                : [...effectiveConfig.suiteFens]
              : [];
          const eventTitle =
            format === 'gauntlet'
              ? 'Shamata Gauntlet Tournament'
              : format === 'round-robin'
                ? 'Shamata Round-Robin Tournament'
                : 'Shamata Engine Match';

          try {
            let globalGameNum = 0;
            let stopRequested = false;

            for (let pIdx = 0; pIdx < pairings.length; pIdx++) {
              if (engineMatchRunIdRef.current !== runId || stopRequested) break;

              const pairing = pairings[pIdx];
              const engA = engineConfigsRef.current.find((e) => e.id === pairing.contenderA.engineId);
              const engB = engineConfigsRef.current.find((e) => e.id === pairing.contenderB.engineId);
              if (!engA || !engB) continue;

              if (pIdx > 0) {
                window.shamata?.disposePlayEngine('match_a');
                window.shamata?.disposePlayEngine('match_b');
              }

              let pairedOpening = {
                finalFen:
                  effectiveConfig.openingMode === 'current' && effectiveConfig.customStartFen
                    ? effectiveConfig.customStartFen
                    : INITIAL_FEN,
                uciMoves: [] as string[],
                sanMoves: [] as string[],
              };

              const engineAKey = pairing.contenderA.contenderKey ?? pairing.contenderA.engineId;
              const engineBKey = pairing.contenderB.contenderKey ?? pairing.contenderB.engineId;

              for (let gameInPairing = 1; gameInPairing <= pairing.gamesCount; gameInPairing++) {
                if (engineMatchRunIdRef.current !== runId) break;
                globalGameNum += 1;

                const whiteContender: 'A' | 'B' =
                  effectiveConfig.swapColors && gameInPairing % 2 === 0 ? 'B' : 'A';
                const whiteSpec =
                  whiteContender === 'A' ? pairing.contenderA : pairing.contenderB;
                const blackSpec =
                  whiteContender === 'A' ? pairing.contenderB : pairing.contenderA;
                const whiteLabel = formatContenderDisplayLabel(whiteSpec);
                const blackLabel = formatContenderDisplayLabel(blackSpec);
                const pairIdx = effectiveConfig.swapColors
                  ? pIdx * 1000 + Math.floor((gameInPairing - 1) / 2)
                  : globalGameNum - 1;

                if (gameInPairing === 1 || !effectiveConfig.swapColors || gameInPairing % 2 === 1) {
                  if (effectiveConfig.openingMode === 'suite' && suiteList.length > 0) {
                    const suiteSlot = effectiveConfig.swapColors
                      ? Math.floor((gameInPairing - 1) / 2)
                      : gameInPairing - 1;
                    const fenFromSuite = suiteList[(pIdx + suiteSlot) % suiteList.length];
                    pairedOpening = {
                      finalFen: fenFromSuite,
                      uciMoves: [],
                      sanMoves: [],
                    };
                  } else if (
                    effectiveConfig.openingMode === 'book' &&
                    window.shamata?.bookQueryPosition
                  ) {
                    pairedOpening = await samplePairedBookOpening(
                      INITIAL_FEN,
                      effectiveConfig.bookDepthPlies,
                      (f) => window.shamata!.bookQueryPosition(f, effectiveConfig.bookId)
                    );
                  } else if (
                    effectiveConfig.openingMode === 'current' &&
                    effectiveConfig.customStartFen
                  ) {
                    pairedOpening = {
                      finalFen: effectiveConfig.customStartFen,
                      uciMoves: [],
                      sanMoves: [],
                    };
                  } else {
                    pairedOpening = {
                      finalFen: INITIAL_FEN,
                      uciMoves: [],
                      sanMoves: [],
                    };
                  }
                }

                if (engineMatchRunIdRef.current !== runId) break;

                const baseFen =
                  effectiveConfig.openingMode === 'suite' && suiteList.length > 0
                    ? pairedOpening.finalFen
                    : effectiveConfig.openingMode === 'current' && effectiveConfig.customStartFen
                      ? effectiveConfig.customStartFen
                      : INITIAL_FEN;
                const tcSpec =
                  effectiveConfig.timeMode === 'clock'
                    ? {
                        label: '',
                        initialSec: effectiveConfig.clockInitialSec,
                        incrementSec: effectiveConfig.clockIncrementSec,
                        movesInFirstStage: effectiveConfig.clockMovesInFirstStage,
                        secondStageBonusSec: effectiveConfig.clockSecondStageBonusSec,
                        repeating: effectiveConfig.clockRepeating,
                      }
                    : null;
                const tcHeader = formatTimeControlPgnHeader(tcSpec);

                let gameTree = createEmptyGameTree(baseFen, {
                  Event: eventTitle,
                  Site: userProfile.defaultSite || 'Local Studio',
                  Date: formatTodayPgnDate(),
                  Round:
                    format === '1v1' ? String(globalGameNum) : `${pIdx + 1}.${gameInPairing}`,
                  White: whiteLabel,
                  Black: blackLabel,
                  ...(whiteSpec.eloLimit ? { WhiteElo: String(whiteSpec.eloLimit) } : {}),
                  ...(blackSpec.eloLimit ? { BlackElo: String(blackSpec.eloLimit) } : {}),
                  ...(tcHeader ? { TimeControl: tcHeader } : {}),
                  Result: '*',
                });

                if (pairedOpening.uciMoves.length > 0) {
                  gameTree = appendUciLineToTree(
                    gameTree,
                    gameTree.rootId,
                    pairedOpening.uciMoves,
                    effectiveConfig.bookName
                      ? `Polyglot Book: ${effectiveConfig.bookName}`
                      : 'Paired Polyglot Book'
                  );
                  gameTree = stepToEnd(gameTree);
                }

                setTree(gameTree);

                let whiteTimeMs = initClockMs;
                let blackTimeMs = initClockMs;
                const gameStartedAt = Date.now();
                const evalHistoryWhiteCp: Array<number | null> = [];
                let resultPgn: '1-0' | '0-1' | '1/2-1/2' = '1/2-1/2';
                let winnerContender: 'A' | 'B' | 'draw' = 'draw';
                let terminationReason = 'Draw';
                let firstMoveA = true;
                let firstMoveB = true;

                updateEngineMatchSync((prev) =>
                  prev && prev.matchId === matchId
                    ? {
                        ...prev,
                        currentGameNumber: globalGameNum,
                        currentWhiteContender: whiteContender,
                        currentPairingIndex: pIdx,
                        activeContenderA: pairing.contenderA,
                        activeContenderB: pairing.contenderB,
                        pairedOpeningFen: pairedOpening.finalFen,
                        pairedOpeningMovesUci: pairedOpening.uciMoves,
                        pairedOpeningMovesSan: pairedOpening.sanMoves,
                        telemetry: {
                          thinkingContender:
                            getTurnFromFen(pairedOpening.finalFen) === 'w'
                              ? whiteContender
                              : whiteContender === 'A'
                                ? 'B'
                                : 'A',
                          depth: 0,
                          nps: 0,
                          evalWhiteCp: null,
                          lastMoveSan:
                            pairedOpening.sanMoves[pairedOpening.sanMoves.length - 1] || '',
                          whiteTimeMs,
                          blackTimeMs,
                        },
                      }
                    : prev
                );

                for (let safetyPly = 0; safetyPly < 420; safetyPly++) {
                  if (engineMatchRunIdRef.current !== runId) break;

                  const mainline = getMainlineNodes(gameTree);
                  const latestNode = mainline[mainline.length - 1];
                  const fenHistory = mainline.map((n) => n.fen);
                  const endEval = evaluateGameEnd(fenHistory, langRef.current);
                  if (endEval.isOver && endEval.resultPgn && endEval.reason) {
                    resultPgn = endEval.resultPgn as '1-0' | '0-1' | '1/2-1/2';
                    terminationReason = endEval.reason;
                    winnerContender =
                      resultPgn === '1-0'
                        ? whiteContender
                        : resultPgn === '0-1'
                          ? whiteContender === 'A'
                            ? 'B'
                            : 'A'
                          : 'draw';
                    break;
                  }

                  const adj = checkMatchAdjudication(
                    evalHistoryWhiteCp,
                    mainline.length - 1,
                    {
                      adjudicateDraw: effectiveConfig.adjudicateDraw,
                      adjudicateResign: effectiveConfig.adjudicateResign,
                      draw: effectiveConfig.drawAdjudication,
                      resign: effectiveConfig.resignAdjudication,
                    }
                  );
                  if (adj.adjudicated && adj.result && adj.reason) {
                    resultPgn = adj.result;
                    terminationReason = adj.reason;
                    winnerContender =
                      resultPgn === '1-0'
                        ? whiteContender
                        : resultPgn === '0-1'
                          ? whiteContender === 'A'
                            ? 'B'
                            : 'A'
                          : 'draw';
                    break;
                  }

                  const turn = getTurnFromFen(latestNode.fen);
                  const activeContender: 'A' | 'B' =
                    turn === 'w' ? whiteContender : whiteContender === 'A' ? 'B' : 'A';
                  const activeSpec =
                    activeContender === 'A' ? pairing.contenderA : pairing.contenderB;
                  const activeEng = activeContender === 'A' ? engA : engB;
                  const workerSlot = activeContender === 'A' ? 'match_a' : 'match_b';
                  const isNewForWorker = activeContender === 'A' ? firstMoveA : firstMoveB;
                  if (activeContender === 'A') firstMoveA = false;
                  else firstMoveB = false;

                  updateEngineMatchSync((prev) =>
                    prev && prev.matchId === matchId
                      ? {
                          ...prev,
                          telemetry: {
                            ...prev.telemetry,
                            thinkingContender: activeContender,
                            whiteTimeMs,
                            blackTimeMs,
                          },
                        }
                      : prev
                  );

                  const customOpts: Record<string, string | number | boolean> = {
                    ...(activeEng.customOptions || {}),
                    Ponder: Boolean(effectiveConfig.ponder),
                  };
                  if (activeSpec.stylePreset) {
                    customOpts.Style = activeSpec.stylePreset;
                  }

                  const uciMoves = mainline.slice(1).map((n) => n.uci);
                  const res = await window.shamata!.playEngineMove({
                    workerSlot,
                    sessionId: `${matchId}_p${pIdx}_g${gameInPairing}_${activeContender}`,
                    engineId: activeEng.id,
                    enginePath: activeEng.path,
                    startFen: baseFen,
                    uciMoves,
                    fen: latestNode.fen,
                    movetimeMs: effectiveConfig.movetimeMs,
                    clock:
                      effectiveConfig.timeMode === 'clock'
                        ? {
                            wtimeMs: whiteTimeMs,
                            btimeMs: blackTimeMs,
                            wincMs: incMs,
                            bincMs: incMs,
                          }
                        : null,
                    threads: effectiveConfig.equalizeHardware
                      ? effectiveConfig.sharedThreads
                      : activeEng.threads,
                    hash: effectiveConfig.equalizeHardware
                      ? effectiveConfig.sharedHashMb
                      : activeEng.hash,
                    syzygyPath: activeEng.syzygyPath,
                    eloLimit: activeSpec.eloLimit,
                    customOptions: customOpts,
                    isNewGame: isNewForWorker && effectiveConfig.clearHashPerGame !== false,
                  });

                  if (engineMatchRunIdRef.current !== runId || res.canceled) break;

                  const spentMs = Math.max(10, res.elapsedMs ?? 200);
                  if (effectiveConfig.timeMode === 'clock') {
                    const completedMoveNumber = Math.max(
                      1,
                      Math.floor(Math.max(0, mainline.length) / 2)
                    );
                    const stageBonusMs = getStageBonusMs(tcSpec, completedMoveNumber);
                    if (turn === 'w') {
                      whiteTimeMs -= spentMs;
                      if (whiteTimeMs <= 0) {
                        whiteTimeMs = 0;
                        resultPgn = '0-1';
                        winnerContender = whiteContender === 'A' ? 'B' : 'A';
                        terminationReason = 'White forfeited on time (0-1)';
                        break;
                      }
                      whiteTimeMs += incMs + stageBonusMs;
                    } else {
                      blackTimeMs -= spentMs;
                      if (blackTimeMs <= 0) {
                        blackTimeMs = 0;
                        resultPgn = '1-0';
                        winnerContender = whiteContender;
                        terminationReason = 'Black forfeited on time (1-0)';
                        break;
                      }
                      blackTimeMs += incMs + stageBonusMs;
                    }
                  }

                  if (!res.bestMove) {
                    resultPgn = turn === 'w' ? '0-1' : '1-0';
                    winnerContender =
                      resultPgn === '1-0'
                        ? whiteContender
                        : whiteContender === 'A'
                          ? 'B'
                          : 'A';
                    terminationReason = res.error || 'Engine did not return a move';
                    break;
                  }

                  const played = playUciOnFen(latestNode.fen, res.bestMove);
                  if (!played) {
                    resultPgn = turn === 'w' ? '0-1' : '1-0';
                    winnerContender =
                      resultPgn === '1-0'
                        ? whiteContender
                        : whiteContender === 'A'
                          ? 'B'
                          : 'A';
                    terminationReason = `Illegal move (${res.bestMove})`;
                    break;
                  }

                  const promoRole =
                    res.bestMove.length === 5
                      ? ({ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' } as const)[
                          res.bestMove[4] as 'q' | 'r' | 'b' | 'n'
                        ]
                      : undefined;

                  const evalWhiteCp = normalizedScoreToWhiteCp(res.scoreCp, res.scoreMate);
                  evalHistoryWhiteCp.push(evalWhiteCp);

                  const added = addMoveAtNode(
                    gameTree,
                    latestNode.id,
                    played.from,
                    played.to,
                    promoRole
                  );
                  if (!added) break;
                  gameTree = added;
                  const newNodeId = gameTree.currentNodeId;
                  gameTree = updateNodeEvaluation(
                    gameTree,
                    newNodeId,
                    res.scoreCp,
                    res.scoreMate
                  );
                  const evalComment = [
                    evalWhiteCp !== null ? `${(evalWhiteCp / 100).toFixed(2)}` : null,
                    res.depth ? `d${res.depth}` : null,
                    `${(spentMs / 1000).toFixed(1)}s`,
                  ]
                    .filter(Boolean)
                    .join('/');
                  gameTree = setNodeComment(gameTree, newNodeId, evalComment);

                  playChessSound(getSoundKindForSan(played.san), soundEnabled);
                  setTree(gameTree);

                  updateEngineMatchSync((prev) =>
                    prev && prev.matchId === matchId
                      ? {
                          ...prev,
                          telemetry: {
                            thinkingContender: activeContender === 'A' ? 'B' : 'A',
                            depth: res.depth ?? 0,
                            nps: res.nps ?? 0,
                            evalWhiteCp,
                            lastMoveSan: played.san,
                            whiteTimeMs,
                            blackTimeMs,
                          },
                        }
                      : prev
                  );
                }

                if (engineMatchRunIdRef.current !== runId) break;

                gameTree = updateGameHeaders(gameTree, { Result: resultPgn });
                setTree(gameTree);
                playChessSound('gameEnd', soundEnabled);

                const finalMainline = getMainlineNodes(gameTree);
                const detOp = detectOpeningForFenSequence(finalMainline.map((n) => n.fen));
                if (detOp) {
                  gameTree = updateGameHeaders(gameTree, {
                    ECO: detOp.eco,
                    Opening: detOp.name,
                  });
                  setTree(gameTree);
                }

                const gameRecord: EngineMatchGameRecord = {
                  gameNumber: globalGameNum,
                  ...(effectiveConfig.swapColors
                    ? {
                        pairId: pairIdx,
                        pairSlot: ((gameInPairing - 1) % 2) as 0 | 1,
                      }
                    : {}),
                  pairingIndex: pIdx,
                  engineAId: engineAKey,
                  engineBId: engineBKey,
                  whiteContender,
                  whiteName: whiteLabel,
                  blackName: blackLabel,
                  result: resultPgn,
                  winnerContender,
                  terminationReason,
                  openingSummary: detOp
                    ? `${detOp.eco} ${detOp.name}`
                    : effectiveConfig.openingMode,
                  plies: Math.max(0, finalMainline.length - 1),
                  durationMs: Date.now() - gameStartedAt,
                  pgn: exportTreeToPgn(gameTree),
                };

                const nextMatchState = updateEngineMatchSync((prev) => {
                  if (!prev || prev.matchId !== matchId) return prev;
                  return {
                    ...prev,
                    games: [...prev.games, gameRecord],
                  };
                });
                persistMatchSnapshot(nextMatchState);

                if (nextMatchState?.pauseAfterCurrentGame) {
                  stopRequested = true;
                  break;
                }
                if (format === '1v1' && effectiveConfig.sprt?.enabled && nextMatchState) {
                  const sprt = computeSprtStatus(
                    nextMatchState.games,
                    effectiveConfig.sprt,
                    effectiveConfig.swapColors
                  );
                  if (sprt.status !== 'running') {
                    stopRequested = true;
                    break;
                  }
                }
              }
            }
          } finally {
            window.shamata?.disposePlayEngine('match_a');
            window.shamata?.disposePlayEngine('match_b');
            if (engineMatchRunIdRef.current === runId) {
              const finished = updateEngineMatchSync((prev) => {
                if (!prev || prev.matchId !== matchId) return prev;
                const sprtDone =
                  (prev.config.format ?? '1v1') === '1v1' &&
                  Boolean(prev.config.sprt?.enabled) &&
                  computeSprtStatus(prev.games, prev.config.sprt!, prev.config.swapColors).status !==
                    'running';
                const isComplete = prev.games.length >= prev.config.totalGames || sprtDone;
                return {
                  ...prev,
                  status: isComplete ? 'finished' : 'stopped',
                  telemetry: { ...prev.telemetry, thinkingContender: null },
                };
              });
              persistMatchSnapshot(finished);
              showToast(
                langRef.current === 'nl'
                  ? isTournament
                    ? 'Toernooi afgerond — bekijk de kruistabel of exporteer PGN/Markdown.'
                    : 'Engine Match afgerond — bekijk scorebord of exporteer PGN/PDF.'
                  : isTournament
                    ? 'Tournament completed — open crosstable or export PGN/Markdown.'
                    : 'Engine Match completed — review scoreboard or export PGN/PDF.',
                'success'
              );
            }
          }
        })();
      });
    },
    [
      engineConfigsRef,
      userProfile.defaultSite,
      soundEnabled,
      lang,
      langRef,
      showToast,
      transitionStudioModeRef,
      setTree,
      updateEngineMatchSync,
    ]
  );

  const handleTogglePauseMatchAfterGame = useCallback(() => {
    updateEngineMatchSync((prev) =>
      prev ? { ...prev, pauseAfterCurrentGame: !prev.pauseAfterCurrentGame } : null
    );
  }, [updateEngineMatchSync]);

  const handleStopEngineMatch = useCallback(() => {
    stopActiveEngineMatchNow();
    showToast(
      lang === 'nl' ? 'Engine Match afgebroken.' : 'Engine Match aborted.',
      'info'
    );
  }, [stopActiveEngineMatchNow, lang, showToast]);

  const handleExitEngineMatchToSetup = useCallback(() => {
    stopActiveEngineMatchNow();
    updateEngineMatchSync(() => null);
    persistMatchSnapshot(null);
  }, [stopActiveEngineMatchNow, updateEngineMatchSync]);

  const handleSelectMatchGame = useCallback(
    (game: EngineMatchGameRecord) => {
      const imported = importPgnToTree(game.pgn);
      if (imported) {
        setTree(stepToEnd(imported));
      }
    },
    [setTree]
  );

  const handleExportMatchPgn = useCallback(async () => {
    if (!engineMatch || engineMatch.games.length === 0 || !window.shamata) return;
    const pgn = exportEngineMatchPgn(engineMatch);
    const fmt = engineMatch.config.format ?? '1v1';
    const defaultName =
      fmt !== '1v1'
        ? `tournament-${fmt}-${engineMatch.config.tournamentContenders?.length ?? 0}engines.pgn`
        : `match-${sanitizePgnFilenamePart(engineMatch.config.contenderA.name, 'engineA')}-vs-${sanitizePgnFilenamePart(engineMatch.config.contenderB.name, 'engineB')}.pgn`;
    const res = await window.shamata.savePgnFile({
      defaultName,
      content: pgn,
    });
    if (res.saved) {
      showToast(
        lang === 'nl'
          ? `${engineMatch.games.length} partijen opgeslagen als .PGN.`
          : `Exported ${engineMatch.games.length} games as .PGN.`,
        'success'
      );
    } else if (!res.canceled && res.error) {
      showToast(
        lang === 'nl' ? `Opslaan mislukt: ${res.error}` : `Save failed: ${res.error}`,
        'error'
      );
    }
  }, [engineMatch, lang, showToast]);

  const handleExportMatchPdf = useCallback(async () => {
    if (!engineMatch || engineMatch.games.length === 0 || !window.shamata?.exportPdf) return;
    const htmlContent = buildEngineMatchPdfHtml(engineMatch, lang, { userProfile });
    const fmt = engineMatch.config.format ?? '1v1';
    const defaultName =
      fmt !== '1v1'
        ? `tournament-report-${fmt}-${engineMatch.config.tournamentContenders?.length ?? 0}engines.pdf`
        : `match-report-${sanitizePgnFilenamePart(engineMatch.config.contenderA.name, 'engineA')}-vs-${sanitizePgnFilenamePart(engineMatch.config.contenderB.name, 'engineB')}.pdf`;
    const res = await window.shamata.exportPdf({
      defaultName,
      htmlContent,
    });
    if (res.saved) {
      showToast(
        lang === 'nl'
          ? 'Engine Match PDF-rapport geëxporteerd.'
          : 'Engine Match PDF report exported.',
        'success'
      );
    } else if (!res.canceled && res.error) {
      showToast(
        lang === 'nl' ? `PDF-export mislukt: ${res.error}` : `PDF export failed: ${res.error}`,
        'error'
      );
    }
  }, [engineMatch, userProfile, lang, showToast]);

  return {
    engineMatch,
    engineMatchRef,
    updateEngineMatchSync,
    stopActiveEngineMatchNow,
    handleStartEngineMatch,
    handleTogglePauseMatchAfterGame,
    handleStopEngineMatch,
    handleExitEngineMatchToSetup,
    handleSelectMatchGame,
    handleExportMatchPgn,
    handleExportMatchPdf,
  };
}
