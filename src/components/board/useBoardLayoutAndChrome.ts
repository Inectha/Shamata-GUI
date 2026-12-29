import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { computeBoardLayout } from '../../core/boardLayout';
import { computeIncomingSlideDelta, prefersReducedMotion } from './boardHelpers';
import type {
  BoardBarModeId,
  CoordsPlacementId,
  EffectiveBoardBarLayout,
  PieceRole,
} from '../../types/chess';

interface UseBoardLayoutOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  effectiveShowEvalBar: boolean;
  coordsPlacement: CoordsPlacementId;
  broadcastPresentationActive: boolean;
  boardBarMode: BoardBarModeId;
  showBoardPlayerStrips: boolean;
  showBoardTransportBar: boolean;
  extraBottomBar: React.ReactNode;
  extraBottomBarHeight: number;
  focusActive: boolean;
}

export interface BoardLayoutState {
  boardSize: number;
  effectiveBarLayout: EffectiveBoardBarLayout;
  sideRailWidth: number;
  isNarrowFooter: boolean;
}

export function useBoardLayout({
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
}: UseBoardLayoutOptions): BoardLayoutState {
  const sideRailActiveRef = useRef(false);
  const settledMountRef = useRef(false);
  const lastMeasuredSizeRef = useRef<{ width: number; height: number } | null>(null);
  const [layout, setLayout] = useState<BoardLayoutState>({
    boardSize: 520,
    effectiveBarLayout: 'stacked',
    sideRailWidth: 0,
    isNarrowFooter: false,
  });

  const recomputeLayout = useCallback(
    (width: number, height: number, allowLatchSideRail = settledMountRef.current) => {
      if (width <= 0 || height <= 0) return;
      const next = computeBoardLayout({
        containerWidth: width,
        containerHeight: height,
        showEvalBar: effectiveShowEvalBar,
        coordsPlacement,
        broadcastPresentationActive,
        boardBarMode,
        prevSideRailActive: sideRailActiveRef.current,
        showPlayerStrips: showBoardPlayerStrips,
        showTransportBar: showBoardTransportBar,
        extraBottomBarHeight: extraBottomBar ? extraBottomBarHeight : 0,
      });
      sideRailActiveRef.current = allowLatchSideRail ? next.nextSideRailActive : false;
      setLayout((prev) =>
        prev.boardSize === next.boardSize &&
        prev.effectiveBarLayout === next.effectiveBarLayout &&
        prev.sideRailWidth === next.sideRailWidth &&
        prev.isNarrowFooter === next.isNarrowFooter
          ? prev
          : {
              boardSize: next.boardSize,
              effectiveBarLayout: next.effectiveBarLayout,
              sideRailWidth: next.sideRailWidth,
              isNarrowFooter: next.isNarrowFooter,
            }
      );
    },
    [
      effectiveShowEvalBar,
      coordsPlacement,
      broadcastPresentationActive,
      boardBarMode,
      showBoardPlayerStrips,
      showBoardTransportBar,
      extraBottomBar,
      extraBottomBarHeight,
    ]
  );

  const recomputeLayoutRef = useRef(recomputeLayout);
  recomputeLayoutRef.current = recomputeLayout;

  useLayoutEffect(() => {
    sideRailActiveRef.current = false;
  }, [focusActive, broadcastPresentationActive, boardBarMode]);

  useLayoutEffect(() => {
    settledMountRef.current = false;
  }, [focusActive, broadcastPresentationActive]);

  useEffect(() => {
    settledMountRef.current = false;
    const timerId = window.setTimeout(() => {
      settledMountRef.current = true;
      const el = containerRef.current;
      if (el) {
        const w = el.clientWidth - 24;
        const h = el.clientHeight - 16;
        if (w > 0 && h > 0) {
          lastMeasuredSizeRef.current = { width: w, height: h };
          recomputeLayoutRef.current(w, h, true);
          return;
        }
      }
      if (lastMeasuredSizeRef.current) {
        recomputeLayoutRef.current(
          lastMeasuredSizeRef.current.width,
          lastMeasuredSizeRef.current.height,
          true
        );
      }
    }, 150);
    return () => window.clearTimeout(timerId);
  }, [focusActive, broadcastPresentationActive, containerRef]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        lastMeasuredSizeRef.current = { width, height };
        recomputeLayout(width, height, settledMountRef.current);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [recomputeLayout, containerRef]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!settledMountRef.current && el) {
      const contentWidth = el.clientWidth - 24;
      const contentHeight = el.clientHeight - 16;
      if (contentWidth > 0 && contentHeight > 0) {
        recomputeLayout(contentWidth, contentHeight, false);
        return;
      }
    }
    if (lastMeasuredSizeRef.current) {
      recomputeLayout(
        lastMeasuredSizeRef.current.width,
        lastMeasuredSizeRef.current.height,
        settledMountRef.current
      );
    } else if (el) {
      const contentWidth = el.clientWidth - 24;
      const contentHeight = el.clientHeight - 16;
      if (contentWidth > 0 && contentHeight > 0) {
        recomputeLayout(contentWidth, contentHeight, false);
      }
    }
  }, [recomputeLayout, containerRef]);

  return layout;
}

