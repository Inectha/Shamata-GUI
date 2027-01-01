import { Activity, AlertCircle, BookOpen, Layers, Loader2, Sparkles, Square } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Button } from './ui/Button';
import { normalizeEpd } from '../core/chessRules';
import {
  extractPgnCommentMeta,
  getMainlineNodes,
  type GameReviewSummary,
} from '../core/gameTree';
import { formatCanonicalEval } from '../core/evalFormat';
import { evalToWhiteBarPercent } from '../core/gmMetrics';
import { t } from '../core/i18n';
import { getClassificationLabel } from '../core/moveClassification';
import { isOpeningBookFen } from '../core/openings';
import type { GameTree, LanguageId, MoveNode } from '../types/chess';

export interface EvalGraphPoint {
  node: MoveNode;
  idx: number;
  x: number;
  y: number;
  hasEval: boolean;
  moveLabel: string;
  evalLabel: string;
}

export function findLastBookMoveIndex(
  points: EvalGraphPoint[],
  mainlineNodes: MoveNode[],
  bookFens?: Set<string>
): number | null {
  if (points.length === 0 || mainlineNodes.length === 0) return null;
  const startIndex = mainlineNodes[0]?.ply === 0 ? 1 : 0;
  if (startIndex >= mainlineNodes.length) return null;

  let lastBookNodeIndex: number | null = null;
  for (let i = startIndex; i < mainlineNodes.length; i++) {
    const node = mainlineNodes[i];
    // Blunder / mistake override: stop the opening-book run immediately even if FEN is in book
    if (node.classification === 'blunder' || node.classification === 'mistake') break;
    const prevNode = i > 0 ? mainlineNodes[i - 1] : null;
    if (
      prevNode &&
      typeof prevNode.evalCp === 'number' &&
      typeof node.evalCp === 'number'
    ) {
      const moverIsWhite = (node.turnBefore ?? (node.ply % 2 === 1 ? 'w' : 'b')) === 'w';
      const lossCp = moverIsWhite
        ? prevNode.evalCp - node.evalCp
        : node.evalCp - prevNode.evalCp;
      if (lossCp >= 250) break;
    }
    const normFen = normalizeEpd(node.fen);
    const inBook =
      node.classification === 'book' ||
      isOpeningBookFen(node.fen) ||
      Boolean(bookFens?.has(normFen) || bookFens?.has(node.fen));
    if (!inBook) break;
    lastBookNodeIndex = i;
  }

  if (lastBookNodeIndex === null) return null;
  const targetNode = mainlineNodes[lastBookNodeIndex];
  const pointIdx = points.findIndex((p) => p.node.id === targetNode.id);
  if (pointIdx >= 0) return pointIdx;
  return lastBookNodeIndex < points.length ? lastBookNodeIndex : null;
}

interface EvalGraphPanelProps {
  lang: LanguageId;
  tree: GameTree;
  isReviewRunning: boolean;
  reviewProgress: { completed: number; total: number; stage?: 'pass1' | 'pass2' } | null;
  reviewSummary: Omit<GameReviewSummary, 'tree'> | null;
  hasActiveEngine: boolean;
  bookFens?: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onRunBatchReview: (movetimeMs: number) => void;
  onCancelBatchReview: () => void;
  canStartFirstYourPlan?: boolean;
  onStartFirstYourPlan?: () => void;
  evalSpoilerLocked?: boolean;
}

function formatEvalGraphClassLabel(cls: string, lang: LanguageId): string {
  if (cls === 'great') return lang === 'nl' ? 'Sterk' : 'Great';
  if (cls === 'best') return lang === 'nl' ? 'Beste zet' : 'Best move';
  if (cls === 'book') return lang === 'nl' ? 'Boekzet' : 'Book';
  return getClassificationLabel(cls, lang);
}

