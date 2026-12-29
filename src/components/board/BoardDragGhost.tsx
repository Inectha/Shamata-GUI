import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { PieceColor, PieceRole, PieceSetId } from '../../types/chess';
import { ChessPieceSvg } from '../ChessPieces';

export interface BoardDragGhostHandle {
  updatePosition: (clientX: number, clientY: number) => void;
}

interface BoardDragGhostProps {
  visible: boolean;
  color: PieceColor;
  role: PieceRole;
  pieceSet: PieceSetId;
  piecePx: number;
  initialX: number;
  initialY: number;
}

/**
 * Ref-driven floating dragged piece portal. Position updates bypass React state
 * via DOM transform + requestAnimationFrame so pointermove never re-renders the 64 squares.
 */
export const BoardDragGhost = React.forwardRef<BoardDragGhostHandle, BoardDragGhostProps>(
  ({ visible, color, role, pieceSet, piecePx, initialX, initialY }, ref) => {
    const elRef = useRef<HTMLDivElement>(null);
    const rafRef = useRef<number | null>(null);
    const pendingPosRef = useRef<{ x: number; y: number }>({ x: initialX, y: initialY });
    const piecePxRef = useRef(piecePx);
    piecePxRef.current = piecePx;

    useImperativeHandle(ref, () => ({
      updatePosition(clientX: number, clientY: number) {
        pendingPosRef.current = { x: clientX, y: clientY };
        if (rafRef.current !== null) return;
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          const el = elRef.current;
          if (!el) return;
          const half = piecePxRef.current / 2;
          const { x, y } = pendingPosRef.current;
          el.style.transform = `translate3d(${x - half}px, ${y - half}px, 0) scale(1.07)`;
        });
      },
    }));

    useEffect(() => {
      return () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, []);

    if (!visible || typeof document === 'undefined') return null;

    return createPortal(
      <div
        ref={elRef}
        data-testid="board-drag-ghost"
        className="pointer-events-none fixed top-0 left-0 z-[9999]"
        style={{
          width: piecePx,
          height: piecePx,
          transform: `translate3d(${initialX - piecePx / 2}px, ${initialY - piecePx / 2}px, 0) scale(1.07)`,
          willChange: 'transform',
          transition: 'filter 70ms ease-out',
        }}
      >
        <ChessPieceSvg color={color} role={role} set={pieceSet} elevated className="h-full w-full" />
      </div>,
      document.body
    );
  }
);

BoardDragGhost.displayName = 'BoardDragGhost';
