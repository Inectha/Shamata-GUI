import type { BoardArrow, ShamataStudioReport } from '../../types/chess';

export type BoardArrowKind = 'engine' | 'human' | 'threat' | 'hint' | 'user' | 'drag';

export interface RenderableBoardArrow extends BoardArrow {
  offsetPx?: number;
  kind?: BoardArrowKind;
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function squareToVisualCoords(
  square: string,
  flipped: boolean
): { col: number; row: number } | null {
  if (!square || square.length !== 2) return null;
  const file = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rank = Number(square[1]) - 1;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return {
    col: flipped ? 7 - file : file,
    row: flipped ? rank : 7 - rank,
  };
}

export function visualCoordsToSquare(col: number, row: number, flipped: boolean): string | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const file = flipped ? 7 - col : col;
  const rank = flipped ? row : 7 - row;
  return `${FILES[file]}${rank + 1}`;
}

export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0 && clamped < 20000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${secs.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export interface ArrowGeometry {
  len: number;
  ux: number;
  uy: number;
  strokeW: number;
  isShortMove: boolean;
  sx: number;
  sy: number;
  tipX: number;
  tipY: number;
  shaftEndX: number;
  shaftEndY: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
}

export function computeArrowGeometry(
  arrow: BoardArrow & { offsetPx?: number; kind?: string },
  flipped: boolean
): ArrowGeometry | null {
  const fromCoord = squareToVisualCoords(arrow.from, flipped);
  const toCoord = squareToVisualCoords(arrow.to, flipped);
  if (!fromCoord || !toCoord) return null;

  const x1 = fromCoord.col * 100 + 50;
  const y1 = fromCoord.row * 100 + 50;
  const x2 = toCoord.col * 100 + 50;
  const y2 = toCoord.row * 100 + 50;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return null;

  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * (arrow.offsetPx ?? 0);
  const py = ux * (arrow.offsetPx ?? 0);

  const strokeW = arrow.width ?? 14;
  const isShortMove = len <= 115;
  const headLen = strokeW * (isShortMove ? 1.9 : 2.35);
  const headWidth = strokeW * (isShortMove ? 1.85 : 2.0);
  const startInset = isShortMove ? 16 : 20;
  const endInset = isShortMove ? 12 : 14;

  const sx = x1 + ux * startInset + px;
  const sy = y1 + uy * startInset + py;
  const tipX = x2 - ux * endInset + px;
  const tipY = y2 - uy * endInset + py;
  const shaftEndX = tipX - ux * headLen;
  const shaftEndY = tipY - uy * headLen;

  const leftX = shaftEndX - uy * (headWidth / 2);
  const leftY = shaftEndY + ux * (headWidth / 2);
  const rightX = shaftEndX + uy * (headWidth / 2);
  const rightY = shaftEndY - ux * (headWidth / 2);

  return {
    len,
    ux,
    uy,
    strokeW,
    isShortMove,
    sx,
    sy,
    tipX,
    tipY,
    shaftEndX,
    shaftEndY,
    leftX,
    leftY,
    rightX,
    rightY,
  };
}

/**
 * Computes pixel offset (from - to) so an arriving piece can slide smoothly
 * over 150ms using GPU transform only.
 */
export function computeIncomingSlideDelta(
  fromSq: string | undefined,
  toSq: string | undefined,
  flipped: boolean,
  squarePx: number
): { dx: number; dy: number } | null {
  if (!fromSq || !toSq || fromSq === toSq || squarePx <= 0) return null;
  const f = squareToVisualCoords(fromSq, flipped);
  const t = squareToVisualCoords(toSq, flipped);
  if (!f || !t) return null;
  return {
    dx: (f.col - t.col) * squarePx,
    dy: (f.row - t.row) * squarePx,
  };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function buildRenderableBoardArrows(params: {
  effectiveShowEngineArrows: boolean;
  engineArrows: BoardArrow[];
  hasActiveRefutation: boolean;
  shamataReport: ShamataStudioReport | null;
  threatArrow: BoardArrow | null;
  hideThreatArrow: boolean;
  hintArrow: BoardArrow | null;
  hideHintArrow: boolean;
  userArrows: BoardArrow[];
  rightDragFrom: string | null;
  rightDragCurrent: string | null;
}): RenderableBoardArrow[] {
  const {
    effectiveShowEngineArrows,
    engineArrows,
    hasActiveRefutation,
    shamataReport,
    threatArrow,
    hideThreatArrow,
    hintArrow,
    hideHintArrow,
    userArrows,
    rightDragFrom,
    rightDragCurrent,
  } = params;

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

    // Iconic Best vs. Practical Human arrow stabilization:
    // - Never emit a phantom blue H arrow on even-depth PV lag when report.human_move === report.engine_move.
    // - Upgrade PV #1 badge to '1·H' on agreement; upgrade PV #2/#3 in-place to '2·H'/'3·H' instead of overlapping.
    const humanMoveUci = shamataReport?.human_move?.trim() ?? '';
    const reportEngineUci = shamataReport?.engine_move?.trim() ?? '';
    const reportDiverges = Boolean(
      humanMoveUci.length >= 4 && reportEngineUci.length >= 4 && humanMoveUci !== reportEngineUci
    );

    if (!hasActiveRefutation && humanMoveUci.length >= 4) {
      const matchIdx = list.findIndex(
        (a) => a.kind === 'engine' && `${a.from}${a.to}` === humanMoveUci.slice(0, 4)
      );
      if (matchIdx === 0 && !reportDiverges) {
        list[0] = {
          ...list[0],
          displayLabel: '1·H',
        };
      } else if (matchIdx >= 1 && reportDiverges) {
        list[matchIdx] = {
          ...list[matchIdx],
          color: 'var(--sh-status-info)',
          opacity: 0.88,
          width: 12,
          dashed: true,
          displayLabel: `${matchIdx + 1}·H`,
          kind: 'human',
        };
      } else if (matchIdx < 0 && reportDiverges) {
        list.push({
          from: humanMoveUci.slice(0, 2),
          to: humanMoveUci.slice(2, 4),
          color: 'var(--sh-status-info)',
          opacity: 0.88,
          width: 12,
          dashed: true,
          label: 'H',
          kind: 'human',
        });
      }
    }
  }

  if (threatArrow && !hideThreatArrow) {
    list.push({ ...threatArrow, offsetPx: 0, kind: 'threat' });
  }
  if (hintArrow && !hideHintArrow) {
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
}