export const EvalGraphPanel: React.FC<EvalGraphPanelProps> = ({
  lang,
  tree,
  isReviewRunning,
  reviewProgress,
  reviewSummary,
  hasActiveEngine,
  bookFens,
  onSelectNode,
  onRunBatchReview,
  onCancelBatchReview,
  canStartFirstYourPlan = false,
  onStartFirstYourPlan,
  evalSpoilerLocked = false,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showSharpnessBand, setShowSharpnessBand] = useState(false);
  const mainline = useMemo(() => getMainlineNodes(tree), [tree]);

  const points: EvalGraphPoint[] = useMemo(() => {
    if (mainline.length <= 1) return [];
    const total = mainline.length - 1;
    return mainline.map((node, idx) => {
      const hasEval = node.evalCp !== undefined || node.evalMate !== undefined;
      const whitePct = hasEval
        ? evalToWhiteBarPercent(node.evalCp ?? null, node.evalMate ?? null)
        : 50;
      const x = (idx / Math.max(1, total)) * 1000;
      const y = 100 - whitePct;
      const moveLabel =
        idx === 0
          ? 'Start'
          : node.turnBefore === 'w'
            ? `${node.moveNumber}. ${node.san}`
            : `${node.moveNumber}... ${node.san}`;
      return {
        node,
        idx,
        x,
        y,
        hasEval,
        moveLabel,
        evalLabel: hasEval ? formatCanonicalEval(node.evalCp ?? null, node.evalMate ?? null) : '—',
      };
    });
  }, [mainline]);

  const lastBookIdx = useMemo(
    () => findLastBookMoveIndex(points, mainline, bookFens),
    [points, mainline, bookFens]
  );
  const lastBookPoint = lastBookIdx !== null ? points[lastBookIdx] ?? null : null;

  const criticalNodes = useMemo(
    () =>
      mainline.filter(
        (n) =>
          n.classification === 'blunder' ||
          n.classification === 'mistake' ||
          n.classification === 'inaccuracy'
      ),
    [mainline]
  );

  const svgPaths = useMemo(() => {
    if (points.length < 2) return null;
    const lineCoords = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ');
    const linePath = `M ${lineCoords}`;
    const areaPath = `M 0,50 L ${lineCoords} L 1000,50 Z`;

    // Sharpness / WDL uncertainty band around the eval curve
    const upperCoords: string[] = [];
    const lowerCoords: string[] = [];
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      let bandHalf = 4;
      if (pt.node.wdl) {
        const [w, , l] = pt.node.wdl;
        const balance = 1 - Math.abs(w - l) / 1000;
        const decisive = (w + l) / 1000;
        bandHalf = 3 + decisive * balance * 16;
      } else if (i > 0) {
        const prevY = points[i - 1].y;
        bandHalf = Math.min(18, 3 + Math.abs(pt.y - prevY) * 0.55);
      }
      upperCoords.push(`${pt.x.toFixed(1)},${Math.max(0, pt.y - bandHalf).toFixed(1)}`);
      lowerCoords.unshift(`${pt.x.toFixed(1)},${Math.min(100, pt.y + bandHalf).toFixed(1)}`);
    }
    const sharpnessBandPath = `M ${upperCoords.join(' L ')} L ${lowerCoords.join(' L ')} Z`;

    return { linePath, areaPath, sharpnessBandPath };
  }, [points]);

  const yAxisTicks = useMemo(
    () => [
      { label: '+3', topPct: 100 - evalToWhiteBarPercent(300, null) },
      { label: '0', topPct: 50 },
      { label: '−3', topPct: 100 - evalToWhiteBarPercent(-300, null) },
    ],
    []
  );

  const currentIdx = mainline.findIndex((n) => n.id === tree.currentNodeId);
  const currentPoint = currentIdx >= 0 ? points[currentIdx] : null;
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  const getIndexFromEvent = (e: React.MouseEvent<SVGSVGElement>): number => {
    if (points.length === 0) return 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    return Math.round(ratio * (points.length - 1));
  };

  const handleJumpNextCritical = () => {
    if (criticalNodes.length === 0) return;
    const curPos = mainline.findIndex((n) => n.id === tree.currentNodeId);
    const nextCrit =
      criticalNodes.find((cn) => mainline.findIndex((n) => n.id === cn.id) > curPos) ??
      criticalNodes[0];
    if (nextCrit) onSelectNode(nextCrit.id);
  };

  return (
    <div
      data-testid="eval-graph-panel"
      data-spoiler-locked={evalSpoilerLocked ? 'true' : undefined}
      className="flex h-full w-full flex-col bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)]"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-[var(--sh-accent-text,var(--shamata-accent,#C99A5B))]" />
          <span className="text-xs font-medium text-[var(--sh-text-secondary)]">
            {t(lang, 'gameFlowReview')}
          </span>
          {!evalSpoilerLocked && reviewSummary && (
            <div className="ml-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
              <span className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-semibold text-[var(--sh-text-primary)]">
                {t(lang, 'white')} {reviewSummary.whiteAccuracy}%
              </span>
              <span className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--sh-text-secondary)]">
                {t(lang, 'black')} {reviewSummary.blackAccuracy}%
              </span>
              {criticalNodes.length > 0 && (
                <Button
                  variant="secondary"
                  size="xs"
                  statusDot="danger"
                  onClick={handleJumpNextCritical}
                  className="ml-1 font-sans"
                >
                  <AlertCircle className="h-3 w-3 text-[var(--sh-text-secondary)]" />
                  <span>
                    {t(lang, 'criticalPoint')} ({criticalNodes.length})
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {canStartFirstYourPlan && onStartFirstYourPlan && !isReviewRunning && (
            <Button
              variant="secondary"
              size="xs"
              title={t(lang, 'firstPlanStartBtn')}
              data-testid="eval-start-first-plan-btn"
              onClick={onStartFirstYourPlan}
            >
              <span>{lang === 'nl' ? 'Eerst jouw plan' : 'First Your Plan'}</span>
            </Button>
          )}
          {points.length >= 2 && (
            <Button
              variant="secondary"
              size="xs"
              active={showSharpnessBand}
              data-testid="eval-sharpness-band-toggle"
              aria-pressed={showSharpnessBand}
              title={
                lang === 'nl'
                  ? 'Toon/verberg scherpteband en keerpunt-diamanten (klik op een diamant om naar die zet te springen)'
                  : 'Toggle sharpness band and turning-point diamonds (click any diamond to jump to that move)'
              }
              onClick={() => setShowSharpnessBand((v) => !v)}
            >
              <Layers className="h-3 w-3" />
              <span>{t(lang, 'evalGraphSharpnessBand')}</span>
            </Button>
          )}
          {isReviewRunning ? (
            <Button
              variant="secondary"
              size="xs"
              onClick={onCancelBatchReview}
              className="font-mono tabular-nums"
            >
              <Loader2 className="h-3 w-3 animate-spin text-[var(--sh-accent-text)]" />
              <span>
                {t(lang, 'stopBtn')} ({reviewProgress?.completed ?? 0}/
                {reviewProgress?.total ?? mainline.length})
              </span>
              <Square className="h-2.5 w-2.5 text-[var(--sh-text-muted)]" />
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="xs"
              disabled={!hasActiveEngine || mainline.length <= 1}
              onClick={() => onRunBatchReview(600)}
            >
              <Sparkles className="h-3 w-3 text-[var(--sh-accent-text,var(--shamata-accent,#C99A5B))]" />
              <span>{lang === 'nl' ? 'Analyseer partij' : 'Analyze Game'}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Interactive SVG Evaluation Area Chart */}
      <div className="relative flex-1 p-2">
        {evalSpoilerLocked ? (
          <div
            data-testid="eval-graph-spoiler-mask"
            aria-hidden="true"
            className="flex h-full items-center justify-center rounded-[var(--sh-radius-btn,3px)] border border-dashed border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-xs text-[var(--sh-text-muted)]"
          >
            {lang === 'nl'
              ? 'Evaluatiegrafiek verborgen tot je een plan kiest'
              : 'Evaluation graph hidden until you commit to a plan'}
          </div>
        ) : points.length < 2 ? (
          <div className="flex h-full items-center justify-center text-xs text-[var(--sh-text-muted)]">
            {t(lang, 'graphEmpty')}
          </div>
        ) : (
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 1000 100"
              preserveAspectRatio="none"
              role="meter"
              aria-label={t(lang, 'gameFlowReview')}
              aria-valuenow={currentPoint?.node.evalCp ?? 0}
              aria-valuemin={-1000}
              aria-valuemax={1000}
              aria-valuetext={currentPoint ? `${currentPoint.moveLabel}: ${currentPoint.evalLabel}` : '0.00'}
              onClick={(e) => {
                const pt = points[getIndexFromEvent(e)];
                if (pt) onSelectNode(pt.node.id);
              }}
              onMouseMove={(e) => setHoveredIdx(getIndexFromEvent(e))}
              onMouseLeave={() => setHoveredIdx(null)}
              className="h-full w-full cursor-pointer overflow-visible rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)]"
            >
              <defs>
                <clipPath id="shamata-white-half">
                  <rect x="0" y="0" width="1000" height="50" />
                </clipPath>
                <clipPath id="shamata-black-half">
                  <rect x="0" y="50" width="1000" height="50" />
                </clipPath>
              </defs>

              <line
                x1="0"
                y1={yAxisTicks[0].topPct}
                x2="1000"
                y2={yAxisTicks[0].topPct}
                stroke="var(--dv-separator-border, #5C554C)"
                strokeOpacity="0.28"
                strokeWidth="1"
                strokeDasharray="3 6"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1="50"
                x2="1000"
                y2="50"
                stroke="var(--dv-separator-border, #5C554C)"
                strokeOpacity="0.65"
                strokeWidth="1"
                strokeDasharray="6 6"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1={yAxisTicks[2].topPct}
                x2="1000"
                y2={yAxisTicks[2].topPct}
                stroke="var(--dv-separator-border, #5C554C)"
                strokeOpacity="0.28"
                strokeWidth="1"
                strokeDasharray="3 6"
                vectorEffect="non-scaling-stroke"
              />

              {svgPaths && (
                <>
                  {showSharpnessBand && (
                    <>
                      <path
                        data-testid="eval-sharpness-band"
                        d={svgPaths.sharpnessBandPath}
                        fill="var(--sh-status-warning, #F2C172)"
                        fillOpacity="0.24"
                      />
                      {points.map((pt, i) => {
                        if (i === 0 || !pt.hasEval || !points[i - 1].hasEval) return null;
                        const prevNode = points[i - 1].node;
                        const prevMate = prevNode.evalMate ?? null;
                        const curMate = pt.node.evalMate ?? null;
                        if (
                          (prevMate !== null && curMate !== null && Math.sign(prevMate) === Math.sign(curMate))
                        ) {
                          return null;
                        }
                        const prevCp = prevNode.evalCp ?? 0;
                        const curCp = pt.node.evalCp ?? 0;
                        if (
                          Math.abs(prevCp) >= 400 &&
                          Math.abs(curCp) >= 400 &&
                          Math.sign(prevCp) === Math.sign(curCp)
                        ) {
                          return null;
                        }
                        if (Math.abs(curCp - prevCp) < 150) return null;
                        return (
                          <polygon
                            key={`vol-${pt.node.id}`}
                            data-testid="eval-volatility-diamond"
                            points={`${pt.x},${pt.y - 4.5} ${pt.x + 2.5},${pt.y} ${pt.x},${pt.y + 4.5} ${pt.x - 2.5},${pt.y}`}
                            fill="var(--sh-status-warning)"
                            stroke="var(--sh-bg-panel)"
                            strokeWidth="1"
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}
                    </>
                  )}
                  <path
                    d={svgPaths.areaPath}
                    fill="var(--dv-activegroup-visiblepanel-tab-color, #9A938A)"
                    fillOpacity="0.22"
                    clipPath="url(#shamata-white-half)"
                  />
                  <path
                    d={svgPaths.areaPath}
                    fill="var(--shamata-accent, #C99A5B)"
                    fillOpacity="0.24"
                    clipPath="url(#shamata-black-half)"
                  />
                  <path
                    d={svgPaths.linePath}
                    fill="none"
                    stroke="var(--shamata-accent, #C99A5B)"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}

              {lastBookPoint && (
                <line
                  data-testid="eval-last-book-line"
                  x1={lastBookPoint.x}
                  y1="0"
                  x2={lastBookPoint.x}
                  y2="100"
                  stroke="var(--shamata-accent, #C99A5B)"
                  strokeOpacity="0.72"
                  strokeWidth="1.25"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {hoveredPoint && (
                <line
                  x1={hoveredPoint.x}
                  y1="0"
                  x2={hoveredPoint.x}
                  y2="100"
                  stroke="var(--shamata-accent, #C99A5B)"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {currentPoint && (
                <line
                  x1={currentPoint.x}
                  y1="0"
                  x2={currentPoint.x}
                  y2="100"
                  stroke="var(--dv-activegroup-visiblepanel-tab-color, #C99A5B)"
                  strokeWidth="1.75"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            {/* Subtle HTML y-axis reference labels (+3 / 0 / -3) so text never distorts */}
            <div className="pointer-events-none absolute inset-0 select-none" aria-hidden="true">
              {yAxisTicks.map((tick) => (
                <span
                  key={tick.label}
                  className="eval-axis-tick absolute left-1.5 -translate-y-1/2 font-mono text-[9.5px] leading-none tabular-nums text-sh-muted"
                  style={{ top: `${tick.topPct}%` }}
                >
                  {tick.label}
                </span>
              ))}
            </div>

            {/* Last Book Move Marker Pill */}
            {lastBookPoint && (() => {
              const rawPct = (lastBookPoint.x / 1000) * 100;
              const isNearLeft = rawPct < 16;
              const isNearRight = rawPct > 84;
              const posStyle: React.CSSProperties = isNearLeft
                ? { left: '28px' }
                : isNearRight
                  ? { right: '8px' }
                  : { left: `${rawPct}%` };
              return (
                <button
                  type="button"
                  data-testid="eval-last-book-marker"
                  title={`${t(lang, 'lastBookMoveTooltip')}: ${lastBookPoint.moveLabel}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(lastBookPoint.node.id);
                  }}
                  className={`pointer-events-auto absolute bottom-1 z-10 inline-flex items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--sh-text-primary)] shadow-sm transition hover:border-[var(--shamata-accent,#C99A5B)] hover:text-[var(--shamata-accent,#C99A5B)] ${isNearLeft || isNearRight ? '' : '-translate-x-1/2'}`}
                  style={posStyle}
                >
                  <BookOpen className="h-2.5 w-2.5 shrink-0" />
                  <span>{t(lang, 'lastBookMove')}</span>
                </button>
              );
            })()}

            {/* Non-distorted colorblind-safe HTML classification markers */}
            <div className="pointer-events-none absolute inset-0">
              {points.map((pt) => {
                const cls = pt.node.classification;
                if (
                  cls !== 'blunder' &&
                  cls !== 'mistake' &&
                  cls !== 'inaccuracy' &&
                  cls !== 'great' &&
                  cls !== 'brilliant'
                ) {
                  return null;
                }
                const label = `${pt.moveLabel} (${pt.evalLabel}) — ${formatEvalGraphClassLabel(cls, lang)}`;
                const shapeClass =
                  cls === 'blunder'
                    ? 'h-2.5 w-2.5 rounded-full ring-1 ring-[var(--dv-group-view-background-color,#161514)]'
                    : cls === 'mistake'
                      ? 'h-2 w-2 rotate-45 rounded-[1px] ring-1 ring-[var(--dv-group-view-background-color,#161514)]'
                      : cls === 'brilliant'
                        ? 'h-2.5 w-2.5 rotate-45 rounded-[1px] ring-1 ring-[var(--sh-bg-panel)]'
                        : cls === 'great'
                          ? 'h-2.5 w-2.5 rounded-full border border-[var(--sh-bg-panel)]'
                          : 'h-1.5 w-1.5 rounded-[1px] ring-1 ring-[var(--dv-group-view-background-color,#161514)]';
                return (
                  <button
                    key={pt.node.id}
                    type="button"
                    data-cls={cls}
                    aria-label={label}
                    title={label}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNode(pt.node.id);
                    }}
                    onMouseEnter={() => setHoveredIdx(pt.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className={`eval-graph-marker pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--shamata-accent,#C99A5B)] ${shapeClass}`}
                    style={{
                      left: `${(pt.x / 1000) * 100}%`,
                      top: `${pt.y}%`,
                    }}
                  />
                );
              })}
            </div>

            {/* Hover Tooltip Badge (edge-clamped at idx=0 and idx=N-1) */}
            {hoveredPoint && (() => {
              const clockText = extractPgnCommentMeta(hoveredPoint.node.comment).clockText;
              const isStartEdge = hoveredPoint.idx === 0 || hoveredPoint.x < 80;
              const isEndEdge = hoveredPoint.idx === points.length - 1 || hoveredPoint.x > 750;
              return (
                <div
                  data-testid="eval-graph-tooltip"
                  className="pointer-events-none absolute top-1.5 z-20 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-1 font-mono text-[11px] tabular-nums text-[var(--sh-text-primary)] shadow-lg"
                  style={{
                    left: isEndEdge
                      ? undefined
                      : isStartEdge
                        ? '8px'
                        : `${Math.max(2, (hoveredPoint.x / 1000) * 100 + 1.5)}%`,
                    right: isEndEdge
                      ? hoveredPoint.idx === points.length - 1
                        ? '8px'
                        : `${Math.max(2, ((1000 - hoveredPoint.x) / 1000) * 100 + 1.5)}%`
                      : undefined,
                  }}
                >
                  <span className="font-semibold text-[var(--sh-text-primary)]">{hoveredPoint.moveLabel}</span>
                  <span className="ml-2 text-[var(--sh-accent-text)]">{hoveredPoint.evalLabel}</span>
                  {clockText && (
                    <span className="ml-2 text-[var(--sh-text-muted)]">{clockText}</span>
                  )}
                  {hoveredPoint.node.classification && (
                    <span className="ml-2 font-sans text-[10px] text-[var(--sh-text-secondary)]">
                      {formatEvalGraphClassLabel(hoveredPoint.node.classification, lang)}
                    </span>
                  )}
                  {typeof hoveredPoint.node.secondBestGapCp === 'number' &&
                    hoveredPoint.node.secondBestGapCp >= 100 && (
                      <span className="ml-2 font-mono text-[10px] tabular-nums text-[var(--sh-text-muted)]">
                        Δ +{(hoveredPoint.node.secondBestGapCp / 100).toFixed(2)}
                      </span>
                    )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
