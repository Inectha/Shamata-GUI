import { Check, Download, Loader2, Search, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  filterPieceCatalog,
  getShortLicenseBadge,
  PIECE_SET_CATALOG,
  type PieceCatalogEntry,
  type PieceCatalogStyle,
} from '../core/pieceSetCatalog';
import type { BoardThemeId, LanguageId, PieceSetId } from '../types/chess';
import {
  BOARD_THEMES,
  registerHubPieceImages,
  requestHubPieceImages,
  unregisterHubPieceImages,
} from './ChessPieces';
import { Button } from './ui/Button';

interface InstalledMeta {
  id: string;
  name: string;
  author: string;
  license: string;
  installedAt: number;
  previews: Record<string, string>;
}

interface PieceHubBridge {
  hubListInstalledPieceSets?: () => Promise<InstalledMeta[]>;
  hubPreviewPieceSet?: (id: string) => Promise<{ ok: boolean; previews?: Record<string, string>; error?: string }>;
  hubDownloadPieceSet?: (payload: {
    id: string;
    name: string;
    license: string;
    author: string;
  }) => Promise<{ ok: boolean; images?: Record<string, string>; meta?: InstalledMeta; error?: string }>;
  hubRemovePieceSet?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

function getBridge(): PieceHubBridge {
  if (typeof window === 'undefined') return {};
  return ((window as unknown as { shamata?: PieceHubBridge }).shamata ?? {});
}

interface PieceCardProps {
  entry: PieceCatalogEntry;
  lang: LanguageId;
  lightSq: string;
  darkSq: string;
  installedMeta?: InstalledMeta;
  isActive: boolean;
  busy: boolean;
  onDownload: (entry: PieceCatalogEntry) => void;
  onApply: (id: string) => void;
  onRemove: (id: string) => void;
}

const PieceCatalogCard: React.FC<PieceCardProps> = ({
  entry,
  lang,
  lightSq,
  darkSq,
  installedMeta,
  isActive,
  busy,
  onDownload,
  onApply,
  onRemove,
}) => {
  const isNl = lang === 'nl';
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [previews, setPreviews] = useState<Record<string, string> | null>(
    installedMeta?.previews ?? null
  );
  const [previewFailed, setPreviewFailed] = useState(false);
  const requestedRef = useRef(false);

  useEffect(() => {
    if (installedMeta?.previews) {
      setPreviews(installedMeta.previews);
      setPreviewFailed(false);
    }
  }, [installedMeta]);

  useEffect(() => {
    if (previews || requestedRef.current) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || requestedRef.current) return;
        requestedRef.current = true;
        observer.disconnect();
        const bridge = getBridge();
        if (!bridge.hubPreviewPieceSet) {
          setPreviewFailed(true);
          return;
        }
        void bridge
          .hubPreviewPieceSet(entry.id)
          .then((res) => {
            if (res?.ok && res.previews) {
              setPreviews(res.previews);
            } else {
              setPreviewFailed(true);
            }
          })
          .catch(() => setPreviewFailed(true));
      },
      { rootMargin: '120px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [entry.id, previews]);

  const badge = getShortLicenseBadge(entry.license);
  const installed = Boolean(installedMeta);

  return (
    <div
      ref={cardRef}
      data-testid={`piece-hub-card-${entry.id}`}
      className={`flex min-w-0 items-center gap-2.5 rounded-[var(--sh-radius-card,3px)] border p-2.5 transition ${
        isActive
          ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)]'
          : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] hover:border-[var(--sh-border-strong)]'
      }`}
    >
      {/* 2x2 Live Board Preview using active board theme colors */}
      <div
        className="grid h-14 w-14 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-[2px] border border-[var(--sh-border-strong)]"
        aria-hidden="true"
      >
        {[
          { key: 'wK', bg: lightSq },
          { key: 'bN', bg: darkSq },
          { key: 'bP', bg: darkSq },
          { key: 'wQ', bg: lightSq },
        ].map((cell) => (
          <div
            key={cell.key}
            className="flex items-center justify-center p-0.5"
            style={{ backgroundColor: cell.bg }}
          >
            {previews?.[cell.key] ? (
              <img
                src={previews[cell.key]}
                alt=""
                className="h-full w-full object-contain"
                draggable={false}
              />
            ) : (
              <span className="font-mono text-[9px] text-[var(--sh-text-muted)] opacity-60">
                {previewFailed ? '—' : '·'}
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center justify-between gap-1.5">
          <span className="truncate text-[12px] font-semibold text-[var(--sh-text-primary)]">
            {entry.name}
          </span>
          <span
            title={`${entry.author} · ${entry.license}`}
            className="shrink-0 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--sh-text-secondary)]"
          >
            {badge}
          </span>
        </div>
        <div className="truncate text-[10.5px] text-[var(--sh-text-muted)]">
          {isNl ? entry.descriptionNl : entry.descriptionEn}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          {installed ? (
            <>
              <Button
                variant={isActive ? 'primary' : 'secondary'}
                size="xs"
                data-testid={`piece-hub-use-${entry.id}`}
                onClick={() => onApply(entry.id)}
              >
                {isActive && <Check className="h-3 w-3" />}
                <span>{isActive ? (isNl ? 'Actief' : 'Active') : (isNl ? 'Gebruik' : 'Use Now')}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                data-testid={`piece-hub-remove-${entry.id}`}
                onClick={() => onRemove(entry.id)}
                title={isNl ? 'Verwijder offline kopie' : 'Remove offline copy'}
                aria-label={isNl ? `Verwijder ${entry.name}` : `Remove ${entry.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="xs"
              disabled={busy}
              data-testid={`piece-hub-download-${entry.id}`}
              onClick={() => onDownload(entry)}
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
              <span>{busy ? (isNl ? 'Opslaan…' : 'Saving…') : (isNl ? 'Download' : 'Download')}</span>
            </Button>
          )}
          <span className="truncate text-[9.5px] text-[var(--sh-text-muted)]">{entry.author}</span>
        </div>
      </div>
    </div>
  );
};

export interface DownloadHubPieceSetsTabProps {
  lang: LanguageId;
  activeBoardTheme?: BoardThemeId;
  activePieceSet?: PieceSetId;
  onSelectPieceSet?: (set: PieceSetId) => void;
}

export const DownloadHubPieceSetsTab: React.FC<DownloadHubPieceSetsTabProps> = ({
  lang,
  activeBoardTheme = 'walnut',
  activePieceSet,
  onSelectPieceSet,
}) => {
  const isNl = lang === 'nl';
  const [query, setQuery] = useState('');
  const [styleFilter, setStyleFilter] = useState<'all' | 'installed' | PieceCatalogStyle>('all');
  const [installedMap, setInstalledMap] = useState<Map<string, InstalledMeta>>(new Map());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const boardMeta = BOARD_THEMES[activeBoardTheme] ?? BOARD_THEMES.walnut;

  const refreshInstalled = useCallback(async () => {
    const bridge = getBridge();
    if (!bridge.hubListInstalledPieceSets) return;
    try {
      const list = await bridge.hubListInstalledPieceSets();
      const next = new Map<string, InstalledMeta>();
      for (const item of list) next.set(item.id, item);
      setInstalledMap(next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshInstalled();
  }, [refreshInstalled]);

  const installedIds = useMemo(() => new Set(installedMap.keys()), [installedMap]);
  const filtered = useMemo(
    () => filterPieceCatalog(PIECE_SET_CATALOG, query, styleFilter, installedIds),
    [query, styleFilter, installedIds]
  );

  const handleDownload = async (entry: PieceCatalogEntry) => {
    const bridge = getBridge();
    if (!bridge.hubDownloadPieceSet) {
      setStatusMsg(isNl ? 'Downloaden is alleen beschikbaar in de desktop-app.' : 'Downloading requires the desktop app.');
      return;
    }
    setBusyId(entry.id);
    setStatusMsg(null);
    try {
      const res = await bridge.hubDownloadPieceSet({
        id: entry.id,
        name: entry.name,
        license: entry.license,
        author: entry.author,
      });
      if (res?.ok && res.images) {
        registerHubPieceImages(entry.id, res.images);
        await refreshInstalled();
        window.dispatchEvent(new CustomEvent('shamata:hub-pieces-changed'));
        setStatusMsg(
          isNl
            ? `${entry.name} lokaal opgeslagen (100% offline).`
            : `${entry.name} saved locally (100% offline).`
        );
      } else {
        setStatusMsg(res?.error || (isNl ? 'Download mislukt.' : 'Download failed.'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleApply = (id: string) => {
    const nextSet = `hub:${id}` as PieceSetId;
    requestHubPieceImages(id);
    if (onSelectPieceSet) {
      onSelectPieceSet(nextSet);
    } else {
      window.dispatchEvent(new CustomEvent('shamata:apply-piece-set', { detail: { pieceSet: nextSet } }));
    }
    const displayName =
      installedMap.get(id)?.name ??
      PIECE_SET_CATALOG.find((e) => e.id === id)?.name ??
      id;
    setStatusMsg(
      isNl
        ? `${displayName} geactiveerd op het bord.`
        : `${displayName} applied to your board.`
    );
  };

  const handleRemove = async (id: string) => {
    const bridge = getBridge();
    if (!bridge.hubRemovePieceSet) return;
    await bridge.hubRemovePieceSet(id);
    unregisterHubPieceImages(id);
    if (activePieceSet === `hub:${id}`) {
      if (onSelectPieceSet) onSelectPieceSet('atelier');
      else window.dispatchEvent(new CustomEvent('shamata:apply-piece-set', { detail: { pieceSet: 'atelier' } }));
    }
    await refreshInstalled();
    window.dispatchEvent(new CustomEvent('shamata:hub-pieces-changed'));
  };

  const filterChips: Array<{ id: 'all' | 'installed' | PieceCatalogStyle; label: string }> = [
    { id: 'all', label: `${isNl ? 'Alles' : 'All'} (${PIECE_SET_CATALOG.length})` },
    { id: 'classical', label: isNl ? 'Klassiek' : 'Classical' },
    { id: 'tournament', label: isNl ? 'Toernooi' : 'Tournament' },
    { id: 'book', label: isNl ? 'Boek' : 'Book' },
    { id: 'artistic', label: isNl ? 'Artistiek' : 'Artistic' },
    { id: 'installed', label: `${isNl ? 'Geïnstalleerd' : 'Installed'} (${installedMap.size})` },
  ];

  return (
    <div data-testid="download-hub-pieces-tab" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sh-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isNl
                ? 'Zoek op naam, stijl, auteur of licentie…'
                : 'Search by name, style, author or license…'
            }
            data-testid="piece-hub-search-input"
            className="h-8 w-full rounded-[var(--sh-radius-input,2px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] pr-3 pl-8 text-[12px] text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setStyleFilter(chip.id)}
              aria-pressed={styleFilter === chip.id}
              className={`rounded-[var(--sh-radius-btn,3px)] border px-2 py-1 text-[10.5px] font-medium transition ${
                styleFilter === chip.id
                  ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                  : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-[10.5px] text-[var(--sh-text-muted)]">
        {isNl
          ? 'Open-source stukkensets (lichess-org/lila) worden vooraf gesanitized en 100% offline opgeslagen in jouw gebruikersmap — geen live hotlinks tijdens het schaken. Licenties gelden per set.'
          : 'Open-source piece sets (lichess-org/lila) are sanitized and saved 100% offline in your user folder — zero live hotlinks while playing. Individual set licenses apply.'}
      </div>

      {statusMsg && (
        <div className="rounded-[var(--sh-radius-card,3px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--sh-text-primary)]">
          {statusMsg}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-[var(--sh-radius-card,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-6 text-center text-[12px] text-[var(--sh-text-muted)]">
          {styleFilter === 'installed' && installedMap.size === 0
            ? isNl
              ? 'Nog geen extra stukkensets gedownload. Kies er een onder “Alles”!'
              : 'No downloaded piece sets yet. Browse “All” to install one!'
            : isNl
              ? 'Geen stukkensets gevonden voor deze zoekopdracht.'
              : 'No piece sets match your search.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
          {filtered.map((entry) => (
            <PieceCatalogCard
              key={entry.id}
              entry={entry}
              lang={lang}
              lightSq={boardMeta.light}
              darkSq={boardMeta.dark}
              installedMeta={installedMap.get(entry.id)}
              isActive={activePieceSet === `hub:${entry.id}`}
              busy={busyId === entry.id}
              onDownload={(e) => void handleDownload(e)}
              onApply={handleApply}
              onRemove={(id) => void handleRemove(id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
