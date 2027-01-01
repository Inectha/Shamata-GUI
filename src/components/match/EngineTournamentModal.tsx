import { Check, Copy, Download, FileCode2, Pause, Square, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  buildMatchDiagnosticsPayload,
  formatCedTournamentMarkdown,
} from '../../core/cedPublishKit';
import {
  computeTournamentCrosstable,
  formatContenderDisplayLabel,
  type EngineMatchGameRecord,
  type EngineMatchState,
  type TournamentGameRecord,
} from '../../core/engineMatch';
import { formatTimeControlPgnHeader } from '../../core/timeControl';
import type { LanguageId } from '../../types/chess';
import { ModalShell } from '../ui/ModalShell';

export interface EngineTournamentModalProps {
  open: boolean;
  lang: LanguageId;
  engineMatch: EngineMatchState;
  onClose: () => void;
  onSelectMatchGame: (game: EngineMatchGameRecord) => void;
  onExportMatchPgn: () => void;
  onTogglePauseMatchAfterGame: () => void;
  onStopEngineMatch: () => void;
}

export const EngineTournamentModal: React.FC<EngineTournamentModalProps> = ({
  open,
  lang,
  engineMatch,
  onClose,
  onSelectMatchGame,
  onExportMatchPgn,
  onTogglePauseMatchAfterGame,
  onStopEngineMatch,
}) => {
  const isNl = lang === 'nl';
  const [copiedKey, setCopiedKey] = useState<'md' | 'diag' | null>(null);

  const cfg = engineMatch.config;
  const contenders = cfg.tournamentContenders ?? [];
  const pairings = engineMatch.tournamentPairings ?? [];
  const activePairingIdx = engineMatch.currentPairingIndex ?? 0;

  const crosstable = useMemo(() => {
    const tGames: TournamentGameRecord[] = engineMatch.games
      .filter((g) => Boolean(g.engineAId && g.engineBId))
      .map((g) => ({
        ...g,
        engineAId: g.engineAId!,
        engineBId: g.engineBId!,
      }));
    return computeTournamentCrosstable(contenders, tGames);
  }, [contenders, engineMatch.games]);

  const tcLabel = useMemo(() => {
    if (cfg.timeMode === 'movetime') return `${cfg.movetimeMs}ms/move`;
    return (
      formatTimeControlPgnHeader({
        label: '',
        initialSec: cfg.clockInitialSec,
        incrementSec: cfg.clockIncrementSec,
        movesInFirstStage: cfg.clockMovesInFirstStage,
        secondStageBonusSec: cfg.clockSecondStageBonusSec,
        repeating: cfg.clockRepeating,
      }) ?? `${cfg.clockInitialSec}+${cfg.clockIncrementSec}`
    );
  }, [cfg]);

  const copyText = async (key: 'md' | 'diag', text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // clipboard unavailable in headless sandbox
    }
  };

  const title =
    cfg.format === 'gauntlet'
      ? isNl
        ? 'Gauntlet Toernooi Studio'
        : 'Gauntlet Tournament Studio'
      : isNl
        ? 'Round-Robin Toernooi Studio'
        : 'Round-Robin Tournament Studio';

  const subtitle = isNl
    ? `Partij ${engineMatch.games.length} / ${cfg.totalGames} · Pairing ${Math.min(activePairingIdx + 1, Math.max(1, pairings.length))} / ${Math.max(1, pairings.length)} · ${tcLabel}`
    : `Game ${engineMatch.games.length} / ${cfg.totalGames} · Pairing ${Math.min(activePairingIdx + 1, Math.max(1, pairings.length))} / ${Math.max(1, pairings.length)} · ${tcLabel}`;

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="tournament-copy-md-btn"
          onClick={() => void copyText('md', formatCedTournamentMarkdown(engineMatch))}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)]"
        >
          {copiedKey === 'md' ? (
            <Check className="h-3.5 w-3.5 text-sh-accent-text" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-sh-accent-text" />
          )}
          <span>{copiedKey === 'md' ? (isNl ? 'Gekopieerd' : 'Copied') : 'Copy CED Markdown'}</span>
        </button>
        <button
          type="button"
          data-testid="tournament-export-pgn-btn"
          disabled={engineMatch.games.length === 0}
          onClick={onExportMatchPgn}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)] disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 text-sh-accent-text" />
          <span>Export .PGN</span>
        </button>
        <button
          type="button"
          onClick={() => void copyText('diag', buildMatchDiagnosticsPayload(engineMatch))}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]"
        >
          {copiedKey === 'diag' ? (
            <Check className="h-3.5 w-3.5 text-sh-accent-text" />
          ) : (
            <FileCode2 className="h-3.5 w-3.5 text-sh-accent-text" />
          )}
          <span>{copiedKey === 'diag' ? (isNl ? 'Gekopieerd' : 'Copied') : 'Diagnostics'}</span>
        </button>
      </div>

      {engineMatch.status === 'running' && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePauseMatchAfterGame}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-primary)] transition hover:border-[var(--sh-accent-text)]"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>
              {engineMatch.pauseAfterCurrentGame
                ? isNl
                  ? 'Stopt na partij'
                  : 'Stopping after game'
                : isNl
                  ? 'Stop na partij'
                  : 'Stop after game'}
            </span>
          </button>
          <button
            type="button"
            onClick={onStopEngineMatch}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--sh-status-danger)]"
          >
            <Square className="h-3 w-3" />
            <span>{isNl ? 'Breek af' : 'Abort'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <ModalShell
      open={open}
      title={title}
      subtitle={subtitle}
      icon={<Trophy className="h-4 w-4 text-sh-accent-text" />}
      footer={footer}
      maxWidthClass="max-w-4xl"
      heightClass="max-h-[88vh]"
      ariaLabel={title}
      testId="engine-tournament-modal"
      closeLabel={isNl ? 'Sluiten' : 'Close'}
      onClose={onClose}
    >
      <div className="space-y-4 overflow-y-auto p-5 text-xs">
        {/* Metadata Strip */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--sh-text-secondary)]">
          <span className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-0.5 font-mono tabular-nums">
            {cfg.format === 'gauntlet' ? 'Gauntlet' : 'Round-Robin'} · {contenders.length}{' '}
            {isNl ? 'engines' : 'engines'}
          </span>
          <span className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-0.5 font-mono tabular-nums">
            TC: {tcLabel}
          </span>
          <span className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-0.5 font-mono tabular-nums">
            {cfg.equalizeHardware
              ? `${cfg.sharedThreads}T / ${cfg.sharedHashMb} MB`
              : isNl
                ? 'Per-engine standaard'
                : 'Per-engine default'}
          </span>
          <span className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-0.5">
            {cfg.openingMode === 'book'
              ? cfg.bookName
                ? `Book: ${cfg.bookName} (${cfg.bookDepthPlies}p)`
                : `Book (${cfg.bookDepthPlies}p)`
              : cfg.openingMode === 'suite'
                ? `Suite (${cfg.suiteFens?.length ?? 0} pos)`
                : cfg.openingMode}
          </span>
          <span
            className={`ml-auto rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              engineMatch.status === 'running'
                ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-secondary)]'
            }`}
          >
            {engineMatch.status}
          </span>
        </div>

        {/* CED-style Standings & N×N Crosstable */}
        <div className="overflow-x-auto rounded-lg border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)]">
          <table className="w-full min-w-[540px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] text-[10.5px] text-[var(--sh-text-muted)]">
                <th className="px-2.5 py-2 font-semibold">#</th>
                <th className="px-2.5 py-2 font-semibold">Engine</th>
                <th className="px-2 py-2 text-right font-semibold">Pts</th>
                <th className="px-2 py-2 text-right font-semibold">%</th>
                <th className="px-2 py-2 text-center font-semibold">W-D-L</th>
                <th className="px-2 py-2 text-right font-semibold">ΔElo</th>
                {crosstable.standings.map((_, idx) => (
                  <th key={idx} className="px-2 py-2 text-center font-mono font-semibold">
                    {idx + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sh-border-subtle)]">
              {crosstable.standings.map((row, rowIdx) => {
                const rowKey = row.contenderKey ?? row.engineId;
                const eloLabel =
                  row.games > 0 ? (row.elo >= 0 ? `+${row.elo}` : String(row.elo)) : '—';
                return (
                  <tr
                    key={rowKey}
                    className="transition hover:bg-[var(--sh-bg-elevated)]"
                  >
                    <td className="px-2.5 py-2 font-mono font-semibold tabular-nums text-[var(--sh-text-muted)]">
                      {rowIdx + 1}
                    </td>
                    <td className="max-w-[200px] truncate px-2.5 py-2 font-semibold text-[var(--sh-text-primary)]">
                      {row.name}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold tabular-nums text-sh-accent-text">
                      {row.points}/{row.games}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-[var(--sh-text-secondary)]">
                      {row.games > 0 ? `${row.scorePct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-2 py-2 text-center font-mono tabular-nums text-[var(--sh-text-secondary)]">
                      +{row.wins}={row.draws}-{row.losses}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-semibold tabular-nums text-sh-accent-text">
                      {eloLabel}
                    </td>
                    {crosstable.standings.map((opp, colIdx) => {
                      if (rowIdx === colIdx) {
                        return (
                          <td
                            key={colIdx}
                            className="bg-[var(--sh-bg-subtle)] px-2 py-2 text-center font-mono text-[var(--sh-text-muted)]"
                          >
                            ×
                          </td>
                        );
                      }
                      const oppKey = opp.contenderKey ?? opp.engineId;
                      const cell = crosstable.cells[rowKey]?.[oppKey];
                      const hasGames = Boolean(cell && cell.games > 0);
                      return (
                        <td
                          key={colIdx}
                          title={
                            hasGames
                              ? `${row.name} vs ${opp.name}: ${cell!.points}/${cell!.games} (${cell!.symbols.join('')})`
                              : `${row.name} vs ${opp.name}`
                          }
                          className="px-2 py-2 text-center font-mono tabular-nums text-[var(--sh-text-primary)]"
                        >
                          {hasGames ? (
                            <div className="leading-tight">
                              <div className="text-[10.5px] font-semibold">
                                {cell!.points}/{cell!.games}
                              </div>
                              {cell!.symbols.length <= 6 && (
                                <div className="text-[9.5px] text-[var(--sh-text-muted)]">
                                  {cell!.symbols.join('')}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[var(--sh-text-muted)]">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pairings Schedule + Completed Games */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)]">
            <div className="border-b border-[var(--sh-border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[var(--sh-text-secondary)]">
              {isNl ? 'Pairings-schema' : 'Pairing Schedule'} ({pairings.length})
            </div>
            <div className="max-h-48 divide-y divide-[var(--sh-border-subtle)] overflow-y-auto">
              {pairings.map((p, idx) => {
                const playedCount = engineMatch.games.filter(
                  (g) => g.pairingIndex === idx
                ).length;
                const isLive =
                  engineMatch.status === 'running' && activePairingIdx === idx;
                return (
                  <div
                    key={p.pairingIndex}
                    className={`flex items-center justify-between gap-2 px-3 py-1.5 text-[10.5px] ${
                      isLive ? 'bg-[var(--sh-bg-elevated)]' : ''
                    }`}
                  >
                    <span className="truncate text-[var(--sh-text-primary)]">
                      {idx + 1}. {formatContenderDisplayLabel(p.contenderA)} vs{' '}
                      {formatContenderDisplayLabel(p.contenderB)}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-[var(--sh-text-muted)]">
                      {isLive ? 'LIVE · ' : ''}
                      {playedCount}/{p.gamesCount}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)]">
            <div className="border-b border-[var(--sh-border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[var(--sh-text-secondary)]">
              {isNl ? 'Gespeelde partijen (klik om te openen)' : 'Completed Games (click to inspect)'}{' '}
              ({engineMatch.games.length})
            </div>
            {engineMatch.games.length === 0 ? (
              <div className="px-3 py-5 text-center text-[11px] text-[var(--sh-text-muted)]">
                {isNl ? 'Nog geen partijen afgerond.' : 'No games completed yet.'}
              </div>
            ) : (
              <div className="max-h-48 divide-y divide-[var(--sh-border-subtle)] overflow-y-auto">
                {engineMatch.games.map((g) => (
                  <button
                    key={g.gameNumber}
                    type="button"
                    onClick={() => {
                      onSelectMatchGame(g);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[10.5px] transition hover:bg-[var(--sh-bg-elevated)]"
                  >
                    <span className="truncate text-[var(--sh-text-primary)]">
                      #{g.gameNumber} {g.whiteName} – {g.blackName}
                    </span>
                    <span className="shrink-0 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 font-mono font-bold tabular-nums text-sh-accent-text">
                      {g.result}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
