import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Palette,
  Pause,
  Play,
  PlayCircle,
  Radar,
  RotateCw,
  StopCircle,
  Swords,
} from 'lucide-react';
import React from 'react';
import { t } from '../../core/i18n';
import type { EffectiveBoardBarLayout, LanguageId, OpeningInfo, PlaySession } from '../../types/chess';

interface BoardFooterStatusProps {
  lang: LanguageId;
  effectiveBarLayout: EffectiveBoardBarLayout;
  isNarrowFooter: boolean;
  clearRefutationPill: React.ReactNode;
  boardLockReason: string | null;
  onClearBoardLock?: () => void;
  opening: OpeningInfo | null;
  isChess960?: boolean;
  chess960Sp?: number | null;
}

export const BoardFooterStatus: React.FC<BoardFooterStatusProps> = ({
  lang,
  effectiveBarLayout,
  isNarrowFooter,
  clearRefutationPill,
  boardLockReason,
  onClearBoardLock,
  opening,
  isChess960 = false,
  chess960Sp = null,
}) => (
  <div
    className={`flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden ${
      effectiveBarLayout === 'stacked' && !isNarrowFooter ? 'pr-2' : ''
    }`}
  >
    {isChess960 && (
      <span
        data-testid="board-chess960-badge"
        className="shrink-0 whitespace-nowrap rounded-[2px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--sh-text-primary)]"
      >
        {chess960Sp !== null ? `960 · #${chess960Sp}` : '960'}
      </span>
    )}
    {clearRefutationPill ? (
      clearRefutationPill
    ) : boardLockReason ? (
      <span
        data-testid="board-lock-pill"
        aria-live="polite"
        title={boardLockReason}
        className="inline-flex min-w-0 max-w-full items-center gap-1.5 truncate rounded-full border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-[var(--sh-accent-text)]"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sh-accent-text)]" />
        <span className="min-w-0 truncate whitespace-nowrap">{boardLockReason}</span>
        {onClearBoardLock && (
          <button
            type="button"
            data-testid="board-lock-escape-btn"
            aria-label={lang === 'nl' ? 'Ontgrendel bord / verlaat modus' : 'Unlock board / exit mode'}
            onClick={(e) => {
              e.stopPropagation();
              onClearBoardLock();
            }}
            className="ml-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[10px] leading-none text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-subtle)] hover:text-[var(--sh-text-primary)]"
          >
            ×
          </button>
        )}
      </span>
    ) : opening ? (
      <>
        <span
          data-testid="board-opening-pill"
          title={`${opening.eco} — ${opening.name}`}
          className="shrink-0 whitespace-nowrap rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--sh-accent-text)]"
        >
          {opening.eco}
        </span>
        {!isNarrowFooter && (
          <span
            className="hidden min-w-0 flex-1 truncate whitespace-nowrap text-[11.5px] text-[var(--sh-text-secondary)] 2xl:inline"
            title={`${opening.eco} — ${opening.name}`}
          >
            {opening.name}
          </span>
        )}
      </>
    ) : (
      <span
        className="min-w-0 flex-1 truncate whitespace-nowrap text-[11.5px] text-[var(--sh-text-muted)]"
        title={t(lang, 'startPositionStudy')}
      >
        {t(lang, 'startPositionStudy')}
      </span>
    )}
  </div>
);

interface BoardTransportControlsProps {
  lang: LanguageId;
  footerIconBtnPad: string;
  isAutoPlaying: boolean;
  onStepStart: () => void;
  onStepBack: () => void;
  onToggleAutoPlay: () => void;
  onStepForward: () => void;
  onStepEnd: () => void;
}

