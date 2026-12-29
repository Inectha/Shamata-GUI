import React, { useMemo } from 'react';
import { getBoardPieces } from '../core/chessRules';
import type { BoardThemeId, PieceSetId } from '../types/chess';
import { BOARD_THEMES, ChessPieceSvg } from './ChessPieces';

interface MiniPreviewBoardProps {
  fen: string;
  flipped?: boolean;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  caption?: string;
  size?: number;
}

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const COLS = [0, 1, 2, 3, 4, 5, 6, 7];

const MiniPreviewBoardInner: React.FC<MiniPreviewBoardProps> = ({
  fen,
  flipped = false,
  pieceSet,
  boardTheme,
  caption,
  size = 176,
}) => {
  const theme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.walnut;
  const isThumbnail = size <= 72;

  const pieceMap = useMemo(() => {
    const pieces = getBoardPieces(fen);
    return new Map(pieces.map((p) => [`${p.file},${p.rank}`, p]));
  }, [fen]);

  return (
    <div
      className={
        isThumbnail
          ? 'rounded-[var(--sh-radius-card,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-0.5'
          : 'rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-2 shadow-2xl'
      }
      style={{ width: size + (isThumbnail ? 6 : 16) }}
    >
      <div
        className="grid grid-cols-8 grid-rows-8 overflow-hidden rounded-[2px] border border-[var(--sh-border-subtle)]"
        style={{ width: size, height: size }}
      >
        {ROWS.map((visualRow) =>
          COLS.map((visualCol) => {
            const file = flipped ? 7 - visualCol : visualCol;
            const rank = flipped ? visualRow : 7 - visualRow;
            const isLight = (file + rank) % 2 === 1;
            const p = pieceMap.get(`${file},${rank}`);
            return (
              <div
                key={`${file}-${rank}`}
                className="relative flex items-center justify-center"
                style={{ backgroundColor: isLight ? theme.light : theme.dark }}
              >
                {p && (
                  <ChessPieceSvg
                    color={p.color}
                    role={p.role}
                    set={pieceSet}
                    className="h-[88%] w-[88%]"
                  />
                )}
              </div>
            );
          })
        )}
      </div>
      {caption && (
        <div className="mt-1.5 truncate text-center font-mono text-[11px] text-[var(--sh-text-secondary)]">
          {caption}
        </div>
      )}
    </div>
  );
};

export const MiniPreviewBoard = React.memo(MiniPreviewBoardInner);