export function useAppearanceMenuPosition(
  open: boolean,
  setOpen: (v: boolean) => void,
  btnRef: React.RefObject<HTMLButtonElement | null>,
  menuRef: React.RefObject<HTMLDivElement | null>,
  layout: BoardLayoutState
) {
  const [pos, setPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  } | null>(null);

  const updatePos = useCallback(() => {
    const btn = btnRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const menuW = 288;
    const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, rect.right - menuW));
    const topBarSafeOffset = 44;
    const spaceAbove = rect.top - topBarSafeOffset;
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    if (spaceAbove >= 260 || spaceAbove >= spaceBelow) {
      setPos({
        left,
        bottom: Math.max(8, window.innerHeight - rect.top + 6),
        maxHeight: Math.min(window.innerHeight - 52, Math.max(180, spaceAbove)),
      });
    } else {
      setPos({
        left,
        top: Math.max(topBarSafeOffset, rect.bottom + 6),
        maxHeight: Math.min(window.innerHeight - 52, Math.max(180, spaceBelow)),
      });
    }
  }, [btnRef]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePos();
  }, [open, updatePos, layout]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && (menuRef.current?.contains(target) || btnRef.current?.contains(target))) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [open, setOpen, btnRef, menuRef, updatePos]);

  return pos;
}

export function usePromotionKeyboard(
  pendingPromotion: { from: string; to: string } | null,
  promoBtnRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>,
  onPlayMove: (from: string, to: string, role?: PieceRole) => void,
  onClear: () => void,
  onCancel?: () => void
) {
  useEffect(() => {
    if (!pendingPromotion) return;
    promoBtnRefs.current[0]?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCancel?.();
        onClear();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const btns = promoBtnRefs.current.filter(Boolean) as HTMLButtonElement[];
        if (btns.length === 0) return;
        const activeIdx = btns.indexOf(document.activeElement as HTMLButtonElement);
        const dir = e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
        const nextIdx = activeIdx < 0 ? 0 : (activeIdx + dir + btns.length) % btns.length;
        btns[nextIdx]?.focus();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const btns = promoBtnRefs.current.filter(Boolean) as HTMLButtonElement[];
        const activeIdx = btns.indexOf(document.activeElement as HTMLButtonElement);
        const order: PieceRole[] = ['queen', 'rook', 'knight', 'bishop'];
        onPlayMove(pendingPromotion.from, pendingPromotion.to, order[activeIdx >= 0 ? activeIdx : 0] ?? 'queen');
        onClear();
        return;
      }
      const roleMap: Record<string, PieceRole> = {
        q: 'queen', '1': 'queen', r: 'rook', '2': 'rook', n: 'knight', '3': 'knight', b: 'bishop', '4': 'bishop',
      };
      const role = roleMap[e.key.toLowerCase()];
      if (role) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onPlayMove(pendingPromotion.from, pendingPromotion.to, role);
        onClear();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [pendingPromotion, promoBtnRefs, onPlayMove, onClear, onCancel]);
}

