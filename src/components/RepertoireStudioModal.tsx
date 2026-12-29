import {
  ArrowRight,
  BookOpen,
  Check,
  FileDown,
  FolderOpen,
  GitMerge,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { importPgnToTree } from '../core/gameTree';
import {
  analyzeRepertoireAntiPrep,
  isHighAntiPrepRiskDeviation,
} from '../core/repertoireAntiPrep';
import {
  computeChapterSrsSummary,
  extractChapterLineSummariesWithMeta,
  filterNoveltyDeviations,
  groupChaptersByFolder,
  type SrsProgressStore,
} from '../core/repertoireSrs';
import type {
  GameTree,
  LanguageId,
  PieceColor,
  RepertoireChapter,
  RepertoireNoveltyScanResponse,
} from '../types/chess';
import { Button } from './ui/Button';

interface RepertoireStudioModalProps {
  embedded?: boolean;
  lang: LanguageId;
  repertoire: RepertoireChapter[];
  srsStore: SrsProgressStore;
  currentTree: GameTree;
  onClose: () => void;
  onSaveCurrentTreeAsChapter: (title: string, side: PieceColor, notes: string) => void;
  onImportPgnChapter: () => void;
  onUpdateChapterMeta: (
    id: string,
    patch: Partial<Pick<RepertoireChapter, 'title' | 'side' | 'eco' | 'notes' | 'targetRetention'>>
  ) => void;
  onUpdateChapterFromCurrentTree: (id: string) => void;
  onDeleteChapter: (id: string) => void;
  onOpenChapterTreeAtNode: (chapter: RepertoireChapter, nodeId?: string) => void;
  onStartDrill: (chapter: RepertoireChapter, mode: 'srs' | 'random') => void;
  onStartLineDrill?: (chapter: RepertoireChapter, leafNodeId: string) => void;
  onResetChapterSrs: (chapter: RepertoireChapter) => void;
  onScanNovelties: (
    chapter: RepertoireChapter,
    opts?: { minGames?: number; minElo?: number; minYear?: number }
  ) => Promise<RepertoireNoveltyScanResponse | null>;
  onAddDeviationToChapter?: (
    chapterId: string,
    nodeId: string,
    dbMoveSan: string,
    samplePlayers: string,
    latestDate: string
  ) => boolean;
  onLoadDatabaseGameById: (gameId: string) => void;
  onExportPgn: (chapter: RepertoireChapter) => void;
  onExportPdf: (chapter: RepertoireChapter) => void;
  onMergePgnIntoChapter?: (
    chapterId: string,
    pgnText: string
  ) => { ok: boolean; addedMoves: number; error?: string };
  onStart360Drill?: () => void;
}

export const RepertoireStudioModal: React.FC<RepertoireStudioModalProps> = ({
  embedded = false,
  lang,
  repertoire,
  srsStore,
  onClose,
  onSaveCurrentTreeAsChapter,
  onImportPgnChapter,
  onUpdateChapterMeta,
  onUpdateChapterFromCurrentTree,
  onDeleteChapter,
  onOpenChapterTreeAtNode,
  onStartDrill,
  onStartLineDrill,
  onResetChapterSrs,
  onScanNovelties,
  onAddDeviationToChapter,
  onLoadDatabaseGameById,
  onExportPgn,
  onExportPdf,
  onMergePgnIntoChapter,
  onStart360Drill,
}) => {
  const isNl = lang === 'nl';
  const [sideFilter, setSideFilter] = useState<'all' | 'w' | 'b'>('all');
  const [chapterSearch, setChapterSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(repertoire[0]?.id ?? '');
  const [newTitleDraft, setNewTitleDraft] = useState('');
  const [newSideDraft, setNewSideDraft] = useState<PieceColor>('w');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showMergeForm, setShowMergeForm] = useState(false);
  const [mergePgnDraft, setMergePgnDraft] = useState('');
  const [mergeFeedback, setMergeFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanMinGames, setScanMinGames] = useState<1 | 3 | 10>(1);
  const [scanMinElo, setScanMinElo] = useState<0 | 2000 | 2200 | 2400>(0);
  const [scanMinYear, setScanMinYear] = useState<0 | 2015 | 2020 | 2024>(0);
  const [antiPrepOnly, setAntiPrepOnly] = useState(false);
  const [addedDeviationKeys, setAddedDeviationKeys] = useState<Record<string, boolean>>({});
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<RepertoireNoveltyScanResponse | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelWidth, setPanelWidth] = useState<number>(embedded ? 640 : 1100);
  const [confirmAction, setConfirmAction] = useState<'delete' | 'overwrite' | 'resetSrs' | null>(null);

  useEffect(() => {
    if (!embedded) return;
    const el = panelRef.current;
    if (!el) return;
    const updatePanelWidth = () => {
      if (el.clientWidth > 0) {
        setPanelWidth((prev) => (prev === el.clientWidth ? prev : el.clientWidth));
      }
    };
    updatePanelWidth();
    const ro = new ResizeObserver(updatePanelWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [embedded]);

  const isStacked = embedded && panelWidth < 680;
  const bodyLayoutClass = isStacked
    ? 'flex min-h-0 flex-1 flex-col overflow-y-auto'
    : embedded
      ? panelWidth < 900
        ? 'grid min-h-0 flex-1 grid-cols-[240px_1fr]'
        : 'grid min-h-0 flex-1 grid-cols-[280px_1fr]'
      : 'grid min-h-0 flex-1 grid-cols-[310px_1fr]';

  useEffect(() => {
    if (embedded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (confirmAction) {
          setConfirmAction(null);
        } else if (showMergeForm) {
          setShowMergeForm(false);
        } else if (showCreateForm) {
          setShowCreateForm(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [embedded, confirmAction, showMergeForm, showCreateForm, onClose]);

  const chapterDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        parsed: GameTree | null;
        srs: ReturnType<typeof computeChapterSrsSummary> | null;
      }
    >();
    for (const chap of repertoire) {
      const parsed = importPgnToTree(chap.pgn);
      const srs = parsed ? computeChapterSrsSummary(chap, parsed, srsStore) : null;
      map.set(chap.id, { parsed, srs });
    }
    return map;
  }, [repertoire, srsStore]);

  const visibleChapters = useMemo(() => {
    const q = chapterSearch.trim().toLowerCase();
    return repertoire.filter((c) => {
      if (sideFilter !== 'all' && c.side !== sideFilter) return false;
      if (q && !`${c.title} ${c.eco ?? ''} ${c.pgn ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [repertoire, sideFilter, chapterSearch]);

  const selectedChapter = useMemo(
    () =>
      visibleChapters.find((c) => c.id === selectedId) ??
      visibleChapters[0] ??
      repertoire[0] ??
      null,
    [visibleChapters, selectedId, repertoire]
  );

  const selectedParsedTree = selectedChapter
    ? chapterDataMap.get(selectedChapter.id)?.parsed ?? null
    : null;

  const chapterLinesMeta = useMemo(
    () =>
      selectedParsedTree
        ? extractChapterLineSummariesWithMeta(selectedParsedTree, 60)
        : { lines: [], truncated: false, totalLines: 0 },
    [selectedParsedTree]
  );
  const chapterLines = chapterLinesMeta.lines;

  const selectedSrs = selectedChapter
    ? chapterDataMap.get(selectedChapter.id)?.srs ?? null
    : null;

  const masteryPct =
    selectedSrs && selectedSrs.totalCards > 0
      ? Math.round((selectedSrs.masteredCount / selectedSrs.totalCards) * 100)
      : 0;

  const innerPanel = (
      <div
        ref={panelRef}
        className={
          embedded
            ? 'flex h-full w-full min-w-0 flex-col overflow-hidden bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)]'
            : 'flex h-[88vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-xl border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)] shadow-[0_24px_75px_rgba(0,0,0,0.78)]'
        }
        role={embedded ? undefined : 'dialog'}
        aria-modal={embedded ? undefined : true}
        aria-label={embedded ? undefined : 'Repertoire Studio'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] ${
            embedded ? 'px-3.5 py-2.5' : 'px-5 py-3'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C99A5B]/45 bg-sh-elevated">
              <BookOpen className="h-4.5 w-4.5 text-sh-accent-text" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold tracking-wide text-[var(--sh-text-primary)]">
                {isNl ? 'Grandmaster Repertoire Studio' : 'Grandmaster Repertoire Studio'}
              </h2>
              <p className="text-[11px] text-[var(--sh-text-muted)]">
                {isNl
                  ? 'Beheer openingsbomen, inspecteer alle zijvarianten, train met SRS en scan nieuwtjes.'
                  : 'Organize opening trees, inspect every sideline, drill with SRS, and scan novelties.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onImportPgnChapter}>
              <FolderOpen className="h-3.5 w-3.5 text-sh-accent-text" />
              <span>{isNl ? 'Importeer .PGN' : 'Import .PGN'}</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => setShowCreateForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5" />
              <span>{isNl ? 'Bewaar Huidige Boom' : 'Save Current Tree'}</span>
            </Button>
            {!embedded && (
              <Button variant="ghost" size="sm" className="w-7 px-0" onClick={onClose} aria-label={isNl ? 'Sluiten' : 'Close'}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {showCreateForm && (
          <div className="flex flex-wrap items-center gap-2 border-b border-sh-border-subtle bg-[var(--sh-bg-elevated)] px-5 py-2.5 text-xs">
            <input
              type="text"
              value={newTitleDraft}
              onChange={(e) => setNewTitleDraft(e.target.value)}
              placeholder={
                isNl
                  ? 'Naam van nieuw hoofdstuk (bijv. Zwart: Grunfeld 4.Bf4)...'
                  : 'Chapter title (e.g. Black: Grunfeld 4.Bf4)...'
              }
              className="h-7 min-w-0 flex-1 rounded-[var(--sh-radius-input,2px)] border border-sh-border-strong bg-sh-app px-2.5 text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
            />
            <div className="flex h-7 items-center rounded-[var(--sh-radius-btn,2px)] border border-sh-border-subtle bg-sh-app p-0.5 text-[11px]">
              {(['w', 'b'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewSideDraft(s)}
                  className={`inline-flex h-6 items-center justify-center rounded-[var(--sh-radius-btn,2px)] px-2.5 transition ${
                    newSideDraft === s
                      ? 'bg-[var(--sh-primary-bg)] font-semibold text-[var(--sh-text-primary)]'
                      : 'text-sh-muted hover:text-sh-primary'
                  }`}
                >
                  {s === 'w' ? (isNl ? 'Wit' : 'White') : isNl ? 'Zwart' : 'Black'}
                </button>
              ))}
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                if (!newTitleDraft.trim()) return;
                onSaveCurrentTreeAsChapter(newTitleDraft.trim(), newSideDraft, '');
                setNewTitleDraft('');
                setShowCreateForm(false);
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isNl ? 'Toevoegen' : 'Create'}</span>
            </Button>
          </div>
        )}

        {/* Two-Pane Studio Body */}
        <div className={bodyLayoutClass}>
          {/* Left Chapter Sidebar */}
          <div
            className={`flex min-w-0 flex-col bg-sh-subtle ${
              isStacked
                ? 'max-h-[220px] shrink-0 border-b border-sh-border-subtle'
                : 'min-h-0 border-r border-sh-border-subtle'
            }`}
          >
            <div className="space-y-1.5 border-b border-[#272420] p-2.5 text-[11px]">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'all' as const, label: isNl ? 'Alle' : 'All' },
                    { id: 'w' as const, label: isNl ? 'Wit' : 'White' },
                    { id: 'b' as const, label: isNl ? 'Zwart' : 'Black' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSideFilter(tab.id)}
                    className={`inline-flex h-7 flex-1 items-center justify-center rounded-[var(--sh-radius-btn,2px)] text-[11px] font-medium transition ${
                      sideFilter === tab.id
                        ? 'border border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-[var(--sh-text-primary)]'
                        : 'border border-transparent bg-sh-panel text-sh-muted hover:text-sh-primary'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-sh-muted" />
                <input
                  type="text"
                  value={chapterSearch}
                  onChange={(e) => setChapterSearch(e.target.value)}
                  placeholder={isNl ? 'Zoek titel, ECO of zet...' : 'Search title, ECO or move...'}
                  className="w-full rounded border border-sh-border-subtle bg-sh-app py-1 pr-2 pl-6 text-[11px] text-sh-primary placeholder-[#6E6860] focus:border-sh-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {visibleChapters.length === 0 ? (
                <div className="rounded-lg border border-dashed border-sh-border-subtle p-4 text-center text-[11px] text-sh-muted">
                  {isNl
                    ? 'Geen hoofdstukken voor dit filter.'
                    : 'No chapters match this filter.'}
                </div>
              ) : (() => {
                const hasFolders = visibleChapters.some((c) => Boolean(c.folderPath?.trim()));
                const renderChapterCard = (chap: RepertoireChapter) => {
                  const srs = chapterDataMap.get(chap.id)?.srs ?? null;
                  const pct =
                    srs && srs.totalCards > 0
                      ? Math.round((srs.masteredCount / srs.totalCards) * 100)
                      : 0;
                  const active = selectedChapter?.id === chap.id;

                  return (
                    <button
                      key={chap.id}
                      onClick={() => {
                        setSelectedId(chap.id);
                        setScanResult(null);
                        setConfirmAction(null);
                      }}
                      className={`w-full rounded-lg border p-2.5 text-left transition ${
                        active
                          ? 'border-sh-accent bg-[#252019]'
                          : 'border-[#2A2622] bg-[#1B1A18] hover:border-[#3D3731]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                            chap.side === 'w'
                              ? 'bg-[#F2ECE1]'
                              : 'border border-[#8C847A] bg-[#26221F]'
                          }`}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-sh-primary">
                          {chap.title}
                        </span>
                        {chap.eco && (
                          <span className="rounded bg-[#27231E] px-1.5 py-0.5 font-mono text-[9.5px] text-sh-accent-text">
                            {chap.eco}
                          </span>
                        )}
                      </div>
                      {srs && srs.totalCards > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-sh-muted">
                            <span>
                              {srs.dueCount} {isNl ? 'te doen' : 'due'}
                            </span>
                            <span>
                              {srs.masteredCount}/{srs.totalCards} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-[#2A2622]">
                            <div
                              className="h-full bg-[#6FA87C] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </button>
                  );
                };

                if (!hasFolders) {
                  return visibleChapters.map(renderChapterCard);
                }

                return groupChaptersByFolder(
                  visibleChapters,
                  isNl ? 'Algemeen' : 'General'
                ).map((group) => (
                  <div key={group.folder} className="space-y-1">
                    <div className="flex items-center gap-1.5 px-1.5 pt-1 text-[10px] font-semibold tracking-wide text-sh-muted uppercase">
                      <FolderOpen className="h-3 w-3 text-sh-accent-text" />
                      <span className="truncate">{group.folder}</span>
                      <span className="ml-auto font-mono text-[9.5px] text-[#7D766D]">
                        {group.chapters.length}
                      </span>
                    </div>
                    {group.chapters.map(renderChapterCard)}
                  </div>
                ));
              })()}
            </div>
          </div>

          {/* Right Chapter Inspector, Editor & Branch Browser */}
          <div
            className={`flex min-w-0 flex-col ${
              isStacked ? 'flex-1 p-3.5' : 'min-h-0 overflow-y-auto p-5'
            }`}
          >
            {!selectedChapter ? (
              <div className="flex flex-1 items-center justify-center text-xs text-sh-muted">
                {isNl
                  ? 'Selecteer of maak een repertoire-hoofdstuk aan.'
                  : 'Select or create a repertoire chapter.'}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Chapter Metadata & Editing */}
                <div className="rounded-xl border border-sh-border-subtle bg-sh-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <input
                        type="text"
                        value={selectedChapter.title}
                        onChange={(e) =>
                          onUpdateChapterMeta(selectedChapter.id, { title: e.target.value })
                        }
                        className="h-8 w-full rounded-[var(--sh-radius-input,2px)] border border-sh-border-subtle bg-sh-app px-2.5 text-sm font-semibold text-sh-primary focus:border-sh-accent focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          value={selectedChapter.side}
                          onChange={(e) =>
                            onUpdateChapterMeta(selectedChapter.id, {
                              side: e.target.value as PieceColor,
                            })
                          }
                          className="h-7 rounded-[var(--sh-radius-input,2px)] border border-sh-border-subtle bg-sh-app px-2 text-xs text-sh-primary focus:border-sh-accent focus:outline-none"
                        >
                          <option value="w">{isNl ? 'Wit-repertoire' : 'White Repertoire'}</option>
                          <option value="b">{isNl ? 'Zwart-repertoire' : 'Black Repertoire'}</option>
                        </select>
                        <input
                          type="text"
                          value={selectedChapter.eco ?? ''}
                          onChange={(e) =>
                            onUpdateChapterMeta(selectedChapter.id, { eco: e.target.value })
                          }
                          placeholder="ECO"
                          className="h-7 w-20 rounded-[var(--sh-radius-input,2px)] border border-sh-border-subtle bg-sh-app px-2 font-mono text-xs text-sh-accent-text focus:border-sh-accent focus:outline-none"
                        />
                        <select
                          aria-label={isNl ? 'FSRS-6 Doelretentie' : 'FSRS-6 Target Retention'}
                          data-testid="chapter-target-retention-select"
                          value={String(selectedChapter.targetRetention ?? 0.9)}
                          onChange={(e) =>
                            onUpdateChapterMeta(selectedChapter.id, {
                              targetRetention: Number(e.target.value),
                            })
                          }
                          className="h-7 rounded-[var(--sh-radius-input,2px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-app)] px-2 font-mono text-xs text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                        >
                          <option value="0.85">{isNl ? '85% · Onderhoud' : '85% · Maintenance'}</option>
                          <option value="0.9">{isNl ? '90% · Standaard' : '90% · Standard'}</option>
                          <option value="0.94">{isNl ? '94% · Toernooi' : '94% · Tournament'}</option>
                        </select>
                        <input
                          type="text"
                          value={selectedChapter.notes}
                          onChange={(e) =>
                            onUpdateChapterMeta(selectedChapter.id, { notes: e.target.value })
                          }
                          placeholder={isNl ? 'Plan / strategie-notities...' : 'Strategic notes...'}
                          className="h-7 min-w-0 flex-1 rounded-[var(--sh-radius-input,2px)] border border-sh-border-subtle bg-sh-app px-2.5 text-xs text-sh-secondary focus:border-sh-accent focus:outline-none"
                        />
                      </div>
                    </div>

                    {confirmAction === 'delete' ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            onDeleteChapter(selectedChapter.id);
                            setConfirmAction(null);
                          }}
                        >
                          {isNl ? 'Bevestig verwijderen' : 'Confirm delete'}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setConfirmAction(null)}>
                          {isNl ? 'Annuleer' : 'Cancel'}
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="danger"
                        size="md"
                        className="w-8 px-0"
                        onClick={() => setConfirmAction('delete')}
                        title={isNl ? 'Verwijder hoofdstuk' : 'Delete chapter'}
                        aria-label={isNl ? 'Verwijder hoofdstuk' : 'Delete chapter'}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Primary Repertoire Actions */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--sh-border-subtle)] pt-3">
                    {(() => {
                      const ap = analyzeRepertoireAntiPrep(
                        selectedChapter,
                        chapterDataMap.get(selectedChapter.id)?.parsed ?? null,
                        scanResult,
                        lang
                      );
                      return (
                        <span
                          data-testid="repertoire-health-badge"
                          title={ap.coachingNote}
                          className={`inline-flex h-7 items-center gap-1 rounded-[var(--sh-radius-btn,2px)] border px-2 font-mono text-[10.5px] font-semibold tabular-nums ${
                            ap.status === 'strong'
                              ? 'border-[var(--sh-status-success-border)] bg-[var(--sh-status-success-bg)] text-[var(--sh-status-success)]'
                              : ap.status === 'mixed'
                                ? 'border-[var(--sh-status-warning-border)] bg-[var(--sh-status-warning-bg)] text-[var(--sh-status-warning)]'
                                : 'border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] text-[var(--sh-status-danger)]'
                          }`}
                        >
                          {isNl ? 'Gezondheid' : 'Health'} {ap.healthScore}%
                        </span>
                      );
                    })()}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onOpenChapterTreeAtNode(selectedChapter);
                        onClose();
                      }}
                    >
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--sh-accent-text)]" />
                      <span>{isNl ? 'Open in Analyseboom' : 'Open in Move Tree'}</span>
                    </Button>

                    {confirmAction === 'overwrite' ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            onUpdateChapterFromCurrentTree(selectedChapter.id);
                            setConfirmAction(null);
                          }}
                        >
                          {isNl ? 'Ja, overschrijf' : 'Yes, overwrite'}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setConfirmAction(null)}>
                          {isNl ? 'Annuleer' : 'Cancel'}
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmAction('overwrite')}
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-[var(--sh-accent-text)]" />
                        <span>
                          {isNl ? 'Overschrijf met Analyseboom' : 'Update from Current Tree'}
                        </span>
                      </Button>
                    )}

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        onStartDrill(selectedChapter, 'srs');
                        onClose();
                      }}
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      <span>SRS Drill</span>
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onStartDrill(selectedChapter, 'random');
                        onClose();
                      }}
                    >
                      <Shuffle className="h-3.5 w-3.5 text-[var(--sh-accent-text)]" />
                      <span>{isNl ? 'Train Alle Zijlijnen' : 'Branch Drill'}</span>
                    </Button>

                    {onStart360Drill && (
                      <Button
                        variant="secondary"
                        size="sm"
                        data-testid="repertoire-start-360-drill-btn"
                        onClick={() => {
                          onStart360Drill();
                          onClose();
                        }}
                      >
                        <Layers className="h-3.5 w-3.5 text-[var(--sh-accent-text)]" />
                        <span>{isNl ? '360 Beslisdrill' : '360 Decision Drill'}</span>
                      </Button>
                    )}

                    {onMergePgnIntoChapter && (
                      <Button
                        variant="secondary"
                        size="sm"
                        active={showMergeForm}
                        onClick={() => {
                          setShowMergeForm((v) => !v);
                          setMergeFeedback(null);
                        }}
                      >
                        <GitMerge className="h-3.5 w-3.5 text-sh-accent-text" />
                        <span>{isNl ? 'PGN Samenvoegen' : 'Merge PGN'}</span>
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={scanningId === selectedChapter.id}
                      onClick={async () => {
                        setScanningId(selectedChapter.id);
                        setAddedDeviationKeys({});
                        try {
                          const res = await onScanNovelties(selectedChapter, {
                            minGames: scanMinGames,
                            minElo: scanMinElo,
                            minYear: scanMinYear,
                          });
                          setScanResult(res);
                        } finally {
                          setScanningId(null);
                        }
                      }}
                    >
                      {scanningId === selectedChapter.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-sh-accent-text" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-sh-accent-text" />
                      )}
                      <span>{isNl ? 'Scan Nieuwtjes' : 'Scan Novelties'}</span>
                    </Button>

                    <div className="ml-auto flex items-center gap-1.5">
                      {confirmAction === 'resetSrs' ? (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              onResetChapterSrs(selectedChapter);
                              setConfirmAction(null);
                            }}
                          >
                            {isNl ? 'Bevestig reset' : 'Confirm reset'}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setConfirmAction(null)}>
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmAction('resetSrs')}
                          title={isNl ? 'Reset SRS geheugenscores' : 'Reset SRS progress'}
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-sh-accent-text" />
                          <span>Reset SRS</span>
                        </Button>
                      )}
                      <Button variant="secondary" size="sm" onClick={() => onExportPgn(selectedChapter)}>
                        <Save className="h-3.5 w-3.5 text-sh-accent-text" />
                        <span>.PGN</span>
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => onExportPdf(selectedChapter)}>
                        <FileDown className="h-3.5 w-3.5 text-sh-accent-text" />
                        <span>.PDF</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Mastery Stats Bar */}
                {selectedSrs && (
                  <div className={isStacked ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-4 gap-2.5'}>
                    <div className="rounded-lg border border-sh-border-subtle bg-sh-surface p-3">
                      <div className="text-[10px] text-sh-muted uppercase">
                        {isNl ? 'Varianten / Knopen' : 'Lines / Positions'}
                      </div>
                      <div className="font-mono text-base font-bold text-sh-primary">
                        {chapterLines.length} / {selectedSrs.totalCards}
                      </div>
                    </div>
                    <div className="rounded-lg border border-sh-border-subtle bg-sh-surface p-3">
                      <div className="text-[10px] text-sh-muted uppercase">
                        {isNl ? 'Nu te Oefenen' : 'Due Now'}
                      </div>
                      <div className="font-mono text-base font-bold text-sh-accent-text">
                        {selectedSrs.dueCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3">
                      <div className="text-[10px] text-[var(--sh-text-muted)] uppercase">
                        {isNl ? 'Beheerst' : 'Mastered'}
                      </div>
                      <div className="font-mono text-base font-bold text-[var(--sh-accent-text)]">
                        {masteryPct}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3">
                      <div className="text-[10px] text-[var(--sh-text-muted)] uppercase">
                        {isNl ? 'Zwakke Plekken' : 'Lapsed Moves'}
                      </div>
                      <div className="font-mono text-base font-bold text-[var(--sh-text-primary)]">
                        {selectedSrs.lapsedCount}
                      </div>
                    </div>
                  </div>
                )}

                {/* Merge PGN into Chapter Panel */}
                {showMergeForm && onMergePgnIntoChapter && (
                  <div className="space-y-2 rounded-xl border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--sh-text-primary)]">
                        {isNl
                          ? `PGN samenvoegen in "${selectedChapter.title}"`
                          : `Merge PGN into "${selectedChapter.title}"`}
                      </span>
                      <button
                        onClick={() => setShowMergeForm(false)}
                        className="rounded p-0.5 text-sh-muted hover:text-sh-primary"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      value={mergePgnDraft}
                      onChange={(e) => setMergePgnDraft(e.target.value)}
                      rows={4}
                      placeholder={
                        isNl
                          ? 'Plak hier een PGN-partij of zijvariant (bijv. 1. e4 c5 2. Nf3 d6 3. d4)...'
                          : 'Paste a PGN game or variation here (e.g. 1. e4 c5 2. Nf3 d6 3. d4)...'
                      }
                      className="w-full rounded border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-app)] p-2 font-mono text-[11px] text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      {mergeFeedback ? (
                        <span
                          className={`text-[11px] ${
                            mergeFeedback.ok ? 'text-[var(--sh-status-success)]' : 'text-[var(--sh-status-danger)]'
                          }`}
                        >
                          {mergeFeedback.text}
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-[var(--sh-text-muted)]">
                          {isNl
                            ? 'Bestaande zetten en commentaren blijven intact.'
                            : 'Existing moves and comments are preserved.'}
                        </span>
                      )}
                      <button
                        disabled={!mergePgnDraft.trim()}
                        onClick={() => {
                          const res = onMergePgnIntoChapter(selectedChapter.id, mergePgnDraft);
                          if (!res.ok) {
                            setMergeFeedback({
                              ok: false,
                              text: res.error || (isNl ? 'Samenvoegen mislukt.' : 'Merge failed.'),
                            });
                            return;
                          }
                          setMergePgnDraft('');
                          setMergeFeedback({
                            ok: true,
                            text: isNl
                              ? `${res.addedMoves} nieuwe zetten samengevoegd.`
                              : `Merged ${res.addedMoves} new moves.`,
                          });
                        }}
                        className="rounded bg-[var(--sh-primary-bg)] px-3 py-1 text-xs font-semibold text-[var(--sh-primary-fg)] hover:bg-[var(--sh-primary-bg-hover)] disabled:opacity-40"
                      >
                        {isNl ? 'Samenvoegen' : 'Merge'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Novelty Scan Results (if triggered) */}
                {scanResult && (() => {
                  const mappedDevs = scanResult.uncoveredDeviations.map((d) => ({
                    ...d,
                    gamesCount: d.games,
                    avgElo: d.maxElo,
                    latestYear: d.latestDate ? parseInt(d.latestDate.slice(0, 4), 10) || 0 : 0,
                  }));
                  const filteredDevs = filterNoveltyDeviations(mappedDevs, {
                    minGames: scanMinGames,
                    minElo: scanMinElo,
                    minYear: scanMinYear,
                  }).filter((d) =>
                    antiPrepOnly
                      ? isHighAntiPrepRiskDeviation({ games: d.games, maxElo: d.maxElo })
                      : true
                  );
                  const filteredNovs = scanResult.novelties.filter(
                    (n) => n.parentDbGames >= scanMinGames
                  );
                  return (
                  <div className="rounded-xl border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] p-3.5 text-xs">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--sh-accent-text)]">
                        <Sparkles className="h-4 w-4 text-[var(--sh-accent-text)]" />
                        <span>
                          {isNl ? 'Nieuwtjes- & Database-scan' : 'Novelty & Database Scan'} (
                          {scanResult.scannedPositions}{' '}
                          {isNl ? 'stellingen' : 'positions'} ·{' '}
                          {scanResult.totalDbGames.toLocaleString()}{' '}
                          {isNl ? 'partijen' : 'games'})
                        </span>
                      </div>
                      <button
                        onClick={() => setScanResult(null)}
                        className="rounded p-1 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
                        aria-label={isNl ? 'Sluiten' : 'Close'}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[var(--sh-border-subtle)] pb-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-[var(--sh-text-muted)]">
                          {isNl ? 'Min. partijen:' : 'Min games:'}
                        </span>
                        {([1, 3, 10] as const).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setScanMinGames(n)}
                            className={`inline-flex h-6 items-center rounded-[var(--sh-radius-btn,2px)] border px-2 font-mono text-[10px] transition ${
                              scanMinGames === n
                                ? 'border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-[var(--sh-text-primary)]'
                                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:text-[var(--sh-text-primary)]'
                            }`}
                          >
                            {n}+
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-[var(--sh-text-muted)]">Min Elo:</span>
                        {([0, 2000, 2200, 2400] as const).map((elo) => (
                          <button
                            key={elo}
                            type="button"
                            onClick={() => setScanMinElo(elo)}
                            className={`inline-flex h-6 items-center rounded-[var(--sh-radius-btn,2px)] border px-2 font-mono text-[10px] transition ${
                              scanMinElo === elo
                                ? 'border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-[var(--sh-text-primary)]'
                                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:text-[var(--sh-text-primary)]'
                            }`}
                          >
                            {elo === 0 ? (isNl ? 'Alle' : 'All') : `${elo}+`}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-[var(--sh-text-muted)]">
                          {isNl ? 'Min. jaar:' : 'Min year:'}
                        </span>
                        {([0, 2015, 2020, 2024] as const).map((yr) => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => setScanMinYear(yr)}
                            className={`inline-flex h-6 items-center rounded-[var(--sh-radius-btn,2px)] border px-2 font-mono text-[10px] transition ${
                              scanMinYear === yr
                                ? 'border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] font-semibold text-[var(--sh-text-primary)]'
                                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:text-[var(--sh-text-primary)]'
                            }`}
                          >
                            {yr === 0 ? (isNl ? 'Alle' : 'All') : `${yr}+`}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        data-testid="repertoire-antiprep-filter"
                        aria-pressed={antiPrepOnly}
                        onClick={() => setAntiPrepOnly((v) => !v)}
                        className={`inline-flex h-6 items-center rounded-[var(--sh-radius-btn,2px)] border px-2 text-[10px] font-semibold transition ${
                          antiPrepOnly
                            ? 'border-[var(--sh-accent-text)] bg-[var(--sh-primary-bg)] text-[var(--sh-text-primary)]'
                            : 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:text-[var(--sh-text-primary)]'
                        }`}
                      >
                        {isNl ? 'Anti-Prep Risico' : 'Anti-Prep Risk'}
                      </button>
                    </div>
                    {filteredDevs.length === 0 && filteredNovs.length === 0 ? (
                      <p className="mt-1 text-[11.5px] text-[var(--sh-status-success)]">
                        {isNl
                          ? 'Geen ongedekte afwijkingen of nieuwtjes gevonden voor dit filter.'
                          : 'No uncovered deviations or novelties match this filter.'}
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {filteredDevs.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[10.5px] font-semibold text-sh-muted uppercase">
                              {isNl
                                ? `Ongedekte tegenstander-afwijkingen (${filteredDevs.length})`
                                : `Uncovered Opponent Deviations (${filteredDevs.length})`}
                            </div>
                            {filteredDevs.slice(0, 8).map((dev, i) => {
                              const devKey = `${dev.nodeId}_${dev.dbMoveSan}`;
                              const isAdded = Boolean(addedDeviationKeys[devKey]);
                              return (
                                <div
                                  key={`${devKey}_${i}`}
                                  className="flex w-full items-center justify-between gap-2 rounded border border-sh-border-subtle bg-sh-panel px-2.5 py-1.5 transition hover:border-[#524536]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onLoadDatabaseGameById(dev.sampleGameId);
                                      onClose();
                                    }}
                                    className="min-w-0 flex-1 truncate text-left"
                                    title={isNl ? 'Bekijk voorbeeldpartij' : 'View sample game'}
                                  >
                                    <strong className="font-mono text-sh-accent-text">
                                      {dev.dbMoveSan}
                                    </strong>{' '}
                                    <span className="text-sh-muted">
                                      {dev.samplePlayers} ({dev.pathSan || 'start'})
                                    </span>
                                  </button>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <span className="font-mono text-[10.5px] text-sh-secondary">
                                      {dev.games}× {dev.latestDate ? `· ${dev.latestDate.slice(0, 4)}` : ''}
                                      {dev.maxElo > 0 ? ` · ${dev.maxElo}` : ''}
                                    </span>
                                    {onAddDeviationToChapter && selectedChapter && (
                                      <Button
                                        variant={isAdded ? 'secondary' : 'primary'}
                                        size="xs"
                                        disabled={isAdded}
                                        onClick={() => {
                                          const ok = onAddDeviationToChapter(
                                            selectedChapter.id,
                                            dev.nodeId,
                                            dev.dbMoveSan,
                                            dev.samplePlayers,
                                            dev.latestDate
                                          );
                                          if (ok) {
                                            setAddedDeviationKeys((prev) => ({
                                              ...prev,
                                              [devKey]: true,
                                            }));
                                          }
                                        }}
                                      >
                                        {isAdded
                                          ? isNl
                                            ? 'Toegevoegd ✓'
                                            : 'Added ✓'
                                          : isNl
                                            ? '+ Voeg toe'
                                            : '+ Add'}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {filteredNovs.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[10.5px] font-semibold text-sh-muted uppercase">
                              {isNl
                                ? `Potentiële Nieuwtjes (${filteredNovs.length})`
                                : `Potential Novelties (${filteredNovs.length})`}
                            </div>
                            {filteredNovs.slice(0, 6).map((nov, i) => (
                              <button
                                key={`${nov.nodeId}_${nov.repertoireMoveSan}_${i}`}
                                onClick={() => {
                                  onOpenChapterTreeAtNode(selectedChapter, nov.nodeId);
                                  onClose();
                                }}
                                className="flex w-full items-center justify-between rounded border border-sh-border-subtle bg-sh-panel px-2.5 py-1.5 text-left transition hover:border-sh-accent"
                              >
                                <span>
                                  <strong className="font-mono text-[#86C397]">{nov.repertoireMoveSan}</strong>{' '}
                                  <span className="text-sh-muted">{nov.pathSan || 'start'}</span>
                                </span>
                                <span className="font-mono text-[10.5px] text-sh-secondary">
                                  {nov.parentDbGames}×
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })()}

                {/* Complete Variation Lines List inside Chapter */}
                <div className="rounded-xl border border-sh-border-subtle bg-sh-surface p-3.5">
                  <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold tracking-wider text-sh-muted uppercase">
                    <span className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-sh-accent-text" />
                      <span>
                        {isNl
                          ? `Alle Variant-lijnen in dit Hoofdstuk (${chapterLines.length})`
                          : `All Variation Lines in Chapter (${chapterLines.length})`}
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {chapterLines.length === 0 ? (
                      <p className="text-xs text-sh-muted">
                        {isNl
                          ? 'Nog geen zetten in dit hoofdstuk.'
                          : 'No moves recorded in this chapter yet.'}
                      </p>
                    ) : (
                      <>
                        {chapterLinesMeta.truncated && (
                          <div className="mb-2 rounded border border-sh-warning-border bg-sh-warning-bg px-3 py-1.5 text-[11px] text-sh-warning">
                            {isNl
                              ? `Eerste ${chapterLines.length} van ${chapterLinesMeta.totalLines} lijnen getoond — splits grote openingen op in sub-hoofdstukken voor volledig overzicht.`
                              : `Showing first ${chapterLines.length} of ${chapterLinesMeta.totalLines} lines — split large openings into sub-chapters for full coverage.`}
                          </div>
                        )}
                        {chapterLines.map((ln) => (
                        <div
                          key={ln.lineNumber}
                          className="flex items-start justify-between gap-2 rounded-lg border border-[#282420] bg-[#1C1B19] px-3 py-2 text-left text-xs transition hover:border-sh-accent"
                        >
                          <button
                            onClick={() => {
                              onOpenChapterTreeAtNode(selectedChapter, ln.leafNodeId);
                              onClose();
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="mr-2 font-mono text-[10.5px] font-semibold text-sh-accent-text">
                              {ln.lineNumber === 1
                                ? isNl
                                  ? 'Hoofdlijn'
                                  : 'Mainline'
                                : `#${ln.lineNumber}`}
                            </span>
                            <span className="font-mono text-[11.5px] text-sh-secondary">
                              {ln.lineText}
                            </span>
                          </button>
                          <div className="flex shrink-0 items-center gap-2">
                            {onStartLineDrill && (
                              <Button
                                variant="secondary"
                                size="xs"
                                onClick={() => {
                                  onStartLineDrill(selectedChapter, ln.leafNodeId);
                                  onClose();
                                }}
                              >
                                <GraduationCap className="h-3 w-3 text-sh-accent-text" />
                                <span>{isNl ? 'Oefen' : 'Drill'}</span>
                              </Button>
                            )}
                            <span className="font-mono text-[10.5px] text-sh-muted">
                              {Math.ceil(ln.plyCount / 2)}m
                            </span>
                          </div>
                        </div>
                      ))}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
  );

  if (embedded) return innerPanel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[2px]"
      onClick={onClose}
    >
      {innerPanel}
    </div>
  );
};
