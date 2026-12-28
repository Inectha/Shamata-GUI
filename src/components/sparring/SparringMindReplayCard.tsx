import React from 'react';
import { t } from '../../core/i18n';
import type { LanguageId, PlaySession } from '../../types/chess';

interface SparringMindReplayCardProps {
  lang: LanguageId;
  playSession: PlaySession | null;
  onOpenStudio: () => void;
}

/**
 * Post-game Mind-Replay card shown strictly after a sparring game ends (zero live spoilers).
 */
export const SparringMindReplayCard: React.FC<SparringMindReplayCardProps> = ({
  lang,
  playSession,
  onOpenStudio,
}) => {
  const isNl = lang === 'nl';
  const entries = Object.entries(playSession?.mindReplayByNodeId ?? {});
  const sharpest = entries
    .map(([nodeId, rep]) => ({ nodeId, rep }))
    .sort((a, b) => (b.rep.sharpness ?? 0) - (a.rep.sharpness ?? 0))[0];

  return (
    <div
      data-testid="sparring-mind-replay-card"
      className="space-y-2 rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-[var(--sh-text-primary)]">
          {isNl ? 'Mind-Replay Nabespreking' : 'Post-Game Mind-Replay'}
        </span>
        <span className="rounded bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--sh-accent-text)]">
          {entries.length} {isNl ? 'momenten' : 'snapshots'}
        </span>
      </div>
      {sharpest ? (
        <p className="text-[11px] leading-relaxed text-[var(--sh-text-secondary)]">
          {isNl
            ? `Scherpste moment had scherpte ${sharpest.rep.sharpness}/100${sharpest.rep.engine_move !== sharpest.rep.human_move ? ' met een verschil tussen computerzet en praktische mensenkeuze.' : '.'}`
            : `Sharpest moment reached ${sharpest.rep.sharpness}/100${sharpest.rep.engine_move !== sharpest.rep.human_move ? ' with a divergence between engine best and practical human choice.' : '.'}`}
        </p>
      ) : (
        <p className="text-[11px] text-[var(--sh-text-muted)]">{t(lang, 'gameOverReviewTip')}</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onOpenStudio}
          className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--sh-accent-text)] transition hover:border-[var(--sh-accent-text)]"
        >
          {isNl ? 'Open in Studio' : 'Open in Studio'}
        </button>
      </div>
    </div>
  );
};
