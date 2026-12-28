import React from 'react';
import type { EBoardSquareDiff } from '../../core/eboard/types';
import type { StrategicTelemetry } from '../../core/positionTelemetry';
import type {
  BoardTextureId,
  CoordsPlacementId,
  LegalMoveStyleId,
  PieceColor,
  PieceRole,
  PieceSetId,
  PieceShadowId,
} from '../../types/chess';
import type { BOARD_THEMES } from '../ChessPieces';
import { ChessPieceSvg, getSquareSurfaceStyle } from '../ChessPieces';
import { FILES } from './boardHelpers';

interface BoardGridProps {
  flipped: boolean;
  turn: PieceColor;
  pieceBySquare: Map<string, { square: string; color: PieceColor; role: PieceRole }>;
  selectedSquare: string | null;
  lastMove?: { from?: string; to?: string };
  checkedKingSquare: string | null;
  userHighlights: string[];
  userHighlightColors?: Record<string, string>;
  legalTargetMap: Map<string, { to: string; isCapture: boolean; isCastle?: boolean; needsPromotion: boolean }>;
  draggingSquare: string | null;
  draggingMoved: boolean;
  draggingHoverSquare: string | null;
  boardKbFocused: boolean;
  kbCursorSquare: string;
  eboardDiffBySquare: Map<string, EBoardSquareDiff>;
  slidePhase: { to: string; dx: number; dy: number } | null;
  showXRay: boolean;
  telemetry: StrategicTelemetry | null;
  theme: (typeof BOARD_THEMES)[keyof typeof BOARD_THEMES];
  boardTexture: BoardTextureId;
  boardTextureIntensity: number;
  customBoardImg: string | null;
  selectedColor: string;
  checkColor: string;
  coordsPlacement: CoordsPlacementId;
  pieceScale: number;
  pieceShadow: PieceShadowId;
  pieceSet: PieceSetId;
  legalMoveStyle: LegalMoveStyleId;
  canInteractMove: boolean;
  isLightUiTheme: boolean;
  activeMoveBadgeMeta: {
    id: string;
    shape: string;
    glyph: string;
    lightColor: string;
    darkColor: string;
  } | null;
  onSquarePointerDown: (e: React.PointerEvent, square: string) => void;
}

