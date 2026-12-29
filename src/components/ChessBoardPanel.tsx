import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EBoardSquareDiff } from '../core/eboard/types';
import { computeSpoilerLockState } from '../core/studioModeGuards';
import {
  getBoardPieces,
  getCheckedKingSquare,
  getMaterialSummary,
  getStandardLegalTargets,
  getTurnFromFen,
} from '../core/chessRules';
import { evalToWhiteBarPercent, formatEval } from '../core/gmMetrics';
import { useMoveSpeechEnabled } from '../hooks/useMoveSpeech';
import { t } from '../core/i18n';
import type { StrategicTelemetry } from '../core/positionTelemetry';
import { getClassificationMeta } from '../core/moveClassification';
import {
  deriveRefutationSanMoves,
  formatRefutationPlyLabel,
  formatRefutationSanPreview,
} from '../core/refutationArrows';
import { useThrottledLiveRegion } from '../hooks/useThrottledLiveRegion';
import type {
  BoardArrow,
  BoardBarModeId,
  BoardFrameStyleId,
  BoardTextureId,
  BoardThemeId,
  CoordsPlacementId,
  EffectiveBoardBarLayout,
  LanguageId,
  LegalMoveStyleId,
  MoveNode,
  OpeningInfo,
  PieceColor,
  PieceRole,
  PieceSetId,
  PieceShadowId,
  PlaySession,
  ShamataStudioReport,
  UiThemeId,
} from '../types/chess';
import {
  BOARD_THEMES,
  getBoardFrameStyle,
  getCustomBoardImage,
  subscribeCustomBoardImage,
} from './ChessPieces';
import { BoardArrowsLayer, type RenderableBoardArrow } from './board/BoardArrowsLayer';
import {
  BoardFooterStatus,
  BoardStudyTools,
  BoardTransportControls,
} from './board/BoardActionBarSlot';
import {
  BoardAppearanceMenu,
  BoardFloatingClocks,
  BoardPlayerStrip,
  ExitFocusPill,
  PromotionChooserOverlay,
} from './board/BoardChrome';
import { BoardDragGhost, type BoardDragGhostHandle } from './board/BoardDragGhost';
import { BoardEvalBar } from './board/BoardEvalBar';
import { BoardGrid } from './board/BoardGrid';
import { BoardOverlaysSvg } from './board/BoardOverlaysSvg';
import { BoardSanInput } from './board/BoardSanInput';
import {
  useAppearanceMenuPosition,
  useBoardLayout,
  useIncomingMoveSlide,
  usePromotionKeyboard,
} from './board/useBoardLayoutAndChrome';
import { X } from 'lucide-react';
import {
  FILES,
  squareToVisualCoords,
  visualCoordsToSquare,
} from './board/boardHelpers';

interface ChessBoardPanelProps {
  lang: LanguageId;
  fen: string;
  flipped: boolean;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  boardTexture?: BoardTextureId;
  boardTextureIntensity?: number;
  boardFrameStyle?: BoardFrameStyleId;
  coordsPlacement?: CoordsPlacementId;
  pieceScale?: number;
  pieceShadow?: PieceShadowId;
  legalMoveStyle?: LegalMoveStyleId;
  selectedColor?: string;
  checkColor?: string;
  uiTheme: UiThemeId;
  showEngineArrows: boolean;
  currentMoveClassification?: MoveNode['classification'];
  showMoveBadge?: boolean;
  onToggleMoveBadge?: () => void;
  showXRay: boolean;
  blindCalcMode: boolean;
  telemetry: StrategicTelemetry | null;
  shamataReport?: ShamataStudioReport | null;
  isChess960?: boolean;
  chess960Sp?: number | null;
  lastMove?: { from?: string; to?: string };
  engineArrows: BoardArrow[];
  threatArrow: BoardArrow | null;
  hintArrow?: BoardArrow | null;
  isThreatMode: boolean;
  isAnalyzing: boolean;
  isAutoPlaying: boolean;
  showEvalBar?: boolean;
  evalCp: number | null;
  evalMate: number | null;
  wdl?: [number, number, number];
  whiteName: string;
  blackName: string;
  whiteElo?: string;
  blackElo?: string;
  opening: OpeningInfo | null;
  userArrows: BoardArrow[];
  userHighlights: string[];
  userHighlightColors?: Record<string, string>;
  playSession: PlaySession | null;
  liveClocks?: { white?: string; black?: string; activeTurn?: PieceColor; flagFallen?: PieceColor | null; unavailable?: boolean } | null;
  refutationArrows?: BoardArrow[];
  refutationSanMoves?: string[];
  onClearRefutationArrows?: () => void;
  broadcastPresentationActive?: boolean;
  boardBarMode?: BoardBarModeId;
  onChangeBoardBarMode?: (mode: BoardBarModeId) => void;
  showBoardPlayerStrips?: boolean;
  onToggleBoardPlayerStrips?: () => void;
  showBoardTransportBar?: boolean;
  onToggleBoardTransportBar?: () => void;
  focusActive?: boolean;
  onExitFocus?: () => void;
  evalSpoilerLocked?: boolean;
  evalSpoilerBadgeText?: string | null;
  extraBottomBar?: React.ReactNode;
  extraBottomBarHeight?: number;
  canInteractMove?: boolean;
  boardLockReason?: string | null;
  eboardOverlayDiffs?: EBoardSquareDiff[];
  eboardEngineMove?: { from: string; to: string } | null;
  eboardPrefersReducedMotion?: boolean;
  onEBoardCancelPendingPromotion?: () => void;
  onPlayMove: (from: string, to: string, promotion?: PieceRole) => void;
  onUpdateUserShapes: (arrows: BoardArrow[], highlights: string[]) => void;
  onStepStart: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onStepEnd: () => void;
  onToggleAutoPlay: () => void;
  onToggleXRay: () => void;
  onToggleBlindCalc: () => void;
  onFlipBoard: () => void;
  onToggleThreat: () => void;
  onToggleAnalysis: () => void;
  onChangePieceSet: (set: PieceSetId) => void;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  onChangeUiTheme: (theme: UiThemeId) => void;
  onToggleEngineArrows: () => void;
  onSparFromCurrentPosition?: () => void;
  onOpenThemeStudio?: () => void;
}

