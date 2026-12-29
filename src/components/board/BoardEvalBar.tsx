import { Lock } from 'lucide-react';
import React from 'react';
import { t } from '../../core/i18n';
import type { LanguageId } from '../../types/chess';

interface BoardEvalBarProps {
  lang: LanguageId;
  boardSize: number;
  flipped: boolean;
  evalSpoilerLocked: boolean;
  evalSpoilerBadgeText: string | null;
  evalCp: number | null;
  evalMate: number | null;
  evalText: string;
  whiteBarPct: number;
  wdl?: [number, number, number];
}

export const BoardEvalBar: React.FC<BoardEvalBarProps> = ({
  lang,
  boardSize,
  flipped,
  evalSpoilerLocked,
  evalSpoilerBadgeText,
  evalCp,
  evalMate,
  evalText,
  whiteBarPct,
  wdl,
}) => (
  <div
    data-eval-bar="true"
    data-spoiler-locked={evalSpoilerLocked ? 'true' : undefined}
    aria-hidden={evalSpoilerLocked ? 'true' : undefined}
    className="relative flex w-[26px] flex-col overflow-hidden rounded-[4px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] shadow-inner"
    style={{ height: boardSize }}
    title={
      evalSpoilerLocked
        ? (evalSpoilerBadgeText ?? t(lang, 'firstPlanSpoilerBadge'))
        : `Evaluation: ${evalText}${
            wdl
              ? ` | W ${(wdl[0] / 10).toFixed(0)}% · D ${(wdl[1] / 10).toFixed(0)}% · L ${(wdl[2] / 10).toFixed(0)}%`
              : ''
          }`
    }
  >
    {evalSpoilerLocked ? (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--sh-bg-subtle)] opacity-75">
        <Lock className="h-3.5 w-3.5 text-[var(--sh-accent-text)]" />
        {evalSpoilerBadgeText && (
          <span
            style={{ writingMode: 'vertical-rl' }}
            className="rotate-180 font-mono text-[9px] font-medium tracking-wider whitespace-nowrap text-[var(--sh-text-muted)]"
          >
            {evalSpoilerBadgeText}
          </span>
        )}
      </div>
    ) : (
      <>
        <div
          className="h-full w-full"
          style={{ backgroundColor: flipped ? 'var(--sh-wdl-win)' : 'var(--sh-wdl-loss)' }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-full w-full origin-bottom transition-transform duration-[220ms] ease-out motion-reduce:transition-none"
          style={{
            transform: `scaleY(${Math.max(0, Math.min(1, (flipped ? 100 - whiteBarPct : whiteBarPct) / 100))})`,
            backgroundColor: flipped ? 'var(--sh-wdl-loss)' : 'var(--sh-wdl-win)',
          }}
        />
        <div className="pointer-events-none absolute top-1/2 right-0 left-0 h-[1px] bg-[var(--sh-accent-text)]/55" />
        <div
          className={`pointer-events-none absolute right-0 left-0 text-center font-mono text-[9px] font-semibold tracking-tighter tabular-nums ${
            (evalCp ?? 0) >= 0 && (evalMate === null || evalMate > 0)
              ? flipped
                ? 'top-1 text-[#1E1B18]'
                : 'bottom-1 text-[#1E1B18]'
              : flipped
                ? 'bottom-1 text-[#E5DDD0]'
                : 'top-1 text-[#E5DDD0]'
          }`}
        >
          {evalText.replace(/^\+/, '')}
        </div>
      </>
    )}
  </div>
);
