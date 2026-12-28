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
  checkMatchAdjudication,
  computeSprtStatus,
  exportEngineMatchPgn,
  formatContenderDisplayLabel,
  samplePairedBookOpening,
  type EngineMatchConfig,
  type EngineMatchGameRecord,
  type EngineMatchState,
} from '../../core/engineMatch';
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
      const engA = engineConfigsRef.current.find((e) => e.id === config.contenderA.engineId);
      const engB = engineConfigsRef.current.find((e) => e.id === config.contenderB.engineId);
      if (!engA || !engB) {
        showToast(
          lang === 'nl'
            ? 'Selecteer geldige lokale UCI-engines voor Contender A en B.'
            : 'Select valid local UCI engines for Contender A and B.',
          'error'
        );
        return;
      }

      transitionStudioModeRef.current('engine_match', () => {
        const runId = ++engineMatchRunIdRef.current;
        const matchId = `match_${Date.now().toString(36)}`;
        const initClockMs = Math.max(5000, Math.round(config.clockInitialSec * 1000));
        const incMs = Math.max(0, Math.round(config.clockIncrementSec * 1000));

        const initialMatchState: EngineMatchState = {
          matchId,
          status: 'running',
          pauseAfterCurrentGame: false,
          config,
          currentGameNumber: 1,
          currentWhiteContender: 'A',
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

        void (async () => {
          let pairedOpening = {
            finalFen:
              config.openingMode === 'current' && config.customStartFen
                ? config.customStartFen
                : INITIAL_FEN,
            uciMoves: [] as string[],
            sanMoves: [] as string[],
          };

          try {
            for (let gameNum = 1; gameNum <= config.totalGames; gameNum++) {
              if (engineMatchRunIdRef.current !== runId) break;

              const whiteContender: 'A' | 'B' =
                config.swapColors && gameNum % 2 === 0 ? 'B' : 'A';
              const whiteSpec =
                whiteContender === 'A' ? config.contenderA : config.contenderB;
              const blackSpec =
                whiteContender === 'A' ? config.contenderB : config.contenderA;
              const whiteLabel = formatContenderDisplayLabel(whiteSpec);
              const blackLabel = formatContenderDisplayLabel(blackSpec);

              if (gameNum === 1 || !config.swapColors || gameNum % 2 === 1) {
                if (config.openingMode === 'book' && window.shamata?.bookQueryPosition) {
                  pairedOpening = await samplePairedBookOpening(
                    INITIAL_FEN,
                    config.bookDepthPlies,
                    (f) => window.shamata!.bookQueryPosition(f)
                  );
                } else if (config.openingMode === 'current' && config.customStartFen) {
                  pairedOpening = {
                    finalFen: config.customStartFen,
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
                config.openingMode === 'current' && config.customStartFen
                  ? config.customStartFen
                  : INITIAL_FEN;

              let gameTree = createEmptyGameTree(baseFen, {
                Event: 'Shamata Engine Match',
                Site: userProfile.defaultSite || 'Local Studio',
                Date: formatTodayPgnDate(),
                Round: String(gameNum),
                White: whiteLabel,
                Black: blackLabel,
                ...(whiteSpec.eloLimit ? { WhiteElo: String(whiteSpec.eloLimit) } : {}),
                ...(blackSpec.eloLimit ? { BlackElo: String(blackSpec.eloLimit) } : {}),
                Result: '*',
              });

              if (pairedOpening.uciMoves.length > 0) {
                gameTree = appendUciLineToTree(
                  gameTree,
                  gameTree.rootId,
                  pairedOpening.uciMoves,
                  'Paired Polyglot Book'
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
                      currentGameNumber: gameNum,
                      currentWhiteContender: whiteContender,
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
                    adjudicateDraw: config.adjudicateDraw,
                    adjudicateResign: config.adjudicateResign,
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
                  activeContender === 'A' ? config.contenderA : config.contenderB;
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
                };
                if (activeSpec.stylePreset) {
                  customOpts.Style = activeSpec.stylePreset;
                }

                const uciMoves = mainline.slice(1).map((n) => n.uci);
                const res = await window.shamata!.playEngineMove({
                  workerSlot,
                  sessionId: `${matchId}_g${gameNum}_${activeContender}`,
                  engineId: activeEng.id,
                  enginePath: activeEng.path,
                  startFen: baseFen,
                  uciMoves,
                  fen: latestNode.fen,
                  movetimeMs: config.movetimeMs,
                  clock:
                    config.timeMode === 'clock'
                      ? {
                          wtimeMs: whiteTimeMs,
                          btimeMs: blackTimeMs,
                          wincMs: incMs,
                          bincMs: incMs,
                        }
                      : null,
                  threads: config.equalizeHardware ? config.sharedThreads : activeEng.threads,
                  hash: config.equalizeHardware ? config.sharedHashMb : activeEng.hash,
                  syzygyPath: activeEng.syzygyPath,
                  eloLimit: activeSpec.eloLimit,
                  customOptions: customOpts,
                  isNewGame: isNewForWorker,
                });

                if (engineMatchRunIdRef.current !== runId || res.canceled) break;

                const spentMs = Math.max(10, res.elapsedMs ?? 200);
                if (config.timeMode === 'clock') {
                  if (turn === 'w') {
                    whiteTimeMs -= spentMs;
                    if (whiteTimeMs <= 0) {
                      whiteTimeMs = 0;
                      resultPgn = '0-1';
                      winnerContender = whiteContender === 'A' ? 'B' : 'A';
                      terminationReason = 'Wit door de vlag (0-1)';
                      break;
                    }
                    whiteTimeMs += incMs;
                  } else {
                    blackTimeMs -= spentMs;
                    if (blackTimeMs <= 0) {
                      blackTimeMs = 0;
                      resultPgn = '1-0';
                      winnerContender = whiteContender;
                      terminationReason = 'Zwart door de vlag (1-0)';
                      break;
                    }
                    blackTimeMs += incMs;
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
                  terminationReason = res.error || 'Engine gaf geen zet terug';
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
                  terminationReason = `Illegale zet (${res.bestMove})`;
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
                gameNumber: gameNum,
                whiteContender,
                whiteName: whiteLabel,
                blackName: blackLabel,
                result: resultPgn,
                winnerContender,
                terminationReason,
                openingSummary: detOp ? `${detOp.eco} ${detOp.name}` : config.openingMode,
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

              if (nextMatchState?.pauseAfterCurrentGame) {
                break;
              }
              if (config.sprt?.enabled && nextMatchState) {
                const sprt = computeSprtStatus(
                  nextMatchState.games,
                  config.sprt,
                  config.swapColors
                );
                if (sprt.status !== 'running') {
                  break;
                }
              }
            }
          } finally {
            window.shamata?.disposePlayEngine('match_a');
            window.shamata?.disposePlayEngine('match_b');
            if (engineMatchRunIdRef.current === runId) {
              updateEngineMatchSync((prev) => {
                if (!prev || prev.matchId !== matchId) return prev;
                const sprtDone =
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
              showToast(
                langRef.current === 'nl'
                  ? 'Engine Match afgerond — bekijk scorebord of exporteer PGN/PDF.'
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
    const slugA = sanitizePgnFilenamePart(engineMatch.config.contenderA.name, 'engineA');
    const slugB = sanitizePgnFilenamePart(engineMatch.config.contenderB.name, 'engineB');
    const res = await window.shamata.savePgnFile({
      defaultName: `match-${slugA}-vs-${slugB}.pgn`,
      content: pgn,
    });
    if (res.saved) {
      showToast(
        lang === 'nl'
          ? `${engineMatch.games.length} matchpartijen opgeslagen als .PGN.`
          : `Exported ${engineMatch.games.length} match games as .PGN.`,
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
    const slugA = sanitizePgnFilenamePart(engineMatch.config.contenderA.name, 'engineA');
    const slugB = sanitizePgnFilenamePart(engineMatch.config.contenderB.name, 'engineB');
    const res = await window.shamata.exportPdf({
      defaultName: `match-report-${slugA}-vs-${slugB}.pdf`,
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
