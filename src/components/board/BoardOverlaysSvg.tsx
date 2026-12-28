import React, { useMemo } from 'react';
import type { EBoardSquareDiff } from '../../core/eboard/types';
import { normalizePieceEvalSurplus } from '../../core/pieceImpact';
import type { ShamataStudioReport } from '../../types/chess';
import { squareToVisualCoords } from './boardHelpers';

interface BoardOverlaysSvgProps {
  fen: string;
  flipped: boolean;
  showXRay: boolean;
  hidePieceEval: boolean;
  broadcastPresentationActive: boolean;
  shamataReport?: ShamataStudioReport | null;
  evalCp: number | null;
  evalMate: number | null;
  eboardDiffBySquare: Map<string, EBoardSquareDiff>;
  eboardEngineMove: { from: string; to: string } | null;
  eboardEngineFadeActive: boolean;
  eboardPrefersReducedMotion: boolean;
}

/**
 * Renders:
 *  - z-[6]: Normalized piece_eval Surplus X-Ray badges (bottom-left halo, MVP ▲ / Liability ▼)
 *  - z-[18]: Canonical E-Board Okabe-Ito physical diff & engine target overlay
 */
export const BoardOverlaysSvg: React.FC<BoardOverlaysSvgProps> = ({
  fen,
  flipped,
  showXRay,
  hidePieceEval,
  broadcastPresentationActive,
  shamataReport,
  evalCp,
  evalMate,
  eboardDiffBySquare,
  eboardEngineMove,
  eboardEngineFadeActive,
  eboardPrefersReducedMotion,
}) => {
  const pieceImpactBadges = useMemo(() => {
    if (
      !showXRay ||
      hidePieceEval ||
      broadcastPresentationActive ||
      !shamataReport?.piece_eval?.length
    ) {
      return [];
    }
    return normalizePieceEvalSurplus(fen, shamataReport.piece_eval, evalCp, evalMate);
  }, [showXRay, hidePieceEval, broadcastPresentationActive, shamataReport, fen, evalCp, evalMate]);

  return (
    <>
      {pieceImpactBadges.length > 0 && (
        <svg
          data-testid="piece-eval-overlay-layer"
          viewBox="0 0 800 800"
          className="pointer-events-none absolute inset-0 z-[6] h-full w-full"
          aria-hidden="true"
        >
          {pieceImpactBadges.map((badge) => {
            const coord = squareToVisualCoords(badge.sq, flipped);
            if (!coord) return null;
            const cx = coord.col * 100 + 21;
            const cy = coord.row * 100 + 80;
            const isMvp = badge.kind === 'mvp';
            const fill = isMvp
              ? 'var(--sh-xray-mvp)'
              : 'var(--sh-xray-liability)';
            const signText = isMvp ? '▲' : '▼';

            return (
              <g
                key={`pe-${badge.sq}-${badge.kind}`}
                data-piece-impact-kind={badge.kind}
                data-piece-impact-square={badge.sq}
                transform={`translate(${cx}, ${cy})`}
              >
                <rect
                  x={-16}
                  y={-12}
                  width={32}
                  height={24}
                  rx={6}
                  fill="var(--sh-xray-halo)"
                  stroke={fill}
                  strokeWidth={2}
                />
                <text
                  x={0}
                  y={4.5}
                  textAnchor="middle"
                  fill={fill}
                  fontSize={13}
                  fontWeight={800}
                  fontFamily="JetBrains Mono, Consolas, monospace"
                >
                  {signText}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {!broadcastPresentationActive &&
        (eboardDiffBySquare.size > 0 || Boolean(eboardEngineMove)) && (
          <svg
            data-testid="eboard-overlay-layer"
            viewBox="0 0 800 800"
            className="pointer-events-none absolute inset-0 z-[18] h-full w-full"
          >
            <defs>
              <pattern
                id="eboard-extra-hatch"
                width="14"
                height="14"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="14"
                  stroke="var(--sh-xray-liability)"
                  strokeWidth="3"
                  strokeOpacity="0.22"
                />
              </pattern>
            </defs>

            {Array.from(eboardDiffBySquare.values()).map((diff) => {
              const coord = squareToVisualCoords(diff.square, flipped);
              if (!coord) return null;
              const x = coord.col * 100;
              const y = coord.row * 100;
              const color =
                diff.kind === 'missing'
                  ? 'var(--sh-status-warning)'
                  : diff.kind === 'extra'
                    ? 'var(--sh-xray-liability)'
                    : 'var(--sh-status-danger)';
              const glyph =
                diff.kind === 'missing' ? '+' : diff.kind === 'extra' ? '×' : '⇄';
              const dashArray =
                diff.kind === 'missing'
                  ? '10 6'
                  : diff.kind === 'wrongPiece'
                    ? '3 6'
                    : undefined;

              return (
                <g key={`eb-${diff.kind}-${diff.square}`} data-eboard-diff={diff.kind}>
                  {diff.kind === 'extra' && (
                    <rect
                      x={x + 6}
                      y={y + 6}
                      width={88}
                      height={88}
                      rx={4}
                      fill="url(#eboard-extra-hatch)"
                    />
                  )}
                  <rect
                    x={x + 6}
                    y={y + 6}
                    width={88}
                    height={88}
                    rx={4}
                    fill="none"
                    stroke="var(--sh-xray-halo)"
                    strokeWidth={6}
                    strokeDasharray={dashArray}
                  />
                  <rect
                    x={x + 6}
                    y={y + 6}
                    width={88}
                    height={88}
                    rx={4}
                    fill="none"
                    stroke={color}
                    strokeWidth={3}
                    strokeDasharray={dashArray}
                  />
                  <g transform={`translate(${x + 83}, ${y + 17})`}>
                    <circle
                      r={11}
                      fill="var(--sh-xray-halo)"
                      stroke={color}
                      strokeWidth={2}
                    />
                    <text
                      x={0}
                      y={4.5}
                      textAnchor="middle"
                      fill={color}
                      fontSize={14}
                      fontWeight={800}
                      fontFamily="JetBrains Mono, Consolas, monospace"
                    >
                      {glyph}
                    </text>
                  </g>
                </g>
              );
            })}

            {eboardEngineMove && (() => {
              const fromCoord = squareToVisualCoords(eboardEngineMove.from, flipped);
              const toCoord = squareToVisualCoords(eboardEngineMove.to, flipped);
              if (!fromCoord || !toCoord) return null;
              const fx = fromCoord.col * 100;
              const fy = fromCoord.row * 100;
              const tx = toCoord.col * 100;
              const ty = toCoord.row * 100;
              const x1 = fx + 50;
              const y1 = fy + 50;
              const x2 = tx + 50;
              const y2 = ty + 50;
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / len;
              const uy = dy / len;
              const sx = x1 + ux * 18;
              const sy = y1 + uy * 18;
              const tipX = x2 - ux * 16;
              const tipY = y2 - uy * 16;
              const shaftEndX = tipX - ux * 20;
              const shaftEndY = tipY - uy * 20;
              const leftX = shaftEndX - uy * 10;
              const leftY = shaftEndY + ux * 10;
              const rightX = shaftEndX + uy * 10;
              const rightY = shaftEndY - ux * 10;
              const bracketLen = 18;
              const fromCorners = [
                `M${fx + 8},${fy + 8 + bracketLen} L${fx + 8},${fy + 8} L${fx + 8 + bracketLen},${fy + 8}`,
                `M${fx + 92 - bracketLen},${fy + 8} L${fx + 92},${fy + 8} L${fx + 92},${fy + 8 + bracketLen}`,
                `M${fx + 8},${fy + 92 - bracketLen} L${fx + 8},${fy + 92} L${fx + 8 + bracketLen},${fy + 92}`,
                `M${fx + 92 - bracketLen},${fy + 92} L${fx + 92},${fy + 92} L${fx + 92},${fy + 92 - bracketLen}`,
              ];

              return (
                <g
                  key={`${eboardEngineMove.from}-${eboardEngineMove.to}`}
                  data-eboard-engine-move={`${eboardEngineMove.from}${eboardEngineMove.to}`}
                  style={{
                    opacity: eboardEngineFadeActive ? 0.55 : 1,
                    transition: eboardPrefersReducedMotion ? 'none' : 'opacity 220ms ease-out',
                  }}
                >
                  {fromCorners.map((d, idx) => (
                    <g key={idx}>
                      <path
                        d={d}
                        fill="none"
                        stroke="var(--sh-xray-halo)"
                        strokeWidth={6}
                        strokeLinecap="round"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke="var(--sh-xray-mvp)"
                        strokeWidth={3}
                        strokeLinecap="round"
                      />
                    </g>
                  ))}
                  <circle
                    cx={x2}
                    cy={y2}
                    r={34}
                    fill="none"
                    stroke="var(--sh-xray-halo)"
                    strokeWidth={6.5}
                  />
                  <circle
                    cx={x2}
                    cy={y2}
                    r={34}
                    fill="none"
                    stroke="var(--sh-status-info)"
                    strokeWidth={3.5}
                  />
                  <circle
                    cx={x2}
                    cy={y2}
                    r={27}
                    fill="none"
                    stroke="var(--sh-xray-mvp)"
                    strokeWidth={1.8}
                  />
                  <line
                    x1={sx}
                    y1={sy}
                    x2={shaftEndX}
                    y2={shaftEndY}
                    stroke="var(--sh-xray-halo)"
                    strokeWidth={13}
                    strokeLinecap="round"
                  />
                  <line
                    x1={sx}
                    y1={sy}
                    x2={shaftEndX}
                    y2={shaftEndY}
                    stroke="var(--sh-status-info)"
                    strokeWidth={8}
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
                    fill="var(--sh-xray-mvp)"
                    stroke="var(--sh-xray-halo)"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })()}
          </svg>
        )}
    </>
  );
};
