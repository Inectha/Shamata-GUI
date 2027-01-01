import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Microscope,
  Pause,
  Square,
  Trophy,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  buildMatchDiagnosticsPayload,
  formatCedMarkdownTable,
} from '../../core/cedPublishKit';
import {
  computeTournamentStandings,
  formatContenderDisplayLabel,
  type EngineMatchGameRecord,
  type EngineMatchState,
  type EngineMatchStats,
  type SprtResult,
  type TournamentGameRecord,
} from '../../core/engineMatch';
import { formatEval } from '../../core/gmMetrics';
import { formatClockMs } from '../../core/timeControl';
import type { LanguageId } from '../../types/chess';

export interface EngineMatchLiveSectionProps {
  lang: LanguageId;
  engineMatch: EngineMatchState;
  matchStats: EngineMatchStats;
  matchSprt: SprtResult | null;
  onTogglePauseMatchAfterGame: () => void;
  onStopEngineMatch: () => void;
  onExportMatchPgn: () => void;
  onExportMatchPdf: () => void;
  onSwitchToPostMortem: () => void;
  onSelectMatchGame: (game: EngineMatchGameRecord) => void;
  onOpenTournamentModal?: () => void;
}

export const EngineMatchLiveSection: React.FC<EngineMatchLiveSectionProps> = ({
  lang,
  engineMatch,
  matchStats,
  matchSprt,
  onTogglePauseMatchAfterGame,
  onStopEngineMatch,
  onExportMatchPgn,
  onExportMatchPdf,
  onSwitchToPostMortem,
  onSelectMatchGame,
  onOpenTournamentModal,
}) => {
  const isNl = lang === 'nl';
  const [copiedKey, setCopiedKey] = useState<'md' | 'diag' | null>(null);

  const copyText = async (key: 'md' | 'diag', text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // clipboard unavailable in headless sandbox
    }
  };

  const totalWdl = matchStats.winsA + matchStats.draws + matchStats.winsB;
  const wPct = totalWdl > 0 ? (matchStats.winsA / totalWdl) * 100 : 0;
  const dPct = totalWdl > 0 ? (matchStats.draws / totalWdl) * 100 : 0;
  const lPct = totalWdl > 0 ? (matchStats.winsB / totalWdl) * 100 : 0;

  const sprtBarPct = (() => {
    if (!matchSprt) return 50;
    const span = matchSprt.upperBound - matchSprt.lowerBound;
    if (span <= 0) return 50;
    return Math.max(0, Math.min(100, ((matchSprt.llr - matchSprt.lowerBound) / span) * 100));
  })();

  const penta = matchSprt?.pentanomialCounts;
  const isTournament =
    Boolean(engineMatch.config.format && engineMatch.config.format !== '1v1') &&
    (engineMatch.config.tournamentContenders?.length ?? 0) >= 2;
  const activeA = engineMatch.activeContenderA ?? engineMatch.config.contenderA;
  const activeB = engineMatch.activeContenderB ?? engineMatch.config.contenderB;
  const topStandings = useMemo(() => {
    if (!isTournament) return [];
    const tGames: TournamentGameRecord[] = engineMatch.games
      .filter((g) => Boolean(g.engineAId && g.engineBId))
      .map((g) => ({
        ...g,
        engineAId: g.engineAId!,
        engineBId: g.engineBId!,
      }));
    return computeTournamentStandings(
      engineMatch.config.tournamentContenders ?? [],
      tGames
    ).slice(0, 4);
  }, [isTournament, engineMatch.config.tournamentContenders, engineMatch.games]);

  return (
    <div className="space-y-3">
      {/* Live Match Scoreboard */}
      <div className="space-y-2.5 rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-sh-accent-text">
            {engineMatch.status === 'running'
              ? isNl
                ? `Partij ${engineMatch.currentGameNumber} / ${engineMatch.config.totalGames}`
                : `Game ${engineMatch.currentGameNumber} / ${engineMatch.config.totalGames}`
              : engineMatch.status === 'finished'
                ? isNl
                  ? `Match Voltooid (${engineMatch.games.length} partijen)`
                  : `Match Completed (${engineMatch.games.length} games)`
                : isNl
                  ? 'Match Gestopt'
                  : 'Match Stopped'}
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
              engineMatch.status === 'running'
                ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]'
                : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-secondary)]'
            }`}
          >
            {engineMatch.status.toUpperCase()}
          </span>
        </div>

        {/* Contender A vs B Score Row OR Tournament Standings Preview */}
        {isTournament ? (
          <div className="space-y-2 rounded-md border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-2.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-sh-accent-text">
                {engineMatch.config.format === 'gauntlet' ? 'Gauntlet' : 'Round-Robin'} · P
                {Math.min(
                  (engineMatch.currentPairingIndex ?? 0) + 1,
                  Math.max(1, engineMatch.tournamentPairings?.length ?? 1)
                )}
                /{Math.max(1, engineMatch.tournamentPairings?.length ?? 1)}
              </span>
              <span className="truncate font-mono text-[10px] text-[var(--sh-text-muted)]">
                {activeA.name} vs {activeB.name}
              </span>
            </div>
            <div className="space-y-1 border-t border-[var(--sh-border-subtle)] pt-1.5 text-[10.5px]">
              {topStandings.map((s, idx) => (
                <div
                  key={s.contenderKey ?? s.engineId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate text-[var(--sh-text-primary)]">
                    <span className="mr-1 font-mono text-[var(--sh-text-muted)]">{idx + 1}.</span>
                    {s.name}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-sh-accent-text">
                    {s.points}/{s.games}{' '}
                    <span className="text-[var(--sh-text-muted)]">
                      {s.games > 0 ? `(${s.elo >= 0 ? `+${s.elo}` : s.elo})` : ''}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            {onOpenTournamentModal && (
              <button
                type="button"
                data-testid="match-open-tournament-modal"
                onClick={onOpenTournamentModal}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] font-semibold text-sh-accent-text transition hover:brightness-105"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>{isNl ? 'Kruistabel & Standen' : 'Crosstable & Standings'}</span>
              </button>
            )}
          </div>
        ) : (
        <div className="rounded-md border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-[var(--sh-text-primary)]">
              A: {formatContenderDisplayLabel(engineMatch.config.contenderA)}
            </span>
            <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-sh-accent-text">
              {matchStats.pointsA}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-[var(--sh-text-primary)]">
              B: {formatContenderDisplayLabel(engineMatch.config.contenderB)}
            </span>
            <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-sh-accent-text">
              {matchStats.pointsB}
            </span>
          </div>

          {/* W / D / L & Elo Diff Summary */}
          <div className="mt-2 space-y-1.5 border-t border-[var(--sh-border-subtle)] pt-2 text-[10.5px] text-[var(--sh-text-muted)]">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span>
                W/D/L (A):{' '}
                <strong className="font-mono tabular-nums text-[var(--sh-text-primary)]">
                  +{matchStats.winsA} ={matchStats.draws} −{matchStats.winsB}
                </strong>{' '}
                <span className="font-mono tabular-nums">
                  ({matchStats.scorePctA.toFixed(1)}%)
                </span>
              </span>
              {matchStats.eloDiffA !== null && (
                <span className="font-mono tabular-nums text-sh-accent-text">
                  ΔElo {matchStats.eloDiffA >= 0 ? `+${matchStats.eloDiffA}` : matchStats.eloDiffA}
                  {matchStats.eloErrorMargin !== null ? ` ±${matchStats.eloErrorMargin}` : ''}
                  {matchStats.losPctA !== null ? ` · LOS ${matchStats.losPctA.toFixed(1)}%` : ''}
                </span>
              )}
            </div>
            {totalWdl > 0 && (
              <div className="space-y-1.5">
                <div
                  className="flex h-2 w-full overflow-hidden rounded-full border border-[var(--sh-wdl-border)] bg-[var(--sh-bg-elevated)]"
                  aria-label={`Win ${wPct.toFixed(1)}%, Draw ${dPct.toFixed(1)}%, Loss ${lPct.toFixed(1)}%`}
                >
                  <div
                    style={{ width: `${wPct}%`, backgroundColor: 'var(--sh-wdl-win)' }}
                  />
                  <div
                    style={{ width: `${dPct}%`, backgroundColor: 'var(--sh-wdl-draw)' }}
                  />
                  <div
                    style={{ width: `${lPct}%`, backgroundColor: 'var(--sh-wdl-loss)' }}
                  />
                </div>
                {matchStats.losPctA !== null && (
                  <div className="flex items-center gap-2 text-[9.5px]">
                    <span className="shrink-0 font-mono text-[var(--sh-text-muted)]">LOS</span>
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)]">
                      <div
                        style={{
                          width: `${Math.max(0, Math.min(100, matchStats.losPctA))}%`,
                          backgroundColor:
                            matchStats.losPctA >= 95
                              ? 'var(--sh-wdl-win)'
                              : 'var(--sh-accent-text)',
                        }}
                        className="h-full transition-all duration-300"
                      />
                      <div
                        title="95% confidence threshold"
                        className="pointer-events-none absolute top-0 bottom-0 left-[95%] w-[1.5px] bg-[var(--sh-text-primary)] opacity-75"
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right font-mono tabular-nums text-[var(--sh-text-secondary)]">
                      {matchStats.losPctA.toFixed(1)}%
                    </span>
                  </div>
                )}
                {matchSprt && (
                  <div
                    data-testid="engine-match-sprt"
                    className="space-y-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2 py-1.5 text-[10px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono tabular-nums text-[var(--sh-text-secondary)]">
                        SPRT [{engineMatch.config.sprt?.elo0 ?? 0},{' '}
                        {engineMatch.config.sprt?.elo1 ?? 10}] · LLR{' '}
                        <strong className="text-[var(--sh-text-primary)]">
                          {matchSprt.llr >= 0
                            ? `+${matchSprt.llr.toFixed(2)}`
                            : matchSprt.llr.toFixed(2)}
                        </strong>{' '}
                        [{matchSprt.lowerBound.toFixed(2)}, {matchSprt.upperBound.toFixed(2)}]
                      </span>
                      <span className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--sh-accent-text)]">
                        {matchSprt.status === 'H1'
                          ? 'PASS H1'
                          : matchSprt.status === 'H0'
                            ? 'FAIL H0'
                            : `LIVE (${matchSprt.pairsCount}p)`}
                      </span>
                    </div>
                    {/* Bi-directional H0 <- 0 -> H1 bar */}
                    <div className="flex items-center gap-1.5 font-mono text-[9px] text-[var(--sh-text-muted)]">
                      <span>H0</span>
                      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)]">
                        <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1px] bg-[var(--sh-border-strong)]" />
                        <div
                          style={{
                            left: `${sprtBarPct}%`,
                            backgroundColor: 'var(--sh-accent-text)',
                          }}
                          className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full transition-all duration-200"
                        />
                      </div>
                      <span>H1</span>
                    </div>
                    {/* Pentanomial micro-strip */}
                    {penta && (
                      <div className="grid grid-cols-5 gap-1 pt-0.5 text-center font-mono text-[9px] tabular-nums">
                        {(
                          [
                            ['LL', penta.ll],
                            ['LD', penta.ld],
                            ['DD/WL', penta.wlOrDd],
                            ['WD', penta.wd],
                            ['WW', penta.ww],
                          ] as const
                        ).map(([lbl, cnt]) => (
                          <div
                            key={lbl}
                            className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-1 py-0.5"
                          >
                            <div className="text-[var(--sh-text-muted)]">{lbl}</div>
                            <div className="font-semibold text-[var(--sh-text-primary)]">
                              {cnt}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        )}

        {/* Live Clocks & Telemetry */}
        {engineMatch.status === 'running' && (
          <div className="space-y-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[var(--sh-text-secondary)]">
                ⬜{' '}
                {engineMatch.currentWhiteContender === 'A' ? activeA.name : activeB.name}
              </span>
              {engineMatch.config.timeMode === 'clock' && (
                <span className="min-w-[3.5rem] text-right font-mono font-semibold tabular-nums text-[var(--sh-text-primary)]">
                  {formatClockMs(engineMatch.telemetry.whiteTimeMs)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[var(--sh-text-secondary)]">
                ⬛{' '}
                {engineMatch.currentWhiteContender === 'A' ? activeB.name : activeA.name}
              </span>
              {engineMatch.config.timeMode === 'clock' && (
                <span className="min-w-[3.5rem] text-right font-mono font-semibold tabular-nums text-[var(--sh-text-primary)]">
                  {formatClockMs(engineMatch.telemetry.blackTimeMs)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[var(--sh-border-subtle)] pt-1 font-mono text-[10px] tabular-nums text-[var(--sh-text-muted)]">
              <span>
                D{engineMatch.telemetry.depth} ·{' '}
                {engineMatch.telemetry.nps > 0
                  ? `${Math.round(engineMatch.telemetry.nps / 1000)} kN/s`
                  : '...'}
              </span>
              <span>
                {engineMatch.telemetry.evalWhiteCp !== null
                  ? `Eval ${formatEval(engineMatch.telemetry.evalWhiteCp, null)}`
                  : ''}
                {engineMatch.telemetry.lastMoveSan ? ` · ${engineMatch.telemetry.lastMoveSan}` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Match Controls */}
        {engineMatch.status === 'running' ? (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onTogglePauseMatchAfterGame}
              className={`flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-medium transition ${
                engineMatch.pauseAfterCurrentGame
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                  : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] hover:border-[var(--sh-accent-text)]'
              }`}
            >
              <Pause className="h-3.5 w-3.5" />
              <span>
                {engineMatch.pauseAfterCurrentGame
                  ? isNl
                    ? 'Stopt na deze partij'
                    : 'Stopping after game'
                  : isNl
                    ? 'Stop na partij'
                    : 'Stop after game'}
              </span>
            </button>
            <button
              type="button"
              onClick={onStopEngineMatch}
              className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-status-danger-border)] hover:bg-[var(--sh-status-danger-bg)] hover:text-[var(--sh-status-danger)]"
            >
              <Square className="h-3 w-3" />
              <span>{isNl ? 'Breek direct af' : 'Abort Now'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onExportMatchPgn}
                disabled={engineMatch.games.length === 0}
                className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5 text-sh-accent-text" />
                <span>Export .PGN</span>
              </button>
              <button
                type="button"
                onClick={onExportMatchPdf}
                disabled={engineMatch.games.length === 0}
                className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)] disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5 text-sh-accent-text" />
                <span>{isNl ? 'Match PDF' : 'Match PDF'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="match-copy-md-btn"
                disabled={engineMatch.games.length === 0}
                onClick={() => void copyText('md', formatCedMarkdownTable(engineMatch))}
                className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[10.5px] text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)] disabled:opacity-40"
              >
                {copiedKey === 'md' ? (
                  <Check className="h-3 w-3 text-sh-accent-text" />
                ) : (
                  <Copy className="h-3 w-3 text-sh-accent-text" />
                )}
                <span>{copiedKey === 'md' ? (isNl ? 'Gekopieerd' : 'Copied') : 'Copy MD'}</span>
              </button>
              <button
                type="button"
                data-testid="match-copy-diag-btn"
                onClick={() => void copyText('diag', buildMatchDiagnosticsPayload(engineMatch))}
                className="flex items-center justify-center gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[10.5px] text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]"
              >
                {copiedKey === 'diag' ? (
                  <Check className="h-3 w-3 text-sh-accent-text" />
                ) : (
                  <FileCode2 className="h-3 w-3 text-sh-accent-text" />
                )}
                <span>
                  {copiedKey === 'diag' ? (isNl ? 'Gekopieerd' : 'Copied') : 'Diagnostics'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={onSwitchToPostMortem}
              className="flex w-full items-center justify-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)]"
            >
              <Microscope className="h-3.5 w-3.5 text-sh-accent-text" />
              <span>
                {isNl
                  ? 'Open huidige matchpartij in Analyse'
                  : 'Open current match game in Analysis'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Completed Match Games List */}
      <div className="rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)]">
        <div className="border-b border-[var(--sh-border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[var(--sh-text-secondary)]">
          {isNl ? 'Gespeelde Matchpartijen' : 'Completed Match Games'} ({engineMatch.games.length})
        </div>
        {engineMatch.games.length === 0 ? (
          <div className="px-3 py-4 text-center text-[11px] text-[var(--sh-text-muted)]">
            {isNl ? 'Partij 1 is bezig...' : 'Game 1 in progress...'}
          </div>
        ) : (
          <div className="max-h-52 divide-y divide-[var(--sh-border-subtle)] overflow-y-auto">
            {engineMatch.games.map((g) => (
              <button
                key={g.gameNumber}
                type="button"
                onClick={() => onSelectMatchGame(g)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] transition hover:bg-[var(--sh-bg-elevated)]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-[var(--sh-text-primary)]">
                    #{g.gameNumber} {g.whiteName} – {g.blackName}
                  </div>
                  <div className="truncate text-[10px] text-[var(--sh-text-muted)]">
                    {g.plies} plies · {g.terminationReason}
                  </div>
                </div>
                <span className="shrink-0 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums text-sh-accent-text">
                  {g.result}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