export const BoardTransportControls: React.FC<BoardTransportControlsProps> = ({
  lang,
  footerIconBtnPad,
  isAutoPlaying,
  onStepStart,
  onStepBack,
  onToggleAutoPlay,
  onStepForward,
  onStepEnd,
}) => (
  <div className="flex shrink-0 items-center gap-0.5">
    <button type="button" onClick={onStepStart} title={lang === 'nl' ? 'Naar begin (Home)' : 'Go to start (Home)'} className={`rounded ${footerIconBtnPad} text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]`}>
      <ChevronFirst className="h-4 w-4" />
    </button>
    <button type="button" onClick={onStepBack} title={lang === 'nl' ? 'Vorige zet (←)' : 'Previous move (←)'} className={`rounded ${footerIconBtnPad} text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]`}>
      <ChevronLeft className="h-4 w-4" />
    </button>
    <button type="button" onClick={onToggleAutoPlay} title={isAutoPlaying ? (lang === 'nl' ? 'Stop automatisch afspelen' : 'Stop auto-play') : (lang === 'nl' ? 'Speel partij automatisch af' : 'Auto-play game moves')} className={`rounded ${footerIconBtnPad} transition ${isAutoPlaying ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]' : 'text-[var(--sh-text-secondary)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      {isAutoPlaying ? <StopCircle className="h-4 w-4" /> : <PlayCircle className="h-4 w-4" />}
    </button>
    <button type="button" onClick={onStepForward} title={lang === 'nl' ? 'Volgende zet (→)' : 'Next move (→)'} className={`rounded ${footerIconBtnPad} text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]`}>
      <ChevronRight className="h-4 w-4" />
    </button>
    <button type="button" onClick={onStepEnd} title={lang === 'nl' ? 'Naar einde (End)' : 'Go to end (End)'} className={`rounded ${footerIconBtnPad} text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]`}>
      <ChevronLast className="h-4 w-4" />
    </button>
  </div>
);

interface BoardStudyToolsProps {
  lang: LanguageId;
  effectiveBarLayout: EffectiveBoardBarLayout;
  isNarrowFooter: boolean;
  footerIconBtnPad: string;
  isAnalyzing: boolean;
  isThreatMode: boolean;
  showXRay: boolean;
  blindCalcMode: boolean;
  playSession: PlaySession | null;
  showAppearanceMenu: boolean;
  appearanceBtnRef: React.RefObject<HTMLButtonElement | null>;
  onToggleAnalysis: () => void;
  onToggleThreat: () => void;
  onToggleXRay: () => void;
  onToggleBlindCalc: () => void;
  onFlipBoard: () => void;
  onSparFromCurrentPosition?: () => void;
  onToggleAppearanceMenu: () => void;
}

export const BoardStudyTools: React.FC<BoardStudyToolsProps> = ({
  lang,
  effectiveBarLayout,
  isNarrowFooter,
  footerIconBtnPad,
  isAnalyzing,
  isThreatMode,
  showXRay,
  blindCalcMode,
  playSession,
  showAppearanceMenu,
  appearanceBtnRef,
  onToggleAnalysis,
  onToggleThreat,
  onToggleXRay,
  onToggleBlindCalc,
  onFlipBoard,
  onSparFromCurrentPosition,
  onToggleAppearanceMenu,
}) => (
  <div className={`flex min-w-0 max-w-full flex-wrap items-center gap-0.5 sm:gap-1 ${effectiveBarLayout === 'side_rail' ? 'justify-center' : 'justify-end'}`}>
    <button type="button" onClick={onToggleAnalysis} title={lang === 'nl' ? 'Engine-analyse starten / pauzeren (Spatie)' : 'Start / pause engine analysis (Space)'} className={`flex items-center gap-1 rounded ${isNarrowFooter ? 'px-1.5 py-1' : 'px-2 py-1'} text-[11px] font-medium transition ${isAnalyzing ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)] ring-1 ring-[var(--sh-border-strong)]' : 'text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      {isAnalyzing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
    </button>
    <button type="button" onClick={onToggleThreat} title={lang === 'nl' ? 'Dreigingsanalyse (T)' : 'Threat analysis (T)'} className={`rounded ${footerIconBtnPad} transition ${isThreatMode ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)] ring-1 ring-[var(--sh-border-strong)]' : 'text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      <Crosshair className="h-3.5 w-3.5" />
    </button>
    <button type="button" onClick={onToggleXRay} title={lang === 'nl' ? 'Stelling-Röntgen: stuk-impact & veldcontrole (X)' : 'Position X-Ray: piece impact & square control (X)'} className={`rounded ${footerIconBtnPad} transition ${showXRay ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)] ring-1 ring-[var(--sh-border-strong)]' : 'text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      <Radar className="h-3.5 w-3.5" />
    </button>
    <button type="button" onClick={onToggleBlindCalc} title={blindCalcMode ? (lang === 'nl' ? 'Rekenmodus actief (evaluaties verborgen) — klik om te onthullen (B)' : 'Calculation mode active (evals hidden) — click to reveal (B)') : (lang === 'nl' ? 'Rekenmodus: verberg engine-spoilers tijdens zelf rekenen (B)' : 'Blind calculation mode: hide engine spoilers while calculating (B)')} className={`rounded ${footerIconBtnPad} transition ${blindCalcMode ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)] ring-1 ring-[var(--sh-border-strong)]' : 'text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      {blindCalcMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
    </button>
    <button type="button" onClick={onFlipBoard} title={lang === 'nl' ? 'Bord draaien (F)' : 'Flip board (F)'} className={`rounded ${footerIconBtnPad} text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]`}>
      <RotateCw className="h-3.5 w-3.5" />
    </button>
    {onSparFromCurrentPosition && !playSession?.active && (
      <button type="button" onClick={onSparFromCurrentPosition} title={lang === 'nl' ? 'Speel & Spar vanaf deze bordstelling' : 'Play & Spar from this board position'} className={`flex items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] ${isNarrowFooter ? 'px-1.5 py-0.5' : 'px-2 py-1'} text-[11px] font-medium whitespace-nowrap text-[var(--sh-accent-text)] transition hover:border-[var(--sh-accent-text)]`}>
        <Swords className="h-3.5 w-3.5 shrink-0" />
        <span>Spar</span>
      </button>
    )}
    <button ref={appearanceBtnRef} type="button" onClick={onToggleAppearanceMenu} aria-expanded={showAppearanceMenu} title={lang === 'nl' ? 'Stukkenstijl & Bordthema kiezen' : 'Choose piece set & board theme'} className={`rounded ${footerIconBtnPad} transition ${showAppearanceMenu ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]' : 'text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'}`}>
      <Palette className="h-3.5 w-3.5" />
    </button>
  </div>
);
