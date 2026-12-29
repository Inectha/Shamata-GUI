import React, { useMemo } from 'react';
import { formatRefutationPlyLabel } from '../../core/refutationArrows';
import type { BoardArrow } from '../../types/chess';
import {
  type BoardArrowKind,
  type RenderableBoardArrow,
  computeArrowGeometry,
  squareToVisualCoords,
} from './boardHelpers';

export type { BoardArrowKind, RenderableBoardArrow };

interface BoardArrowsLayerProps {
  flipped: boolean;
  allArrows: RenderableBoardArrow[];
  hasActiveRefutation: boolean;
  refutationArrows: Array<BoardArrow & { offsetPx?: number }>;
}

/**
 * Renders board vector arrows with strict visual hierarchy:
 * Refutation (W) > Threat (T) > User > Engine Best (solid) vs. Practical Human (dashed + ringed H).
 */
export const BoardArrowsLayer: React.FC<BoardArrowsLayerProps> = ({
  flipped,
  allArrows,
  hasActiveRefutation,
  refutationArrows,
}) => {
  const renderSvgArrow = (
    arrow: RenderableBoardArrow,
    key: string,
    forceDashed = false,
    omitBadge = false
  ) => {
    const geom = computeArrowGeometry(arrow, flipped);
    if (!geom) return null;
    const {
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
    } = geom;

    const isHumanChoice = arrow.kind === 'human';
    const isThreat = arrow.kind === 'threat';
    const badgeText = arrow.displayLabel ?? (isHumanChoice ? 'H' : arrow.label);
    const badgeH = isShortMove ? 18 : 22;
    const badgeW = Math.max(badgeH, (badgeText?.length ?? 1) * (isShortMove ? 7.2 : 8.4) + 10);
    const bx = sx + ux * (isShortMove ? 14 : 18);
    const by = sy + uy * (isShortMove ? 14 : 18);
    const dashArray = isHumanChoice
      ? '10 9'
      : isThreat
        ? '12 9'
        : forceDashed || arrow.dashed
          ? '18 12'
          : undefined;
    const targetCoord = isThreat ? squareToVisualCoords(arrow.to, flipped) : null;

    return (
      <g
        key={key}
        opacity={arrow.opacity ?? 0.68}
        data-arrow-kind={arrow.kind}
        data-testid={isHumanChoice ? 'board-human-choice-arrow' : undefined}
      >
        {isThreat && targetCoord && (
          <circle
            cx={targetCoord.col * 100 + 50}
            cy={targetCoord.row * 100 + 50}
            r={38}
            fill="none"
            stroke={arrow.color}
            strokeWidth={3.5}
            strokeDasharray="9 6"
            opacity={0.75}
          />
        )}
        <line
          x1={sx}
          y1={sy}
          x2={shaftEndX}
          y2={shaftEndY}
          stroke={arrow.color}
          strokeWidth={isThreat ? Math.max(7, strokeW * 0.72) : isHumanChoice ? Math.max(9, strokeW * 0.85) : strokeW}
          strokeLinecap="round"
          strokeDasharray={dashArray}
        />
        <polygon
          points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
          fill={isHumanChoice ? 'var(--sh-bg-panel)' : arrow.color}
          stroke={isHumanChoice ? arrow.color : undefined}
          strokeWidth={isHumanChoice ? 3 : undefined}
          strokeLinejoin="round"
        />
        {!omitBadge && badgeText && (
          <g>
            <rect
              x={bx - badgeW / 2}
              y={by - badgeH / 2}
              width={badgeW}
              height={badgeH}
              rx={badgeH / 2}
              fill="var(--sh-bg-panel)"
              stroke={arrow.color}
              strokeWidth={arrow.isOpponentReply ? 1.5 : 2}
              strokeDasharray={arrow.isOpponentReply || isHumanChoice ? '3 2' : undefined}
            />
            <text
              x={bx}
              y={by + (isShortMove ? 3.8 : 4.5)}
              textAnchor="middle"
              fill="var(--sh-text-primary)"
              fontSize={isShortMove ? 11 : 12.5}
              fontWeight={700}
              fontFamily="JetBrains Mono, Consolas, monospace"
            >
              {badgeText}
            </text>
          </g>
        )}
      </g>
    );
  };

  const refutationBadgesToRender = useMemo(() => {
    if (!hasActiveRefutation) return [];
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const items: Array<{
      key: string;
      x: number;
      y: number;
      w: number;
      h: number;
      text: string;
      color: string;
      isOpponentReply: boolean;
      isShortMove: boolean;
      opacity: number;
    }> = [];

    for (let idx = 0; idx < refutationArrows.length; idx++) {
      const arrow = refutationArrows[idx];
      const geom = computeArrowGeometry(arrow, flipped);
      if (!geom) continue;
      const text = arrow.displayLabel ?? arrow.label ?? formatRefutationPlyLabel(idx);
      const isShortMove = geom.isShortMove;
      const h = isShortMove ? 18 : 22;
      const w = Math.max(h, text.length * (isShortMove ? 7.2 : 8.4) + 10);

      const minDist = 12;
      const maxDist = Math.max(
        minDist,
        Math.hypot(geom.shaftEndX - geom.sx, geom.shaftEndY - geom.sy) - h / 2 - 4
      );
      let dist = Math.min(maxDist, isShortMove ? 14 : 18);
      let x = geom.sx + geom.ux * dist;
      let y = geom.sy + geom.uy * dist;

      const step = Math.max(26, Math.ceil(w + 8));
      for (let attempt = 0; attempt < 5; attempt++) {
        const collides = placed.some(
          (p) => Math.abs(p.x - x) < (p.w + w) / 2 + 6 && Math.abs(p.y - y) < (p.h + h) / 2 + 4
        );
        if (!collides || dist >= maxDist) break;
        dist = Math.min(maxDist, dist + step);
        x = geom.sx + geom.ux * dist;
        y = geom.sy + geom.uy * dist;
      }

      placed.push({ x, y, w, h });
      items.push({
        key: `ref-badge-${arrow.from}-${arrow.to}-${idx}`,
        x,
        y,
        w,
        h,
        text,
        color: arrow.color,
        isOpponentReply: Boolean(arrow.isOpponentReply),
        isShortMove,
        opacity: Math.max(0.92, arrow.opacity ?? 0.92),
      });
    }

    return items;
  }, [hasActiveRefutation, refutationArrows, flipped]);

  const arrowBadgesToRender = useMemo(() => {
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const items: Array<{
      key: string;
      x: number;
      y: number;
      w: number;
      h: number;
      text: string;
      color: string;
      isHumanChoice: boolean;
      isOpponentReply: boolean;
      isShortMove: boolean;
      opacity: number;
    }> = [];

    for (let idx = 0; idx < allArrows.length; idx++) {
      const arrow = allArrows[idx];
      const isHumanChoice = arrow.kind === 'human';
      const badgeText = arrow.displayLabel ?? (isHumanChoice ? 'H' : arrow.label);
      if (!badgeText) continue;
      const geom = computeArrowGeometry(arrow, flipped);
      if (!geom) continue;
      const isShortBoardMove = geom.len <= 145;
      const h = isShortBoardMove ? 18 : 22;
      const w = Math.max(h, badgeText.length * (isShortBoardMove ? 7.2 : 8.4) + 10);

      // For 1-square moves (orthogonal 100 or diagonal 141), place badge at the square border midpoint
      // so it sits cleanly between the piece and the arrowhead without obscuring pawns (e.g. d3 -> d4).
      const fromCoord = squareToVisualCoords(arrow.from, flipped);
      let x: number;
      let y: number;
      if (isShortBoardMove && fromCoord) {
        const originX = fromCoord.col * 100 + 50 - geom.uy * (arrow.offsetPx ?? 0);
        const originY = fromCoord.row * 100 + 50 + geom.ux * (arrow.offsetPx ?? 0);
        const dist = Math.min(50, Math.max(30, geom.len * 0.5));
        x = originX + geom.ux * dist;
        y = originY + geom.uy * dist;
      } else {
        x = geom.sx + geom.ux * 18;
        y = geom.sy + geom.uy * 18;
      }

      const maxDist = Math.max(
        24,
        Math.hypot(geom.shaftEndX - geom.sx, geom.shaftEndY - geom.sy) - h / 2 - 4
      );
      let curDist = Math.hypot(x - geom.sx, y - geom.sy);
      const step = Math.max(26, Math.ceil(w + 8));
      for (let attempt = 0; attempt < 5; attempt++) {
        const collides = placed.some(
          (p) => Math.abs(p.x - x) < (p.w + w) / 2 + 6 && Math.abs(p.y - y) < (p.h + h) / 2 + 4
        );
        if (!collides || curDist >= maxDist) break;
        curDist = Math.min(maxDist, curDist + step);
        x = geom.sx + geom.ux * curDist;
        y = geom.sy + geom.uy * curDist;
      }
      placed.push({ x, y, w, h });

      const rawOpacity = arrow.opacity ?? 0.85;
      // Never dim numeric/H badges down to 30% on PV #3; keep crisp legibility while preserving faint shaft hierarchy
      const badgeOpacity = hasActiveRefutation
        ? Math.max(0.28, rawOpacity)
        : Math.max(arrow.kind === 'engine' && badgeText === '3' ? 0.8 : 0.9, rawOpacity);

      items.push({
        key: `arrow-badge-${arrow.from}-${arrow.to}-${arrow.kind ?? 'a'}-${idx}`,
        x,
        y,
        w,
        h,
        text: badgeText,
        color: arrow.color,
        isHumanChoice,
        isOpponentReply: Boolean(arrow.isOpponentReply),
        isShortMove: isShortBoardMove,
        opacity: badgeOpacity,
      });
    }

    return items;
  }, [allArrows, flipped, hasActiveRefutation]);

  return (
    <>
      <svg
        data-testid="board-arrows-layer"
        viewBox="0 0 800 800"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <g data-layer="shafts">
          {allArrows.map((arrow, idx) =>
            renderSvgArrow(arrow, `${arrow.from}-${arrow.to}-${arrow.kind ?? 'a'}-${idx}`, false, true)
          )}
        </g>
        <g data-layer="badges">
          {arrowBadgesToRender.map((badge) => (
            <g
              key={badge.key}
              opacity={badge.opacity}
              data-testid={badge.isHumanChoice ? 'board-human-choice-badge' : undefined}
              data-badge-text={badge.text}
            >
              <rect
                x={badge.x - badge.w / 2}
                y={badge.y - badge.h / 2}
                width={badge.w}
                height={badge.h}
                rx={badge.h / 2}
                fill="var(--sh-bg-panel)"
                stroke={badge.color}
                strokeWidth={badge.isOpponentReply ? 1.5 : 2}
                strokeDasharray={badge.isOpponentReply || badge.isHumanChoice ? '3 2' : undefined}
              />
              <text
                x={badge.x}
                y={badge.y + (badge.isShortMove ? 3.8 : 4.5)}
                textAnchor="middle"
                fill="var(--sh-text-primary)"
                fontSize={badge.isShortMove ? 11 : 12.5}
                fontWeight={700}
                fontFamily="JetBrains Mono, Consolas, monospace"
              >
                {badge.text}
              </text>
            </g>
          ))}
        </g>
      </svg>

      {hasActiveRefutation && (
        <svg
          data-testid="refutation-arrows-layer"
          viewBox="0 0 800 800"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        >
          <g data-layer="shafts">
            {[...refutationArrows].reverse().map((arrow, revIdx) => {
              const origIdx = refutationArrows.length - 1 - revIdx;
              return renderSvgArrow(arrow, `ref-${arrow.from}-${arrow.to}-${origIdx}`, true, true);
            })}
          </g>
          <g data-layer="badges">
            {[...refutationBadgesToRender].reverse().map((badge) => (
              <g
                key={badge.key}
                opacity={badge.opacity}
                data-reply={badge.isOpponentReply ? 'true' : 'false'}
              >
                <rect
                  x={badge.x - badge.w / 2}
                  y={badge.y - badge.h / 2}
                  width={badge.w}
                  height={badge.h}
                  rx={badge.h / 2}
                  fill={
                    badge.isOpponentReply
                      ? 'var(--sh-bg-panel)'
                      : `color-mix(in srgb, ${badge.color} 18%, var(--sh-bg-panel))`
                  }
                  stroke={badge.color}
                  strokeWidth={badge.isOpponentReply ? 1.5 : 2}
                  strokeDasharray={badge.isOpponentReply ? '3 2' : undefined}
                />
                <text
                  x={badge.x}
                  y={badge.y + (badge.isShortMove ? 3.8 : 4.5)}
                  textAnchor="middle"
                  fill="var(--sh-text-primary)"
                  fontSize={badge.isShortMove ? 11 : 12.5}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, Consolas, monospace"
                >
                  {badge.text}
                </text>
              </g>
            ))}
          </g>
        </svg>
      )}
    </>
  );
};
