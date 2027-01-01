import { ExternalLink, Plus, Trash2, Trophy, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { ONLINE_RATING_LISTS, parseOpeningSuite } from '../../core/cedPublishKit';
import {
  buildTournamentPairings,
  formatContenderDisplayLabel,
  type EngineMatchContender,
  type EngineMatchFormat,
  type EngineMatchOpeningMode,
  type EngineMatchTimeMode,
} from '../../core/engineMatch';
import { t } from '../../core/i18n';
import { SHAMATA_STYLE_OPTIONS } from '../../core/shamataProfiles';
import { MATCH_CLOCK_GROUPS } from '../../core/timeControl';
import type { EngineConfig, LanguageId, PolyglotBookInfo } from '../../types/chess';
import { DisclosureAdvanced } from '../ui/DisclosureAdvanced';
import { InfoPopover } from '../ui/InfoPopover';

export interface EngineMatchSetupSectionProps {
  lang: LanguageId;
  engines: EngineConfig[];
  hasOpeningBooks: boolean;
  polyglotBooks?: PolyglotBookInfo[];
  onAddPolyglotBook?: () => void;
  matchSelectedBookId: string;
  setMatchSelectedBookId: (id: string) => void;
  isShamataEngine: (id: string) => boolean;
  matchFormat: EngineMatchFormat;
  setMatchFormat: (f: EngineMatchFormat) => void;
  tournamentRoster: EngineMatchContender[];
  setTournamentRoster: React.Dispatch<React.SetStateAction<EngineMatchContender[]>>;
  matchGamesPerPairing: number;
  setMatchGamesPerPairing: (n: number) => void;
  contenderAEngineId: string;
  setContenderAEngineId: (id: string) => void;
  contenderAEloLimit: number | null;
  setContenderAEloLimit: (elo: number | null) => void;
  contenderAStyle: string;
  setContenderAStyle: (s: string) => void;
  contenderBEngineId: string;
  setContenderBEngineId: (id: string) => void;
  contenderBEloLimit: number | null;
  setContenderBEloLimit: (elo: number | null) => void;
  contenderBStyle: string;
  setContenderBStyle: (s: string) => void;
  matchTotalGames: number;
  setMatchTotalGames: (n: number) => void;
  matchTimeMode: EngineMatchTimeMode;
  setMatchTimeMode: (m: EngineMatchTimeMode) => void;
  matchClockPreset: string;
  setMatchClockPreset: (p: string) => void;
  matchCustomMin: number;
  setMatchCustomMin: (n: number) => void;
  matchCustomIncSec: number;
  setMatchCustomIncSec: (n: number) => void;
  matchMovetimeMs: number;
  setMatchMovetimeMs: (ms: number) => void;
  matchOpeningMode: EngineMatchOpeningMode;
  setMatchOpeningMode: (m: EngineMatchOpeningMode) => void;
  matchBookPlies: number;
  setMatchBookPlies: (p: number) => void;
  matchSuiteText: string;
  setMatchSuiteText: (txt: string) => void;
  matchSuiteRandom: boolean;
  setMatchSuiteRandom: (r: boolean) => void;
  matchSwapColors: boolean;
  setMatchSwapColors: (v: boolean) => void;
  matchEqualizeHw: boolean;
  setMatchEqualizeHw: (v: boolean) => void;
  matchThreads: number;
  setMatchThreads: (n: number) => void;
  matchHashMb: number;
  setMatchHashMb: (n: number) => void;
  matchClearHash: boolean;
  setMatchClearHash: (v: boolean) => void;
  matchPonder: boolean;
  setMatchPonder: (v: boolean) => void;
  matchAdjudicateDraw: boolean;
  setMatchAdjudicateDraw: (v: boolean) => void;
  matchAdjudicateResign: boolean;
  setMatchAdjudicateResign: (v: boolean) => void;
  matchSprtEnabled: boolean;
  setMatchSprtEnabled: (v: boolean) => void;
  matchSprtElo0: number;
  setMatchSprtElo0: (n: number) => void;
  matchSprtElo1: number;
  setMatchSprtElo1: (n: number) => void;
}

export const EngineMatchSetupSection: React.FC<EngineMatchSetupSectionProps> = ({
  lang,
  engines,
  hasOpeningBooks,
  polyglotBooks = [],
  onAddPolyglotBook,
  matchSelectedBookId,
  setMatchSelectedBookId,
  isShamataEngine,
  matchFormat,
  setMatchFormat,
  tournamentRoster,
  setTournamentRoster,
  matchGamesPerPairing,
  setMatchGamesPerPairing,
  contenderAEngineId,
  setContenderAEngineId,
  contenderAEloLimit,
  setContenderAEloLimit,
  contenderAStyle,
  setContenderAStyle,
  contenderBEngineId,
  setContenderBEngineId,
  contenderBEloLimit,
  setContenderBEloLimit,
  contenderBStyle,
  setContenderBStyle,
  matchTotalGames,
  setMatchTotalGames,
  matchTimeMode,
  setMatchTimeMode,
  matchClockPreset,
  setMatchClockPreset,
  matchCustomMin,
  setMatchCustomMin,
  matchCustomIncSec,
  setMatchCustomIncSec,
  matchMovetimeMs,
  setMatchMovetimeMs,
  matchOpeningMode,
  setMatchOpeningMode,
  matchBookPlies,
  setMatchBookPlies,
  matchSuiteText,
  setMatchSuiteText,
  matchSuiteRandom,
  setMatchSuiteRandom,
  matchSwapColors,
  setMatchSwapColors,
  matchEqualizeHw,
  setMatchEqualizeHw,
  matchThreads,
  setMatchThreads,
  matchHashMb,
  setMatchHashMb,
  matchClearHash,
  setMatchClearHash,
  matchPonder,
  setMatchPonder,
  matchAdjudicateDraw,
  setMatchAdjudicateDraw,
  matchAdjudicateResign,
  setMatchAdjudicateResign,
  matchSprtEnabled,
  setMatchSprtEnabled,
  matchSprtElo0,
  setMatchSprtElo0,
  matchSprtElo1,
  setMatchSprtElo1,
}) => {
  const isNl = lang === 'nl';
  const [showRatings, setShowRatings] = useState(false);
  const [variantEngineId, setVariantEngineId] = useState<string>(engines[0]?.id ?? '');
  const [variantElo, setVariantElo] = useState<string>('full');
  const [variantStyle, setVariantStyle] = useState<string>('Attack');

  const parsedSuiteCount = useMemo(
    () => (matchOpeningMode === 'suite' ? parseOpeningSuite(matchSuiteText).length : 0),
    [matchOpeningMode, matchSuiteText]
  );

  const tournamentPairingsPreview = useMemo(
    () =>
      matchFormat !== '1v1'
        ? buildTournamentPairings(matchFormat, tournamentRoster, matchGamesPerPairing)
        : [],
    [matchFormat, tournamentRoster, matchGamesPerPairing]
  );
  const tournamentTotalGames = useMemo(
    () => tournamentPairingsPreview.reduce((sum, p) => sum + p.gamesCount, 0),
    [tournamentPairingsPreview]
  );

  const toggleEngineInRoster = (eng: EngineConfig) => {
    setTournamentRoster((prev) => {
      const baseKey = `eng:${eng.id}`;
      const exists = prev.some((c) => (c.contenderKey ?? c.engineId) === baseKey);
      if (exists) {
        return prev.filter((c) => (c.contenderKey ?? c.engineId) !== baseKey);
      }
      return [
        ...prev,
        {
          engineId: eng.id,
          name: eng.name,
          eloLimit: null,
          contenderKey: baseKey,
        },
      ];
    });
  };

  const addVariantToRoster = () => {
    const target = engines.find((e) => e.id === variantEngineId) ?? engines[0];
    if (!target) return;
    const eloLimit = variantElo === 'full' ? null : Number(variantElo);
    const stylePreset = isShamataEngine(target.id) && variantStyle ? variantStyle : undefined;
    const key = `var:${target.id}:${eloLimit ?? 'full'}:${stylePreset ?? 'std'}`;
    setTournamentRoster((prev) => {
      if (prev.some((c) => (c.contenderKey ?? c.engineId) === key)) return prev;
      return [
        ...prev,
        {
          engineId: target.id,
          name: target.name,
          eloLimit,
          stylePreset,
          contenderKey: key,
        },
      ];
    });
  };

  const promoteToHero = (contenderKey: string) => {
    setTournamentRoster((prev) => {
      const idx = prev.findIndex((c) => (c.contenderKey ?? c.engineId) === contenderKey);
      if (idx <= 0) return prev;
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    });
  };

  const removeFromRoster = (contenderKey: string) => {
    setTournamentRoster((prev) =>
      prev.filter((c) => (c.contenderKey ?? c.engineId) !== contenderKey)
    );
  };

  const openExternal = (url: string) => {
    if (window.shamata?.openExternalHttps) {
      void window.shamata.openExternalHttps(url);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSuiteFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMatchSuiteText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (engines.length === 0) {
    return (
      <div className="rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3 text-[var(--sh-text-muted)]">
        {t(lang, 'addEngineFirst')}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Match Format Switcher: 1v1 | Gauntlet | Round-Robin */}
      <div className="grid grid-cols-3 gap-1 rounded-md border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-0.5 text-[10.5px]">
        {(
          [
            { id: '1v1' as const, label: '1v1' },
            { id: 'gauntlet' as const, label: 'Gauntlet' },
            { id: 'round-robin' as const, label: 'Round-Robin' },
          ] as const
        ).map((fmt) => (
          <button
            key={fmt.id}
            type="button"
            data-testid={`match-format-${fmt.id}`}
            onClick={() => setMatchFormat(fmt.id)}
            className={`rounded py-1 font-medium transition ${
              matchFormat === fmt.id
                ? 'bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] ring-1 ring-[var(--sh-accent-text)]'
                : 'text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
            }`}
          >
            {fmt.label}
          </button>
        ))}
      </div>

      {matchFormat === '1v1' ? (
        <>
          {/* Contender A */}
          <div className="space-y-1.5 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-sh-accent-text">Contender A</span>
          <span className="text-[10px] text-[var(--sh-text-muted)]">Slot A</span>
        </div>
        <select
          value={contenderAEngineId}
          onChange={(e) => setContenderAEngineId(e.target.value)}
          className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1.5 text-xs text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none"
        >
          {engines.map((eng) => (
            <option key={eng.id} value={eng.id}>
              {eng.name}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={contenderAEloLimit === null ? 'full' : String(contenderAEloLimit)}
            onChange={(e) =>
              setContenderAEloLimit(e.target.value === 'full' ? null : Number(e.target.value))
            }
            className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[11px] text-[var(--sh-text-secondary)]"
          >
            <option value="full">{isNl ? 'Volle sterkte' : 'Full strength'}</option>
            {[1400, 1600, 1800, 2000, 2100, 2200, 2400, 2600].map((el) => (
              <option key={el} value={el}>
                {el} Elo
              </option>
            ))}
          </select>
          {isShamataEngine(contenderAEngineId) ? (
            <select
              value={contenderAStyle}
              onChange={(e) => setContenderAStyle(e.target.value)}
              className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[11px] text-[var(--sh-text-secondary)]"
            >
              <option value="">{isNl ? 'Stijl: Standaard' : 'Style: Default'}</option>
              {SHAMATA_STYLE_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center px-2 text-[10px] text-[var(--sh-text-muted)]">
              UCI Standard
            </div>
          )}
        </div>
      </div>

      {/* Contender B */}
      <div className="space-y-1.5 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[var(--sh-text-primary)]">
            Contender B
          </span>
          <span className="text-[10px] text-[var(--sh-text-muted)]">Slot B</span>
        </div>
        <select
          value={contenderBEngineId}
          onChange={(e) => setContenderBEngineId(e.target.value)}
          className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1.5 text-xs text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none"
        >
          {engines.map((eng) => (
            <option key={eng.id} value={eng.id}>
              {eng.name}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={contenderBEloLimit === null ? 'full' : String(contenderBEloLimit)}
            onChange={(e) =>
              setContenderBEloLimit(e.target.value === 'full' ? null : Number(e.target.value))
            }
            className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[11px] text-[var(--sh-text-secondary)]"
          >
            <option value="full">{isNl ? 'Volle sterkte' : 'Full strength'}</option>
            {[1400, 1600, 1800, 2000, 2100, 2200, 2400, 2600].map((el) => (
              <option key={el} value={el}>
                {el} Elo
              </option>
            ))}
          </select>
          {isShamataEngine(contenderBEngineId) ? (
            <select
              value={contenderBStyle}
              onChange={(e) => setContenderBStyle(e.target.value)}
              className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[11px] text-[var(--sh-text-secondary)]"
            >
              <option value="">{isNl ? 'Stijl: Standaard' : 'Style: Default'}</option>
              {SHAMATA_STYLE_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center px-2 text-[10px] text-[var(--sh-text-muted)]">
              UCI Standard
            </div>
          )}
        </div>
      </div>
        </>
      ) : (
        <div className="space-y-2 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-sh-accent-text">
              <Trophy className="h-3.5 w-3.5" />
              <span>
                {matchFormat === 'gauntlet'
                  ? isNl
                    ? 'Gauntlet-roster'
                    : 'Gauntlet Roster'
                  : isNl
                    ? 'Round-Robin-roster'
                    : 'Round-Robin Roster'}
              </span>
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[var(--sh-text-muted)]">
              {tournamentRoster.length}E · {tournamentPairingsPreview.length}P · {tournamentTotalGames}G
            </span>
          </div>

          {matchFormat === 'gauntlet' && tournamentRoster.length > 0 && (
            <label className="block text-[10.5px] text-[var(--sh-text-muted)]">
              <span className="mb-1 block">
                {isNl ? 'Test-engine (speelt tegen iedereen)' : 'Hero / Test engine (plays all)'}
              </span>
              <select
                value={tournamentRoster[0].contenderKey ?? tournamentRoster[0].engineId}
                onChange={(e) => promoteToHero(e.target.value)}
                className="w-full rounded border border-[var(--sh-accent-text)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--sh-text-primary)]"
              >
                {tournamentRoster.map((c) => {
                  const k = c.contenderKey ?? c.engineId;
                  return (
                    <option key={k} value={k}>
                      {formatContenderDisplayLabel(c)}
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          {/* Quick toggle installed engines */}
          <div className="flex flex-wrap gap-1">
            {engines.map((eng) => {
              const active = tournamentRoster.some(
                (c) => (c.contenderKey ?? c.engineId) === `eng:${eng.id}`
              );
              return (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => toggleEngineInRoster(eng)}
                  className={`rounded border px-1.5 py-0.5 text-[10px] transition ${
                    active
                      ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                      : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {eng.name}
                </button>
              );
            })}
          </div>

          {/* Active Roster Rows */}
          <div className="max-h-36 space-y-1 overflow-y-auto">
            {tournamentRoster.map((c, idx) => {
              const key = c.contenderKey ?? c.engineId;
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[10.5px]"
                >
                  <span className="min-w-0 truncate text-[var(--sh-text-primary)]">
                    <span className="mr-1 font-mono text-[var(--sh-text-muted)]">
                      {matchFormat === 'gauntlet' && idx === 0 ? '★' : `${idx + 1}.`}
                    </span>
                    {formatContenderDisplayLabel(c)}
                  </span>
                  <button
                    type="button"
                    aria-label={isNl ? 'Verwijder deelnemer' : 'Remove contender'}
                    onClick={() => removeFromRoster(key)}
                    className="shrink-0 text-[var(--sh-text-muted)] transition hover:text-[var(--sh-status-danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Add Variant (Elo/Style) */}
          <div className="space-y-1 border-t border-[var(--sh-border-subtle)] pt-1.5">
            <div className="text-[10px] text-[var(--sh-text-muted)]">
              {isNl ? 'Voeg Elo-/stijlvariant toe:' : 'Add Elo / style variant:'}
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-1">
              <select
                value={variantEngineId}
                onChange={(e) => setVariantEngineId(e.target.value)}
                className="min-w-0 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-1 text-[10px] text-[var(--sh-text-primary)]"
              >
                {engines.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="tournament-add-variant-btn"
                onClick={addVariantToRoster}
                className="inline-flex items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-1 text-[10px] font-medium text-sh-accent-text hover:border-[var(--sh-accent-text)]"
              >
                <Plus className="h-3 w-3" />
                <span>{isNl ? 'Variant' : 'Add'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <select
                value={variantElo}
                onChange={(e) => setVariantElo(e.target.value)}
                className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--sh-text-secondary)]"
              >
                <option value="full">{isNl ? 'Volle sterkte' : 'Full strength'}</option>
                {[1400, 1600, 1800, 2000, 2200, 2400, 2600].map((el) => (
                  <option key={el} value={String(el)}>
                    {el} Elo
                  </option>
                ))}
              </select>
              {isShamataEngine(variantEngineId) ? (
                <select
                  value={variantStyle}
                  onChange={(e) => setVariantStyle(e.target.value)}
                  className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--sh-text-secondary)]"
                >
                  <option value="">{isNl ? 'Standaard' : 'Default'}</option>
                  {SHAMATA_STYLE_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="flex items-center px-1.5 text-[9.5px] text-[var(--sh-text-muted)]">
                  UCI Standard
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Games, Time Mode & Opening */}
      <div className="space-y-2 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10.5px] text-[var(--sh-text-muted)]">
              {matchFormat === '1v1'
                ? isNl
                  ? 'Aantal partijen'
                  : 'Number of games'
                : isNl
                  ? 'Partijen / pairing'
                  : 'Games / pairing'}
            </label>
            {matchFormat === '1v1' ? (
              <select
                value={matchTotalGames}
                onChange={(e) => setMatchTotalGames(Number(e.target.value))}
                className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
              >
                {[2, 4, 6, 10, 20, 40, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} {isNl ? 'partijen' : 'games'}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={matchGamesPerPairing}
                onChange={(e) => setMatchGamesPerPairing(Number(e.target.value))}
                className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
              >
                {[2, 4, 6, 10, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} {isNl ? 'per paar' : 'per pair'}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-[var(--sh-text-muted)]">
              {isNl ? 'Tijdmodus' : 'Time mode'}
            </label>
            <select
              value={matchTimeMode}
              onChange={(e) => setMatchTimeMode(e.target.value as EngineMatchTimeMode)}
              className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
            >
              <option value="clock">{isNl ? 'Schaakklok (Inc)' : 'Chess Clock (Inc)'}</option>
              <option value="movetime">{isNl ? 'Vast per zet' : 'Fixed time / move'}</option>
            </select>
          </div>
        </div>

        {matchTimeMode === 'clock' ? (
          <div>
            <label className="mb-1 block text-[10.5px] text-[var(--sh-text-muted)]">
              {isNl ? 'Match-klok' : 'Match clock'}
            </label>
            <select
              data-testid="match-clock-select"
              value={matchClockPreset}
              onChange={(e) => setMatchClockPreset(e.target.value)}
              className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
            >
              {MATCH_CLOCK_GROUPS.map((group) => (
                <optgroup key={group.id} label={isNl ? group.labelNl : group.labelEn}>
                  {group.options.map((p) => (
                    <option key={p.id} value={p.id}>
                      {isNl ? p.labelNl : p.labelEn}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label={isNl ? 'Eigen instelling' : 'Custom'}>
                <option value="custom">
                  {isNl ? 'Custom (min + sec)…' : 'Custom (min + sec)…'}
                </option>
              </optgroup>
            </select>
            {matchClockPreset === 'custom' && (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-1.5 text-[10.5px]">
                <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                  <span>Min</span>
                  <input
                    type="number"
                    min={0.1}
                    max={300}
                    step={0.5}
                    data-testid="match-custom-min"
                    value={matchCustomMin}
                    onChange={(e) => setMatchCustomMin(Number(e.target.value))}
                    className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-1 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-1 text-[var(--sh-text-muted)]">
                  <span>Inc (s)</span>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    step={0.5}
                    data-testid="match-custom-inc"
                    value={matchCustomIncSec}
                    onChange={(e) => setMatchCustomIncSec(Number(e.target.value))}
                    className="w-14 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-1 py-0.5 text-right font-mono tabular-nums text-[var(--sh-text-primary)]"
                  />
                </label>
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[10.5px] text-[var(--sh-text-muted)]">
              {isNl ? 'Denktijd per zet' : 'Think time per move'}
            </label>
            <select
              value={matchMovetimeMs}
              onChange={(e) => setMatchMovetimeMs(Number(e.target.value))}
              className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
            >
              <option value={250}>0.25 sec (Ultra-fast)</option>
              <option value={500}>0.5 sec</option>
              <option value={1000}>1.0 sec</option>
              <option value={2000}>2.0 sec</option>
              <option value={3500}>3.5 sec</option>
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-[10.5px] text-[var(--sh-text-muted)]">
            {isNl ? 'Openingsbron' : 'Opening source'}
          </label>
          <select
            data-testid="match-opening-mode-select"
            value={matchOpeningMode}
            onChange={(e) => setMatchOpeningMode(e.target.value as EngineMatchOpeningMode)}
            className="w-full rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-xs text-[var(--sh-text-primary)]"
          >
            <option value="book">
              {isNl
                ? `Gepaard Polyglot-boek (.bin)`
                : `Paired Polyglot Book (.bin)`}
            </option>
            <option value="suite">
              {isNl ? 'EPD / PGN Openings-suite' : 'EPD / PGN Opening Suite'}
            </option>
            <option value="startpos">
              {isNl ? 'Standaard beginstelling' : 'Standard Start Position'}
            </option>
            <option value="current">
              {isNl ? 'Huidige bordstelling' : 'Current Board Position'}
            </option>
          </select>
          {matchOpeningMode === 'book' && (
            <div className="mt-1.5 space-y-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-2 text-[10.5px]">
              <div className="flex items-center gap-1">
                <select
                  data-testid="match-book-select"
                  value={matchSelectedBookId}
                  onChange={(e) => setMatchSelectedBookId(e.target.value)}
                  className="min-w-0 flex-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-1.5 py-1 text-[10.5px] text-[var(--sh-text-primary)]"
                >
                  <option value="">
                    {hasOpeningBooks
                      ? isNl
                        ? `Alle geladen boeken (${polyglotBooks.length})`
                        : `All loaded books (${polyglotBooks.length})`
                      : isNl
                        ? 'Geen .bin-boek geladen'
                        : 'No .bin book loaded'}
                  </option>
                  {polyglotBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                {onAddPolyglotBook && (
                  <button
                    type="button"
                    data-testid="match-load-bin-btn"
                    onClick={onAddPolyglotBook}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2 py-1 text-[10px] font-medium text-sh-accent-text hover:border-[var(--sh-accent-text)]"
                  >
                    <Upload className="h-3 w-3" />
                    <span>+ .bin</span>
                  </button>
                )}
              </div>
              {!hasOpeningBooks && (
                <div className="text-[10px] text-[var(--sh-text-muted)]">
                  {isNl
                    ? 'Laad eerst een Polyglot .bin-boek met + .bin.'
                    : 'Load a Polyglot .bin book with + .bin first.'}
                </div>
              )}
              <div className="flex items-center justify-between text-[10.5px] text-[var(--sh-text-muted)]">
                <span>{isNl ? 'Boekdiepte:' : 'Book depth:'}</span>
                <div className="flex gap-1">
                  {[6, 8, 12, 16].map((pl) => (
                    <button
                      key={pl}
                      type="button"
                      onClick={() => setMatchBookPlies(pl)}
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                        matchBookPlies === pl
                          ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                          : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-muted)]'
                      }`}
                    >
                      {pl}p
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {matchOpeningMode === 'suite' && (
            <div className="mt-1.5 space-y-1.5 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-2 text-[10.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono tabular-nums text-[var(--sh-text-secondary)]">
                  {parsedSuiteCount}{' '}
                  {isNl ? 'stellingen gereed' : 'positions ready'}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--sh-text-primary)] hover:border-[var(--sh-accent-text)]">
                  <Upload className="h-3 w-3 text-sh-accent-text" />
                  <span>{isNl ? 'Bestand' : 'Load'}</span>
                  <input
                    type="file"
                    accept=".epd,.fen,.pgn,.txt"
                    onChange={handleSuiteFile}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                data-testid="match-suite-textarea"
                rows={3}
                value={matchSuiteText}
                onChange={(e) => setMatchSuiteText(e.target.value)}
                placeholder={
                  isNl
                    ? 'Plak EPD/FEN-regels of PGN-openingen…'
                    : 'Paste EPD/FEN lines or PGN openings…'
                }
                className="w-full resize-y rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-1.5 font-mono text-[10px] text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none"
              />
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-[var(--sh-text-secondary)]">
                <span>{isNl ? 'Willekeurige volgorde' : 'Shuffle suite order'}</span>
                <input
                  type="checkbox"
                  checked={matchSuiteRandom}
                  onChange={(e) => setMatchSuiteRandom(e.target.checked)}
                  className="accent-[var(--shamata-accent)]"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Fairness & Adjudication Checkboxes */}
      <div className="space-y-1.5 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5 text-[11px]">
        <label className="flex cursor-pointer items-center justify-between">
          <span className="text-[var(--sh-text-secondary)]">
            {isNl ? 'Wissel kleuren elke partij (gepaard)' : 'Alternate colors every game (paired)'}
          </span>
          <input
            type="checkbox"
            checked={matchSwapColors}
            onChange={(e) => setMatchSwapColors(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between">
          <span className="text-[var(--sh-text-secondary)]">
            {isNl
              ? `Gelijke Threads (${matchThreads}) & Hash (${matchHashMb} MB)`
              : `Equalize Threads (${matchThreads}) & Hash (${matchHashMb} MB)`}
          </span>
          <input
            type="checkbox"
            checked={matchEqualizeHw}
            onChange={(e) => setMatchEqualizeHw(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </label>

        {matchEqualizeHw && (
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <select
              value={matchThreads}
              onChange={(e) => setMatchThreads(Number(e.target.value))}
              className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 font-mono text-[10.5px] tabular-nums text-[var(--sh-text-secondary)]"
            >
              {[1, 2, 4, 8, 12, 16, 32].map((th) => (
                <option key={th} value={th}>
                  {th} Thread{th > 1 ? 's' : ''}
                </option>
              ))}
            </select>
            <select
              value={matchHashMb}
              onChange={(e) => setMatchHashMb(Number(e.target.value))}
              className="rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 font-mono text-[10.5px] tabular-nums text-[var(--sh-text-secondary)]"
            >
              {[32, 64, 128, 256, 512, 1024, 2048, 4096, 8192].map((mb) => (
                <option key={mb} value={mb}>
                  {mb} MB Hash
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-[var(--sh-text-secondary)]">
              {isNl ? 'Clear Hash per partij' : 'Clear Hash per game'}
            </span>
            <InfoPopover label={isNl ? 'Clear Hash' : 'Clear Hash'}>
              {isNl
                ? 'Leegt de transpositietabel voor elke nieuwe partij zodat beide engines onafhankelijk starten (CED/CCRL-standaard).'
                : 'Clears each engine transposition table before every game for clean, independent CED/CCRL testing.'}
            </InfoPopover>
          </div>
          <input
            type="checkbox"
            data-testid="match-clear-hash-toggle"
            checked={matchClearHash}
            onChange={(e) => setMatchClearHash(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-[var(--sh-text-secondary)]">Ponder</span>
            <InfoPopover label="Ponder">
              {isNl
                ? 'Laat de engine doorrekenen tijdens de beurt van de tegenstander. Laat dit UIT voor eerlijke 1-op-1 ratingtests.'
                : 'Allows thinking on the opponent clock. Keep OFF for fair standardized rating tests.'}
            </InfoPopover>
          </div>
          <input
            type="checkbox"
            data-testid="match-ponder-toggle"
            checked={matchPonder}
            onChange={(e) => setMatchPonder(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-[var(--sh-text-secondary)]">
              {isNl ? 'Remise-adjudicatie (±0.10)' : 'Draw adjudication (±0.10)'}
            </span>
            <InfoPopover label={isNl ? 'Remise-adjudicatie' : 'Draw adjudication'}>
              {isNl
                ? 'Beëindigt de partij in remise na zet 40 zodra 6 opeenvolgende plies binnen ±0.10 blijven.'
                : 'Declares a draw after move 40 when 6 consecutive plies stay within ±0.10.'}
            </InfoPopover>
          </div>
          <input
            type="checkbox"
            data-testid="match-adjudicate-draw-toggle"
            checked={matchAdjudicateDraw}
            onChange={(e) => setMatchAdjudicateDraw(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-[var(--sh-text-secondary)]">
              {isNl ? 'Opgave-adjudicatie (±7.50)' : 'Resign adjudication (±7.50)'}
            </span>
            <InfoPopover label={isNl ? 'Opgave-adjudicatie' : 'Resign adjudication'}>
              {isNl
                ? 'Beëindigt de partij na zet 12 zodra een engine 4 plies op rij minstens ±7.50 achterstaat.'
                : 'Adjudicates a win after move 12 when one side leads by ±7.50 for 4 consecutive plies.'}
            </InfoPopover>
          </div>
          <input
            type="checkbox"
            data-testid="match-adjudicate-resign-toggle"
            checked={matchAdjudicateResign}
            onChange={(e) => setMatchAdjudicateResign(e.target.checked)}
            className="accent-[var(--shamata-accent)]"
          />
        </div>

        {matchFormat === '1v1' && (
          <>
            <div className="flex items-center justify-between border-t border-[var(--sh-border-subtle)] pt-1.5">
              <div className="flex items-center gap-1">
                <span className="text-[var(--sh-text-secondary)]">
                  SPRT Early Stop (Pentanomial)
                </span>
                <InfoPopover label="SPRT">
                  {isNl
                    ? 'Sequential Probability Ratio Test op gepaarde partijen. Stopt zodra LLR de H0- of H1-grens raakt.'
                    : 'Sequential Probability Ratio Test on paired games. Stops automatically once LLR crosses H0 or H1 bounds.'}
                </InfoPopover>
              </div>
              <input
                type="checkbox"
                data-testid="match-sprt-toggle"
                checked={matchSprtEnabled}
                onChange={(e) => setMatchSprtEnabled(e.target.checked)}
                className="accent-[var(--shamata-accent)]"
              />
            </div>

            {matchSprtEnabled && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <label className="flex items-center justify-between gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[10.5px] text-[var(--sh-text-muted)]">
                  <span>Elo0</span>
                  <input
                    type="number"
                    data-testid="match-sprt-elo0"
                    value={matchSprtElo0}
                    onChange={(e) => setMatchSprtElo0(Number(e.target.value))}
                    className="w-14 bg-transparent text-right font-mono tabular-nums text-[var(--sh-text-primary)] focus:outline-none"
                  />
                </label>
                <label className="flex items-center justify-between gap-1 rounded border border-[var(--sh-border-strong)] bg-[var(--sh-bg-subtle)] px-2 py-1 text-[10.5px] text-[var(--sh-text-muted)]">
                  <span>Elo1</span>
                  <input
                    type="number"
                    data-testid="match-sprt-elo1"
                    value={matchSprtElo1}
                    onChange={(e) => setMatchSprtElo1(Number(e.target.value))}
                    className="w-14 bg-transparent text-right font-mono tabular-nums text-[var(--sh-text-primary)] focus:outline-none"
                  />
                </label>
              </div>
            )}
          </>
        )}
      </div>

      {/* Collapsible Online Rating Lists */}
      <DisclosureAdvanced
        open={showRatings}
        onOpenChange={setShowRatings}
        label={isNl ? 'Online ratinglijsten' : 'Online rating lists'}
        contentClassName="grid grid-cols-2 gap-1.5"
      >
        {ONLINE_RATING_LISTS.map((list) => (
          <button
            key={list.id}
            type="button"
            onClick={() => openExternal(list.url)}
            className="flex items-center justify-between gap-1 rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2 py-1 text-left text-[10.5px] text-[var(--sh-text-secondary)] transition hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]"
          >
            <span className="truncate font-medium">{list.label}</span>
            <ExternalLink className="h-3 w-3 shrink-0 text-sh-accent-text" />
          </button>
        ))}
      </DisclosureAdvanced>
    </div>
  );
};