export function makeLastMoveSlideKey(
  move: { from?: string; to?: string } | undefined,
  boardFen: string
): string {
  return move?.from && move?.to ? `${move.from}-${move.to}@${boardFen}` : '';
}

/**
 * 150ms GPU-only incoming move slide that NEVER freezes off-square on remount,
 * Dockview workspace switches, Focus Mode toggles, or ResizeObserver updates.
 */
export function useIncomingMoveSlide(params: {
  fen: string;
  lastMove?: { from?: string; to?: string };
  flipped: boolean;
  squarePx: number;
  focusActive: boolean;
  broadcastPresentationActive: boolean;
  suppressSlideMoveRef?: React.RefObject<{ from: string; to: string } | null>;
}): { to: string; dx: number; dy: number } | null {
  const {
    fen,
    lastMove,
    flipped,
    squarePx,
    focusActive,
    broadcastPresentationActive,
    suppressSlideMoveRef,
  } = params;
  const [slidePhase, setSlidePhase] = useState<{ to: string; dx: number; dy: number } | null>(null);
  const prevLastMoveKeyRef = useRef<string>(makeLastMoveSlideKey(lastMove, fen));
  const slideLayoutContextRef = useRef({
    flipped,
    squarePx: 0,
    broadcastPresentationActive,
  });
  slideLayoutContextRef.current = {
    flipped,
    squarePx,
    broadcastPresentationActive,
  };

  // Immediately clear any in-flight slide transform on resize, flip, Focus, or Broadcast toggle
  useEffect(() => {
    setSlidePhase((cur) => (cur !== null ? null : cur));
  }, [squarePx, flipped, focusActive, broadcastPresentationActive]);

  // Trigger slide strictly when (fen, lastMove.from, lastMove.to) advances
  useEffect(() => {
    const key = makeLastMoveSlideKey(lastMove, fen);
    if (!key || key === prevLastMoveKeyRef.current) {
      prevLastMoveKeyRef.current = key;
      setSlidePhase((cur) => (cur !== null ? null : cur));
      return;
    }
    prevLastMoveKeyRef.current = key;
    const suppressed = suppressSlideMoveRef?.current;
    if (
      suppressed &&
      lastMove?.from === suppressed.from &&
      lastMove?.to === suppressed.to
    ) {
      if (suppressSlideMoveRef) suppressSlideMoveRef.current = null;
      setSlidePhase((cur) => (cur !== null ? null : cur));
      return;
    }
    if (suppressSlideMoveRef) suppressSlideMoveRef.current = null;
    const ctx = slideLayoutContextRef.current;
    if (prefersReducedMotion() || ctx.broadcastPresentationActive || ctx.squarePx <= 0) {
      setSlidePhase((cur) => (cur !== null ? null : cur));
      return;
    }
    const delta = computeIncomingSlideDelta(
      lastMove?.from,
      lastMove?.to,
      ctx.flipped,
      ctx.squarePx
    );
    if (!delta || !lastMove?.to) {
      setSlidePhase((cur) => (cur !== null ? null : cur));
      return;
    }
    setSlidePhase({ to: lastMove.to, dx: delta.dx, dy: delta.dy });
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setSlidePhase(null);
      });
    });
    const watchdog = window.setTimeout(() => {
      setSlidePhase(null);
    }, 180);
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      window.clearTimeout(watchdog);
      setSlidePhase(null);
    };
  }, [fen, lastMove?.from, lastMove?.to]);

  return slidePhase;
}
