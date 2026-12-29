import {
  CheckCircle2,
  Cloud,
  Cpu,
  FileSearch,
  FolderOpen,
  FolderSearch,
  Gauge,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { queryCloudEngine } from '../core/cloudEngine';
import { DEFAULT_CLOUD_ENGINES } from '../core/cloudEngine';
import { INITIAL_FEN } from '../core/chessRules';
import { computeEngineAutotune, fetchHardwareProfile } from '../core/engineAutotune';
import { t } from '../core/i18n';
import {
  applyShamataProfile,
  isShamataEngineConfig,
  SHAMATA_PROFILES,
} from '../core/shamataProfiles';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import type {
  CloudEngineConfig,
  DiscoveredEngine,
  EngineConfig,
  LanguageId,
  UciOptionDescriptor,
} from '../types/chess';

interface EngineManagerModalProps {
  lang: LanguageId;
  engines: EngineConfig[];
  cloudEngines: CloudEngineConfig[];
  discoveredEngines: DiscoveredEngine[];
  onClose: () => void;
  onUpdateEngines: (engines: EngineConfig[]) => void;
  onUpdateCloudEngines: (cloudEngines: CloudEngineConfig[]) => void;
  onAddEngineExe: () => Promise<EngineConfig | null>;
  onScanEngineDir: () => Promise<void>;
  onAddDiscoveredEngine: (disc: DiscoveredEngine) => Promise<EngineConfig | null>;
  onProbeEngine: (engineId: string) => Promise<void>;
  onSelectSyzygyDir: (engineId: string) => Promise<void>;
}

const ARROW_SWATCHES = [
  '#C99A5B', // Antique Gold
  '#8A5D1F', // Warm Bronze
  '#56B4E9', // Sky Blue (Okabe-Ito)
  '#0072B2', // Deep Sapphire (Okabe-Ito)
  '#70B289', // Sage Emerald
  '#009E73', // Tournament Teal (Okabe-Ito)
  '#B884A6', // Dusty Plum
  '#D55E00', // Vermilion (Okabe-Ito)
  '#D47B6A', // Warm Terracotta
  '#A89F91', // Pewter Slate
];

const CORE_OPTION_NAMES = new Set([
  'threads',
  'hash',
  'multipv',
  'syzygypath',
  'uci_showwdl',
]);

const DIAGNOSTICS_OPTION_NAMES = new Set(['telemetrylog', 'ponder']);

function isBundledShamataEngine(eng: EngineConfig): boolean {
  if (!isShamataEngineConfig(eng)) return false;
return (
    eng.id === 'eng_shamata_native' ||
    /[\\/](?:resources[\\/])?engines[\\/]shamata(?:\.exe)?$/i.test(eng.path) ||
    /[\\/]Shamata-[^\\/]+[\\/]/i.test(eng.path)
  );
}

function getShamataNetPillLabel(eng: EngineConfig): string {
  const customEvalFile =
    typeof eng.customOptions?.EvalFile === 'string' ? eng.customOptions.EvalFile.trim() : '';
  const base = customEvalFile.split(/[\\/]/).pop()?.trim() ?? '';
  if (base && base !== '<embedded>' && /\.nnue$/i.test(base) && !/bootstrap/i.test(base)) {
    return base;
  }
  if (eng.capabilities?.evalNet) {
    return `${eng.capabilities.evalNet} · embedded`;
  }
  return '<embedded>';
}

export const EngineManagerModal: React.FC<EngineManagerModalProps> = ({
  lang,
  engines,
  cloudEngines,
  discoveredEngines,
  onClose,
  onUpdateEngines,
  onUpdateCloudEngines,
  onAddEngineExe,
  onScanEngineDir,
  onAddDiscoveredEngine,
  onProbeEngine,
  onSelectSyzygyDir,
}) => {
  const [activeTab, setActiveTab] = useState<'local' | 'cloud'>('local');
  const [selectedId, setSelectedId] = useState<string>(engines[0]?.id ?? '');
  const [probingId, setProbingId] = useState<string | null>(null);
  const [optionQuery, setOptionQuery] = useState('');
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [testingCloudId, setTestingCloudId] = useState<string | null>(null);
  const [cloudTestResult, setCloudTestResult] = useState<
    Record<string, { text: string; tone: 'ok' | 'warn' | 'error' }>
  >({});
  const [newCloudName, setNewCloudName] = useState('');
  const [newCloudUrl, setNewCloudUrl] = useState('');
  const [newCloudKey, setNewCloudKey] = useState('');

  const selected = useMemo(
    () => engines.find((e) => e.id === selectedId) ?? engines[0] ?? null,
    [engines, selectedId]
  );

  // Auto-probe selected engine once if it has no cached UCI option descriptors yet
  useEffect(() => {
    if (!selected) return;
    if (selected.probedOptions && selected.probedOptions.length > 0) return;
    if (probingId === selected.id) return;
    let active = true;
    setProbingId(selected.id);
    onProbeEngine(selected.id).finally(() => {
      if (active) setProbingId(null);
    });
return () => {
      active = false;
    };
  }, [selected?.id]);

  const updateSelected = (patch: Partial<EngineConfig>) => {
    if (!selected) return;
    onUpdateEngines(engines.map((e) => (e.id === selected.id ? { ...e, ...patch } : e)));
  };

  const setCustomOption = (optName: string, val: string | number | boolean, defaultVal?: string | number | boolean) => {
    if (!selected) return;
    const nextCustom = { ...(selected.customOptions ?? {}) };
    if (defaultVal !== undefined && String(val) === String(defaultVal)) {
      delete nextCustom[optName];
    } else {
      nextCustom[optName] = val;
    }
    updateSelected({ customOptions: nextCustom });
  };

  const handleResetDefaults = () => {
    if (!selected) return;
    updateSelected({
      threads: 2,
      hash: 256,
      multiPv: 3,
      syzygyPath: '',
      customOptions: {},
    });
  };

  const handleRemoveSelected = () => {
    if (!selected) return;
    const remaining = engines.filter((e) => e.id !== selected.id);
    onUpdateEngines(remaining);
    setSelectedId(remaining[0]?.id ?? '');
  };

  const handleBrowseOptionPath = async (opt: UciOptionDescriptor) => {
    if (!window.shamata) return;
    const lower = opt.name.toLowerCase();
    const chosen =
      lower.includes('path') || lower.includes('dir') || lower.includes('folder')
        ? await window.shamata.selectSyzygyDirectory()
        : await window.shamata.selectAnyFile(opt.name);
    if (chosen) {
      setCustomOption(opt.name, chosen, opt.defaultValue);
    }
  };

  const filteredAdvancedOptions = useMemo(() => {
    const list = (selected?.probedOptions ?? []).filter(
      (opt) =>
        opt.type !== 'button' &&
        !CORE_OPTION_NAMES.has(opt.name.toLowerCase()) &&
        !DIAGNOSTICS_OPTION_NAMES.has(opt.name.toLowerCase())
    );
    const q = optionQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [selected?.probedOptions, optionQuery]);

  const diagnosticsOptions = useMemo(
    () =>
      (selected?.probedOptions ?? []).filter((opt) =>
        DIAGNOSTICS_OPTION_NAMES.has(opt.name.toLowerCase())
      ),
    [selected?.probedOptions]
  );

  const telemetryLogActive = useMemo(() => {
    const val = selected?.customOptions?.TelemetryLog;
    return typeof val === 'string' && val.trim().length > 0 && val.trim() !== '<empty>';
  }, [selected?.customOptions]);

  const unaddedDiscovered = useMemo(
    () =>
      discoveredEngines.filter(
        (d) => !engines.some((e) => e.path.toLowerCase() === d.path.toLowerCase())
      ),
    [discoveredEngines, engines]
  );

  const [autotuning, setAutotuning] = useState(false);
  const [autotuneNote, setAutotuneNote] = useState<string | null>(null);

  const handleAutoTuneSelected = async () => {
    if (!selected) return;
    setAutotuning(true);
    setAutotuneNote(null);
    try {
      const hw = await fetchHardwareProfile();
      const activeCount = Math.max(1, engines.filter((e) => e.enabled).length);
      const tuned = computeEngineAutotune({
        hardware: hw,
        engineName: selected.name,
        enginePath: selected.path,
        mode: 'analysis',
        concurrentSlots: activeCount,
      });
      updateSelected({
        threads: tuned.threads,
        hash: tuned.hashMb,
      });
      setAutotuneNote(lang === 'nl' ? tuned.explanationNl : tuned.explanationEn);
    } finally {
      setAutotuning(false);
    }
  };

  const enabledCount = useMemo(() => engines.filter((e) => e.enabled).length, [engines]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');

  const handleAutoTuneAllActive = async () => {
    const activeEngines = engines.filter((e) => e.enabled);
    if (activeEngines.length === 0) return;
    setAutotuning(true);
    setAutotuneNote(null);
    try {
      const hw = await fetchHardwareProfile();
      const slots = activeEngines.length;
      const summaryParts: string[] = [];
      const tunedMap = new Map<string, { threads: number; hash: number }>();
      for (const eng of activeEngines) {
        const tuned = computeEngineAutotune({
          hardware: hw,
          engineName: eng.name,
          enginePath: eng.path,
          mode: 'analysis',
          concurrentSlots: slots,
        });
        tunedMap.set(eng.id, { threads: tuned.threads, hash: tuned.hashMb });
        summaryParts.push(`${eng.name}: ${tuned.threads}T / ${tuned.hashMb} MB`);
      }
      onUpdateEngines(
        engines.map((e) => {
          const t = tunedMap.get(e.id);
          return t ? { ...e, threads: t.threads, hash: t.hash } : e;
        })
      );
      setAutotuneNote(
        lang === 'nl'
          ? `Gezamenlijk gebalanceerd over ${slots} actieve engines — ${summaryParts.join(' · ')}`
          : `Co-balanced across ${slots} active engines — ${summaryParts.join(' · ')}`
      );
    } finally {
      setAutotuning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex h-[84vh] w-full max-w-[980px] flex-col overflow-hidden rounded-xl border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)] shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-5 py-3">
          <div className="flex items-center gap-2.5">
            {activeTab === 'cloud' ? (
              <Cloud className="h-5 w-5 text-[var(--sh-accent-text)]" />
            ) : (
              <Cpu className="h-5 w-5 text-sh-accent-text" />
            )}
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-[var(--sh-text-primary)]">
                {t(lang, 'engineMgrTitle')}
              </h2>
              <p className="text-[11px] text-[var(--sh-text-muted)]">{t(lang, 'engineMgrSubtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-md border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-0.5 text-[11px]">
              <button
                onClick={() => setActiveTab('local')}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 transition ${
                  activeTab === 'local'
                    ? 'border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-sh-primary'
                    : 'border-transparent text-sh-secondary hover:text-sh-primary'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>{lang === 'nl' ? `Lokale UCI (${engines.length})` : `Local UCI (${engines.length})`}</span>
              </button>
              <button
                onClick={() => setActiveTab('cloud')}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 transition ${
                  activeTab === 'cloud'
                    ? 'border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-sh-primary'
                    : 'border-transparent text-sh-secondary hover:text-sh-primary'
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>
                  {lang === 'nl'
                    ? `Cloud Engines (${cloudEngines.filter((c) => c.enabled).length})`
                    : `Cloud Engines (${cloudEngines.filter((c) => c.enabled).length})`}
                </span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="rounded p-1.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {activeTab === 'cloud' ? (
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
            <div className="rounded-lg border border-sh-border-strong bg-sh-surface p-3.5 text-[11.5px] text-sh-secondary">
              {lang === 'nl'
                ? 'Combineer lokale engines met gratis vooraf berekende cloud-caches (Lichess Cloud & ChessDB — direct resultaat bij bekende stellingen, leeg bij nieuwe stellingen) of koppel een eigen externe rekenserver via HTTP/HTTPS.'
                : 'Combine local engines with free pre-evaluated cloud caches (Lichess Cloud & ChessDB — instant on known openings/positions, empty on novel positions) or connect a private remote compute server over HTTP/HTTPS.'}
            </div>

            <div className="space-y-2.5">
              {cloudEngines.map((ce) => (
                <div
                  key={ce.id}
                  className="rounded-lg border border-sh-border-subtle bg-sh-panel p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={ce.enabled}
                        onChange={(e) =>
                          onUpdateCloudEngines(
                            cloudEngines.map((item) =>
                              item.id === ce.id ? { ...item, enabled: e.target.checked } : item
                            )
                          )
                        }
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: ce.color }}
                      />
                      <span className="font-semibold text-sh-primary">{ce.name}</span>
                      <span className="rounded bg-sh-elevated px-1.5 py-0.5 font-mono text-[10px] text-sh-muted uppercase">
                        {ce.provider === 'custom'
                          ? lang === 'nl'
                            ? 'Externe server'
                            : 'Remote Compute'
                          : lang === 'nl'
                            ? 'Cloud-cache'
                            : 'Cloud Cache'}
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <select
                        value={ce.multiPv}
                        onChange={(e) =>
                          onUpdateCloudEngines(
                            cloudEngines.map((item) =>
                              item.id === ce.id
                                ? { ...item, multiPv: Number(e.target.value) }
                                : item
                            )
                          )
                        }
                        className="rounded border border-sh-border-strong bg-sh-app px-2 py-1 text-[11px] text-sh-primary"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            MultiPV {n}
                          </option>
                        ))}
                      </select>

                      <button
                        title={
                          lang === 'nl'
                            ? 'Test verbinding met de beginstelling (altijd gecachet in cloud-databases).'
                            : 'Tests connection using the starting position (always cached in cloud databases).'
                        }
                        onClick={async () => {
                          setTestingCloudId(ce.id);
                          const st = await queryCloudEngine(ce, INITIAL_FEN);
                          setTestingCloudId(null);
                          setCloudTestResult((prev) => {
                            if (st.status === 'error') {
                              const errMsg =
                                st.error === 'RATE_LIMIT_429'
                                  ? t(lang, 'cloudRateLimitHint')
                                  : st.error === 'Cloud timeout (8s)'
                                    ? t(lang, 'cloudTimeoutHint')
                                    : st.error;
                              return {
                                ...prev,
                                [ce.id]: {
                                  text: `${lang === 'nl' ? 'Fout' : 'Error'}: ${errMsg}`,
                                  tone: 'error',
                                },
                              };
                            }
                            if (st.lines.length === 0) {
                              return {
                                ...prev,
                                [ce.id]: {
                                  text:
                                    lang === 'nl'
                                      ? `Bereikbaar, geen PV (d${st.depth} · 0 PV)`
                                      : `Reachable, no PV (d${st.depth} · 0 PV)`,
                                  tone: 'warn',
                                },
                              };
                            }
                            return {
                              ...prev,
                              [ce.id]: {
                                text:
                                  lang === 'nl'
                                    ? `Bereikbaar (beginstand) · d${st.depth} · ${st.lines.length} PV`
                                    : `Reachable (start pos) · d${st.depth} · ${st.lines.length} PV`,
                                tone: 'ok',
                              },
                            };
                          });
                        }}
                        disabled={testingCloudId === ce.id}
                        className="flex items-center gap-1 rounded border border-sh-border-strong bg-sh-elevated px-2.5 py-1 text-[11px] text-sh-accent-text hover:border-sh-accent"
                      >
                        {testingCloudId === ce.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        <span>{lang === 'nl' ? 'Test' : 'Test'}</span>
                      </button>

                      <button
                        onClick={() =>
                          onUpdateCloudEngines(cloudEngines.filter((x) => x.id !== ce.id))
                        }
                        title={lang === 'nl' ? 'Cloud engine verwijderen' : 'Remove cloud engine'}
                        className="rounded border border-sh-danger-border bg-sh-danger-bg p-1 text-sh-danger hover:border-sh-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {ce.endpointUrl && (
                    <div className="mt-1.5 font-mono text-[10.5px] text-sh-muted">
                      {ce.endpointUrl}
                    </div>
                  )}
                  {cloudTestResult[ce.id] && (
                    <div
                      className={`mt-1.5 font-mono text-[10.5px] ${
                        cloudTestResult[ce.id].tone === 'error'
                          ? 'text-[var(--sh-status-danger)]'
                          : cloudTestResult[ce.id].tone === 'warn'
                            ? 'text-[var(--sh-status-warning)]'
                            : 'text-sh-success'
                      }`}
                    >
                      {cloudTestResult[ce.id].text}
                    </div>
                  )}
                </div>
              ))}
              {cloudEngines.length < DEFAULT_CLOUD_ENGINES.length && (
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      const existingIds = new Set(cloudEngines.map((c) => c.id));
                      const restored = [
                        ...cloudEngines,
                        ...DEFAULT_CLOUD_ENGINES.filter((d) => !existingIds.has(d.id)),
                      ];
                      onUpdateCloudEngines(restored);
                    }}
                    className="flex items-center gap-1.5 rounded border border-sh-border-strong bg-sh-elevated px-2.5 py-1 text-[11px] text-sh-secondary hover:border-sh-accent"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>
                      {lang === 'nl'
                        ? 'Standaard Cloud Engines herstellen'
                        : 'Restore Default Cloud Engines'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Add Custom Remote / Secondant Cloud Engine */}
            <div className="rounded-lg border border-sh-border-strong bg-sh-subtle p-4">
              <div className="mb-2.5 font-semibold text-sh-accent-text">
                {lang === 'nl'
                  ? '+ Koppel Eigen Cloud Engine / Secondant Server'
                  : '+ Connect Custom Cloud / Secondant Engine'}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newCloudName}
                  onChange={(e) => setNewCloudName(e.target.value)}
                  placeholder={lang === 'nl' ? 'Naam (bijv. Secondant 128-Core)' : 'Name (e.g. Secondant Server)'}
                  className="rounded border border-sh-border-strong bg-sh-panel px-2.5 py-1.5 text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                />
                <input
                  type="text"
                  value={newCloudUrl}
                  onChange={(e) => setNewCloudUrl(e.target.value)}
                  placeholder="https://host/uci-eval"
                  className="rounded border border-sh-border-strong bg-sh-panel px-2.5 py-1.5 font-mono text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                />
                <input
                  type="password"
                  value={newCloudKey}
                  onChange={(e) => setNewCloudKey(e.target.value)}
                  placeholder={lang === 'nl' ? 'Optioneel Bearer API-token' : 'Optional Bearer API Key'}
                  className="rounded border border-sh-border-strong bg-sh-panel px-2.5 py-1.5 font-mono text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-sh-muted">
                  {lang === 'nl'
                    ? 'Ondersteunt POST JSON ({ fen, multiPv, movetimeMs }) → { lines } of ruwe UCI info-tekst.'
                    : 'Supports POST JSON ({ fen, multiPv, movetimeMs }) → { lines } or raw UCI info lines.'}
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!newCloudUrl.trim()}
                  onClick={() => {
                    const cleanUrl = newCloudUrl.trim();
                    if (!cleanUrl) return;
                    const created: CloudEngineConfig = {
                      id: `cloud_custom_${Date.now().toString(36)}`,
                      name: newCloudName.trim() || cleanUrl,
                      provider: 'custom',
                      enabled: true,
                      color: '#D8B4FE',
                      multiPv: 3,
                      endpointUrl: cleanUrl,
                      apiKey: newCloudKey.trim() || undefined,
                    };
                    onUpdateCloudEngines([...cloudEngines, created]);
                    setNewCloudName('');
                    setNewCloudUrl('');
                    setNewCloudKey('');
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'nl' ? 'Toevoegen' : 'Add Server'}</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
        /* Main 2-column layout */
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 md:grid-cols-[270px_minmax(0,1fr)]">
          {/* Left Sidebar: Installed & Discovered Engines */}
          <div className="flex min-h-0 min-w-0 flex-col border-b border-sh-border-subtle bg-sh-subtle md:border-r md:border-b-0">
            <div className="flex gap-1.5 border-b border-sh-border-subtle p-2.5">
              <Button
                variant="primary"
                size="sm"
                className="flex-1 justify-center"
                onClick={async () => {
                  const created = await onAddEngineExe();
                  if (created) setSelectedId(created.id);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t(lang, 'addEngineExe')}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={onScanEngineDir}
                title={t(lang, 'scanFolder')}
              >
                <FolderSearch className="h-3.5 w-3.5 text-sh-accent-text" />
                <span>{t(lang, 'scanFolder')}</span>
              </Button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
              {/* Configured List */}
              <div>
                <div className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-sh-muted uppercase">
                  {t(lang, 'configuredEngines')} ({engines.length})
                </div>
                <div className="space-y-1">
                  {engines.map((eng) => {
                    const isSel = selected?.id === eng.id;
                    const modCount = Object.keys(eng.customOptions ?? {}).length;
                    const isShamata = isShamataEngineConfig(eng);
                    const isBundled = isBundledShamataEngine(eng);
                    const netPill = isShamata ? getShamataNetPillLabel(eng) : '';
return (
                      <div
                        key={eng.id}
                        onClick={() => setSelectedId(eng.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition ${
                          isSel
                            ? 'border-sh-accent bg-sh-elevated'
                            : 'border-sh-border-subtle bg-sh-surface hover:border-sh-border-strong'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={eng.enabled}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              onUpdateEngines(
                                engines.map((x) =>
                                  x.id === eng.id ? { ...x, enabled: e.target.checked } : x
                                )
                              )
                            }
                          />
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: eng.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-medium text-sh-primary">
                                {eng.name}
                              </span>
                              {isShamata && (
                                <Badge
                                  variant="subtle"
                                  size="sm"
                                  data-testid={isBundled ? 'bundled-shamata-badge' : 'shamata-nnue-badge'}
                                >
                                  {isBundled
                                    ? lang === 'nl'
                                      ? 'Shamata-NNUE · Ingebouwd'
                                      : 'Shamata-NNUE · Bundled'
                                    : 'Shamata-NNUE'}
                                </Badge>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-sh-muted">
                              <span className="truncate">
                                {eng.threads}T · {eng.hash}MB · PV{eng.multiPv}
                                {modCount > 0 ? ` · +${modCount}` : ''}
                              </span>
                              {isShamata && (
                                <Badge
                                  variant="elevated"
                                  size="sm"
                                  mono
                                  data-testid="shamata-nnue-net-pill"
                                >
                                  {netPill}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Discovered Engines on PC */}
              {unaddedDiscovered.length > 0 && (
                <div>
                  <div className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-sh-muted uppercase">
                    {t(lang, 'discoveredOnPc')}
                  </div>
                  <div className="space-y-1">
                    {unaddedDiscovered.map((d) => (
                      <button
                        key={d.path}
                        onClick={async () => {
                          const added = await onAddDiscoveredEngine(d);
                          if (added) setSelectedId(added.id);
                        }}
                        className="flex w-full items-center gap-2 rounded-md border border-dashed border-sh-border-strong bg-sh-surface px-2.5 py-1.5 text-left text-xs text-sh-secondary transition hover:border-sh-accent hover:text-sh-primary"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0 text-sh-accent-text" />
                        <span className="truncate">{d.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Selected Engine Core & Full Dynamic UCI Options */}
          <div className="flex min-h-0 min-w-0 flex-col bg-sh-panel">
            {!selected ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-sh-muted">
                <Cpu className="mb-2 h-8 w-8 text-sh-muted" />
                <p>{t(lang, 'selectEnginePrompt')}</p>
              </div>
            ) : (
              <div className="flex-1 space-y-4 overflow-x-hidden overflow-y-auto p-4 text-xs">
                {/* Identity & Action Bar */}
                <div className="rounded-lg border border-sh-border-subtle bg-sh-surface p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-[220px]">
                      <label className="mb-1 block text-[10.5px] text-sh-muted">
                        {t(lang, 'displayName')}
                      </label>
                      <input
                        type="text"
                        value={selected.name}
                        onChange={(e) => updateSelected({ name: e.target.value })}
                        className="w-full min-w-0 rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 text-sm font-semibold text-sh-primary focus:border-sh-accent focus:outline-none"
                      />
                      <div
                        className="mt-1 truncate font-mono text-[10.5px] text-sh-muted"
                        title={selected.path}
                      >
                        {selected.path}
                        {selected.detectedAuthor ? ` · ${selected.detectedAuthor}` : ''}
                      </div>
                      {(isShamataEngineConfig(selected) || selected.capabilities) && (
                        <div className="mt-2 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isShamataEngineConfig(selected) && (
                              <Badge variant="elevated" size="sm">
                                {isBundledShamataEngine(selected)
                                  ? lang === 'nl'
                                    ? 'Shamata-NNUE · Ingebouwd'
                                    : 'Shamata-NNUE · Bundled'
                                  : 'Shamata-NNUE'}
                              </Badge>
                            )}
                            {isShamataEngineConfig(selected) && (
                              <Badge variant="subtle" size="sm" mono>
                                {getShamataNetPillLabel(selected)}
                              </Badge>
                            )}
                            {selected.capabilities?.simd && (
                              <Badge variant="subtle" size="sm" mono data-testid="engine-simd-badge">
                                {selected.capabilities.simd.toUpperCase()}
                              </Badge>
                            )}
                            {selected.capabilities?.chess960 && (
                              <Badge variant="subtle" size="sm" mono data-testid="engine-chess960-badge">
                                Chess960
                              </Badge>
                            )}
                            {isBundledShamataEngine(selected) && (
                              <Badge variant="subtle" size="sm" mono data-testid="shamata-provenance-badge">
                                {lang === 'nl'
                                  ? '58,3M Pure-RL · 100% Origineel'
                                  : '58.3M Pure-RL · 100% Original'}
                              </Badge>
                            )}
                          </div>
                          {isShamataEngineConfig(selected) && (
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                htmlFor="shamata-profile-select"
                                className="text-[10.5px] font-medium text-sh-muted"
                              >
                                {lang === 'nl' ? 'Shamata Profiel' : 'Shamata Profile'}
                              </label>
                              <select
                                id="shamata-profile-select"
                                data-testid="shamata-profile-select"
                                value={selectedProfileId}
                                onChange={(e) => {
                                  const nextId = e.target.value;
                                  setSelectedProfileId(nextId);
                                  if (nextId) {
                                    updateSelected(
                                      applyShamataProfile(selected, nextId as (typeof SHAMATA_PROFILES)[number]['id'])
                                    );
                                  }
                                }}
                                className="h-7 rounded-[var(--sh-radius-input,2px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-2 text-[11px] font-medium text-[var(--sh-text-primary)] outline-none focus:border-[var(--sh-accent-text)]"
                              >
                                <option value="">
                                  {lang === 'nl' ? 'Kies profiel…' : 'Select profile…'}
                                </option>
                                {SHAMATA_PROFILES.map((prof) => (
                                  <option key={prof.id} value={prof.id}>
                                    {lang === 'nl' ? prof.labelNl : prof.labelEn}
                                  </option>
                                ))}
                              </select>
                              {selectedProfileId && (
                                <span className="text-[10.5px] text-sh-muted">
                                  {(() => {
                                    const p = SHAMATA_PROFILES.find((item) => item.id === selectedProfileId);
                                    return p ? (lang === 'nl' ? p.descriptionNl : p.descriptionEn) : '';
                                  })()}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          setProbingId(selected.id);
                          try {
                            await onProbeEngine(selected.id);
                          } finally {
                            setProbingId(null);
                          }
                        }}
                        disabled={probingId === selected.id}
                      >
                        {probingId === selected.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {probingId === selected.id
                            ? t(lang, 'probingOptions')
                            : t(lang, 'probeOptionsBtn')}
                        </span>
                      </Button>

                      <Button variant="secondary" size="sm" onClick={handleResetDefaults}>
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t(lang, 'resetDefaultsBtn')}</span>
                      </Button>

                      <Button variant="danger" size="sm" onClick={handleRemoveSelected}>
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t(lang, 'removeEngineBtn')}</span>
                      </Button>
                    </div>
                  </div>

                  {/* Active Toggle + Arrow Color Picker */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-sh-border-subtle pt-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-sh-primary">
                      <input
                        type="checkbox"
                        checked={selected.enabled}
                        onChange={(e) => updateSelected({ enabled: e.target.checked })}
                      />
                      <span>{t(lang, 'activeInAnalysis')}</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-sh-muted">{t(lang, 'arrowColor')}:</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ARROW_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSelected({ color: hex })}
                            title={hex}
                            aria-label={`${t(lang, 'arrowColor')} ${hex}`}
                            className={`h-4.5 w-4.5 rounded-full border-2 transition ${
                              selected.color.toUpperCase() === hex.toUpperCase()
                                ? 'scale-110 border-sh-primary'
                                : 'border-transparent opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <label
                          className="ml-1 flex cursor-pointer items-center gap-1 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-1.5 py-0.5 font-mono text-[10px] text-sh-secondary hover:border-[var(--sh-accent-text)]"
                          title={lang === 'nl' ? 'Eigen pijlkleur kiezen' : 'Pick custom arrow color'}
                        >
                          <input
                            type="color"
                            data-testid="engine-arrow-custom-color"
                            aria-label={lang === 'nl' ? 'Eigen pijlkleur kiezen' : 'Pick custom arrow color'}
                            value={/^#[0-9a-fA-F]{6}$/.test(selected.color) ? selected.color : '#C99A5B'}
                            onChange={(e) => updateSelected({ color: e.target.value })}
                            className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <span>{selected.color.toUpperCase()}</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Core Performance Settings */}
                <div className="rounded-lg border border-sh-border-subtle bg-sh-surface p-3.5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                      {t(lang, 'generalSettings')}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {enabledCount >= 2 && (
                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={autotuning}
                          data-testid="engine-autotune-all-btn"
                          onClick={() => void handleAutoTuneAllActive()}
                          title={
                            lang === 'nl'
                              ? 'Verdeel CPU-threads en RAM-hash eerlijk over alle actieve engines tegelijk'
                              : 'Balance CPU threads and RAM hash across all enabled engines running side by side'
                          }
                        >
                          {autotuning ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Gauge className="h-3 w-3" />
                          )}
                          <span>
                            {lang === 'nl'
                              ? `Balanceer alle (${enabledCount})`
                              : `Balance All (${enabledCount})`}
                          </span>
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={autotuning}
                        onClick={() => void handleAutoTuneSelected()}
                        title={
                          lang === 'nl'
                            ? 'Stel CPU Threads en Hash automatisch af op de architectuur van deze computer'
                            : 'Automatically tune CPU Threads and Hash for this computer’s architecture'
                        }
                      >
                        {autotuning ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Gauge className="h-3 w-3" />
                        )}
                        <span>
                          {lang === 'nl'
                            ? 'Auto-Tune (Deze PC)'
                            : 'Auto-Tune (This PC)'}
                        </span>
                      </Button>
                    </div>
                  </div>
                  {autotuneNote && (
                    <div className="mb-2.5 rounded border border-[var(--sh-accent-text)]/50 bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-accent-text)]">
                      {autotuneNote}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-sh-muted">
                        {lang === 'nl' ? 'CPU-threads' : 'CPU Threads'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={64}
                        value={selected.threads}
                        onChange={(e) =>
                          updateSelected({
                            threads: Math.max(1, Math.min(64, Number(e.target.value) || 1)),
                          })
                        }
                        className="mt-1 w-full rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 font-mono text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-sh-muted">
                        {lang === 'nl' ? 'Hash-geheugen (MB)' : 'Hash Table (MB)'}
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={8192}
                        step={64}
                        value={selected.hash}
                        onChange={(e) =>
                          updateSelected({
                            hash: Math.max(16, Math.min(8192, Number(e.target.value) || 128)),
                          })
                        }
                        className="mt-1 w-full rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 font-mono text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-sh-muted">
                        {lang === 'nl' ? 'MultiPV-lijnen' : 'MultiPV Lines'}
                      </label>
                      <select
                        value={selected.multiPv}
                        onChange={(e) => updateSelected({ multiPv: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 font-mono text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5].map((pv) => (
                          <option key={pv} value={pv}>
                            Top {pv}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Syzygy Path */}
                  <div className="mt-3">
                    <label className="block text-[11px] text-sh-muted">
                      {t(lang, 'syzygyTablebases')}
                    </label>
                    <div className="mt-1 flex min-w-0 gap-2">
                      <input
                        type="text"
                        value={selected.syzygyPath ?? ''}
                        onChange={(e) => updateSelected({ syzygyPath: e.target.value })}
                        placeholder="C:\Syzygy\3-4-5-6"
                        className="min-w-0 flex-1 rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 font-mono text-[11.5px] text-sh-primary placeholder:text-sh-muted focus:border-sh-accent focus:outline-none"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onSelectSyzygyDir(selected.id)}
                      >
                        <FolderOpen className="h-3.5 w-3.5 text-sh-accent-text" />
                        <span>{t(lang, 'chooseFolder')}</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* All Probed Dynamic UCI Options */}
                <div className="rounded-lg border border-sh-border-subtle bg-sh-surface p-3.5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                      {t(lang, 'advancedUciOptions')} ({filteredAdvancedOptions.length})
                    </span>
                    <div className="relative w-full min-w-0 sm:w-64">
                      <Search className="pointer-events-none absolute top-1.5 left-2.5 h-3.5 w-3.5 text-sh-muted" />
                      <input
                        type="text"
                        value={optionQuery}
                        onChange={(e) => setOptionQuery(e.target.value)}
                        placeholder={t(lang, 'filterOptionsPlaceholder')}
                        className="w-full min-w-0 rounded border border-sh-border-subtle bg-sh-app py-1 pr-2.5 pl-8 text-[11px] text-sh-primary placeholder:text-sh-muted focus:border-sh-accent focus:outline-none"
                      />
                    </div>
                  </div>

                  {(!selected.probedOptions || selected.probedOptions.length === 0) ? (
                    <div className="rounded border border-dashed border-sh-border-strong p-4 text-center text-xs text-sh-muted">
                      {probingId === selected.id
                        ? t(lang, 'probingOptions')
                        : t(lang, 'noOptionsProbedYet')}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--sh-border-subtle)]">
                      {filteredAdvancedOptions.map((opt) => {
                        const hasCustom =
                          selected.customOptions !== undefined &&
                          Object.prototype.hasOwnProperty.call(selected.customOptions, opt.name);
                        const currentValue = hasCustom
                          ? selected.customOptions![opt.name]
                          : opt.defaultValue;
                        const looksLikePath = /file|path|book|weights|syzygy|dir/i.test(opt.name);

return (
                          <div
                            key={opt.name}
                            className="flex flex-wrap items-center justify-between gap-3 py-2"
                          >
                            <div className="min-w-0 flex-1 basis-[180px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate font-mono text-[11.5px] font-medium text-sh-primary">
                                  {opt.name}
                                </span>
                                {hasCustom && (
                                  <Badge variant="elevated" size="sm">
                                    {t(lang, 'modifiedBadge')}
                                  </Badge>
                                )}
                              </div>
                              <div className="truncate font-mono text-[10px] text-sh-muted">
                                type: {opt.type}
                                {opt.min !== undefined && opt.max !== undefined
                                  ? ` · range ${opt.min}..${opt.max}`
                                  : ''}
                                {opt.defaultValue !== undefined && opt.defaultValue !== ''
                                  ? ` · default: ${String(opt.defaultValue)}`
                                  : ''}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {opt.type === 'check' && (
                                <input
                                  type="checkbox"
                                  checked={Boolean(currentValue)}
                                  onChange={(e) =>
                                    setCustomOption(opt.name, e.target.checked, opt.defaultValue)
                                  }
                                />
                              )}

                              {opt.type === 'spin' && (
                                <input
                                  type="number"
                                  min={opt.min}
                                  max={opt.max}
                                  value={Number(currentValue ?? 0)}
                                  onChange={(e) =>
                                    setCustomOption(
                                      opt.name,
                                      Number(e.target.value),
                                      opt.defaultValue
                                    )
                                  }
                                  className="w-24 rounded border border-sh-border-strong bg-sh-app px-2 py-1 text-right font-mono text-[11.5px] text-sh-primary focus:border-sh-accent focus:outline-none"
                                />
                              )}

                              {opt.type === 'combo' && (
                                <select
                                  value={String(currentValue ?? '')}
                                  onChange={(e) =>
                                    setCustomOption(opt.name, e.target.value, opt.defaultValue)
                                  }
                                  className="w-40 rounded border border-sh-border-strong bg-sh-app px-2 py-1 font-mono text-[11.5px] text-sh-primary focus:border-sh-accent focus:outline-none"
                                >
                                  {(opt.vars ?? []).map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {opt.type === 'string' && (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={String(currentValue ?? '')}
                                    onChange={(e) =>
                                      setCustomOption(opt.name, e.target.value, opt.defaultValue)
                                    }
                                    className="w-40 rounded border border-sh-border-strong bg-sh-app px-2 py-1 font-mono text-[11px] text-sh-primary focus:border-sh-accent focus:outline-none"
                                  />
                                  {looksLikePath && (
                                    <button
                                      onClick={() => handleBrowseOptionPath(opt)}
                                      title={t(lang, 'chooseFile')}
                                      className="rounded border border-sh-border-strong bg-sh-elevated p-1 text-sh-accent-text hover:border-sh-accent"
                                    >
                                      <FileSearch className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {diagnosticsOptions.length > 0 && (
                    <div className="mt-3 border-t border-sh-border-subtle pt-3">
                      <button
                        type="button"
                        aria-expanded={showDiagnostics}
                        onClick={() => setShowDiagnostics((v) => !v)}
                        className="flex w-full items-center justify-between rounded border border-sh-border-subtle bg-sh-subtle px-2.5 py-1.5 text-[11px] font-medium text-sh-secondary transition hover:border-sh-border-strong hover:text-sh-primary"
                      >
                        <span>
                          {lang === 'nl'
                            ? `Diagnostiek & Achtergrond (${diagnosticsOptions.length})`
                            : `Diagnostics & Background (${diagnosticsOptions.length})`}
                        </span>
                        <span className="font-mono text-[10px] text-sh-muted">
                          {showDiagnostics ? '−' : '+'}
                        </span>
                      </button>

                      {telemetryLogActive && (
                        <div className="mt-2 rounded border border-sh-warning-border bg-sh-warning-bg px-2.5 py-1.5 text-[11px] text-sh-warning">
                          {lang === 'nl'
                            ? 'Diagnostisch logbestand staat aan — schakel uit na testen om schijfruimte te besparen.'
                            : 'Diagnostics log file is active — clear after debugging to save disk space.'}
                        </div>
                      )}

                      {showDiagnostics && (
                        <div className="mt-2 divide-y divide-[var(--sh-border-subtle)] rounded border border-sh-border-subtle bg-sh-subtle px-2.5">
                          {diagnosticsOptions.map((opt) => {
                            const hasCustom =
                              selected.customOptions !== undefined &&
                              Object.prototype.hasOwnProperty.call(selected.customOptions, opt.name);
                            const currentValue = hasCustom
                              ? selected.customOptions![opt.name]
                              : opt.defaultValue;
return (
                              <div
                                key={opt.name}
                                className="flex flex-wrap items-center justify-between gap-3 py-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="font-mono text-[11px] font-medium text-sh-primary">
                                    {opt.name}
                                  </span>
                                  <div className="font-mono text-[10px] text-sh-muted">
                                    {opt.name.toLowerCase() === 'telemetrylog'
                                      ? lang === 'nl'
                                        ? 'Schrijft ruwe zoektelemetrie naar schijf'
                                        : 'Writes raw search telemetry to disk'
                                      : lang === 'nl'
                                        ? 'Laat engine nadenken tijdens beurt tegenstander'
                                        : 'Allows thinking on opponent time'}
                                  </div>
                                </div>
                                {opt.type === 'check' ? (
                                  <input
                                    type="checkbox"
                                    checked={Boolean(currentValue)}
                                    onChange={(e) =>
                                      setCustomOption(opt.name, e.target.checked, opt.defaultValue)
                                    }
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={String(currentValue ?? '')}
                                    onChange={(e) =>
                                      setCustomOption(opt.name, e.target.value, opt.defaultValue)
                                    }
                                    className="w-44 rounded border border-sh-border-strong bg-sh-app px-2 py-1 font-mono text-[11px] text-sh-primary focus:border-sh-accent focus:outline-none"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-sh-border-subtle bg-sh-subtle px-5 py-2.5">
          <Button variant="primary" size="md" onClick={onClose}>
            {t(lang, 'doneBtn')}
          </Button>
        </div>
      </div>
    </div>
  );
};
