import { BookOpen, Compass, Database, Microscope } from 'lucide-react';
import React from 'react';
import { t } from '../core/i18n';
import type {
  BroadcastAlert,
  BroadcastBoardGame,
  BroadcastGameLiveSnapshot,
} from '../core/liveBroadcasts';
import type { BoardThemeId, LanguageId, PieceSetId } from '../types/chess';
import { MiniPreviewBoard } from './MiniPreviewBoard';

export interface BroadcastGameCardProps {
  game: BroadcastBoardGame;
  snap: BroadcastGameLiveSnapshot;
  whiteClockText?: string;
  blackClockText?: string;
  flagFallen?: 'w' | 'b' | null;
  isSelected: boolean;
  topAlert?: BroadcastAlert;
  isPrimaryAnalyze: boolean;
  isVertical: boolean;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  lang: LanguageId;
  onSelect: (game: BroadcastBoardGame) => void;
  onAnalyze: (game: BroadcastBoardGame) => void;
  onRepertoire: (game: BroadcastBoardGame) => void;
  onHorizon: (game: BroadcastBoardGame) => void;
  onSaveDb: (game: BroadcastBoardGame) => void;
}

const BroadcastGameCardInner: React.FC<BroadcastGameCardProps> = ({
  game,
  snap,
  whiteClockText,
  blackClockText,
  flagFallen = null,
  isSelected,
  topAlert,
  isPrimaryAnalyze,
  isVertical,
  pieceSet,
  boardTheme,
  lang,
  onSelect,
  onAnalyze,
  onRepertoire,
  onHorizon,
  onSaveDb,
}) => {
  const isNl = lang === 'nl';

  return (
    <div
      style={
        isVertical
          ? { contentVisibility: 'auto', containIntrinsicSize: '72px' }
          : undefined
      }
      className={`flex ${
        isVertical ? 'h-[72px] w-full' : 'h-[78px]'
      } shrink-0 items-center justify-between gap-1 rounded-[4px] border p-1 transition ${
        isSelected
          ? 'border-[var(--sh-accent-text,var(--shamata-accent,#C99A5B))] bg-[var(--sh-bg-elevated)]'
          : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] hover:border-[var(--sh-border-strong)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(game)}
        aria-pressed={isSelected}
        aria-label={
          isNl
            ? `Volg ${game.white} tegen ${game.black} (${game.result})`
            : `Watch ${game.white} vs ${game.black} (${game.result})`
        }
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-[3px] text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--sh-accent-text)]"
      >
        <div className="shrink-0 origin-left scale-95">
          <MiniPreviewBoard
            fen={snap.fen}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            size={52}
          />
        </div>

        <div
          className={`flex h-full ${
            isVertical ? 'min-w-0 flex-1' : 'w-[142px]'
          } min-w-0 flex-col justify-between py-0.5 pr-1`}
        >
          {/* White player row */}
          <div className="flex min-w-0 items-center justify-between gap-1 text-[10.5px]">
            <span className="truncate font-semibold text-[var(--sh-text-primary)]">
              {game.white}
              {game.whiteElo ? (
                <span className="ml-1 font-mono text-[9px] font-normal text-[var(--sh-text-muted)]">
                  {game.whiteElo}
                </span>
              ) : null}
            </span>
            {whiteClockText ? (
              <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-[var(--sh-accent-text)]">
                {whiteClockText}
              </span>
            ) : (
              <span
                title={t(lang, 'broadcastClockUnavailableHint')}
                aria-label={t(lang, 'broadcastClockUnavailableHint')}
                className="shrink-0 font-mono text-[9.5px] tabular-nums text-[var(--sh-text-muted)]/55"
              >
                --:--
              </span>
            )}
          </div>

          {/* Black player row */}
          <div className="flex min-w-0 items-center justify-between gap-1 text-[10.5px]">
            <span className="truncate font-semibold text-[var(--sh-text-secondary)]">
              {game.black}
              {game.blackElo ? (
                <span className="ml-1 font-mono text-[9px] font-normal text-[var(--sh-text-muted)]">
                  {game.blackElo}
                </span>
              ) : null}
            </span>
            {blackClockText ? (
              <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-[var(--sh-accent-text)]">
                {blackClockText}
              </span>
            ) : (
              <span
                title={t(lang, 'broadcastClockUnavailableHint')}
                aria-label={t(lang, 'broadcastClockUnavailableHint')}
                className="shrink-0 font-mono text-[9.5px] tabular-nums text-[var(--sh-text-muted)]/55"
              >
                --:--
              </span>
            )}
          </div>

          {/* Bottom status row: ply/eval + flag/alert + result */}
          <div className="flex min-w-0 items-center justify-between gap-1 text-[9.5px]">
            <div className="flex min-w-0 items-center gap-1">
              {flagFallen ? (
                <span
                  data-testid={`broadcast-flag-badge-${game.id}`}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] px-1 py-0 font-mono text-[8.5px] font-semibold tabular-nums text-[var(--sh-status-danger)]"
                >
                  FLAG · D100
                </span>
              ) : topAlert ? (
                <span
                  title={topAlert.headline}
                  data-testid={`broadcast-card-drama-badge-${game.id}`}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1 py-0 font-mono text-[8.5px] font-semibold tabular-nums text-[var(--sh-text-secondary)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        topAlert.severity === 'critical'
                          ? 'var(--sh-status-danger)'
                          : 'var(--sh-accent-text)',
                    }}
                  />
                  <span>
                    {topAlert.kind === 'eval-swing' ? 'Eval' : 'Clk'}
                    {typeof topAlert.dramaScore === 'number' && topAlert.dramaScore > 0
                      ? ` · D${topAlert.dramaScore}`
                      : ''}
                  </span>
                </span>
              ) : (
                <span className="truncate font-mono text-[var(--sh-text-muted)]">
                  {Math.ceil(snap.plyCount / 2)}m
                </span>
              )}
            </div>
            <span className="shrink-0 font-mono font-bold text-[var(--sh-accent-text)]">
              {game.result || '*'}
            </span>
          </div>
        </div>
      </button>

      {/* Sibling compact 2x2 icon cluster (Analyze Story, Repertoire, Horizon, Database) */}
      <div className="grid shrink-0 grid-cols-2 gap-0.5 border-l border-[var(--sh-border-subtle)] pl-1">
        <button
          type="button"
          data-testid={
            isPrimaryAnalyze
              ? 'broadcast-next-step-analyze'
              : `broadcast-next-step-analyze-${game.id}`
          }
          onClick={() => onAnalyze(game)}
          aria-label={`${t(lang, 'nextStepAnalyzeStory')}: ${game.white} – ${game.black}`}
          title={t(lang, 'nextStepAnalyzeStory')}
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)] transition hover:border-[var(--sh-accent-text)]"
        >
          <Microscope className="h-3 w-3 shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => onRepertoire(game)}
          aria-label={
            isNl
              ? `Opslaan in Repertoire: ${game.white} – ${game.black}`
              : `Save to Repertoire: ${game.white} – ${game.black}`
          }
          title={isNl ? 'Opslaan in Repertoire' : 'Save to Repertoire'}
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-accent-text)]"
        >
          <BookOpen className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => onHorizon(game)}
          aria-label={
            isNl
              ? `Open in Horizon Minimax: ${game.white} – ${game.black}`
              : `Open in Horizon Minimax: ${game.white} – ${game.black}`
          }
          title={isNl ? 'Open in Horizon Minimax' : 'Open in Horizon Minimax'}
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-accent-text)]"
        >
          <Compass className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => onSaveDb(game)}
          aria-label={
            isNl
              ? `Opslaan in Database: ${game.white} – ${game.black}`
              : `Save to Database: ${game.white} – ${game.black}`
          }
          title={isNl ? 'Opslaan in Database' : 'Save to Database'}
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
        >
          <Database className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
};

export const BroadcastGameCard = React.memo(BroadcastGameCardInner);