export const BoardGrid: React.FC<BoardGridProps> = ({
  flipped,
  turn,
  pieceBySquare,
  selectedSquare,
  lastMove,
  checkedKingSquare,
  userHighlights,
  userHighlightColors,
  legalTargetMap,
  draggingSquare,
  draggingMoved,
  draggingHoverSquare,
  boardKbFocused,
  kbCursorSquare,
  eboardDiffBySquare,
  slidePhase,
  showXRay,
  telemetry,
  theme,
  boardTexture,
  boardTextureIntensity,
  customBoardImg,
  selectedColor,
  checkColor,
  coordsPlacement,
  pieceScale,
  pieceShadow,
  pieceSet,
  legalMoveStyle,
  canInteractMove,
  isLightUiTheme,
  activeMoveBadgeMeta,
  onSquarePointerDown,
}) => (
  <div className="grid h-full w-full grid-cols-8 grid-rows-8">
    {[0, 1, 2, 3, 4, 5, 6, 7].map((visualRow) =>
      [0, 1, 2, 3, 4, 5, 6, 7].map((visualCol) => {
        const file = flipped ? 7 - visualCol : visualCol;
        const rank = flipped ? visualRow : 7 - visualRow;
        const sq = `${FILES[file]}${rank + 1}`;
        const isLight = (file + rank) % 2 === 1;
        const piece = pieceBySquare.get(sq);
        const isSelected = selectedSquare === sq;
        const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
        const isCheckedKing = checkedKingSquare === sq;
        const isUserHighlighted = userHighlights.includes(sq);
        const target = legalTargetMap.get(sq);
        const isHiddenDuringDrag = draggingMoved && draggingSquare === sq;
        const isDragHoverTarget = draggingMoved && draggingHoverSquare === sq;
        const isKbCursor = boardKbFocused && kbCursorSquare === sq;
        const eboardDiff = eboardDiffBySquare.get(sq);
        const isSlidingArrival = slidePhase && slidePhase.to === sq;

        const sqCtrl = showXRay && telemetry ? telemetry.squares[sq] : null;
        let xRayBg: string | undefined;
        if (sqCtrl && sqCtrl.balance !== 0) {
          const intensity = Math.min(0.36, 0.14 + Math.abs(sqCtrl.balance) * 0.08);
          xRayBg =
            sqCtrl.balance > 0
              ? `rgba(222, 182, 114, ${intensity})`
              : `rgba(104, 162, 188, ${intensity})`;
        }

        return (
          <div
            key={sq}
            data-square={sq}
            onPointerDown={(e) => onSquarePointerDown(e, sq)}
            className="relative flex items-center justify-center"
            style={
              customBoardImg
                ? { background: 'transparent' }
                : getSquareSurfaceStyle(theme, isLight, boardTexture, boardTextureIntensity, visualRow * 8 + visualCol)
            }
          >
            {xRayBg && (
              <div className="pointer-events-none absolute inset-0 transition-colors duration-200" style={{ backgroundColor: xRayBg }} />
            )}
            {sqCtrl?.isHanging && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  boxShadow: 'inset 0 0 0 2.5px rgba(217, 90, 84, 0.88)',
                  backgroundColor: 'rgba(217, 90, 84, 0.14)',
                }}
              />
            )}
            {isLastMove && (
              <div className="pointer-events-none absolute inset-0" style={{ backgroundColor: isLight ? theme.lastMoveLight : theme.lastMoveDark }} />
            )}
            {isSelected && (
              <div className="pointer-events-none absolute inset-0" style={{ backgroundColor: `${selectedColor}73`, boxShadow: `inset 0 0 0 2px ${selectedColor}aa` }} />
            )}
            {isKbCursor && (
              <div data-testid="board-keyboard-cursor" data-cursor-square={sq} className="pointer-events-none absolute inset-[2px] z-[7] rounded-[2px] ring-2 ring-[var(--sh-accent-text)]" />
            )}
            {isDragHoverTarget && (
              <div className="pointer-events-none absolute inset-0 z-[5]" style={{ backgroundColor: target ? 'rgba(201, 154, 91, 0.30)' : 'rgba(236, 231, 223, 0.14)', boxShadow: target ? 'inset 0 0 0 3px var(--sh-accent-text)' : 'inset 0 0 0 2px rgba(236, 231, 223, 0.42)' }} />
            )}
            {isUserHighlighted && (() => {
              const hlColor = userHighlightColors?.[sq] ?? '#D4A253';
              return <div className="pointer-events-none absolute inset-[3px] rounded-full border-2" style={{ borderColor: `${hlColor}d9`, backgroundColor: `${hlColor}33` }} />;
            })()}
            {isCheckedKing && (
              <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle, ${checkColor}d1 15%, ${checkColor}40 62%, transparent 80%)` }} />
            )}
            {coordsPlacement === 'inside' && visualCol === 0 && (
              <span className="pointer-events-none absolute top-0.5 left-1 font-mono text-[10px] font-semibold opacity-75" style={{ color: isLight ? theme.coordOnLight : theme.coordOnDark }}>
                {rank + 1}
              </span>
            )}
            {coordsPlacement === 'inside' && visualRow === 7 && (
              <span className="pointer-events-none absolute right-1 bottom-0.5 font-mono text-[10px] font-semibold opacity-75" style={{ color: isLight ? theme.coordOnLight : theme.coordOnDark }}>
                {FILES[file]}
              </span>
            )}

            {activeMoveBadgeMeta && sq === lastMove?.to && (() => {
              const badgeColor = isLightUiTheme ? activeMoveBadgeMeta.lightColor : activeMoveBadgeMeta.darkColor;
              const glyphY = activeMoveBadgeMeta.shape === 'triangle' ? 14 : 12.2;
              const glyphSize = activeMoveBadgeMeta.glyph.length > 1 ? 9.5 : 12;
              return (
                <div data-testid="board-move-badge" data-classification={activeMoveBadgeMeta.id} aria-hidden="true" className="pointer-events-none absolute top-[2%] right-[2%] z-[8] h-[28%] w-[28%] min-h-[14px] min-w-[14px] max-h-[26px] max-w-[26px]">
                  <svg viewBox="0 0 24 24" className="h-full w-full overflow-visible">
                    {activeMoveBadgeMeta.shape === 'octagon' ? (
                      <polygon points="7.5,2.2 16.5,2.2 21.8,7.5 21.8,16.5 16.5,21.8 7.5,21.8 2.2,16.5 2.2,7.5" fill="var(--sh-bg-panel)" stroke={badgeColor} strokeWidth={2} />
                    ) : activeMoveBadgeMeta.shape === 'triangle' ? (
                      <polygon points="12,2.4 21.8,20.2 2.2,20.2" fill="var(--sh-bg-panel)" stroke={badgeColor} strokeWidth={2} strokeLinejoin="round" />
                    ) : activeMoveBadgeMeta.shape === 'rounded-square' ? (
                      <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="4.2" fill="var(--sh-bg-panel)" stroke={badgeColor} strokeWidth={2} />
                    ) : activeMoveBadgeMeta.shape === 'diamond' ? (
                      <polygon points="12,2 22,12 12,22 2,12" fill="var(--sh-bg-panel)" stroke={badgeColor} strokeWidth={2} strokeLinejoin="round" />
                    ) : (
                      <circle cx="12" cy="12" r="9.6" fill="var(--sh-bg-panel)" stroke={badgeColor} strokeWidth={2} />
                    )}
                    {activeMoveBadgeMeta.id === 'best' ? (
                      <polygon points="12,6.35 13.56,10.41 17.90,10.63 14.52,13.37 15.64,17.57 12,15.20 8.36,17.57 9.48,13.37 6.10,10.63 10.44,10.41" fill={badgeColor} />
                    ) : activeMoveBadgeMeta.id === 'book' ? (
                      <g fill="none" stroke={badgeColor} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 8.6c-1.3-.9-3.1-1.1-4.8-.8v7.6c1.7-.3 3.5-.1 4.8.8" />
                        <path d="M12 8.6c1.3-.9 3.1-1.1 4.8-.8v7.6c-1.7-.3-3.5-.1-4.8.8" />
                        <line x1="12" y1="8.6" x2="12" y2="16.2" />
                      </g>
                    ) : (
                      <text x="12" y={glyphY} textAnchor="middle" dominantBaseline="central" fill={badgeColor} fontFamily="JetBrains Mono, Consolas, monospace" fontWeight={800} fontSize={glyphSize}>
                        {activeMoveBadgeMeta.glyph}
                      </text>
                    )}
                  </svg>
                </div>
              );
            })()}

            {piece && !isHiddenDuringDrag && (
              <div
                className={`${canInteractMove && piece.color === turn ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'} motion-reduce:transition-none`}
                style={{
                  width: `${pieceScale}%`,
                  height: `${pieceScale}%`,
                  transform: isSlidingArrival ? `translate3d(${slidePhase.dx}px, ${slidePhase.dy}px, 0)` : 'translate3d(0, 0, 0)',
                  transition: isSlidingArrival ? 'none' : 'transform 150ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                  ...(eboardDiff?.kind === 'missing'
                    ? { opacity: 0.42, filter: 'saturate(0.22)' }
                    : eboardDiff?.kind === 'wrongPiece'
                      ? { opacity: 0.5 }
                      : {}),
                }}
              >
                <ChessPieceSvg color={piece.color} role={piece.role} set={pieceSet} shadowStyle={pieceShadow} className="h-full w-full" />
              </div>
            )}

            {target && !isDragHoverTarget && (() => {
              const indicatorColor = isLight ? theme.coordOnLight : theme.coordOnDark;
              return (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {target.isCastle ? (
                    <div
                      data-testid={`castle-target-ring-${sq}`}
                      className="h-[84%] w-[84%] rounded-full border-[3px] border-dashed border-[var(--sh-accent-text)] opacity-85"
                    />
                  ) : target.isCapture ? (
                    <div className={`h-[84%] w-[84%] rounded-full ${legalMoveStyle === 'subtle' ? 'border-[2.5px] opacity-55' : 'border-[3.5px] opacity-60'}`} style={{ borderColor: indicatorColor }} />
                  ) : legalMoveStyle === 'ring' ? (
                    <div className="h-[52%] w-[52%] rounded-full border-[3px] opacity-55" style={{ borderColor: indicatorColor }} />
                  ) : legalMoveStyle === 'subtle' ? (
                    <div className="h-[20%] w-[20%] rounded-full opacity-35" style={{ backgroundColor: indicatorColor }} />
                  ) : (
                    <div className="h-[26%] w-[26%] rounded-full opacity-45" style={{ backgroundColor: indicatorColor }} />
                  )}
                </div>
              );
            })()}
          </div>
        );
      })
    )}
  </div>
);
