import { AlertTriangle, BookOpenText, CheckCircle2, Cpu, Sparkles } from 'lucide-react';
import React, { useMemo } from 'react';
import { computeEngineDisagreement } from '../core/gmMetrics';
import { buildSplitIntentSummary } from '../core/gmNarrativeHelpers';
import { isShamataEngineConfig } from '../core/shamataProfiles';
import {
  buildShamataMoveStory,
  resolveEffectiveEngineMove,
  type CandidateBadgeKind,
} from '../core/shamataStory';
import type { EngineConfig, EngineLiveState, LanguageId } from '../types/chess';

function candidateBadgeClasses(kind: CandidateBadgeKind): string {
  if (kind === 'human') {
    return 'border-2 border-dashed border-[var(--sh-status-info)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)]';
  }
  if (kind === 'engine' || kind === 'both') {
    return 'border-2 border-[var(--sh-accent-text)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)]';
  }
  return 'border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)]';
}

export interface ShamataStoryPanelProps {
  lang: LanguageId;
  fen: string;
  engineConfigs: EngineConfig[];
  engineStates: EngineLiveState[];
  onPlayUciMove?: (uci: string) => void;
  embedded?: boolean;
  /** Optional slice so UnifiedInsightPanel TV-mode can show Story vs Moves without scrolling. */
  section?: 'all' | 'story' | 'moves';
  /** Hide the Split-Intent Strip when the host panel already shows Engine vs Human directly above. */
  hideSplitIntentStrip?: boolean;
}

