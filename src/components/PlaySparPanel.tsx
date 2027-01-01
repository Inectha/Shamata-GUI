import {
  AlertTriangle,
  Award,
  BookmarkPlus,
  Bot,
  Cloud,
  FastForward,
  Flag,
  Handshake,
  Lightbulb,
  Loader2,
  Microscope,
  Play,
  RefreshCw,
  Repeat2,
  Save,
  Settings2,
  ShieldCheck,
  Swords,
  Trophy,
  Undo2,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { getTurnFromFen, INITIAL_FEN, normalizeEpd } from '../core/chessRules';
import { computeAdaptiveTargetElo, isProvisionalRating } from '../core/eloRating';
import { formatEval } from '../core/gmMetrics';
import { parseOpeningSuite } from '../core/cedPublishKit';
import {
  buildTournamentPairings,
  computeMatchStats,
  computeSprtStatus,
  type EngineMatchConfig,
  type EngineMatchContender,
  type EngineMatchFormat,
  type EngineMatchGameRecord,
  type EngineMatchOpeningMode,
  type EngineMatchState,
  type EngineMatchTimeMode,
} from '../core/engineMatch';
import {
  findTimeControlPreset,
  formatClockMs,
  MATCH_CLOCK_GROUPS,
  SPARRING_TIME_CONTROL_GROUPS,
  type TimeControlValue,
} from '../core/timeControl';
import { t } from '../core/i18n';
import { EngineMatchLiveSection } from './match/EngineMatchLiveSection';
import { EngineMatchSetupSection } from './match/EngineMatchSetupSection';
import { EngineTournamentModal } from './match/EngineTournamentModal';
import { SparringMindReplayCard } from './sparring/SparringMindReplayCard';
import { SparringPersonaSection } from './sparring/SparringPersonaSection';
import { InfoPopover } from './ui/InfoPopover';
import type {
  AdaptiveEloOffset,
  BlunderCoachSensitivity,
  CloudEngineConfig,
  EngineConfig,
  EnginePaceId,
  LanguageId,
  PieceColor,
  PlayConfig,
  PlayerRatingLedger,
  PlaySession,
  PolyglotBookInfo,
  SparringEloMode,
} from '../types/chess';

interface PlaySparPanelProps {
  mode?: 'all' | 'sparring' | 'match';
  lang: LanguageId;
  currentFen: string;
  engines: EngineConfig[];
  cloudEngines: CloudEngineConfig[];
  playSession: PlaySession | null;
  hintLoading: boolean;
  ratingLedger: PlayerRatingLedger;
  engineMatch: EngineMatchState | null;
  hasOpeningBooks: boolean;
  polyglotBooks?: PolyglotBookInfo[];
  onAddPolyglotBook?: () => void;
  onOpenRatingModal: () => void;
  onStartPlaySession: (config: PlayConfig) => void;
  onRematch: (swapColors: boolean) => void;
  onExitToSetup: () => void;
  onResignPlaySession: () => void;
  onOfferDraw: () => void;
  onTakebackPlayMove: () => void;
  onForceEngineMoveNow: () => void;
  onRequestHint: () => void;
  onCoachTakeback: () => void;
  onCoachPlayAnyway: () => void;
  onSaveGamePgn: () => void;
  onSaveGameToLibrary: () => void;
  onSwitchToPostMortem: () => void;
  onAnalyzeInStudio?: () => void;
  onStartEngineMatch: (config: EngineMatchConfig) => void;
  onTogglePauseMatchAfterGame: () => void;
  onStopEngineMatch: () => void;
  onExitEngineMatchToSetup: () => void;
  onSelectMatchGame: (game: EngineMatchGameRecord) => void;
  onExportMatchPgn: () => void;
  onExportMatchPdf: () => void;
}

export const PlaySparPanel: React.FC<PlaySparPanelProps> = ({
  mode = 'all',
  lang,
  currentFen,
  engines,
  cloudEngines,
  playSession,
  hintLoading,
  ratingLedger,
  engineMatch,
  hasOpeningBooks,
  polyglotBooks = [],
  onAddPolyglotBook,
  onOpenRatingModal,
  onStartPlaySession,
  onRematch,
  onExitToSetup,
  onResignPlaySession,
  onOfferDraw,
  onTakebackPlayMove,
  onForceEngineMoveNow,
  onRequestHint,
  onCoachTakeback,
  onCoachPlayAnyway,
  onSaveGamePgn,
  onSaveGameToLibrary,
  onSwitchToPostMortem,
  onAnalyzeInStudio,
  onStartEngineMatch,
  onTogglePauseMatchAfterGame,
  onStopEngineMatch,
  onExitEngineMatchToSetup,
  onSelectMatchGame,
  onExportMatchPgn,
  onExportMatchPdf,
}) => {
  const isNl = lang === 'nl';
  const [panelTabState, setPanelTab] = useState<'sparring' | 'match'>(
    mode === 'match' ? 'match' : 'sparring'
  );
  const panelTab: 'sparring' | 'match' =
    mode === 'match' ? 'match' : mode === 'sparring' ? 'sparring' : panelTabState;

  // Auto-focus active tab when session or match starts
  useEffect(() => {
    if (engineMatch && (engineMatch.status === 'running' || engineMatch.status === 'paused')) {
      setPanelTab('match');
    } else if (playSession?.active) {
      setPanelTab('sparring');
    }
  }, [engineMatch, playSession?.active]);

  // --- Human vs. Engine Sparring State ---
  const [selectedEngineId, setSelectedEngineId] = useState<string>(
    engines[0]?.id ?? cloudEngines[0]?.id ?? ''
  );
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const isProgressedPosition = useMemo(
    () => normalizeEpd(currentFen) !== normalizeEpd(INITIAL_FEN),
    [currentFen]
  );
  const currentTurn = useMemo(() => getTurnFromFen(currentFen), [currentFen]);
  const [fromCurrentPos, setFromCurrentPos] = useState<boolean>(isProgressedPosition);
  const [timeId, setTimeId] = useState('10+5');
  const [customMin, setCustomMin] = useState(15);
  const [customIncSec, setCustomIncSec] = useState(10);
  const [stageMoves, setStageMoves] = useState(40);
  const [stageMin, setStageMin] = useState(90);
  const [stageBonusMin, setStageBonusMin] = useState(30);
  const [stageIncSec, setStageIncSec] = useState(30);
  const [enginePace, setEnginePace] = useState<EnginePaceId>('normal');
  const [humanThinkTime, setHumanThinkTime] = useState<boolean>(() => {
    try {
      return localStorage.getItem('shamata_human_think_time') !== 'false';
    } catch {
      return true;
    }
  });
  const handleToggleHumanThinkTime = (next: boolean) => {
    setHumanThinkTime(next);
    try {
      localStorage.setItem('shamata_human_think_time', String(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const [eloMode, setEloMode] = useState<SparringEloMode>('adaptive');
  const [adaptiveOffset, setAdaptiveOffset] = useState<AdaptiveEloOffset>(0);
  const [eloValue, setEloValue] = useState(1900);
  const [stylePreset, setStylePreset] = useState<string>('Balanced');
  const [sparringFocus, setSparringFocus] = useState<string>('Normal');
  const [dynamicContempt, setDynamicContempt] = useState<number>(0);
  const [wantRated, setWantRated] = useState(true);
  const [coachSensitivity, setCoachSensitivity] = useState<BlunderCoachSensitivity>('blunders');
  const [thinkingElapsedSec, setThinkingElapsedSec] = useState(0);

  // --- Engine Match Setup State ---
  const [contenderAEngineId, setContenderAEngineId] = useState<string>(engines[0]?.id ?? '');
  const [contenderAEloLimit, setContenderAEloLimit] = useState<number | null>(null);
  const [contenderAStyle, setContenderAStyle] = useState<string>('');

  const [contenderBEngineId, setContenderBEngineId] = useState<string>(
    engines[1]?.id ?? engines[0]?.id ?? ''
  );
  const [contenderBEloLimit, setContenderBEloLimit] = useState<number | null>(
    engines.length === 1 ? 2100 : null
  );
  const [contenderBStyle, setContenderBStyle] = useState<string>('');

  const [matchFormat, setMatchFormat] = useState<EngineMatchFormat>('1v1');
  const [tournamentRoster, setTournamentRoster] = useState<EngineMatchContender[]>(() =>
    engines.slice(0, 6).map((eng) => ({
      engineId: eng.id,
      name: eng.name,
      eloLimit: null,
      contenderKey: `eng:${eng.id}`,
    }))
  );
  const [matchGamesPerPairing, setMatchGamesPerPairing] = useState<number>(2);
  const [tournamentModalOpen, setTournamentModalOpen] = useState<boolean>(false);

  const [matchTotalGames, setMatchTotalGames] = useState<number>(4);
  const [matchSwapColors, setMatchSwapColors] = useState<boolean>(true);
  const [matchTimeMode, setMatchTimeMode] = useState<EngineMatchTimeMode>('clock');
  const [matchMovetimeMs, setMatchMovetimeMs] = useState<number>(1000);
  const [matchClockPreset, setMatchClockPreset] = useState<string>('1+1');
  const [matchCustomMin, setMatchCustomMin] = useState<number>(3);
  const [matchCustomIncSec, setMatchCustomIncSec] = useState<number>(3);
  const [matchOpeningMode, setMatchOpeningMode] = useState<EngineMatchOpeningMode>(
    hasOpeningBooks ? 'book' : 'startpos'
  );
  const [matchSelectedBookId, setMatchSelectedBookId] = useState<string>('');
  const [matchBookPlies, setMatchBookPlies] = useState<number>(8);
  const [matchSuiteText, setMatchSuiteText] = useState<string>('');
  const [matchSuiteRandom, setMatchSuiteRandom] = useState<boolean>(false);
  const [matchEqualizeHw, setMatchEqualizeHw] = useState<boolean>(true);
  const [matchThreads, setMatchThreads] = useState<number>(1);
  const [matchHashMb, setMatchHashMb] = useState<number>(64);
  const [matchAdjudicateDraw, setMatchAdjudicateDraw] = useState<boolean>(true);
  const [matchAdjudicateResign, setMatchAdjudicateResign] = useState<boolean>(true);
  const [matchPonder, setMatchPonder] = useState<boolean>(false);
  const [matchClearHash, setMatchClearHash] = useState<boolean>(true);
  const [matchSprtEnabled, setMatchSprtEnabled] = useState<boolean>(false);
  const [matchSprtElo0, setMatchSprtElo0] = useState<number>(0);
  const [matchSprtElo1, setMatchSprtElo1] = useState<number>(10);

  useEffect(() => {
    if (!contenderAEngineId && engines[0]) setContenderAEngineId(engines[0].id);
    if (!contenderBEngineId && (engines[1] || engines[0])) {
      setContenderBEngineId((engines[1] ?? engines[0]).id);
    }
    if (tournamentRoster.length === 0 && engines.length > 0) {
      setTournamentRoster(
        engines.slice(0, 6).map((eng) => ({
          engineId: eng.id,
          name: eng.name,
          eloLimit: null,
          contenderKey: `eng:${eng.id}`,
        }))
      );
    }
  }, [contenderAEngineId, contenderBEngineId, engines, tournamentRoster.length]);

  useEffect(() => {
    setFromCurrentPos(isProgressedPosition);
  }, [currentFen, isProgressedPosition]);

  const resolveSparringTimeControl = (): TimeControlValue | null => {
    if (timeId === 'custom') {
      const m = Math.max(1, Math.min(300, Math.round(customMin) || 10));
      const inc = Math.max(0, Math.min(180, Math.round(customIncSec) || 0));
      return { label: `${m}+${inc}`, initialSec: m * 60, incrementSec: inc };
    }
    if (timeId === 'multistage_custom') {
      const mv = Math.max(10, Math.min(100, Math.round(stageMoves) || 40));
      const m1 = Math.max(1, Math.min(300, Math.round(stageMin) || 90));
      const m2 = Math.max(0, Math.min(180, Math.round(stageBonusMin) || 0));
      const inc = Math.max(0, Math.min(180, Math.round(stageIncSec) || 0));
      return {
        label: `${mv}/${m1}${m2 > 0 ? `+${m2}` : ''}+${inc}s`,
        initialSec: m1 * 60,
        incrementSec: inc,
        movesInFirstStage: mv,
        secondStageBonusSec: m2 * 60,
      };
    }
    return findTimeControlPreset(SPARRING_TIME_CONTROL_GROUPS, timeId)?.value ?? null;
  };

  const enginePaces: Array<{ id: EnginePaceId; label: string }> = [
    { id: 'fast', label: isNl ? 'Vlot (~0.7s)' : 'Fast (~0.7s)' },
    { id: 'normal', label: isNl ? 'Normaal (~1.5s)' : 'Normal (~1.5s)' },
    { id: 'deep', label: isNl ? 'Diep (~3.5s)' : 'Deep (~3.5s)' },
    { id: 'clock', label: isNl ? 'Volg klok (natuurlijk)' : 'Follow clock (natural)' },
  ];

  const selectedLocal = engines.find((e) => e.id === selectedEngineId);
  const selectedCloud = !selectedLocal
    ? cloudEngines.find((c) => c.id === selectedEngineId)
    : undefined;
  const effectiveEngineId =
    selectedLocal?.id ?? selectedCloud?.id ?? engines[0]?.id ?? cloudEngines[0]?.id ?? '';
  const effectiveKind: 'local' | 'cloud' = selectedLocal
    ? 'local'
    : selectedCloud
      ? 'cloud'
      : engines[0]
        ? 'local'
        : 'cloud';
  const effectiveCloud = cloudEngines.find((c) => c.id === effectiveEngineId);

  const adaptiveTargetElo = useMemo(
    () => computeAdaptiveTargetElo(ratingLedger.currentElo, adaptiveOffset),
    [adaptiveOffset, ratingLedger.currentElo]
  );

  const resolvedEloLimit =
    eloMode === 'adaptive' ? adaptiveTargetElo : eloMode === 'manual' ? eloValue : null;

  const ratedDisallowedReason = useMemo(() => {
    if (effectiveKind === 'cloud') {
      return isNl
        ? 'Cloud-engines hebben geen gekalibreerde UCI_Elo'
        : 'Cloud engines do not expose calibrated UCI_Elo';
    }
    if (fromCurrentPos && isProgressedPosition) {
      return isNl
        ? 'Partijen vanuit een eigen bordstelling zijn altijd Unrated'
        : 'Games from custom board positions are always Unrated';
    }
    if (eloMode === 'full') {
      return isNl
        ? 'Kies Adaptief of Handmatig Elo voor een eerlijke Rated berekening'
        : 'Select Adaptive or Manual Elo for Rated game calculation';
    }
    if (Math.abs(dynamicContempt) > 25 || sparringFocus !== 'Normal') {
      return isNl
        ? 'Aangepaste focus of sterke contempt loopt automatisch Unrated om je Elo-dossier zuiver te houden.'
        : 'Custom sparring focus or strong contempt runs Unrated automatically to keep your Elo ledger pure.';
    }
    return undefined;
  }, [effectiveKind, eloMode, fromCurrentPos, isNl, isProgressedPosition, dynamicContempt, sparringFocus]);

  const effectiveRated = wantRated && !ratedDisallowedReason;

  useEffect(() => {
    if (!playSession?.engineThinking || !playSession.thinkingStartedAt) {
      setThinkingElapsedSec(0);
      return;
    }
    const tick = () => {
      const elapsed = Math.max(0, (Date.now() - playSession.thinkingStartedAt!) / 1000);
      setThinkingElapsedSec(elapsed);
    };
    tick();
    const id = setInterval(tick, 150);
    return () => clearInterval(id);
  }, [playSession?.engineThinking, playSession?.thinkingStartedAt]);

  const handleStartSparring = (overrides?: { fromCurrent?: boolean; rated?: boolean; color?: PieceColor }) => {
    if (!effectiveEngineId) return;
    const useCurrentPos = overrides?.fromCurrent ?? fromCurrentPos;
    const playerColor: PieceColor =
      overrides?.color ?? (colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice);
    const tc = resolveSparringTimeControl();
    const isRated = overrides?.rated ?? effectiveRated;

    onStartPlaySession({
      engineId: effectiveEngineId,
      engineKind: effectiveKind,
      playerColor,
      startFromCurrentPosition: useCurrentPos,
      timeControl: tc,
      eloLimit: resolvedEloLimit,
      eloMode,
      adaptiveOffset,
      rated: isRated,
      unratedReason: isRated
        ? undefined
        : ratedDisallowedReason || (isNl ? 'Vrije trainingspartij' : 'Unrated training game'),
      coachSensitivity: isRated ? 'off' : coachSensitivity,
      enginePace,
      humanThinkTime,
      stylePreset,
      sparringFocus,
      dynamicContempt,
    });
  };

  const handleStartMatch = () => {
    const isTournament = matchFormat !== '1v1';
    if (isTournament && tournamentRoster.length < 2) return;

    const engA = engines.find((e) => e.id === contenderAEngineId) ?? engines[0];
    const engB = engines.find((e) => e.id === contenderBEngineId) ?? engines[0];
    if (!engA || !engB) return;

    const clockSpec: TimeControlValue =
      matchClockPreset === 'custom'
        ? {
            label: `${matchCustomMin}+${matchCustomIncSec}`,
            initialSec: Math.max(6, Math.round(matchCustomMin * 60)),
            incrementSec: Math.max(0, Math.round(matchCustomIncSec * 10) / 10),
          }
        : (findTimeControlPreset(MATCH_CLOCK_GROUPS, matchClockPreset)?.value ?? {
            label: '1+1',
            initialSec: 60,
            incrementSec: 1,
          });

    const selectedBook = matchSelectedBookId
      ? polyglotBooks.find((b) => b.id === matchSelectedBookId)
      : undefined;
    const bookName = selectedBook
      ? selectedBook.name
      : polyglotBooks.length === 1
        ? polyglotBooks[0].name
        : polyglotBooks.length > 1
          ? `${polyglotBooks.length} books`
          : undefined;

    const tournamentTotalGames = isTournament
      ? buildTournamentPairings(matchFormat, tournamentRoster, matchGamesPerPairing).reduce(
          (sum, p) => sum + p.gamesCount,
          0
        )
      : matchTotalGames;

    const firstA = isTournament
      ? tournamentRoster[0]
      : {
          engineId: engA.id,
          name: engA.name,
          eloLimit: contenderAEloLimit,
          stylePreset: contenderAStyle || undefined,
          contenderKey: `A:${engA.id}`,
        };
    const firstB = isTournament
      ? tournamentRoster[1]
      : {
          engineId: engB.id,
          name: engB.name,
          eloLimit: contenderBEloLimit,
          stylePreset: contenderBStyle || undefined,
          contenderKey: `B:${engB.id}`,
        };

    onStartEngineMatch({
      format: matchFormat,
      tournamentContenders: isTournament ? tournamentRoster : undefined,
      gamesPerPairing: isTournament ? matchGamesPerPairing : undefined,
      contenderA: firstA,
      contenderB: firstB,
      totalGames: tournamentTotalGames,
      swapColors: matchSwapColors,
      timeMode: matchTimeMode,
      movetimeMs: matchMovetimeMs,
      clockInitialSec: clockSpec.initialSec,
      clockIncrementSec: clockSpec.incrementSec,
      clockMovesInFirstStage: clockSpec.movesInFirstStage,
      clockSecondStageBonusSec: clockSpec.secondStageBonusSec,
      clockRepeating: clockSpec.repeating,
      openingMode: matchOpeningMode,
      customStartFen: matchOpeningMode === 'current' ? currentFen : undefined,
      bookId: matchOpeningMode === 'book' && matchSelectedBookId ? matchSelectedBookId : undefined,
      bookName: matchOpeningMode === 'book' ? bookName : undefined,
      bookDepthPlies: matchBookPlies,
      suiteFens: matchOpeningMode === 'suite' ? parseOpeningSuite(matchSuiteText) : undefined,
      suiteRandomOrder: matchSuiteRandom,
      equalizeHardware: matchEqualizeHw,
      sharedThreads: matchThreads,
      sharedHashMb: matchHashMb,
      ponder: matchPonder,
      clearHashPerGame: matchClearHash,
      adjudicateDraw: matchAdjudicateDraw,
      adjudicateResign: matchAdjudicateResign,
      sprt:
        !isTournament && matchSprtEnabled
          ? {
              enabled: true,
              elo0: matchSprtElo0,
              elo1: Math.max(matchSprtElo0 + 1, matchSprtElo1),
              alpha: 0.05,
              beta: 0.05,
              minGames: 20,
            }
          : undefined,
    });
  };

  const isGameOver = Boolean(playSession && playSession.active && playSession.status !== 'playing');
  const engineClockMs = playSession?.timeControl
    ? playSession.playerColor === 'w' ? playSession.blackTimeMs : playSession.whiteTimeMs
    : null;
  const resultScoreBadge =
    playSession?.winner === 'w'
      ? '1 – 0'
      : playSession?.winner === 'b'
        ? '0 – 1'
        : playSession?.winner === 'draw'
          ? '½ – ½'
          : '*';

  const lastHistoryEntry =
    ratingLedger.history.length > 0
      ? ratingLedger.history[ratingLedger.history.length - 1]
      : null;

  const matchStats = useMemo(
    () => (engineMatch ? computeMatchStats(engineMatch.games) : null),
    [engineMatch]
  );
  const matchSprt = useMemo(
    () =>
      engineMatch?.config.sprt?.enabled
        ? computeSprtStatus(engineMatch.games, engineMatch.config.sprt, engineMatch.config.swapColors)
        : null,
    [engineMatch]
  );

  const isShamataEngine = (engineId: string) => {
    const eng = engines.find((e) => e.id === engineId);
    if (!eng) return false;
    const lower = `${eng.name} ${eng.path}`.toLowerCase();
    return lower.includes('shamata');
  };

  return (
    <div className="flex h-full w-full flex-col bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)]">
      {/* Header + Mode Switcher */}
      <div className="border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2.5 py-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-sh-accent-text" />
            <span className="text-xs font-semibold text-[var(--sh-text-primary)]">{t(lang, 'playSparTitle')}</span>
          </div>

          {panelTab === 'sparring' && playSession && playSession.active && (
            <button
              onClick={onExitToSetup}
              className="flex items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--sh-text-secondary)] transition hover:border-sh-accent hover:text-[var(--sh-text-primary)]"
            >
              <Settings2 className="h-3 w-3 text-sh-accent-text" />
              <span>{t(lang, 'newGameShort')}</span>
            </button>
          )}

          {panelTab === 'match' && engineMatch && engineMatch.status !== 'running' && (
            <button
              onClick={onExitEngineMatchToSetup}
              className="flex items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--sh-text-secondary)] transition hover:border-sh-accent hover:text-[var(--sh-text-primary)]"
            >
              <Settings2 className="h-3 w-3 text-sh-accent-text" />
              <span>{isNl ? 'Nieuwe Match' : 'New Match'}</span>
            </button>
          )}
        </div>

        {/* Mode Tabs: only shown when mode === 'all' */}
        {mode === 'all' && (
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-0.5 text-[11px]">
            <button
              onClick={() => setPanelTab('sparring')}
              className={`flex items-center justify-center gap-1.5 rounded py-1 font-medium transition ${
                panelTab === 'sparring'
                  ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] ring-1 ring-[#C99A5B]'
                  : 'text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
              }`}
            >
              <Swords className="h-3 w-3 text-sh-accent-text" />
              <span>{isNl ? 'Mens vs. Engine' : 'Human vs. Engine'}</span>
            </button>
            <button
              onClick={() => setPanelTab('match')}
              className={`flex items-center justify-center gap-1.5 rounded py-1 font-medium transition ${
                panelTab === 'match'
                  ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] ring-1 ring-[#C99A5B]'
                  : 'text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
              }`}
            >
              <Bot className="h-3 w-3 text-sh-accent-text" />
              <span>Engine Match</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5 text-xs">
        {panelTab === 'sparring' ? (
          <>
            {/* Compact Player Rating Bar */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2.5 py-1.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 shrink-0 text-sh-accent-text" />
                  <span className="text-[11px] text-[var(--sh-text-muted)]">
                    {isNl ? 'Jouw Spelers-Elo:' : 'Your Player Elo:'}
                  </span>
                  <span className="font-mono text-sm font-bold text-sh-accent-text">
                    {ratingLedger.currentElo}
                  </span>
                  {lastHistoryEntry && (
                    <span
                      className={`rounded px-1 py-0.5 font-mono text-[10px] font-semibold ${
                        lastHistoryEntry.delta > 0
                          ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]'
                          : lastHistoryEntry.delta < 0
                            ? 'bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)]'
                            : 'bg-[var(--sh-bg-elevated)] text-[var(--sh-text-secondary)]'
                      }`}
                    >
                      {lastHistoryEntry.delta > 0
                        ? `+${lastHistoryEntry.delta}`
                        : lastHistoryEntry.delta}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--sh-text-muted)]">
                  {isProvisionalRating(ratingLedger.ratedGamesCount)
                    ? isNl
                      ? `Voorlopig (${ratingLedger.ratedGamesCount}/10) · Piek ${ratingLedger.peakElo}`
                      : `Provisional (${ratingLedger.ratedGamesCount}/10) · Peak ${ratingLedger.peakElo}`
                    : isNl
                      ? `Gevestigd (${ratingLedger.ratedGamesCount} partijen) · Piek ${ratingLedger.peakElo}`
                      : `Established (${ratingLedger.ratedGamesCount} games) · Peak ${ratingLedger.peakElo}`}
                </div>
              </div>
              <button
                onClick={onOpenRatingModal}
                className="shrink-0 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--sh-text-primary)] transition hover:border-sh-accent"
              >
                {isNl ? 'Dossier' : 'Dossier'}
              </button>
            </div>

            {playSession && playSession.active ? (
              <div className="space-y-3">
                <div className="space-y-3 rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--sh-text-muted)]">
                        <span>
                          {isGameOver
                            ? t(lang, 'finishedGameAgainst')
                            : t(lang, 'activeGameAgainst')}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                            playSession.rated
                              ? 'border-[var(--sh-accent-text)]/50 bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]'
                              : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-secondary)]'
                          }`}
                          title={playSession.unratedReason || undefined}
                        >
                          {playSession.rated ? 'RATED' : 'UNRATED'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--sh-text-primary)]">
                        {playSession.engineKind === 'cloud' && (
                          <Cloud className="h-3.5 w-3.5 shrink-0 text-[var(--sh-text-secondary)]" />
                        )}
                        <span className="truncate">{playSession.engineName}</span>
                      </div>
                      {playSession.cloudSourceNote && (
                        <div className="mt-0.5 text-[10.5px] text-[var(--sh-text-secondary)]">
                          {playSession.cloudSourceNote}
                        </div>
                      )}
                      <div className="mt-0.5 text-[11px] text-[var(--sh-text-muted)]">
                        {t(lang, 'youPlay')}{' '}
                        <strong className="text-[var(--sh-text-primary)]">
                          {playSession.playerColor === 'w' ? t(lang, 'white') : t(lang, 'black')}
                        </strong>
                        {' · '}
                        {playSession.appliedOpponentElo ?? playSession.eloLimit
                          ? `~${playSession.appliedOpponentElo ?? playSession.eloLimit} Elo`
                          : t(lang, 'fullStrength')}
                        {playSession.timeControl
                          ? ` · ${playSession.timeControl.label}`
                          : ` · ${t(lang, 'noClock')}`}
                      </div>
                      {!playSession.rated && playSession.unratedReason && (
                        <div className="mt-0.5 text-[10px] text-[var(--sh-text-muted)]">
                          {playSession.unratedReason}
                        </div>
                      )}
                    </div>

                    {isGameOver ? (
                      <span className="rounded-md border border-[#8A6A3E] bg-[var(--sh-bg-elevated)] px-2.5 py-1 font-mono text-sm font-bold text-sh-accent-text">
                        {resultScoreBadge}
                      </span>
                    ) : (
                      <span
                        className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium ${
                          playSession.engineThinking
                            ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-secondary)]'
                            : 'border-[color-mix(in_srgb,var(--shamata-accent,#C99A5B)_45%,transparent)] bg-[color-mix(in_srgb,var(--shamata-accent,#C99A5B)_14%,transparent)] text-[var(--shamata-accent,#C99A5B)]'
                        }`}
                      >
                        {playSession.engineThinking && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        <span>
                          {playSession.engineThinking
                            ? `${
                                engineClockMs !== null && engineClockMs < 15000
                                  ? (isNl ? 'Tijdnood' : 'Low time')
                                  : thinkingElapsedSec >= 3.0
                                    ? (isNl ? 'Overweegt varianten…' : 'Weighing options…')
                                    : t(lang, 'engineThinking')
                              } (${thinkingElapsedSec.toFixed(1)}s)`
                            : t(lang, 'yourTurn')}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Blunder Coach Intercept Banner */}
                  {!isGameOver && playSession.pendingCoachAlert && (
                    <div className="space-y-2 rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] p-3">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sh-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-semibold text-[var(--sh-text-primary)]">
                            {isNl ? 'Blunder-Coach' : 'Blunder Coach'}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--sh-text-secondary)]">
                            {isNl
                              ? `Jouw zet ${playSession.pendingCoachAlert.playerMoveSan} verliest ca. ${(playSession.pendingCoachAlert.dropCp / 100).toFixed(1)} pionnen waarde.`
                              : `Your move ${playSession.pendingCoachAlert.playerMoveSan} drops ~${(playSession.pendingCoachAlert.dropCp / 100).toFixed(1)} pawns in evaluation.`}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={onCoachTakeback}
                          className="flex items-center gap-1 rounded border border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sh-text-primary)] transition hover:bg-[var(--sh-primary-bg-hover)]"
                        >
                          <Undo2 className="h-3 w-3" />
                          <span>{isNl ? 'Neem zet terug' : 'Take Back Move'}</span>
                        </button>
                        <button
                          onClick={onCoachPlayAnyway}
                          className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] px-2.5 py-1 text-[11px] text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)]"
                        >
                          {isNl ? 'Toch spelen' : 'Play Anyway'}
                        </button>
                      </div>
                    </div>
                  )}

                  {playSession.engineError && (
                    <div className="rounded border border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] px-3 py-2 text-[11.5px] text-[var(--sh-status-danger)]">
                      {playSession.engineError}
                    </div>
                  )}

                  {isGameOver && playSession.reason && (
                    <div className="space-y-1.5 rounded-md border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-3 py-2.5 text-xs text-[var(--sh-text-primary)]">
                      <div className="flex items-center gap-2">
                        <Trophy className="h-4 w-4 shrink-0 text-[var(--sh-accent-text)]" />
                        <span>{playSession.reason}</span>
                      </div>
                      {playSession.ratingChange && (
                        <div className="flex items-center justify-between border-t border-[var(--sh-border-subtle)] pt-1.5 font-mono text-[11px]">
                          <span className="font-sans text-[var(--sh-text-secondary)]">
                            {isNl ? 'Nieuwe Spelers-Elo:' : 'Updated Player Elo:'}
                          </span>
                          <span>
                            {playSession.ratingChange.before} →{' '}
                            <strong className="text-[var(--sh-accent-text)]">
                              {playSession.ratingChange.after}
                            </strong>{' '}
                            (
                            <span
                              className={
                                playSession.ratingChange.delta >= 0
                                  ? 'text-[var(--sh-accent-text)]'
                                  : 'text-[var(--sh-text-muted)]'
                              }
                            >
                              {playSession.ratingChange.delta >= 0
                                ? `+${playSession.ratingChange.delta}`
                                : playSession.ratingChange.delta}
                            </span>
                            , K={playSession.ratingChange.kFactor})
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {!isGameOver ? (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {playSession.engineThinking && (
                          <button
                            onClick={onForceEngineMoveNow}
                            title={isNl ? 'Speel direct de beste gevonden zet' : 'Play the best move found so far'}
                            className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition ${
                              thinkingElapsedSec >= 3.0
                                ? 'bg-[#C99A5B] text-[#161514] hover:bg-[#D8AA6B]'
                                : 'border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] hover:border-[var(--sh-accent-text)]'
                            }`}
                          >
                            <FastForward className="h-3.5 w-3.5" />
                            <span>{t(lang, 'moveNowBtn')}</span>
                          </button>
                        )}

                        <button
                          onClick={onRequestHint}
                          disabled={
                            playSession.engineThinking ||
                            hintLoading ||
                            Boolean(playSession.pendingCoachAlert)
                          }
                          title={
                            playSession.rated
                              ? isNl
                                ? 'Let op: Hint zet partij om naar Unrated'
                                : 'Note: Requesting a Hint converts game to Unrated'
                              : undefined
                          }
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-primary)] transition hover:border-[var(--shamata-accent,#C99A5B)] hover:text-[var(--shamata-accent,#C99A5B)] disabled:opacity-40"
                        >
                          {hintLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Lightbulb className="h-3.5 w-3.5" />
                          )}
                          <span>{t(lang, 'hintBtn')}</span>
                        </button>

                        <button
                          onClick={onTakebackPlayMove}
                          disabled={
                            playSession.engineThinking || Boolean(playSession.pendingCoachAlert)
                          }
                          title={
                            playSession.rated
                              ? isNl
                                ? 'Let op: Terugname zet partij om naar Unrated'
                                : 'Note: Takeback converts game to Unrated'
                              : undefined
                          }
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-secondary)] transition hover:border-sh-accent disabled:opacity-40"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>{t(lang, 'takebackBtn')}</span>
                        </button>

                        <button
                          onClick={onOfferDraw}
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-secondary)] transition hover:border-sh-accent"
                        >
                          <Handshake className="h-3.5 w-3.5" />
                          <span>{t(lang, 'drawBtn')}</span>
                        </button>

                        <button
                          onClick={onResignPlaySession}
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-status-danger-border)] hover:bg-[var(--sh-status-danger-bg)] hover:text-[var(--sh-status-danger)]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>{t(lang, 'resignBtn')}</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5 border-t border-[var(--sh-border-subtle)] pt-2">
                        <button
                          onClick={onSaveGamePgn}
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2.5 py-1.5 text-[11.5px] text-[var(--sh-text-secondary)] transition hover:border-sh-accent hover:text-[var(--sh-text-primary)]"
                        >
                          <Save className="h-3.5 w-3.5 text-sh-accent-text" />
                          <span>{t(lang, 'saveAsPgnBtn')}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="spar-next-step-analyze"
                          onClick={onAnalyzeInStudio ?? onSwitchToPostMortem}
                          className="flex items-center gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--sh-text-primary)] transition hover:border-sh-accent"
                        >
                          <Microscope className="h-3.5 w-3.5 text-sh-accent-text" />
                          <span>{t(lang, 'nextStepAnalyzeInStudio')}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => onRematch(false)}
                          className="flex items-center justify-center gap-1.5 rounded-md bg-[#C99A5B] px-3 py-2 text-xs font-semibold text-[#161514] transition hover:bg-[#D7A86A]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>{t(lang, 'rematchBtn')}</span>
                        </button>
                        <button
                          onClick={() => onRematch(true)}
                          className="flex items-center justify-center gap-1.5 rounded-md border border-[#8A6A3E] bg-[var(--sh-bg-elevated)] px-3 py-2 text-xs font-medium text-[#EBC48D] transition hover:bg-[var(--sh-bg-elevated)]"
                        >
                          <Repeat2 className="h-3.5 w-3.5" />
                          <span>{t(lang, 'swapColorsBtn')}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={onSaveGamePgn}
                          className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-primary)] transition hover:border-sh-accent"
                        >
                          <Save className="h-3.5 w-3.5 text-sh-accent-text" />
                          <span>{t(lang, 'saveAsPgnBtn')}</span>
                        </button>
                        <button
                          onClick={onSaveGameToLibrary}
                          className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--sh-text-primary)] transition hover:border-sh-accent"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5 text-sh-accent-text" />
                          <span>{t(lang, 'saveToLibraryBtn')}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        data-testid="spar-next-step-analyze"
                        onClick={onAnalyzeInStudio ?? onSwitchToPostMortem}
                        className="flex w-full items-center justify-center gap-1.5 rounded border border-[#C99A5B]/60 bg-[var(--sh-bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--sh-text-primary)] transition hover:border-sh-accent hover:bg-[var(--sh-bg-elevated)]"
                      >
                        <Microscope className="h-3.5 w-3.5 text-sh-accent-text" />
                        <span>{t(lang, 'nextStepAnalyzeInStudio')}</span>
                      </button>

                      <button
                        onClick={onExitToSetup}
                        className="w-full rounded py-1.5 text-center text-[11.5px] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
                      >
                        {t(lang, 'backToNewGameSetup')}
                      </button>
                    </div>
                  )}
                </div>

                {isGameOver && (
                  <SparringMindReplayCard
                    lang={lang}
                    playSession={playSession}
                    onOpenStudio={onAnalyzeInStudio ?? onSwitchToPostMortem}
                  />
                )}
              </div>
            ) : (
              /* Sparring Setup Form */
              <div className="space-y-2">
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-[var(--sh-text-muted)]">
                    {t(lang, 'uciOpponent')}
                  </label>
                  {engines.length === 0 && cloudEngines.length === 0 ? (
                    <div className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5 text-[var(--sh-text-muted)]">
                      {t(lang, 'addEngineFirst')}
                    </div>
                  ) : (
                    <>
                      <select
                        value={effectiveEngineId}
                        onChange={(e) => setSelectedEngineId(e.target.value)}
                        className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--sh-text-primary)] focus:border-sh-accent focus:outline-none"
                      >
                        {engines.length > 0 && (
                          <optgroup label={isNl ? 'Lokale UCI Engines' : 'Local UCI Engines'}>
                            {engines.map((eng) => (
                              <option key={eng.id} value={eng.id}>
                                {eng.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {cloudEngines.length > 0 && (
                          <optgroup
                            label={
                              isNl
                                ? 'Cloud Engines (Gratis & Eigen)'
                                : 'Cloud Engines (Free & Custom)'
                            }
                          >
                            {cloudEngines.map((ce) => (
                              <option key={ce.id} value={ce.id}>
                                {`Cloud · ${ce.name}`}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      {effectiveCloud && (
                        <div className="mt-1.5 flex items-start gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2.5 py-1.5 text-[10.5px] text-[var(--sh-text-secondary)]">
                          <Cloud className="mt-0.5 h-3 w-3 shrink-0 text-[var(--sh-accent-text)]" />
                          <span>
                            {effectiveCloud.provider === 'custom'
                              ? effectiveCloud.endpointUrl
                                ? isNl
                                  ? `Eigen Secondant-server: ${effectiveCloud.endpointUrl}`
                                  : `Custom Secondant endpoint: ${effectiveCloud.endpointUrl}`
                                : isNl
                                  ? 'Vul eerst een Endpoint URL in via Engine Beheer -> Cloud Engines.'
                                  : 'Configure an Endpoint URL in Engine Manager -> Cloud Engines first.'
                              : isNl
                                ? 'Online opening- & eindspelcache. Buiten de cache neemt een lokale engine automatisch over.'
                                : 'Online opening & endgame cloud DB. Local engine takes over outside cache.'}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Strength Mode: Adaptive | Manual | Full */}
                <div className="space-y-1.5 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--sh-text-secondary)]">
                      {isNl ? 'Speelsterkte Engine' : 'Engine Playing Strength'}
                    </span>
                    {resolvedEloLimit && (
                      <span className="font-mono text-[11px] font-bold text-sh-accent-text">
                        ~{resolvedEloLimit} Elo
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        {
                          id: 'adaptive' as const,
                          label: isNl ? 'Adaptief' : 'Adaptive',
                        },
                        {
                          id: 'manual' as const,
                          label: isNl ? 'Handmatig' : 'Manual',
                        },
                        {
                          id: 'full' as const,
                          label: isNl ? 'Max Sterkte' : 'Full Power',
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setEloMode(m.id)}
                        className={`rounded border py-1 text-[11px] font-medium transition ${
                          eloMode === m.id
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                            : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {eloMode === 'adaptive' && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="text-[10.5px] text-[var(--sh-text-muted)]">
                        {isNl
                          ? `Past zich automatisch aan jouw berekende Elo (${ratingLedger.currentElo}) aan:`
                          : `Automatically matches your calculated Elo (${ratingLedger.currentElo}):`}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { offset: -75 as AdaptiveEloOffset, label: isNl ? '−75 Mild' : '−75 Mild' },
                            { offset: 0 as AdaptiveEloOffset, label: isNl ? 'Gelijk (0)' : 'Equal (0)' },
                            { offset: 75 as AdaptiveEloOffset, label: isNl ? '+75 Uitdagend' : '+75 Stretch' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.offset}
                            onClick={() => setAdaptiveOffset(opt.offset)}
                            className={`rounded border py-1 text-[10.5px] font-medium transition ${
                              adaptiveOffset === opt.offset
                                ? 'border-[#8A6A3E] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {eloMode === 'manual' && (
                    <div className="pt-1">
                      <input
                        type="range"
                        min={800}
                        max={2850}
                        step={50}
                        value={eloValue}
                        onChange={(e) => setEloValue(Number(e.target.value))}
                        className="w-full accent-[#C99A5B]"
                      />
                      <div className="mt-0.5 flex justify-between text-[10px] text-[var(--sh-text-muted)]">
                        <span>800</span>
                        <span>Club (1600)</span>
                        <span>IM/GM (2850)</span>
                      </div>
                    </div>
                  )}
                </div>

                <SparringPersonaSection
                  isNl={isNl}
                  stylePreset={stylePreset}
                  sparringFocus={sparringFocus}
                  dynamicContempt={dynamicContempt}
                  onSelectPersona={(style, focus, contempt) => {
                    setStylePreset(style);
                    setSparringFocus(focus);
                    setDynamicContempt(contempt);
                  }}
                  onChangeContempt={setDynamicContempt}
                  onChangeFocus={setSparringFocus}
                />

                {/* Rated Toggle + Blunder Coach */}
                <div className="space-y-1.5 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2">
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(ratedDisallowedReason)}
                        onClick={() => setWantRated(false)}
                        className={`rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                          !effectiveRated
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                            : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span>{isNl ? 'Training + Coach' : 'Training + Coach'}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(ratedDisallowedReason)}
                        onClick={() => setWantRated(true)}
                        className={`rounded border px-2 py-1.5 text-[11px] font-medium transition disabled:opacity-40 ${
                          effectiveRated
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                            : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center gap-1.5">
                          <Award className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span>{isNl ? 'Rated Elo-partij' : 'Rated Elo Game'}</span>
                        </span>
                      </button>
                    </div>
                    <div
                      data-testid={ratedDisallowedReason ? 'sparring-unrated-tuning-note' : undefined}
                      className="text-[10px] text-[var(--sh-text-muted)]"
                    >
                      {ratedDisallowedReason
                        ? ratedDisallowedReason
                        : effectiveRated
                          ? isNl
                            ? 'Berekent na afloop je nieuwe Elo (schakel naar Training voor Blunder-Coach & Hints).'
                            : 'Updates your Player Elo after the game (switch to Training for Blunder Coach & Hints).'
                          : isNl
                            ? 'Vrij oefenen met Blunder-Coach en directe Hints.'
                            : 'Unrated practice with Blunder Coach and live Hints.'}
                    </div>
                  </div>

                  {!effectiveRated && (
                    <div className="border-t border-[var(--sh-border-subtle)] pt-1.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[var(--sh-text-secondary)]">
                          {isNl ? 'Blunder-Coach' : 'Blunder Coach'}
                        </span>
                        <span className="text-[10px] text-[var(--sh-text-muted)]">
                          {isNl ? 'Waarschuwt bij fouten' : 'Warns on drops'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'off' as const, label: isNl ? 'Uit' : 'Off' },
                            { id: 'mistakes' as const, label: isNl ? 'Fouten (≥1.2)' : 'Mistakes (≥1.2)' },
                            { id: 'blunders' as const, label: 'Blunders (≥2.2)' },
                          ] as const
                        ).map((c) => (
                          <button
                            key={c.id}
                            onClick={() => setCoachSensitivity(c.id)}
                            className={`rounded border py-1 text-[10.5px] font-medium transition ${
                              coachSensitivity === c.id
                                ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Color & Clocks */}
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-[var(--sh-text-muted)]">
                    {t(lang, 'yourColor')}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'w' as const, label: t(lang, 'white') },
                      { id: 'random' as const, label: t(lang, 'randomColor') },
                      { id: 'b' as const, label: t(lang, 'black') },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setColorChoice(opt.id)}
                        className={`rounded border py-1 font-medium transition ${
                          colorChoice === opt.id
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                            : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-[var(--sh-text-muted)]">
                      {t(lang, 'timeControl')}
                    </label>
                    <select
                      data-testid="sparring-time-control-select"
                      value={timeId}
                      onChange={(e) => setTimeId(e.target.value)}
                      className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)] focus:border-sh-accent focus:outline-none"
                    >
                      {SPARRING_TIME_CONTROL_GROUPS.map((group) => (
                        <optgroup key={group.id} label={isNl ? group.labelNl : group.labelEn}>
                          {group.options.map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {isNl ? tc.labelNl : tc.labelEn}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                      <optgroup label={isNl ? 'Eigen instelling' : 'Custom'}>
                        <option value="custom">
                          {isNl ? 'Custom (min + sec)…' : 'Custom (min + sec)…'}
                        </option>
                        <option value="multistage_custom">
                          {isNl ? 'Meerstaps FIDE…' : 'Multi-stage FIDE…'}
                        </option>
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-[var(--sh-text-muted)]">
                      {t(lang, 'engineThinkTime')}
                    </label>
                    <select
                      value={enginePace}
                      onChange={(e) => setEnginePace(e.target.value as EnginePaceId)}
                      className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)] focus:border-sh-accent focus:outline-none"
                    >
                      {enginePaces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {timeId === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2 text-[11px]">
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Min' : 'Min'}</span>
                      <input
                        type="number"
                        min={1}
                        max={300}
                        data-testid="sparring-custom-min"
                        value={customMin}
                        onChange={(e) => setCustomMin(Number(e.target.value))}
                        className="w-16 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Inc (s)' : 'Inc (s)'}</span>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        data-testid="sparring-custom-inc"
                        value={customIncSec}
                        onChange={(e) => setCustomIncSec(Number(e.target.value))}
                        className="w-16 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                  </div>
                )}

                {timeId === 'multistage_custom' && (
                  <div className="grid grid-cols-2 gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2 text-[11px]">
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Zetten' : 'Moves'}</span>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={stageMoves}
                        onChange={(e) => setStageMoves(Number(e.target.value))}
                        className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Fase 1 (m)' : 'Stage 1 (m)'}</span>
                      <input
                        type="number"
                        min={1}
                        max={300}
                        value={stageMin}
                        onChange={(e) => setStageMin(Number(e.target.value))}
                        className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Bonus (m)' : 'Bonus (m)'}</span>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={stageBonusMin}
                        onChange={(e) => setStageBonusMin(Number(e.target.value))}
                        className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                      <span>{isNl ? 'Inc (s)' : 'Inc (s)'}</span>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={stageIncSec}
                        onChange={(e) => setStageIncSec(Number(e.target.value))}
                        className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                      />
                    </label>
                  </div>
                )}

                <label className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2 py-1.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11.5px] font-medium text-[var(--sh-text-secondary)]">
                      <span>{isNl ? 'Menselijke bedenktijd' : 'Human-like think time'}</span>
                      <InfoPopover label={isNl ? 'Menselijke bedenktijd' : 'Human-like think time'}>
                        {isNl
                          ? 'Schaalt mee met de kloktijd (tot 75s in klassiek), spelfase en stellingsspanning — snelle terugslagen en echte denkpauzes op kritieke zetten.'
                          : 'Scales with clock time (up to 75s in classical), game phase, and tactical tension — fast recaptures and deeper thinks at critical moments.'}
                      </InfoPopover>
                    </div>
                    <div className="text-[10.5px] text-[var(--sh-text-muted)]">
                      {timeId !== 'none'
                        ? (isNl ? 'Schaalt met klok, spelfase & stelling — snelle terugslagen, echte denkpauzes op kritieke zetten' : 'Adapts to clock, phase & position — crisp recaptures, deeper thinks at critical moments')
                        : (isNl ? 'Geen klok actief — varieert natuurlijk per spelfase & stellingcomplexiteit' : 'No clock active — varies naturally by game phase & position complexity')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={humanThinkTime}
                    onChange={(e) => handleToggleHumanThinkTime(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--shamata-accent)]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2 py-1.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[var(--sh-text-secondary)]">
                      <span>{t(lang, 'playFromCurrentPos')}</span>
                      {isProgressedPosition && (
                        <span className="rounded bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-sh-accent-text">
                          {currentTurn === 'w'
                            ? t(lang, 'whiteToMoveLabel')
                            : t(lang, 'blackToMoveLabel')}
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[var(--sh-text-muted)]">
                      {isProgressedPosition
                        ? t(lang, 'playFromCurrentPosHint')
                        : t(lang, 'startingPositionLabel')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={fromCurrentPos}
                    onChange={(e) => setFromCurrentPos(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--shamata-accent)]"
                  />
                </label>

                {isProgressedPosition && effectiveEngineId && (
                  <button
                    type="button"
                    data-testid="spar-this-position-btn"
                    onClick={() => handleStartSparring({ fromCurrent: true, rated: false, color: currentTurn })}
                    className="flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--sh-accent-text)] transition hover:border-[var(--sh-accent-text)]"
                  >
                    <Swords className="h-3.5 w-3.5 shrink-0" />
                    <span>{t(lang, 'sparThisPosition')}</span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : engineMatch && matchStats ? (
          <EngineMatchLiveSection
            lang={lang}
            engineMatch={engineMatch}
            matchStats={matchStats}
            matchSprt={matchSprt}
            onTogglePauseMatchAfterGame={onTogglePauseMatchAfterGame}
            onStopEngineMatch={onStopEngineMatch}
            onExportMatchPgn={onExportMatchPgn}
            onExportMatchPdf={onExportMatchPdf}
            onSwitchToPostMortem={onSwitchToPostMortem}
            onSelectMatchGame={onSelectMatchGame}
            onOpenTournamentModal={() => setTournamentModalOpen(true)}
          />
        ) : (
          <EngineMatchSetupSection
            lang={lang}
            engines={engines}
            hasOpeningBooks={hasOpeningBooks}
            polyglotBooks={polyglotBooks}
            onAddPolyglotBook={onAddPolyglotBook}
            matchSelectedBookId={matchSelectedBookId}
            setMatchSelectedBookId={setMatchSelectedBookId}
            isShamataEngine={isShamataEngine}
            matchFormat={matchFormat}
            setMatchFormat={setMatchFormat}
            tournamentRoster={tournamentRoster}
            setTournamentRoster={setTournamentRoster}
            matchGamesPerPairing={matchGamesPerPairing}
            setMatchGamesPerPairing={setMatchGamesPerPairing}
            contenderAEngineId={contenderAEngineId}
            setContenderAEngineId={setContenderAEngineId}
            contenderAEloLimit={contenderAEloLimit}
            setContenderAEloLimit={setContenderAEloLimit}
            contenderAStyle={contenderAStyle}
            setContenderAStyle={setContenderAStyle}
            contenderBEngineId={contenderBEngineId}
            setContenderBEngineId={setContenderBEngineId}
            contenderBEloLimit={contenderBEloLimit}
            setContenderBEloLimit={setContenderBEloLimit}
            contenderBStyle={contenderBStyle}
            setContenderBStyle={setContenderBStyle}
            matchTotalGames={matchTotalGames}
            setMatchTotalGames={setMatchTotalGames}
            matchTimeMode={matchTimeMode}
            setMatchTimeMode={setMatchTimeMode}
            matchClockPreset={matchClockPreset}
            setMatchClockPreset={setMatchClockPreset}
            matchCustomMin={matchCustomMin}
            setMatchCustomMin={setMatchCustomMin}
            matchCustomIncSec={matchCustomIncSec}
            setMatchCustomIncSec={setMatchCustomIncSec}
            matchMovetimeMs={matchMovetimeMs}
            setMatchMovetimeMs={setMatchMovetimeMs}
            matchOpeningMode={matchOpeningMode}
            setMatchOpeningMode={setMatchOpeningMode}
            matchBookPlies={matchBookPlies}
            setMatchBookPlies={setMatchBookPlies}
            matchSuiteText={matchSuiteText}
            setMatchSuiteText={setMatchSuiteText}
            matchSuiteRandom={matchSuiteRandom}
            setMatchSuiteRandom={setMatchSuiteRandom}
            matchSwapColors={matchSwapColors}
            setMatchSwapColors={setMatchSwapColors}
            matchEqualizeHw={matchEqualizeHw}
            setMatchEqualizeHw={setMatchEqualizeHw}
            matchThreads={matchThreads}
            setMatchThreads={setMatchThreads}
            matchHashMb={matchHashMb}
            setMatchHashMb={setMatchHashMb}
            matchClearHash={matchClearHash}
            setMatchClearHash={setMatchClearHash}
            matchPonder={matchPonder}
            setMatchPonder={setMatchPonder}
            matchAdjudicateDraw={matchAdjudicateDraw}
            setMatchAdjudicateDraw={setMatchAdjudicateDraw}
            matchAdjudicateResign={matchAdjudicateResign}
            setMatchAdjudicateResign={setMatchAdjudicateResign}
            matchSprtEnabled={matchSprtEnabled}
            setMatchSprtEnabled={setMatchSprtEnabled}
            matchSprtElo0={matchSprtElo0}
            setMatchSprtElo0={setMatchSprtElo0}
            matchSprtElo1={matchSprtElo1}
            setMatchSprtElo1={setMatchSprtElo1}
          />
        )}
      </div>

      {/* Sticky Footer Action Button */}
      {panelTab === 'sparring' && !(playSession && playSession.active) && (
        <div className="shrink-0 border-t border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2.5 py-2">
          <button
            disabled={!effectiveEngineId}
            onClick={() => handleStartSparring()}
            className="flex w-full items-center justify-center gap-2 rounded-[var(--sh-radius-btn,3px)] bg-[var(--shamata-accent)] py-2 text-xs font-semibold text-[var(--sh-primary-fg,var(--sh-bg-app))] shadow transition hover:brightness-105 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            <span>
              {effectiveRated
                ? isNl
                  ? 'Start Rated Sparring'
                  : 'Start Rated Sparring'
                : t(lang, 'startSparringBtn')}
            </span>
          </button>
        </div>
      )}

      {panelTab === 'match' && !engineMatch && (
        <div className="shrink-0 border-t border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2.5 py-2">
          <button
            data-testid="start-engine-match-btn"
            disabled={
              engines.length === 0 || (matchFormat !== '1v1' && tournamentRoster.length < 2)
            }
            onClick={handleStartMatch}
            className="flex w-full items-center justify-center gap-2 rounded-[var(--sh-radius-btn,3px)] bg-[var(--shamata-accent)] py-2 text-xs font-semibold text-[var(--sh-primary-fg,var(--sh-bg-app))] shadow transition hover:brightness-105 disabled:opacity-40"
          >
            {matchFormat === '1v1' ? (
              <Bot className="h-3.5 w-3.5" />
            ) : (
              <Trophy className="h-3.5 w-3.5" />
            )}
            <span>
              {matchFormat === '1v1'
                ? isNl
                  ? 'Start Engine Match'
                  : 'Start Engine Match'
                : matchFormat === 'gauntlet'
                  ? `Start Gauntlet (${buildTournamentPairings(matchFormat, tournamentRoster, matchGamesPerPairing).reduce((s, p) => s + p.gamesCount, 0)}G)`
                  : `Start Round-Robin (${buildTournamentPairings(matchFormat, tournamentRoster, matchGamesPerPairing).reduce((s, p) => s + p.gamesCount, 0)}G)`}
            </span>
          </button>
        </div>
      )}

      {engineMatch &&
        engineMatch.config.format &&
        engineMatch.config.format !== '1v1' && (
          <EngineTournamentModal
            open={tournamentModalOpen}
            lang={lang}
            engineMatch={engineMatch}
            onClose={() => setTournamentModalOpen(false)}
            onSelectMatchGame={onSelectMatchGame}
            onExportMatchPgn={onExportMatchPgn}
            onTogglePauseMatchAfterGame={onTogglePauseMatchAfterGame}
            onStopEngineMatch={onStopEngineMatch}
          />
        )}
    </div>
  );
};
