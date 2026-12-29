import { Palette, X } from 'lucide-react';
import React from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../core/i18n';
import type {
  BoardBarModeId,
  BoardThemeId,
  LanguageId,
  PieceColor,
  PieceRole,
  PieceSetId,
  PlaySession,
  UiThemeId,
} from '../../types/chess';
import { BOARD_THEMES, ChessPieceSvg, PIECE_SETS } from '../ChessPieces';
import { formatClockMs } from './boardHelpers';

interface BoardPlayerStripProps {
  lang: LanguageId;
  side: PieceColor;
  name: string;
  elo?: string;
  isTurn: boolean;
  captured: PieceRole[];
  adv: number;
  pieceSet: PieceSetId;
  playSession: PlaySession | null;
  liveClocks: { white?: string; black?: string; activeTurn?: PieceColor; flagFallen?: PieceColor | null; unavailable?: boolean } | null;
  broadcastPresentationActive: boolean;
  stripWidth: number;
  inSideRail?: boolean;
}

export const BoardPlayerStrip: React.FC<BoardPlayerStripProps> = ({
  lang,
  side,
  name,
  elo,
  isTurn,
  captured,
  adv,
  pieceSet,
  playSession,
  liveClocks,
  broadcastPresentationActive,
  stripWidth,
  inSideRail = false,
}) => {
  const isWhite = side === 'w';
  const clockMs = playSession
    ? isWhite
      ? playSession.whiteTimeMs
      : playSession.blackTimeMs
    : null;
  const hasSparringClock = Boolean(playSession?.timeControl && clockMs !== null);
  const liveClockText =
    !playSession?.timeControl && liveClocks
      ? isWhite
        ? liveClocks.white
        : liveClocks.black
      : undefined;
  const isLiveClockActive = Boolean(liveClockText && liveClocks?.activeTurn === side);
  const liveClockUnavailable = Boolean(
    !playSession?.timeControl && !liveClockText && liveClocks?.unavailable
  );

  const sideDotClass = `h-2.5 w-2.5 shrink-0 rounded-full border transition-all ${
    isWhite
      ? 'border-[var(--sh-border-strong)] bg-[var(--sh-wdl-win)]'
      : 'border-[var(--sh-border-strong)] bg-[var(--sh-wdl-loss)]'
  } ${isTurn ? 'ring-2 ring-[var(--sh-accent-text)]' : 'opacity-70'}`;

  if (inSideRail) {
    const hasSecondRow =
      captured.length > 0 ||
      adv > 0 ||
      hasSparringClock ||
      Boolean(liveClockText) ||
      liveClockUnavailable;

    return (
      <div className="flex w-full min-w-0 flex-col gap-1 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-2 py-1.5">
        <div className="flex min-w-0 items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden py-0.5 pl-1">
            <span className={sideDotClass} />
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium tracking-tight text-[var(--sh-text-primary)]">
              {name || (isWhite ? t(lang, 'white') : t(lang, 'black'))}
            </span>
          </div>
          {elo && (
            <span className="shrink-0 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-[var(--sh-text-secondary)]">
              {elo}
            </span>
          )}
        </div>

        {hasSecondRow && (
          <div className="flex min-w-0 items-center justify-between gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden opacity-95">
              {captured.slice(0, 8).map((role, idx) => (
                <div
                  key={`${role}-${idx}`}
                  className={`-ml-1 h-3.5 w-3.5 shrink-0 first:ml-0 ${
                    isWhite ? 'captured-piece-black' : 'captured-piece-white'
                  }`}
                >
                  <ChessPieceSvg
                    color={isWhite ? 'b' : 'w'}
                    role={role}
                    set={pieceSet}
                    className="h-full w-full"
                  />
                </div>
              ))}
              {adv > 0 && (
                <span className="ml-1 shrink-0 font-mono text-[10.5px] font-medium tabular-nums text-[var(--sh-accent-text)]">
                  +{adv}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center">
              {hasSparringClock && clockMs !== null ? (
                <div
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[12px] font-semibold tracking-wider tabular-nums transition-colors ${
                    isTurn && playSession?.status === 'playing'
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)]'
                  }`}
                >
                  {formatClockMs(clockMs)}
                </div>
              ) : liveClockText ? (
                  <div
                    data-testid={`live-clock-${side}`}
                    className={`inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-mono text-[12px] font-semibold tracking-wider tabular-nums transition-colors ${
                      liveClocks?.flagFallen === side
                        ? 'border-[var(--sh-status-danger)] bg-[var(--sh-status-danger-bg)] text-[var(--sh-status-danger)]'
                        : isLiveClockActive
                          ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                          : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)]'
                    }`}
                  >
                    <span>{liveClockText}</span>
                    {liveClocks?.flagFallen === side && (
                      <span data-testid={`live-clock-flag-${side}`} className="text-[9.5px] font-bold">
                        FLAG
                      </span>
                    )}
                  </div>
              ) : liveClockUnavailable ? (
                  <div
                    data-testid={`live-clock-unavailable-${side}`}
                    title={t(lang, 'broadcastClockUnavailableHint')}
                    aria-label={t(lang, 'broadcastClockUnavailableHint')}
                    className="inline-flex items-center rounded-[2px] border border-[var(--sh-border-subtle)]/70 bg-[var(--sh-bg-surface)]/60 px-1.5 py-0.5 font-mono text-[12px] font-medium tracking-wider tabular-nums text-[var(--sh-text-muted)]/65"
                  >
                    --:--
                  </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={broadcastPresentationActive ? `broadcast-player-strip-${side}` : undefined}
      data-broadcast-presentation={broadcastPresentationActive ? 'true' : undefined}
      className={
        broadcastPresentationActive
          ? 'flex items-center justify-between gap-3 rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-3 py-2 shadow-sm'
          : 'flex items-center justify-between gap-2 px-1 py-1.5'
      }
      style={{ width: stripWidth }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden py-0.5 pl-1">
        <span className={broadcastPresentationActive ? sideDotClass.replace('h-2.5 w-2.5', 'h-3 w-3') : sideDotClass} />
        <span
          className={
            broadcastPresentationActive
              ? 'font-display min-w-0 truncate text-[17px] font-semibold tracking-wide text-[var(--sh-text-primary)] sm:text-[18px]'
              : 'font-display min-w-0 truncate text-[15px] font-semibold tracking-wide text-[var(--sh-text-primary)]'
          }
        >
          {name || (isWhite ? t(lang, 'white') : t(lang, 'black'))}
        </span>
        {elo && (
          <span
            data-testid={broadcastPresentationActive ? `broadcast-elo-${side}` : undefined}
            className={
              broadcastPresentationActive
                ? 'shrink-0 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-2 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-[var(--sh-text-secondary)]'
                : 'shrink-0 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--sh-text-muted)]'
            }
          >
            {elo}
          </span>
        )}
        <div className="ml-1 flex min-w-0 items-center gap-0.5 overflow-hidden opacity-95">
          {captured.slice(0, 10).map((role, idx) => (
            <div
              key={`${role}-${idx}`}
              className={`-ml-1 h-4 w-4 shrink-0 first:ml-0 ${
                isWhite ? 'captured-piece-black' : 'captured-piece-white'
              }`}
            >
              <ChessPieceSvg
                color={isWhite ? 'b' : 'w'}
                role={role}
                set={pieceSet}
                className="h-full w-full"
              />
            </div>
          ))}
          {adv > 0 && (
            <span className="ml-1 shrink-0 font-mono text-[11px] font-medium tabular-nums text-[var(--sh-accent-text)]">
              +{adv}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {hasSparringClock && clockMs !== null ? (
          <div
            className={
              broadcastPresentationActive
                ? `rounded-md border px-3 py-1 font-mono text-[15px] font-bold tracking-wider tabular-nums transition-colors ${
                    isTurn && playSession?.status === 'playing'
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] shadow-sm'
                      : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-secondary)]'
                  }`
                : `rounded-[2px] border px-2.5 py-0.5 font-mono text-[13px] font-semibold tracking-wider tabular-nums transition-colors ${
                    isTurn && playSession?.status === 'playing'
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)]'
                  }`
            }
          >
            {formatClockMs(clockMs)}
          </div>
        ) : liveClockText ? (
            <div
              data-testid={`live-clock-${side}`}
              className={`inline-flex items-center gap-1.5 ${
                broadcastPresentationActive
                  ? `rounded-md border px-3 py-1 font-mono text-[15px] font-bold tracking-wider tabular-nums transition-colors ${
                      liveClocks?.flagFallen === side
                        ? 'border-[var(--sh-status-danger)] bg-[var(--sh-status-danger-bg)] text-[var(--sh-status-danger)] shadow-sm'
                        : isLiveClockActive
                          ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] shadow-sm'
                          : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-secondary)]'
                    }`
                  : `rounded-[2px] border px-2.5 py-0.5 font-mono text-[13px] font-semibold tracking-wider tabular-nums transition-colors ${
                      liveClocks?.flagFallen === side
                        ? 'border-[var(--sh-status-danger)] bg-[var(--sh-status-danger-bg)] text-[var(--sh-status-danger)]'
                        : isLiveClockActive
                          ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                          : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-muted)]'
                    }`
              }`}
            >
              <span>{liveClockText}</span>
              {liveClocks?.flagFallen === side && (
                <span data-testid={`live-clock-flag-${side}`} className="text-[10px] font-bold">
                  FLAG
                </span>
              )}
            </div>
        ) : liveClockUnavailable ? (
            <div
              data-testid={`live-clock-unavailable-${side}`}
              title={t(lang, 'broadcastClockUnavailableHint')}
              aria-label={t(lang, 'broadcastClockUnavailableHint')}
              className={`inline-flex items-center font-mono tracking-wider tabular-nums text-[var(--sh-text-muted)]/65 ${
                broadcastPresentationActive
                  ? 'rounded-md border border-[var(--sh-border-subtle)]/70 bg-[var(--sh-bg-subtle)]/60 px-3 py-1 text-[15px] font-medium'
                  : 'rounded-[2px] border border-[var(--sh-border-subtle)]/70 bg-[var(--sh-bg-surface)]/60 px-2.5 py-0.5 text-[13px] font-medium'
              }`}
            >
              --:--
            </div>
        ) : null}
      </div>
    </div>
  );
};

interface FloatingClocksProps {
  turn: PieceColor;
  playSession: PlaySession | null;
  liveClocks: { white?: string; black?: string; activeTurn?: PieceColor; flagFallen?: PieceColor | null; unavailable?: boolean } | null;
}

export const BoardFloatingClocks: React.FC<FloatingClocksProps> = ({
  turn,
  playSession,
  liveClocks,
}) => {
  const hasSparringClocks = Boolean(
    playSession?.timeControl &&
      (Number.isFinite(playSession.whiteTimeMs) || Number.isFinite(playSession.blackTimeMs))
  );
  return (
    <>
      {hasSparringClocks &&
        (['w', 'b'] as const).map((side) => {
          const ms = side === 'w' ? playSession!.whiteTimeMs : playSession!.blackTimeMs;
          if (!Number.isFinite(ms)) return null;
          const active = playSession!.status === 'playing' && turn === side;
          return (
            <div
              key={side}
              data-testid={`hidden-clock-${side}`}
              className={`pointer-events-none inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[12px] font-semibold tracking-wider tabular-nums shadow-sm transition-colors ${
                active
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                  : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)]'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full border border-[var(--sh-border-strong)] ${
                  side === 'w' ? 'bg-[var(--sh-wdl-win)]' : 'bg-[var(--sh-wdl-loss)]'
                }`}
              />
              <span>{formatClockMs(ms)}</span>
            </div>
          );
        })}

      {!hasSparringClocks &&
        liveClocks &&
        (['w', 'b'] as const).map((side) => {
          const text = side === 'w' ? liveClocks.white : liveClocks.black;
          if (!text) return null;
          const active = liveClocks.activeTurn === side;
          const isFlagged = liveClocks.flagFallen === side;
          return (
            <div
              key={side}
              data-testid={`live-clock-${side}`}
              className={`pointer-events-none inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[12px] font-semibold tracking-wider tabular-nums shadow-sm transition-colors ${
                isFlagged
                  ? 'border-[var(--sh-status-danger)] bg-[var(--sh-status-danger-bg)] text-[var(--sh-status-danger)]'
                  : active
                    ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                    : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)]'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full border border-[var(--sh-border-strong)] ${
                  side === 'w' ? 'bg-[var(--sh-wdl-win)]' : 'bg-[var(--sh-wdl-loss)]'
                }`}
              />
              <span>{text}</span>
              {isFlagged && (
                <span data-testid={`live-clock-flag-${side}`} className="text-[9.5px] font-bold">
                  FLAG
                </span>
              )}
            </div>
          );
        })}
    </>
  );
};

interface PromotionChooserOverlayProps {
  lang: LanguageId;
  color: PieceColor;
  pieceSet: PieceSetId;
  promoBtnRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  onSelect: (role: PieceRole) => void;
  onCancel: () => void;
}

export const PromotionChooserOverlay: React.FC<PromotionChooserOverlayProps> = ({
  lang,
  color,
  pieceSet,
  promoBtnRefs,
  onSelect,
  onCancel,
}) => (
  <div
    className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--sh-bg-app)]/70 backdrop-blur-[2px]"
    role="dialog"
    aria-modal="true"
    aria-label={lang === 'nl' ? 'Kies promotiestuk' : 'Choose promotion piece'}
    onClick={onCancel}
  >
    <div
      className="flex items-center gap-2 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-accent-text)] bg-[var(--sh-bg-surface)] p-2.5 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      {(
        [
          { role: 'queen' as PieceRole, num: '1', letter: 'Q' },
          { role: 'rook' as PieceRole, num: '2', letter: 'R' },
          { role: 'knight' as PieceRole, num: '3', letter: 'N' },
          { role: 'bishop' as PieceRole, num: '4', letter: 'B' },
        ]
      ).map(({ role, num, letter }, idx) => {
        const roleLabel =
          lang === 'nl'
            ? { queen: 'Dame', rook: 'Toren', knight: 'Paard', bishop: 'Loper', king: 'Koning', pawn: 'Pion' }[role]
            : { queen: 'Queen', rook: 'Rook', knight: 'Knight', bishop: 'Bishop', king: 'King', pawn: 'Pawn' }[role];
        return (
          <button
            key={role}
            ref={(el) => {
              promoBtnRefs.current[idx] = el;
            }}
            type="button"
            aria-label={`${roleLabel} (${num} / ${letter})`}
            title={`${roleLabel} (${num} / ${letter})`}
            onClick={() => onSelect(role)}
            className="relative flex h-14 w-14 flex-col items-center justify-center rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] transition hover:border-[var(--sh-accent-text)] hover:bg-[var(--sh-bg-panel)]"
          >
            <ChessPieceSvg color={color} role={role} set={pieceSet} className="h-10 w-10" />
            <span className="absolute right-0.5 bottom-0.5 rounded bg-[var(--sh-bg-panel)] px-1 font-mono text-[8.5px] font-semibold text-[var(--sh-text-muted)]">
              {num}/{letter}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

interface BoardAppearanceMenuProps {
  lang: LanguageId;
  pos: { left: number; top?: number; bottom?: number; maxHeight: number };
  menuRef: React.RefObject<HTMLDivElement | null>;
  boardBarMode: BoardBarModeId;
  onChangeBoardBarMode?: (mode: BoardBarModeId) => void;
  showBoardPlayerStrips: boolean;
  onToggleBoardPlayerStrips?: () => void;
  showBoardTransportBar: boolean;
  onToggleBoardTransportBar?: () => void;
  uiTheme: UiThemeId;
  onChangeUiTheme: (theme: UiThemeId) => void;
  pieceSet: PieceSetId;
  onChangePieceSet: (set: PieceSetId) => void;
  boardTheme: BoardThemeId;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  showEngineArrows: boolean;
  onToggleEngineArrows: () => void;
  showMoveBadge: boolean;
  onToggleMoveBadge?: () => void;
  onOpenThemeStudio?: () => void;
  onClose: () => void;
}

export const BoardAppearanceMenu: React.FC<BoardAppearanceMenuProps> = ({
  lang,
  pos,
  menuRef,
  boardBarMode,
  onChangeBoardBarMode,
  showBoardPlayerStrips,
  onToggleBoardPlayerStrips,
  showBoardTransportBar,
  onToggleBoardTransportBar,
  uiTheme,
  onChangeUiTheme,
  pieceSet,
  onChangePieceSet,
  boardTheme,
  onChangeBoardTheme,
  showEngineArrows,
  onToggleEngineArrows,
  showMoveBadge,
  onToggleMoveBadge,
  onOpenThemeStudio,
  onClose,
}) => {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      style={{
        left: pos.left,
        ...(pos.bottom !== undefined ? { bottom: pos.bottom } : { top: pos.top }),
        maxHeight: pos.maxHeight,
      }}
      className="app-no-drag fixed z-50 max-h-[calc(100vh-52px)] w-72 overflow-y-auto rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-3 shadow-2xl"
    >
      <div className="sticky -top-3 z-10 -mx-3 -mt-3 mb-2 flex items-center justify-between border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-3 pt-3 pb-2">
        <span className="text-[11px] font-semibold tracking-wider text-[var(--sh-accent-text)] uppercase">
          {t(lang, 'studioAppearance')}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="app-no-drag cursor-pointer text-xs text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]"
        >
          {t(lang, 'close')}
        </button>
      </div>

      {onChangeBoardBarMode && (
        <div className="mb-2.5 border-b border-[var(--sh-border-subtle)] pb-2.5">
          <div className="mb-1.5 text-[11px] font-medium text-[var(--sh-text-muted)]">
            {t(lang, 'boardBarsSection')}
          </div>
          <div role="group" aria-label={t(lang, 'boardBarsSection')} className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'auto' as const, label: t(lang, 'boardBarAuto'), title: t(lang, 'boardBarAutoTooltip') },
                { id: 'stacked' as const, label: t(lang, 'boardBarStacked'), title: t(lang, 'boardBarStackedTooltip') },
                { id: 'side_rail' as const, label: t(lang, 'boardBarSideRail'), title: t(lang, 'boardBarSideRailTooltip') },
                { id: 'hidden' as const, label: t(lang, 'boardBarHidden'), title: t(lang, 'boardBarHiddenTooltip') },
              ] as const
            ).map((opt) => {
              const active = boardBarMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`appearance-board-bar-mode-${opt.id}`}
                  aria-pressed={active}
                  title={opt.title}
                  onClick={() => onChangeBoardBarMode(opt.id)}
                  className={`truncate whitespace-nowrap rounded-[2px] border px-1.5 py-1 text-[10.5px] font-medium transition ${
                    active
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {(onToggleBoardPlayerStrips || onToggleBoardTransportBar) && (
            <div
              className={`mt-1.5 grid grid-cols-2 gap-1 ${
                boardBarMode === 'hidden' ? 'pointer-events-none opacity-45' : ''
              }`}
            >
              {onToggleBoardPlayerStrips && (
                <button
                  type="button"
                  data-testid="appearance-toggle-player-strips"
                  aria-pressed={showBoardPlayerStrips}
                  onClick={onToggleBoardPlayerStrips}
                  className={`flex items-center justify-between rounded-[2px] border px-2 py-1 text-[10.5px] font-medium transition ${
                    showBoardPlayerStrips
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)]'
                  }`}
                >
                  <span className="truncate">{t(lang, 'boardShowPlayerStrips')}</span>
                  <span className="ml-1 font-mono text-[10px]">
                    {showBoardPlayerStrips ? '✓' : '—'}
                  </span>
                </button>
              )}
              {onToggleBoardTransportBar && (
                <button
                  type="button"
                  data-testid="appearance-toggle-transport-bar"
                  aria-pressed={showBoardTransportBar}
                  onClick={onToggleBoardTransportBar}
                  className={`flex items-center justify-between rounded-[2px] border px-2 py-1 text-[10.5px] font-medium transition ${
                    showBoardTransportBar
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)]'
                  }`}
                >
                  <span className="truncate">{t(lang, 'boardShowTransportBar')}</span>
                  <span className="ml-1 font-mono text-[10px]">
                    {showBoardTransportBar ? '✓' : '—'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mb-2.5">
        <div className="mb-1.5 text-[11px] font-medium text-[var(--sh-text-muted)]">
          {t(lang, 'interfaceTheme')}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'dark' as const, label: lang === 'nl' ? 'Donker Warm' : 'Dark Warm' },
              { id: 'dark_cool' as const, label: lang === 'nl' ? 'Donker Koel' : 'Dark Cool' },
              { id: 'light' as const, label: lang === 'nl' ? 'Licht Warm' : 'Light Warm' },
              { id: 'light_cool' as const, label: lang === 'nl' ? 'Licht Koel' : 'Light Cool' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeUiTheme(opt.id)}
              className={`rounded border px-2 py-1 text-[11.5px] font-medium transition ${
                uiTheme === opt.id
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                  : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-2.5">
        <div className="mb-1.5 text-[11px] font-medium text-[var(--sh-text-muted)]">
          {t(lang, 'chessPieces')}
        </div>
        <div className="space-y-1">
          {PIECE_SETS.map((ps) => (
            <button
              key={ps.id}
              type="button"
              onClick={() => {
                onChangePieceSet(ps.id);
                if (ps.id === 'custom_tint' && onOpenThemeStudio) {
                  onClose();
                  onOpenThemeStudio();
                }
              }}
              className={`flex w-full items-center gap-2.5 rounded-md border px-2 py-1.5 text-left transition ${
                pieceSet === ps.id
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)]'
                  : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] hover:border-[var(--sh-border-strong)]'
              }`}
            >
              <div className="flex shrink-0 items-center">
                <ChessPieceSvg color="w" role="knight" set={ps.id} className="h-6 w-6" />
                <ChessPieceSvg color="b" role="queen" set={ps.id} className="-ml-1.5 h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="text-[12px] font-medium text-[var(--sh-text-primary)]">
                  {lang === 'nl' ? ps.nameNl : ps.name}
                </div>
                <div className="truncate text-[10px] text-[var(--sh-text-muted)]">
                  {lang === 'nl' ? ps.subtitleNl : ps.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-2.5">
        <div className="mb-1.5 text-[11px] font-medium text-[var(--sh-text-muted)]">
          {t(lang, 'boardTheme')}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {Object.values(BOARD_THEMES).map((bt) => (
            <button
              key={bt.id}
              type="button"
              onClick={() => {
                onChangeBoardTheme(bt.id);
                if (bt.id === 'custom' && onOpenThemeStudio) {
                  onClose();
                  onOpenThemeStudio();
                }
              }}
              className={`flex items-center gap-2 rounded border px-2 py-1.5 text-left text-[11.5px] transition ${
                boardTheme === bt.id
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                  : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)]'
              }`}
            >
              <span className="grid h-4 w-4 shrink-0 grid-cols-2 overflow-hidden rounded-[2px] border border-[var(--sh-border-strong)]">
                <span style={{ backgroundColor: bt.light }} />
                <span style={{ backgroundColor: bt.dark }} />
                <span style={{ backgroundColor: bt.dark }} />
                <span style={{ backgroundColor: bt.light }} />
              </span>
              <span className="truncate">{lang === 'nl' ? bt.nameNl : bt.name}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between border-t border-[var(--sh-border-subtle)] pt-2 text-[11.5px] text-[var(--sh-text-secondary)]">
        <span>{t(lang, 'showArrowsOnBoard')}</span>
        <input
          type="checkbox"
          checked={showEngineArrows}
          onChange={onToggleEngineArrows}
          className="accent-[var(--shamata-accent)]"
        />
      </label>
      {onToggleMoveBadge && (
        <label className="mt-1.5 flex cursor-pointer items-center justify-between text-[11.5px] text-[var(--sh-text-secondary)]">
          <span>{t(lang, 'boardBadgeToggle')}</span>
          <input
            data-testid="board-toggle-move-badge"
            type="checkbox"
            checked={Boolean(showMoveBadge)}
            onChange={onToggleMoveBadge}
            className="accent-[var(--shamata-accent)]"
          />
        </label>
      )}
      {onOpenThemeStudio && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenThemeStudio();
          }}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] py-1.5 text-[11px] font-medium text-[var(--sh-accent-text)] hover:border-[var(--sh-accent-text)]"
        >
          <Palette className="h-3.5 w-3.5" />
          <span>
            {lang === 'nl'
              ? 'Eigen Thema & Kleuren Studio...'
              : 'Custom Theme & Color Studio...'}
          </span>
        </button>
      )}
    </div>,
    document.body
  );
};

export const ExitFocusPill: React.FC<{
  lang: LanguageId;
  faded: boolean;
  onExitFocus: () => void;
}> = ({ lang, faded, onExitFocus }) => (
  <button
    type="button"
    data-testid="exit-focus-pill"
    onClick={onExitFocus}
    aria-label={t(lang, 'exitFocusAriaLabel')}
    title={t(lang, 'exitFocusTooltip')}
    className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-[var(--sh-text-secondary)] shadow-sm transition-[opacity,background-color,color] duration-500 motion-reduce:transition-none hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)] ${
      faded ? 'opacity-0 hover:opacity-100 focus-visible:opacity-100' : 'opacity-100'
    }`}
  >
    <X className="h-3 w-3 shrink-0" />
    <span>{t(lang, 'exitFocusPill')}</span>
  </button>
);