export const ShamataStoryPanel: React.FC<ShamataStoryPanelProps> = ({
  lang,
  fen,
  engineConfigs,
  engineStates,
  onPlayUciMove,
  embedded = false,
  section = 'all',
  hideSplitIntentStrip = false,
}) => {
  const isNl = lang === 'nl';

  const shamataState = useMemo(() => {
    const cfg = engineConfigs.find((c) => isShamataEngineConfig(c));
    if (!cfg) return null;
    return engineStates.find((s) => s.engineId === cfg.id) ?? null;
  }, [engineConfigs, engineStates]);

  const disagreement = useMemo(() => {
    const enabledIds = new Set(engineConfigs.filter((c) => c.enabled).map((c) => c.id));
    return computeEngineDisagreement(
      engineStates.filter((s) => enabledIds.has(s.engineId) && s.fen === fen),
      lang,
      fen
    );
  }, [engineConfigs, engineStates, fen, lang]);

  const shamataLinesForFen = useMemo(() => {
    if (!shamataState || shamataState.fen !== fen || shamataState.isThreatSearch) return undefined;
    return shamataState.lines;
  }, [shamataState, fen]);

  const boardNumberedLines = useMemo(() => {
    const primaryCfg = engineConfigs.find((c) => c.enabled);
    if (primaryCfg) {
      const primarySt = engineStates.find(
        (s) => s.engineId === primaryCfg.id && s.fen === fen && !s.isThreatSearch && s.lines.length > 0
      );
      if (primarySt) return primarySt.lines;
    }
    return shamataLinesForFen;
  }, [engineConfigs, engineStates, fen, shamataLinesForFen]);

  const report =
    shamataState && shamataState.fen === fen && !shamataState.isThreatSearch
      ? shamataState.studioReport ?? null
      : null;
  const story = useMemo(
    () =>
      report
        ? buildShamataMoveStory(report, fen, lang, shamataLinesForFen, boardNumberedLines)
        : null,
    [report, fen, lang, shamataLinesForFen, boardNumberedLines]
  );

  const splitIntent = useMemo(() => {
    if (!report || !story) return null;
    const effMove = resolveEffectiveEngineMove(report, shamataLinesForFen);
    const engCand = report.candidates.find((c) => c.move === effMove);
    const humCand = report.candidates.find((c) => c.move === report.human_move);
    const engStory = story.candidateStories.find((c) => c.moveUci === effMove);
    const humStory = story.candidateStories.find((c) => c.moveUci === report.human_move);
    const otherCp = report.candidates
      .filter((c) => c.move !== effMove && Number.isFinite(c.obj_cp))
      .map((c) => c.obj_cp)
      .sort((a, b) => b - a);
    const gapCp =
      engCand && Number.isFinite(engCand.obj_cp) && otherCp.length > 0
        ? engCand.obj_cp - otherCp[0]
        : null;
    return {
      engSan: engStory?.moveSan || effMove,
      humSan: humStory?.moveSan || report.human_move || engStory?.moveSan || '',
      summary: buildSplitIntentSummary({
        engineSan: engStory?.moveSan || effMove,
        humanSan: humStory?.moveSan || report.human_move || engStory?.moveSan || '',
        engineRisk: Math.round(engCand?.risk ?? 0),
        humanRisk: Math.round(humCand?.risk ?? 0),
        gapCp,
        isNl,
      }),
    };
  }, [report, story, shamataLinesForFen, isNl]);

  if (!story) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[var(--sh-bg-panel)] p-6 text-center text-xs text-[var(--sh-text-muted)]">
        <BookOpenText className="mb-2 h-6 w-6 text-[var(--sh-accent-text)]" />
        <p className="font-medium text-[var(--sh-text-primary)]">
          {isNl ? 'Verhaal achter de Zet' : 'The Story Behind the Move'}
        </p>
        <p className="mt-1 max-w-sm text-[11px]">
          {isNl
            ? 'Start de analyse in de Shamata Studio-werkruimte om hier een heldere, menselijke uitleg van de stelling en kandidaat-zetten te zien.'
            : 'Start analysis in the Shamata Studio workspace to read a clear human-language explanation of the position and candidate moves.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? 'flex flex-col rounded-lg bg-[var(--sh-bg-panel)] p-3 text-[var(--sh-text-primary)]'
          : 'flex h-full flex-col overflow-y-auto bg-[var(--sh-bg-panel)] p-3 text-[var(--sh-text-primary)]'
      }
    >
      <div className="space-y-2.5">
        {/* Multi-Engine Disagreement Insight (when 2+ engines disagree) */}
        {section !== 'moves' && disagreement.hasDisagreement && (
          <div className="rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] p-2.5 text-[11.5px]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--sh-accent-text)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{isNl ? 'Engines zijn het oneens' : 'Engines Disagree'}</span>
            </div>
            <p className="mt-1 text-[var(--sh-text-primary)]">{disagreement.summary}</p>
            {disagreement.reasoning && (
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--sh-text-secondary)]">
                {disagreement.reasoning}
              </p>
            )}
            {disagreement.bullets && disagreement.bullets.length > 1 && (
              <ul className="mt-1 space-y-0.5 pl-4 text-[10.5px] leading-snug text-[var(--sh-text-muted)] list-disc">
                {disagreement.bullets.slice(1).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Main Position Narrative */}
        {section !== 'moves' && (
        <div className="rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3">
          {!hideSplitIntentStrip && splitIntent && splitIntent.engSan && (
            <div
              data-testid="story-split-intent-strip"
              className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-2 py-1 text-[10.5px]"
            >
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--sh-accent-text)] bg-[var(--sh-bg-panel)] px-1.5 py-0.5 font-semibold text-[var(--sh-text-primary)]">
                  <span>■</span>
                  <span>{splitIntent.engSan}</span>
                </span>
                {splitIntent.summary.diverges && splitIntent.humSan && (
                  <>
                    <span className="text-[var(--sh-text-muted)]">vs</span>
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-dashed border-[var(--sh-status-info)] bg-[var(--sh-bg-panel)] px-1.5 py-0.5 font-semibold text-[var(--sh-text-primary)]">
                      <span>○</span>
                      <span>{splitIntent.humSan}</span>
                    </span>
                  </>
                )}
              </div>
              <span
                title={splitIntent.summary.tag}
                className="truncate text-[10px] font-medium text-[var(--sh-accent-text)]"
              >
                {splitIntent.summary.badge} · {splitIntent.summary.tag}
              </span>
            </div>
          )}
          <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[var(--sh-accent-text)] uppercase">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isNl ? 'Stellingsbeeld & Praktisch Advies' : 'Position Story & Practical Advice'}
            </span>
          </div>
          <p className="text-xs leading-relaxed font-medium text-[var(--sh-text-primary)]">
            {story.headline}
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--sh-text-secondary)]">
            {story.practicalSummary}
          </p>
          {story.threatNote && (
            <div
              data-testid="story-threat-note"
              className="mt-2 flex items-start gap-1.5 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-primary)]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sh-status-warning)]" />
              <span>{story.threatNote}</span>
            </div>
          )}
          {story.pieceImpactSummary && (
            <div
              data-testid="story-piece-impact"
              className="mt-2 space-y-1 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-secondary)]"
            >
              {story.pieceImpactBadges && story.pieceImpactBadges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {story.pieceImpactBadges.map((badge) => (
                    <span
                      key={`${badge.color}-${badge.piece}-${badge.sq}`}
                      className={`inline-flex items-center gap-1 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums ${
                        badge.kind === 'mvp'
                          ? 'text-[var(--sh-accent-text)]'
                          : 'text-[var(--sh-status-warning)]'
                      }`}
                    >
                      <span>{badge.kind === 'mvp' ? '▲' : '▼'}</span>
                      <span>
                        {badge.piece.toUpperCase()} {badge.sq} {badge.surplusCp >= 0 ? '+' : ''}
                        {(badge.surplusCp / 100).toFixed(2)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
              <p className="leading-snug text-[var(--sh-text-secondary)]">
                {story.pieceImpactSummary}
              </p>
            </div>
          )}
          {story.positionSignals && story.positionSignals.length > 0 && (
            <div
              data-testid="story-position-signals"
              className="mt-2 flex flex-wrap gap-1"
            >
              {story.positionSignals.map((sig, i) => (
                <span
                  key={i}
                  className="rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-0.5 text-[10.5px] leading-snug text-[var(--sh-text-secondary)]"
                >
                  {sig}
                </span>
              ))}
            </div>
          )}
          <div className="mt-2 flex items-start gap-1.5 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2.5 py-2 text-[11.5px] text-[var(--sh-text-primary)]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sh-accent-text)]" />
            <span>{story.choiceSummary}</span>
          </div>
        </div>
        )}

        {/* Readable Candidate Stories */}
        {section !== 'story' && story.candidateStories.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold tracking-wider text-[var(--sh-text-muted)] uppercase">
              {isNl
                ? `Waarom deze zetten werken (${story.candidateStories.length})`
                : `Why These Moves Matter (${story.candidateStories.length})`}
            </div>
            {story.candidateStories.map((cs, idx) => (
              <button
                key={`${cs.moveUci}-${idx}`}
                type="button"
                onClick={() => cs.moveUci && onPlayUciMove?.(cs.moveUci)}
                className="flex w-full items-start gap-2 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-3 py-2 text-left transition hover:border-[var(--sh-border-strong)] hover:bg-[var(--sh-bg-elevated)]"
              >
                <span
                  data-testid={`story-candidate-badge-${idx}`}
                  data-badge-kind={cs.badgeKind}
                  title={
                    cs.badgeKind === 'human'
                      ? isNl
                        ? 'Praktische menselijke zet (H-pijl op het bord)'
                        : 'Practical human choice (H arrow on board)'
                      : cs.badgeKind === 'both'
                        ? isNl
                          ? `Objectieve #${cs.multiPvRank ?? 1} & praktische voorkeur (${cs.boardBadge} op het bord)`
                          : `Objective #${cs.multiPvRank ?? 1} & practical choice (${cs.boardBadge} on board)`
                        : cs.badgeKind === 'engine'
                          ? isNl
                            ? `Objectieve MultiPV #${cs.multiPvRank} pijl op het bord`
                            : `Objective MultiPV #${cs.multiPvRank} arrow on board`
                          : undefined
                  }
                  className={`mt-0.5 inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10.5px] leading-none font-bold tabular-nums ${candidateBadgeClasses(
                    cs.badgeKind
                  )}`}
                >
                  {cs.boardBadge}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1">
                    {cs.motifTags &&
                      cs.motifTags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-[var(--sh-accent-text)] uppercase"
                        >
                          {tag}
                        </span>
                      ))}
                    <span
                      className="ml-auto rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 font-mono text-[9.5px] font-medium tabular-nums text-[var(--sh-text-muted)]"
                      title={
                        isNl
                          ? 'Praktische risicoscore (0–100: <35 Laag, 35–64 Beheersbaar, ≥65 Hoog)'
                          : 'Practical risk score (0–100: <35 Low, 35–64 Manageable, ≥65 High)'
                      }
                    >
                      {isNl ? 'Risico' : 'Risk'} {Math.round(cs.riskScore)}/100
                    </span>
                  </div>
                  <div className="text-[11.5px] leading-relaxed text-[var(--sh-text-secondary)]">
                    {cs.summary}
                  </div>
                </div>
                {cs.computerMove && (
                  <span title={isNl ? 'Typische computerzet' : 'Computer Move'}>
                    <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sh-accent-text)]" />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