interface DragState {
  square: string;
  color: PieceColor;
  role: PieceRole;
  startX: number;
  startY: number;
  initialX: number;
  initialY: number;
  moved: boolean;
  hoverSquare: string | null;
  wasAlreadySelected: boolean;
}

export const ChessBoardPanel: React.FC<ChessBoardPanelProps> = ({
  lang,
  fen,
  flipped,
  pieceSet,
  boardTheme,
  boardTexture = 'none',
  boardTextureIntensity = 65,
  boardFrameStyle = 'classic',
  coordsPlacement = 'inside',
  pieceScale = 88,
  pieceShadow = 'soft',
  legalMoveStyle = 'dots',
  selectedColor = '#C99A5B',
  checkColor = '#D2443C',
  uiTheme,
  showEngineArrows,
  currentMoveClassification,
  showMoveBadge = false,
  onToggleMoveBadge,
  showXRay,
  blindCalcMode,
  telemetry,
  shamataReport = null,
  isChess960 = false,
  chess960Sp = null,
  lastMove,
  engineArrows,
  threatArrow,
  hintArrow = null,
  isThreatMode,
  isAnalyzing,
  isAutoPlaying,
  showEvalBar = true,
  evalCp,
  evalMate,
  wdl,
  whiteName,
  blackName,
  whiteElo,
  blackElo,
  opening,
  userArrows,
  userHighlights,
  userHighlightColors,
  playSession,
  liveClocks = null,
  refutationArrows = [],
  refutationSanMoves,
  onClearRefutationArrows,
  broadcastPresentationActive = false,
  boardBarMode = 'auto',
  onChangeBoardBarMode,
  showBoardPlayerStrips = true,
  onToggleBoardPlayerStrips,
  showBoardTransportBar = true,
  onToggleBoardTransportBar,
  focusActive = false,
  onExitFocus,
  evalSpoilerLocked = false,
  evalSpoilerBadgeText = null,
  extraBottomBar = null,
  extraBottomBarHeight = 0,
  canInteractMove = true,
  boardLockReason = null,
  eboardOverlayDiffs,
  eboardEngineMove = null,
  eboardPrefersReducedMotion = false,
  onEBoardCancelPendingPromotion,
  onPlayMove,
  onUpdateUserShapes,
  onStepStart,
  onStepBack,
  onStepForward,
  onStepEnd,
  onToggleAutoPlay,
  onToggleXRay,
  onToggleBlindCalc,
  onFlipBoard,
  onToggleThreat,
  onToggleAnalysis,
  onChangePieceSet,
  onChangeBoardTheme,
  onChangeUiTheme,
  onToggleEngineArrows,
  onSparFromCurrentPosition,
  onOpenThemeStudio,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragGhostRef = useRef<BoardDragGhostHandle>(null);
  const appearanceBtnRef = useRef<HTMLButtonElement>(null);
  const appearanceMenuRef = useRef<HTMLDivElement>(null);
  const promoBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [eboardEngineFadeActive, setEboardEngineFadeActive] = useState(false);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const draggingRef = useRef<DragState | null>(null);
  draggingRef.current = dragging;
  const [boardKbFocused, setBoardKbFocused] = useState(false);
  const [kbCursorSquare, setKbCursorSquare] = useState<string>('e2');
  const [customBoardImg, setCustomBoardImg] = useState<string | null>(() => getCustomBoardImage());
  useEffect(() => subscribeCustomBoardImage(() => setCustomBoardImg(getCustomBoardImage())), []);

  const [rightDragFrom, setRightDragFrom] = useState<string | null>(null);
  const [rightDragCurrent, setRightDragCurrent] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);
  const [showAppearanceMenu, setShowAppearanceMenu] = useState(false);

  const theme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.walnut;
  const turn = getTurnFromFen(fen);
  const pieces = useMemo(() => getBoardPieces(fen), [fen]);
  const pieceBySquare = useMemo(() => new Map(pieces.map((p) => [p.square, p])), [pieces]);
  const checkedKingSquare = useMemo(() => getCheckedKingSquare(fen), [fen]);
  const material = useMemo(() => getMaterialSummary(fen), [fen]);

  const spoilerLock = useMemo(
    () =>
      computeSpoilerLockState({
        blindCalcMode,
        firstPlanEvalSpoilerLocked: evalSpoilerLocked,
      }),
    [blindCalcMode, evalSpoilerLocked]
  );
  const effectiveShowEvalBar = showEvalBar && !blindCalcMode;
  const effectiveShowEngineArrows = showEngineArrows && !spoilerLock.hideEngineArrows;

  const layout = useBoardLayout({
    containerRef,
    effectiveShowEvalBar,
    coordsPlacement,
    broadcastPresentationActive,
    boardBarMode,
    showBoardPlayerStrips,
    showBoardTransportBar,
    extraBottomBar,
    extraBottomBarHeight,
    focusActive,
  });
  const appearanceMenuPos = useAppearanceMenuPosition(
    showAppearanceMenu,
    setShowAppearanceMenu,
    appearanceBtnRef,
    appearanceMenuRef,
    layout
  );
  const clearPendingPromotion = useCallback(() => setPendingPromotion(null), []);
  usePromotionKeyboard(
    pendingPromotion,
    promoBtnRefs,
    onPlayMove,
    clearPendingPromotion,
    onEBoardCancelPendingPromotion
  );

  const { boardSize, effectiveBarLayout, sideRailWidth, isNarrowFooter } = layout;
  const squarePx = boardSize / 8;
  const draggedPiecePx = Math.round(squarePx * 0.94);

  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setDragging(null);
    setRightDragFrom(null);
    setRightDragCurrent(null);
  }, [fen]);

  const suppressSlideMoveRef = useRef<{ from: string; to: string } | null>(null);
  const slidePhase = useIncomingMoveSlide({
    fen,
    lastMove,
    flipped,
    squarePx,
    focusActive,
    broadcastPresentationActive,
    suppressSlideMoveRef,
  });

  // Polite screen-reader announcer (throttled 1.5s, spoiler-suppressed, deduplicated vs Move Speech TTS)
  const [ttsActive] = useMoveSpeechEnabled();
  const srRawAnnouncement = useMemo(() => {
    const parts: string[] = [];
    if (lastMove?.from && lastMove?.to) {
      parts.push(
        lang === 'nl'
          ? `Zet ${lastMove.from} naar ${lastMove.to}`
          : `Move ${lastMove.from} to ${lastMove.to}`
      );
    }
    if (checkedKingSquare) {
      parts.push(lang === 'nl' ? `Schaak op ${checkedKingSquare}` : `Check on ${checkedKingSquare}`);
    }
    return parts.join('. ');
  }, [lastMove?.from, lastMove?.to, checkedKingSquare, lang]);
  const srAnnouncement = useThrottledLiveRegion(
    srRawAnnouncement,
    spoilerLock.suppressLiveRegion || ttsActive,
    1500
  );

  useEffect(() => {
    if (!eboardEngineMove || eboardPrefersReducedMotion || broadcastPresentationActive) {
      setEboardEngineFadeActive(false);
      return;
    }
    setEboardEngineFadeActive(true);
    const timer = window.setTimeout(() => setEboardEngineFadeActive(false), 220);
    return () => window.clearTimeout(timer);
  }, [eboardEngineMove?.from, eboardEngineMove?.to, eboardPrefersReducedMotion, broadcastPresentationActive]);

  const legalTargets = useMemo(() => {
    const activeSq = dragging?.square ?? selectedSquare;
    if (!activeSq || !canInteractMove) return [];
    return getStandardLegalTargets(fen, activeSq, isChess960 ? 'chess960' : 'standard');
  }, [fen, dragging?.square, selectedSquare, canInteractMove, isChess960]);

  const legalTargetMap = useMemo(
    () => new Map(legalTargets.map((tgt) => [tgt.to, tgt])),
    [legalTargets]
  );

  const getSquareAtClientPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return null;
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return visualCoordsToSquare(col, row, flipped);
    },
    [flipped]
  );

  const attemptMove = useCallback(
    (from: string, to: string) => {
      if (!canInteractMove || from === to) return false;
      const targets = getStandardLegalTargets(fen, from, isChess960 ? 'chess960' : 'standard');
      const match = targets.find((tgt) => tgt.to === to);
      if (!match) return false;

      if (match.needsPromotion) {
        const movingPiece = pieceBySquare.get(from);
        setPendingPromotion({
          from,
          to,
          color: movingPiece?.color ?? turn,
        });
        return true;
      }

      onPlayMove(from, to);
      setSelectedSquare(null);
      return true;
    },
    [canInteractMove, fen, isChess960, onPlayMove, pieceBySquare, turn]
  );

  const getSquareRef = useRef(getSquareAtClientPoint);
  getSquareRef.current = getSquareAtClientPoint;
  const attemptMoveRef = useRef(attemptMove);
  attemptMoveRef.current = attemptMove;

  // Isolated ref-driven pointer dragging (zero 64-square React state re-renders on pointermove!)
  const isDragging = dragging !== null;
  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const active = draggingRef.current;
      if (!active) return;
      const dist = Math.hypot(e.clientX - active.startX, e.clientY - active.startY);
      const hoverSq = getSquareRef.current(e.clientX, e.clientY);
      const nextMoved = active.moved || dist >= 4;

      if (nextMoved) {
        dragGhostRef.current?.updatePosition(e.clientX, e.clientY);
      }

      if (nextMoved !== active.moved || hoverSq !== active.hoverSquare) {
        setDragging((prev) =>
          prev
            ? {
                ...prev,
                initialX: e.clientX,
                initialY: e.clientY,
                moved: nextMoved,
                hoverSquare: hoverSq,
              }
            : null
        );
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const active = draggingRef.current;
      if (active) {
        const targetSq = getSquareRef.current(e.clientX, e.clientY);
        if (active.moved && targetSq && targetSq !== active.square) {
          suppressSlideMoveRef.current = { from: active.square, to: targetSq };
          attemptMoveRef.current(active.square, targetSq);
        } else if (!active.moved && active.wasAlreadySelected) {
          setSelectedSquare(null);
        }
      }
      setDragging(null);
    };

    const handlePointerCancel = () => {
      suppressSlideMoveRef.current = null;
      setDragging(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('blur', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('blur', handlePointerCancel);
    };
  }, [isDragging]);

  // Right-click arrows & square highlights
  useEffect(() => {
    if (!rightDragFrom) return;
    const handlePointerMove = (e: PointerEvent) => {
      setRightDragCurrent(getSquareAtClientPoint(e.clientX, e.clientY));
    };
    const finishRightDrag = (e?: PointerEvent) => {
      if (e && e.type === 'pointerup' && e.button !== 2 && !(e.button === 0 && e.ctrlKey)) return;
      const targetSq = e ? getSquareAtClientPoint(e.clientX, e.clientY) : null;
      if (targetSq) {
        if (rightDragFrom === targetSq) {
          const exists = userHighlights.includes(targetSq);
          onUpdateUserShapes(
            userArrows,
            exists ? userHighlights.filter((s) => s !== targetSq) : [...userHighlights, targetSq]
          );
        } else {
          const existsIdx = userArrows.findIndex(
            (a) => a.from === rightDragFrom && a.to === targetSq
          );
          const nextArrows =
            existsIdx >= 0
              ? userArrows.filter((_, idx) => idx !== existsIdx)
              : [
                  ...userArrows,
                  { from: rightDragFrom, to: targetSq, color: '#D4A253', opacity: 0.82, width: 15 },
                ];
          onUpdateUserShapes(nextArrows, userHighlights);
        }
      }
      setRightDragFrom(null);
      setRightDragCurrent(null);
    };
    const handleCancel = () => {
      setRightDragFrom(null);
      setRightDragCurrent(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishRightDrag);
    window.addEventListener('pointercancel', handleCancel);
    window.addEventListener('blur', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishRightDrag);
      window.removeEventListener('pointercancel', handleCancel);
      window.removeEventListener('blur', handleCancel);
    };
  }, [rightDragFrom, flipped, getSquareAtClientPoint, userArrows, userHighlights, onUpdateUserShapes]);

  const handleSquarePointerDown = (e: React.PointerEvent, square: string) => {
    // Handle macOS Ctrl+Click before left-drag piece selection so arrows draw cleanly
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
      e.preventDefault();
      setRightDragFrom(square);
      setRightDragCurrent(square);
      return;
    }
    if (e.button !== 0) return;

    setKbCursorSquare(square);
    if (selectedSquare && legalTargetMap.has(square)) {
      attemptMove(selectedSquare, square);
      return;
    }

    const piece = pieceBySquare.get(square);
    if (piece && piece.color === turn && canInteractMove) {
      e.preventDefault();
      const wasAlreadySelected = selectedSquare === square;
      setSelectedSquare(square);
      setDragging({
        square,
        color: piece.color,
        role: piece.role,
        startX: e.clientX,
        startY: e.clientY,
        initialX: e.clientX,
        initialY: e.clientY,
        moved: false,
        hoverSquare: square,
        wasAlreadySelected,
      });
    } else {
      setSelectedSquare(null);
      if (userArrows.length > 0 || userHighlights.length > 0) {
        onUpdateUserShapes([], []);
      }
    }
  };

  // Main Chessboard Keyboard Move Input (WCAG 2.1.1 A)
  const handleBoardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.currentTarget !== document.activeElement) return;
    const coord = squareToVisualCoords(kbCursorSquare, flipped);
    if (!coord) return;

    if (
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight'
    ) {
      e.preventDefault();
      e.stopPropagation();
      const dCol = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      const dRow = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      const nextSq = visualCoordsToSquare(
        Math.max(0, Math.min(7, coord.col + dCol)),
        Math.max(0, Math.min(7, coord.row + dRow)),
        flipped
      );
      if (nextSq) setKbCursorSquare(nextSq);
      return;
    }

    if (e.key === 'Escape') {
      if (selectedSquare) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedSquare(null);
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!canInteractMove) return;
      if (selectedSquare && legalTargetMap.has(kbCursorSquare)) {
        attemptMove(selectedSquare, kbCursorSquare);
        return;
      }
      const piece = pieceBySquare.get(kbCursorSquare);
      if (piece && piece.color === turn) {
        setSelectedSquare(selectedSquare === kbCursorSquare ? null : kbCursorSquare);
      } else {
        setSelectedSquare(null);
      }
    }
  };

  const hasActiveRefutation =
    !spoilerLock.hideRefutationArrows &&
    Array.isArray(refutationArrows) &&
    refutationArrows.length > 0;

  const isLightUiTheme = uiTheme.startsWith('light');
  const activeMoveBadgeMeta = useMemo(() => {
    if (
      !showMoveBadge ||
      blindCalcMode ||
      evalSpoilerLocked ||
      spoilerLock.hideEngineArrows ||
      broadcastPresentationActive ||
      hasActiveRefutation ||
      !lastMove?.to ||
      !currentMoveClassification ||
      currentMoveClassification === 'good'
    ) {
      return null;
    }
    return getClassificationMeta(currentMoveClassification) ?? null;
  }, [
    showMoveBadge,
    blindCalcMode,
    evalSpoilerLocked,
    spoilerLock.hideEngineArrows,
    broadcastPresentationActive,
    hasActiveRefutation,
    lastMove?.to,
    currentMoveClassification,
  ]);

  const allArrowsToRender = useMemo(() => {
    const list: RenderableBoardArrow[] = [];

    if (effectiveShowEngineArrows) {
      const pairCounts = new Map<string, number>();
      for (const a of engineArrows) {
        const key = `${a.from}-${a.to}`;
        const seen = pairCounts.get(key) ?? 0;
        pairCounts.set(key, seen + 1);
        const baseOpacity = a.opacity ?? 0.78;
        list.push({
          ...a,
          opacity: hasActiveRefutation ? Math.min(0.14, baseOpacity) : baseOpacity,
          offsetPx: seen === 0 ? 0 : seen % 2 === 1 ? 7 : -7,
          kind: 'engine',
        });
      }

      // Iconic Best vs. Practical Human arrow (dashed shaft + ringed H) when human_move !== live MultiPV #1
      const effectiveTopEngineMove = engineArrows[0]
        ? `${engineArrows[0].from}${engineArrows[0].to}`
        : shamataReport?.engine_move;
      if (
        !hasActiveRefutation &&
        shamataReport?.human_move &&
        shamataReport.human_move.length >= 4 &&
        shamataReport.human_move !== effectiveTopEngineMove
      ) {
        list.push({
          from: shamataReport.human_move.slice(0, 2),
          to: shamataReport.human_move.slice(2, 4),
          color: 'var(--sh-status-info)',
          opacity: 0.88,
          width: 12,
          dashed: true,
          label: 'H',
          kind: 'human',
        });
      }
    }

    if (threatArrow && !spoilerLock.hideThreatArrow) {
      list.push({ ...threatArrow, offsetPx: 0, kind: 'threat' });
    }
    if (hintArrow && !spoilerLock.hideHintArrow) {
      list.push({ ...hintArrow, offsetPx: 0, kind: 'hint' });
    }
    for (const ua of userArrows) {
      list.push({ ...ua, offsetPx: 0, kind: 'user' });
    }
    if (rightDragFrom && rightDragCurrent && rightDragFrom !== rightDragCurrent) {
      list.push({
        from: rightDragFrom,
        to: rightDragCurrent,
        color: '#D4A253',
        opacity: 0.55,
        width: 14,
        kind: 'drag',
      });
    }
    return list;
  }, [
    effectiveShowEngineArrows,
    engineArrows,
    hasActiveRefutation,
    shamataReport,
    threatArrow,
    spoilerLock.hideThreatArrow,
    spoilerLock.hideHintArrow,
    hintArrow,
    userArrows,
    rightDragFrom,
    rightDragCurrent,
  ]);

  const eboardDiffBySquare = useMemo(() => {
    const map = new Map<string, EBoardSquareDiff>();
    if (broadcastPresentationActive || !eboardOverlayDiffs) return map;
    for (const d of eboardOverlayDiffs) map.set(d.square, d);
    return map;
  }, [broadcastPresentationActive, eboardOverlayDiffs]);

  const refutationArrowsToRender = useMemo(() => {
    if (!hasActiveRefutation) return [];
    const list: Array<BoardArrow & { offsetPx?: number }> = [];
    const pairCounts = new Map<string, number>();
    for (let idx = 0; idx < refutationArrows.length; idx++) {
      const ra = refutationArrows[idx];
      const key = `${ra.from}-${ra.to}`;
      const seen = pairCounts.get(key) ?? 0;
      pairCounts.set(key, seen + 1);
      list.push({
        ...ra,
        dashed: true,
        label: ra.label ?? String(idx + 1),
        displayLabel: ra.displayLabel ?? ra.label ?? formatRefutationPlyLabel(idx),
        isOpponentReply: ra.isOpponentReply ?? idx % 2 === 1,
        offsetPx: seen === 0 ? 0 : seen % 2 === 1 ? 6 : -6,
      });
    }
    return list;
  }, [hasActiveRefutation, refutationArrows]);

  const refutationSanPreview = useMemo(() => {
    if (!hasActiveRefutation) return '';
    const sans =
      refutationSanMoves && refutationSanMoves.length > 0
        ? refutationSanMoves.slice(0, 4)
        : deriveRefutationSanMoves(fen, refutationArrows);
    return formatRefutationSanPreview(sans);
  }, [hasActiveRefutation, refutationSanMoves, fen, refutationArrows]);

  const whiteBarPct = evalToWhiteBarPercent(evalCp, evalMate);
  const evalText = formatEval(evalCp, evalMate);
  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';
  const stripWidth = effectiveShowEvalBar ? boardSize + 36 : boardSize;
  const footerIconBtnPad = isNarrowFooter ? 'p-1' : 'p-1.5';
  const showExitFocusPill = Boolean(focusActive && onExitFocus);
  const [exitFocusPillFaded, setExitFocusPillFaded] = useState(false);

  useEffect(() => {
    if (!showExitFocusPill) {
      setExitFocusPillFaded(false);
      return;
    }
    setExitFocusPillFaded(false);
    const timer = window.setTimeout(() => setExitFocusPillFaded(true), 2200);
    return () => window.clearTimeout(timer);
  }, [showExitFocusPill]);

  const renderStrip = (side: PieceColor, inSideRail = false) => {
    const isWhite = side === 'w';
    return (
      <BoardPlayerStrip
        lang={lang}
        side={side}
        name={isWhite ? whiteName : blackName}
        elo={isWhite ? whiteElo : blackElo}
        isTurn={turn === side}
        captured={isWhite ? material.capturedByWhite : material.capturedByBlack}
        adv={isWhite ? material.whiteDiff : -material.whiteDiff}
        pieceSet={pieceSet}
        playSession={playSession}
        liveClocks={liveClocks}
        broadcastPresentationActive={broadcastPresentationActive}
        stripWidth={stripWidth}
        inSideRail={inSideRail}
      />
    );
  };

  const clearRefutationPill =
    hasActiveRefutation && onClearRefutationArrows ? (
      <button
        type="button"
        data-testid="clear-refutation-arrows"
        onClick={onClearRefutationArrows}
        title={
          refutationSanPreview
            ? `${t(lang, 'whyNotXClear')} — ${refutationSanPreview}`
            : t(lang, 'whyNotXClear')
        }
        aria-label={t(lang, 'broadcastClearRefutation')}
        className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)]"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: 'var(--sh-status-danger)' }}
        />
        <span className="hidden shrink-0 text-[var(--sh-text-secondary)] sm:inline">
          {t(lang, 'broadcastRefutationLabel')}
        </span>
        {refutationSanPreview && (
          <span
            data-testid="refutation-san-preview"
            className="min-w-0 max-w-[220px] truncate font-mono text-[10px] tabular-nums text-[var(--sh-text-primary)]"
          >
            {refutationSanPreview}
          </span>
        )}
        <X className="h-3 w-3 shrink-0 text-[var(--sh-text-muted)]" />
      </button>
    ) : null;

  const footerStatusContent = (
    <BoardFooterStatus
      lang={lang}
      effectiveBarLayout={effectiveBarLayout}
      isNarrowFooter={isNarrowFooter}
      clearRefutationPill={clearRefutationPill}
      boardLockReason={boardLockReason}
      opening={opening}
      isChess960={isChess960}
      chess960Sp={chess960Sp}
    />
  );

  const footerTransportControls = (
    <BoardTransportControls
      lang={lang}
      footerIconBtnPad={footerIconBtnPad}
      isAutoPlaying={isAutoPlaying}
      onStepStart={onStepStart}
      onStepBack={onStepBack}
      onToggleAutoPlay={onToggleAutoPlay}
      onStepForward={onStepForward}
      onStepEnd={onStepEnd}
    />
  );

  const footerStudyTools = (
    <BoardStudyTools
      lang={lang}
      effectiveBarLayout={effectiveBarLayout}
      isNarrowFooter={isNarrowFooter}
      footerIconBtnPad={footerIconBtnPad}
      isAnalyzing={isAnalyzing}
      isThreatMode={isThreatMode}
      showXRay={showXRay}
      blindCalcMode={blindCalcMode}
      playSession={playSession}
      showAppearanceMenu={showAppearanceMenu}
      appearanceBtnRef={appearanceBtnRef}
      onToggleAnalysis={onToggleAnalysis}
      onToggleThreat={onToggleThreat}
      onToggleXRay={onToggleXRay}
      onToggleBlindCalc={onToggleBlindCalc}
      onFlipBoard={onFlipBoard}
      onSparFromCurrentPosition={onSparFromCurrentPosition}
      onToggleAppearanceMenu={() => setShowAppearanceMenu((v) => !v)}
    />
  );

  const centerStage = (
    <div className="flex items-center gap-2.5">
      {effectiveShowEvalBar && (
        <BoardEvalBar
          lang={lang}
          boardSize={boardSize}
          flipped={flipped}
          evalSpoilerLocked={evalSpoilerLocked}
          evalSpoilerBadgeText={evalSpoilerBadgeText}
          evalCp={evalCp}
          evalMate={evalMate}
          evalText={evalText}
          whiteBarPct={whiteBarPct}
          wdl={wdl}
        />
      )}

      <div className={`relative flex flex-col items-center ${coordsPlacement === 'outside' ? 'ml-3.5' : ''}`}>
        <div
          ref={boardRef}
          data-testid="chessboard-keyboard-root"
          role="application"
          tabIndex={0}
          aria-label={
            lang === 'nl'
              ? `Schaakbord — ${turn === 'w' ? 'Wit' : 'Zwart'} aan zet. Gebruik pijltjestoetsen en Enter om te zetten.`
              : `Chessboard — ${turn === 'w' ? 'White' : 'Black'} to move. Use arrow keys and Enter to play moves.`
          }
          onFocus={() => setBoardKbFocused(true)}
          onBlur={() => setBoardKbFocused(false)}
          onKeyDown={handleBoardKeyDown}
          className="relative overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--sh-accent-text)]"
          style={{
            width: boardSize,
            height: boardSize,
            ...getBoardFrameStyle(theme.border, boardFrameStyle),
            ...(customBoardImg
              ? {
                  backgroundImage: `url("${customBoardImg}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {}),
          }}
        >
          <BoardGrid
            flipped={flipped}
            turn={turn}
            pieceBySquare={pieceBySquare}
            selectedSquare={selectedSquare}
            lastMove={lastMove}
            checkedKingSquare={checkedKingSquare}
            userHighlights={userHighlights}
            userHighlightColors={userHighlightColors}
            legalTargetMap={legalTargetMap}
            draggingSquare={dragging?.square ?? null}
            draggingMoved={Boolean(dragging?.moved)}
            draggingHoverSquare={dragging?.hoverSquare ?? null}
            boardKbFocused={boardKbFocused}
            kbCursorSquare={kbCursorSquare}
            eboardDiffBySquare={eboardDiffBySquare}
            slidePhase={slidePhase}
            showXRay={showXRay}
            telemetry={telemetry}
            theme={theme}
            boardTexture={boardTexture}
            boardTextureIntensity={boardTextureIntensity}
            customBoardImg={customBoardImg}
            selectedColor={selectedColor}
            checkColor={checkColor}
            coordsPlacement={coordsPlacement}
            pieceScale={pieceScale}
            pieceShadow={pieceShadow}
            pieceSet={pieceSet}
            legalMoveStyle={legalMoveStyle}
            canInteractMove={canInteractMove}
            isLightUiTheme={isLightUiTheme}
            activeMoveBadgeMeta={activeMoveBadgeMeta}
            onSquarePointerDown={handleSquarePointerDown}
          />

          <BoardArrowsLayer
            flipped={flipped}
            allArrows={allArrowsToRender}
            hasActiveRefutation={hasActiveRefutation}
            refutationArrows={refutationArrowsToRender}
          />

          <BoardOverlaysSvg
            fen={fen}
            flipped={flipped}
            showXRay={showXRay}
            hidePieceEval={spoilerLock.hidePieceEval}
            broadcastPresentationActive={broadcastPresentationActive}
            shamataReport={shamataReport}
            evalCp={evalCp}
            evalMate={evalMate}
            eboardDiffBySquare={eboardDiffBySquare}
            eboardEngineMove={eboardEngineMove}
            eboardEngineFadeActive={eboardEngineFadeActive}
            eboardPrefersReducedMotion={eboardPrefersReducedMotion}
          />

          {pendingPromotion && (
            <PromotionChooserOverlay
              lang={lang}
              color={pendingPromotion.color}
              pieceSet={pieceSet}
              promoBtnRefs={promoBtnRefs}
              onSelect={(role) => {
                onPlayMove(pendingPromotion.from, pendingPromotion.to, role);
                setPendingPromotion(null);
              }}
              onCancel={() => {
                onEBoardCancelPendingPromotion?.();
                setPendingPromotion(null);
              }}
            />
          )}
        </div>

        {coordsPlacement === 'outside' && (
          <>
            <div className="pointer-events-none absolute top-0 bottom-0 -left-3.5 flex flex-col justify-around font-mono text-[9.5px] font-semibold text-[var(--sh-text-muted)]" style={{ height: boardSize }}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((visualRow) => (
                <span key={visualRow} className="leading-none">
                  {flipped ? visualRow + 1 : 8 - visualRow}
                </span>
              ))}
            </div>
            <div className="pointer-events-none mt-0.5 flex justify-around font-mono text-[9.5px] font-semibold text-[var(--sh-text-muted)]" style={{ width: boardSize }}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((visualCol) => (
                <span key={visualCol} className="leading-none">
                  {FILES[flipped ? 7 - visualCol : visualCol]}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const hasSparringClocks = Boolean(
    playSession?.timeControl &&
      (Number.isFinite(playSession.whiteTimeMs) || Number.isFinite(playSession.blackTimeMs))
  );
  const hasLiveClocks = Boolean(!hasSparringClocks && (liveClocks?.white || liveClocks?.black));
  const hasHiddenClocks = hasSparringClocks || hasLiveClocks;
  const effectiveShowPlayerStrips = broadcastPresentationActive || showBoardPlayerStrips;
  const effectiveShowTransportBar = !broadcastPresentationActive && showBoardTransportBar;
  const showFloatingLeftPills =
    effectiveBarLayout !== 'hidden' &&
    !effectiveShowTransportBar &&
    !broadcastPresentationActive &&
    Boolean(clearRefutationPill || boardLockReason);
  const showFloatingClocks = effectiveBarLayout !== 'hidden' && !effectiveShowPlayerStrips && hasHiddenClocks;

  const outerContainerClass =
    effectiveBarLayout === 'side_rail'
      ? 'relative flex h-full w-full flex-row items-center justify-center gap-3 bg-[var(--sh-bg-subtle)] px-3 py-2 select-none'
      : effectiveBarLayout === 'hidden'
        ? 'relative flex h-full w-full flex-col items-center justify-center bg-[var(--sh-bg-subtle)] px-3 py-2 select-none'
        : `relative flex h-full w-full flex-col items-center justify-between bg-[var(--sh-bg-subtle)] px-3 ${broadcastPresentationActive ? 'py-1.5' : 'py-2'} select-none`;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      data-board-bar-layout={effectiveBarLayout}
      data-broadcast-presentation={broadcastPresentationActive ? 'true' : undefined}
      className={outerContainerClass}
    >
      <div data-testid="board-sr-announcer" role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {srAnnouncement}
      </div>

      {effectiveBarLayout !== 'hidden' && (showExitFocusPill || showFloatingLeftPills || showFloatingClocks) && (
        <div className="pointer-events-none absolute inset-x-2 top-1.5 z-40 flex flex-wrap items-start justify-between gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {showFloatingLeftPills && clearRefutationPill && <div className="pointer-events-auto">{clearRefutationPill}</div>}
            {showFloatingLeftPills && boardLockReason && (
              <span data-testid="board-lock-pill" aria-live="polite" title={boardLockReason} className="inline-flex min-w-0 max-w-[260px] items-center gap-1.5 truncate rounded-full border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-[var(--sh-accent-text)] shadow-sm">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sh-accent-text)]" />
                <span className="min-w-0 truncate whitespace-nowrap">{boardLockReason}</span>
              </span>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {showFloatingClocks && <BoardFloatingClocks turn={turn} playSession={playSession} liveClocks={liveClocks} />}
            {showExitFocusPill && onExitFocus && (
              <div className="pointer-events-auto">
                <ExitFocusPill lang={lang} faded={exitFocusPillFaded} onExitFocus={onExitFocus} />
              </div>
            )}
          </div>
        </div>
      )}

      {effectiveBarLayout === 'stacked' && (
        <>
          {effectiveShowPlayerStrips && <div className="flex w-full flex-col items-center">{renderStrip(topColor, false)}</div>}
          <div className="my-auto flex items-center justify-center">{centerStage}</div>
          {(effectiveShowPlayerStrips || effectiveShowTransportBar || extraBottomBar || (broadcastPresentationActive && clearRefutationPill)) && (
            <div className="flex w-full flex-col items-center gap-1">
              {effectiveShowPlayerStrips && renderStrip(bottomColor, false)}
              {extraBottomBar && <div className="flex w-full justify-center" style={{ maxWidth: stripWidth }}>{extraBottomBar}</div>}
              {broadcastPresentationActive ? (
                clearRefutationPill ? <div className="flex items-center justify-center pt-0.5" style={{ width: stripWidth }}>{clearRefutationPill}</div> : null
              ) : effectiveShowTransportBar ? (
                isNarrowFooter ? (
                  <div className="relative flex min-w-0 max-w-full flex-col gap-1 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-2 py-1" style={{ width: stripWidth }}>
                    <div className="flex w-full min-w-0 items-center border-b border-[var(--sh-border-subtle)] pb-1">{footerStatusContent}</div>
                    <div className="flex w-full min-w-0 max-w-full flex-wrap items-center justify-between gap-x-1 gap-y-1">{footerTransportControls}<BoardSanInput lang={lang} fen={fen} disabled={Boolean(boardLockReason)} onPlayMove={onPlayMove} />{footerStudyTools}</div>
                  </div>
                ) : (
                  <div className="relative flex min-w-0 max-w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-2.5 py-1" style={{ width: stripWidth }}>
                    {footerStatusContent}{footerTransportControls}<BoardSanInput lang={lang} fen={fen} disabled={Boolean(boardLockReason)} onPlayMove={onPlayMove} />{footerStudyTools}
                  </div>
                )
              ) : null}
            </div>
          )}
        </>
      )}

      {effectiveBarLayout === 'side_rail' && (
        <>
          <div className="my-auto flex flex-col items-center justify-center gap-1.5">
            {centerStage}
            {extraBottomBar && <div className="flex w-full justify-center" style={{ maxWidth: stripWidth }}>{extraBottomBar}</div>}
          </div>
          <aside data-testid="board-side-rail" style={{ width: sideRailWidth, maxHeight: boardSize }} className="flex min-h-0 shrink-0 flex-col justify-between gap-2 overflow-y-auto">
            {effectiveShowPlayerStrips && renderStrip(topColor, true)}
            {effectiveShowTransportBar && (
              <div className="flex w-full min-w-0 flex-col gap-1.5 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-2">
                <div className="flex w-full min-w-0 items-center border-b border-[var(--sh-border-subtle)] pb-1.5">{footerStatusContent}</div>
                <div className="flex w-full justify-center">{footerTransportControls}</div>
                <div className="flex w-full justify-center">{footerStudyTools}</div>
              </div>
            )}
            {effectiveShowPlayerStrips && renderStrip(bottomColor, true)}
          </aside>
        </>
      )}

      {effectiveBarLayout === 'hidden' && (
        <>
          {(clearRefutationPill || boardLockReason || hasHiddenClocks || showExitFocusPill) && (
            <div data-testid="board-hidden-overlays" className="pointer-events-none absolute inset-x-2 top-1.5 z-20 flex flex-wrap items-start justify-between gap-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {clearRefutationPill && <div className="pointer-events-auto">{clearRefutationPill}</div>}
                {boardLockReason && (
                  <span data-testid="board-lock-pill" aria-live="polite" title={boardLockReason} className="inline-flex min-w-0 max-w-[260px] items-center gap-1.5 truncate rounded-full border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-[var(--sh-accent-text)] shadow-sm">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sh-accent-text)]" />
                    <span className="min-w-0 truncate whitespace-nowrap">{boardLockReason}</span>
                  </span>
                )}
              </div>
              {(hasHiddenClocks || showExitFocusPill) && (
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  <BoardFloatingClocks turn={turn} playSession={playSession} liveClocks={liveClocks} />
                  {showExitFocusPill && onExitFocus && (
                    <div className="pointer-events-auto">
                      <ExitFocusPill lang={lang} faded={exitFocusPillFaded} onExitFocus={onExitFocus} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <div className="my-auto flex flex-col items-center justify-center gap-1.5">
            {centerStage}
            {extraBottomBar && <div className="flex w-full justify-center" style={{ maxWidth: stripWidth }}>{extraBottomBar}</div>}
          </div>
        </>
      )}

      {showAppearanceMenu && appearanceMenuPos && (
        <BoardAppearanceMenu
          lang={lang}
          pos={appearanceMenuPos}
          menuRef={appearanceMenuRef}
          boardBarMode={boardBarMode}
          onChangeBoardBarMode={onChangeBoardBarMode}
          showBoardPlayerStrips={showBoardPlayerStrips}
          onToggleBoardPlayerStrips={onToggleBoardPlayerStrips}
          showBoardTransportBar={showBoardTransportBar}
          onToggleBoardTransportBar={onToggleBoardTransportBar}
          uiTheme={uiTheme}
          onChangeUiTheme={onChangeUiTheme}
          pieceSet={pieceSet}
          onChangePieceSet={onChangePieceSet}
          boardTheme={boardTheme}
          onChangeBoardTheme={onChangeBoardTheme}
          showEngineArrows={showEngineArrows}
          onToggleEngineArrows={onToggleEngineArrows}
          showMoveBadge={Boolean(showMoveBadge)}
          onToggleMoveBadge={onToggleMoveBadge}
          onOpenThemeStudio={onOpenThemeStudio}
          onClose={() => setShowAppearanceMenu(false)}
        />
      )}

      {dragging && dragging.moved && (
        <BoardDragGhost
          ref={dragGhostRef}
          visible
          color={dragging.color}
          role={dragging.role}
          pieceSet={pieceSet}
          piecePx={draggedPiecePx}
          initialX={dragging.initialX}
          initialY={dragging.initialY}
        />
      )}
    </div>
  );
};
