import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lightbulb,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HELP_MANUAL_CHAPTERS,
  type HelpAudience,
  type HelpChapter,
  type HelpChapterGroup,
  type HelpSectionBlock,
} from '../core/helpContent';
import { t } from '../core/i18n';
import type { LanguageId } from '../types/chess';
import { HelpDiagram } from './HelpDiagrams';

export const HELP_INITIAL_CHAPTER_KEY = 'shamata.helpInitialChapter';

interface HelpManualModalProps {
  lang: LanguageId;
  onChangeLanguage: (lang: LanguageId) => void;
  onClose: () => void;
}

const GROUP_ORDER: HelpChapterGroup[] = [
  'start',
  'workbench',
  'analysis',
  'prep',
  'play',
  'system',
];

const AUDIENCE_ORDER: HelpAudience[] = ['all', 'beginner', 'advanced', 'technical'];

const GROUP_LABELS: Record<LanguageId, Record<HelpChapterGroup, string>> = {
  en: {
    start: 'Getting Started',
    workbench: 'Workbench & Board',
    analysis: 'Analysis & Engines',
    prep: 'Prep & Training',
    play: 'Play & Live',
    system: 'System & Reference',
  },
  nl: {
    start: 'Aan de slag',
    workbench: 'Werkbank & Bord',
    analysis: 'Analyse & Engines',
    prep: 'Prep & Training',
    play: 'Spelen & Live',
    system: 'Systeem & Referentie',
  },
};

const AUDIENCE_LABELS: Record<LanguageId, Record<HelpAudience, string>> = {
  en: {
    all: 'All Levels',
    beginner: 'Basics',
    advanced: 'Advanced',
    technical: 'Technical',
  },
  nl: {
    all: 'Alle Niveaus',
    beginner: 'Basis',
    advanced: 'Gevorderd',
    technical: 'Technisch',
  },
};

function blockMatchesQuery(b: HelpSectionBlock, q: string): boolean {
  if (!q) return true;
  if (b.heading.toLowerCase().includes(q)) return true;
  if (b.paragraphs?.some((p) => p.toLowerCase().includes(q))) return true;
  if (b.bullets?.some((item) => item.lead.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q))) {
    return true;
  }
  if (
    b.controls?.some(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.shortcut?.toLowerCase().includes(q) ?? false) ||
        (c.defaultRange?.toLowerCase().includes(q) ?? false) ||
        (c.bestPractice?.toLowerCase().includes(q) ?? false)
    )
  ) {
    return true;
  }
  if (b.steps?.some((s) => s.title.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q))) {
    return true;
  }
  if (b.code?.title.toLowerCase().includes(q) || b.code?.snippet.toLowerCase().includes(q)) {
    return true;
  }
  if (b.tip?.toLowerCase().includes(q)) return true;
  if (b.warning?.toLowerCase().includes(q)) return true;
  if (b.technicalNote?.toLowerCase().includes(q)) return true;
  if (b.table?.rows.some((r) => r.some((cell) => cell.toLowerCase().includes(q)))) return true;
  if (b.table?.headers.some((h) => h.toLowerCase().includes(q))) return true;
  return false;
}

function chapterMatchesQuery(ch: HelpChapter, q: string, audience: HelpAudience): boolean {
  if (!q) return true;
  if (ch.title.toLowerCase().includes(q) || ch.subtitle.toLowerCase().includes(q)) {
    return audience === 'all' || ch.blocks.some((b) => (b.audience ?? 'beginner') === audience);
  }
  return ch.blocks.some(
    (b) => (audience === 'all' || (b.audience ?? 'beginner') === audience) && blockMatchesQuery(b, q)
  );
}

function highlightText(text: string, q: string): React.ReactNode {
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded-[2px] bg-[var(--sh-status-warning-bg)] px-0.5 text-[var(--sh-text-primary)] underline decoration-[var(--sh-accent-text)]"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export const HelpManualModal: React.FC<HelpManualModalProps> = ({
  lang,
  onChangeLanguage,
  onClose,
}) => {
  const isNl = lang === 'nl';
  const chapters = HELP_MANUAL_CHAPTERS[lang];

  const [audience, setAudience] = useState<HelpAudience>('beginner');
  const [selectedId, setSelectedId] = useState<string>(() => {
    try {
      const pending = window.sessionStorage.getItem(HELP_INITIAL_CHAPTER_KEY);
      if (pending) {
        window.sessionStorage.removeItem(HELP_INITIAL_CHAPTER_KEY);
        const match = chapters.find((c) => c.id === pending);
        if (match) {
          return match.id;
        }
      }
    } catch {
      // ignore storage errors
    }
    return chapters[0].id;
  });
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Partial<Record<HelpAudience, HTMLButtonElement | null>>>({});

  // If jumped to a chapter whose blocks are not in 'beginner', automatically widen to 'all'
  useEffect(() => {
    const ch = chapters.find((c) => c.id === selectedId);
    if (!ch) return;
    if (
      audience !== 'all' &&
      !ch.blocks.some((b) => (b.audience ?? 'beginner') === audience)
    ) {
      setAudience('all');
    }
    // run only on mount when pending initial chapter is consumed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qLower = query.trim().toLowerCase();

  useEffect(() => {
    if (!articleRef.current) return;
    if (qLower) {
      const firstMark = articleRef.current.querySelector('mark');
      if (firstMark instanceof HTMLElement) {
        firstMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    articleRef.current.scrollTo({ top: 0 });
  }, [selectedId, lang, qLower, audience]);

  const totalControls = useMemo(
    () =>
      chapters.reduce(
        (sum, ch) => sum + ch.blocks.reduce((bSum, b) => bSum + (b.controls?.length ?? 0), 0),
        0
      ),
    [chapters]
  );

  const filteredChapters = useMemo(() => {
    return chapters.filter((ch) => {
      const hasAudienceMatch =
        audience === 'all' ||
        ch.blocks.some((b) => (b.audience ?? 'beginner') === audience);
      return hasAudienceMatch && chapterMatchesQuery(ch, qLower, audience);
    });
  }, [chapters, qLower, audience]);

  const allLevelMatchesCount = useMemo(() => {
    if (!qLower) return chapters.length;
    return chapters.filter((ch) => chapterMatchesQuery(ch, qLower, 'all')).length;
  }, [chapters, qLower]);

  const activeChapter =
    filteredChapters.find((c) => c.id === selectedId) ?? filteredChapters[0] ?? null;

  const visibleBlocks = useMemo(() => {
    if (!activeChapter) return [];
    const byAudience =
      audience === 'all'
        ? activeChapter.blocks
        : activeChapter.blocks.filter((b) => (b.audience ?? 'beginner') === audience);
    const pool = byAudience.length > 0 ? byAudience : activeChapter.blocks;
    if (!qLower) return pool;
    const titleMatches =
      activeChapter.title.toLowerCase().includes(qLower) ||
      activeChapter.subtitle.toLowerCase().includes(qLower);
    const matched = pool.filter((b) => blockMatchesQuery(b, qLower));
    if (matched.length > 0) return matched;
    return titleMatches ? pool : [];
  }, [activeChapter, audience, qLower]);

  const handleCopySnippet = async (key: string, snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = articleRef.current?.querySelector(`[data-help-section="${sectionId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = AUDIENCE_ORDER.indexOf(audience);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = AUDIENCE_ORDER[(idx + 1) % AUDIENCE_ORDER.length];
      setAudience(next);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = AUDIENCE_ORDER[(idx - 1 + AUDIENCE_ORDER.length) % AUDIENCE_ORDER.length];
      setAudience(next);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setAudience(AUDIENCE_ORDER[0]);
      tabRefs.current[AUDIENCE_ORDER[0]]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = AUDIENCE_ORDER[AUDIENCE_ORDER.length - 1];
      setAudience(last);
      tabRefs.current[last]?.focus();
    }
  };

  const showRightToc = audience !== 'beginner';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'helpTitle')}
        data-testid="help-manual-modal"
        className="flex h-[89vh] w-full max-w-[1260px] flex-col overflow-hidden rounded-[6px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)] shadow-[0_24px_72px_rgba(0,0,0,0.78)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-sh-accent-text" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-wide text-[var(--sh-text-primary)]">
                  {t(lang, 'helpTitle')}
                </h2>
                <span className="rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-sh-accent-text">
                  {audience === 'beginner'
                    ? `${filteredChapters.length} ${isNl ? 'basisonderwerpen' : 'basics topics'}`
                    : `${chapters.length} ${isNl ? 'hoofdstukken' : 'chapters'} · ${totalControls}+ ${isNl ? 'velden/knoppen' : 'controls'}`}
                </span>
              </div>
              <p className="text-[11px] text-[var(--sh-text-muted)]">{t(lang, 'helpSubtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="help-send-feedback-btn"
              onClick={() => {
                const osName =
                  (typeof window !== 'undefined' && window.shamata?.platform) ||
                  (typeof navigator !== 'undefined' ? navigator.platform : 'unknown');
                const body = encodeURIComponent(
                  `Shamata Version: v3.1.0\nOS: ${osName}\n\nWhat happened or what would you like to improve?\n`
                );
                const title = encodeURIComponent('[Feedback] ');
                const url = `https://github.com/Inectha/Shamata-GUI/issues/new?title=${title}&body=${body}`;
                if (window.shamata?.openExternalHttps) {
                  void window.shamata.openExternalHttps(url);
                } else {
                  window.open(url, '_blank', 'noopener,noreferrer');
                }
              }}
              title={t(lang, 'feedbackIssueHint')}
              className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[var(--sh-accent-text)]"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">{t(lang, 'feedbackIssueCta')}</span>
            </button>
            {/* Inline Language Switcher */}
            <div className="flex items-center gap-0.5 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-0.5 text-[11px]">
              <Globe className="mr-0.5 ml-1.5 h-3.5 w-3.5 text-[var(--sh-text-muted)]" />
              <button
                type="button"
                data-testid="help-lang-en"
                onClick={() => onChangeLanguage('en')}
                className={`rounded-[2px] border px-2 py-0.5 font-medium transition ${
                  lang === 'en'
                    ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] shadow-sm'
                    : 'border-transparent text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                data-testid="help-lang-nl"
                onClick={() => onChangeLanguage('nl')}
                className={`rounded-[2px] border px-2 py-0.5 font-medium transition ${
                  lang === 'nl'
                    ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)] shadow-sm'
                    : 'border-transparent text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                }`}
              >
                Nederlands
              </button>
            </div>

            <button
              type="button"
              aria-label={t(lang, 'close')}
              onClick={onClose}
              className="rounded p-1.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search + Audience Level Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-5 py-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-2 left-3 h-3.5 w-3.5 text-sh-accent-text" />
            <input
              type="text"
              data-testid="help-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, 'searchHelpPlaceholder')}
              className="w-full rounded-[4px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-input)] py-1.5 pr-8 pl-9 text-xs text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                data-testid="help-search-clear"
                aria-label={isNl ? 'Zoekopdracht wissen' : 'Clear search'}
                onClick={() => setQuery('')}
                className="absolute top-1.5 right-1.5 rounded p-0.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label={isNl ? 'Niveaufilter' : 'Audience level filter'}
            onKeyDown={handleTabKeyDown}
            className="flex shrink-0 items-center gap-0.5 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-0.5 text-[11px]"
          >
            {AUDIENCE_ORDER.map((lvl) => {
              const active = audience === lvl;
              return (
                <button
                  key={lvl}
                  ref={(el) => {
                    tabRefs.current[lvl] = el;
                  }}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls="help-manual-tabpanel"
                  data-testid={`help-audience-${lvl}`}
                  onClick={() => setAudience(lvl)}
                  className={`rounded-[2px] border px-2.5 py-1 font-medium transition ${
                    active
                      ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                      : 'border-transparent text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                  }`}
                >
                  {AUDIENCE_LABELS[lang][lvl]}
                </button>
              );
            })}
          </div>

          <span className="sr-only" aria-live="polite">
            {isNl
              ? `${filteredChapters.length} hoofdstukken gevonden`
              : `${filteredChapters.length} chapters found`}
          </span>
        </div>

        {/* Body (2 columns in Basics, 3 columns with mini-TOC in Advanced/Technical/All) */}
        <div
          id="help-manual-tabpanel"
          role="tabpanel"
          className={`grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[276px_1fr] ${
            showRightToc ? 'xl:grid-cols-[276px_1fr_205px]' : ''
          }`}
        >
          {/* Left Chapter Sidebar (Grouped) */}
          <aside className="overflow-y-auto border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2.5 md:border-r md:border-b-0">
            <div className="space-y-3">
              {GROUP_ORDER.map((groupKey) => {
                const groupChapters = filteredChapters.filter((c) => c.group === groupKey);
                if (groupChapters.length === 0) return null;
                return (
                  <div key={groupKey} className="space-y-1">
                    <div className="px-2.5 text-[9.5px] font-semibold tracking-wider text-[var(--sh-text-muted)] uppercase">
                      {GROUP_LABELS[lang][groupKey]}
                    </div>
                    {groupChapters.map((ch) => {
                      const active = activeChapter?.id === ch.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setSelectedId(ch.id)}
                          className={`flex w-full items-start justify-between gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-left text-[11px] leading-snug transition ${
                            active
                              ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] font-semibold text-sh-accent-text'
                              : 'border-transparent text-[var(--sh-text-secondary)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]'
                          }`}
                        >
                          <span className="min-w-0 flex-1 break-words">{highlightText(ch.title, qLower)}</span>
                          {ch.badge && (
                            <span className="mt-0.5 shrink-0 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-1 py-0.2 font-mono text-[8.5px] text-[var(--sh-text-muted)]">
                              {ch.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Center Chapter Reader */}
          <article ref={articleRef} className="min-w-0 overflow-y-auto bg-[var(--sh-bg-panel)] p-5 md:p-6">
            {!activeChapter ? (
              <div className="mx-auto max-w-md space-y-3 py-12 text-center text-xs text-[var(--sh-text-muted)]">
                <p>
                  {isNl
                    ? `Geen resultaten gevonden binnen "${AUDIENCE_LABELS[lang][audience]}".`
                    : `No results found inside "${AUDIENCE_LABELS[lang][audience]}".`}
                </p>
                {audience !== 'all' && allLevelMatchesCount > 0 && (
                  <button
                    type="button"
                    data-testid="help-show-all-levels"
                    onClick={() => setAudience('all')}
                    className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--sh-text-primary)] transition hover:brightness-110"
                  >
                    <span>
                      {isNl
                        ? `Toon ${allLevelMatchesCount} resultaten in Alle Niveaus`
                        : `Show ${allLevelMatchesCount} results in All Levels`}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-[780px] space-y-7">
                <div className="border-b border-[var(--sh-border-subtle)] pb-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                      {GROUP_LABELS[lang][activeChapter.group]}
                    </span>
                    {activeChapter.badge && (
                      <span className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--sh-text-secondary)]">
                        {activeChapter.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-semibold tracking-wide text-[var(--sh-text-primary)]">
                    {highlightText(activeChapter.title, qLower)}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--sh-text-muted)]">
                    {highlightText(activeChapter.subtitle, qLower)}
                  </p>
                </div>

                {visibleBlocks.map((block, idx) => {
                  const sectionKey = `${activeChapter.id}-${idx}`;
                  const blockAudience = block.audience ?? 'beginner';
                  return (
                    <section key={sectionKey} data-help-section={sectionKey} className="space-y-3 scroll-mt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sh-border-subtle)]/60 pb-1.5">
                        <h4 className="text-[11.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                          {highlightText(block.heading, qLower)}
                        </h4>
                        <span className="rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--sh-text-muted)] uppercase">
                          {AUDIENCE_LABELS[lang][blockAudience]}
                        </span>
                      </div>

                      {block.paragraphs?.map((para, pIdx) => (
                        <p key={pIdx} className="text-[13px] leading-relaxed text-[var(--sh-text-secondary)]">
                          {highlightText(para, qLower)}
                        </p>
                      ))}

                      {/* Theme-Aware Vector Diagram */}
                      {block.diagram && (
                        <figure className="overflow-hidden rounded-[6px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3">
                          <HelpDiagram id={block.diagram.id} lang={lang} />
                          <figcaption className="mt-2 border-t border-[var(--sh-border-subtle)] pt-1.5 text-[10.5px] text-[var(--sh-text-muted)]">
                            {highlightText(block.diagram.caption, qLower)}
                          </figcaption>
                        </figure>
                      )}

                      {/* Button & Field Reference Table */}
                      {block.controls && block.controls.length > 0 && (
                        <div className="overflow-x-auto rounded-[6px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)]">
                          <table className="w-full text-left text-[11.5px]">
                            <thead className="border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] text-[10px] tracking-wide text-sh-accent-text uppercase">
                              <tr>
                                <th className="w-[26%] px-3 py-2 font-semibold">
                                  {isNl ? 'Knop / Veld' : 'Control / Field'}
                                </th>
                                <th className="w-[18%] px-3 py-2 font-semibold">
                                  {isNl ? 'Toets / Bereik' : 'Key / Range'}
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                  {isNl ? 'Werking & Beste Gebruik' : 'Behavior & Best Practice'}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--sh-border-subtle)]">
                              {block.controls.map((ctrl, cIdx) => (
                                <tr key={cIdx} className="align-top hover:bg-[var(--sh-bg-elevated)]/60">
                                  <td className="px-3 py-2 font-semibold text-[var(--sh-text-primary)]">
                                    {highlightText(ctrl.name, qLower)}
                                  </td>
                                  <td className="px-3 py-2 font-mono text-[10.5px] text-[var(--sh-text-muted)]">
                                    {ctrl.shortcut && (
                                      <div className="mb-0.5 inline-block rounded-[2px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sh-text-primary)]">
                                        {highlightText(ctrl.shortcut, qLower)}
                                      </div>
                                    )}
                                    {ctrl.defaultRange && <div>{highlightText(ctrl.defaultRange, qLower)}</div>}
                                    {!ctrl.shortcut && !ctrl.defaultRange && <span>—</span>}
                                  </td>
                                  <td className="space-y-1 px-3 py-2 leading-relaxed text-[var(--sh-text-secondary)]">
                                    <div>{highlightText(ctrl.description, qLower)}</div>
                                    {ctrl.bestPractice && (
                                      <div className="text-[10.5px] text-sh-accent-text">
                                        <strong>{isNl ? 'Advies: ' : 'Best practice: '}</strong>
                                        {highlightText(ctrl.bestPractice, qLower)}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Numbered Workflow Steps */}
                      {block.steps && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {block.steps.map((st, sIdx) => (
                            <div
                              key={sIdx}
                              className="rounded-[5px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-3 py-2.5 text-[11.5px]"
                            >
                              <div className="flex items-center justify-between gap-2 font-semibold text-[var(--sh-text-primary)]">
                                <span>{highlightText(st.title, qLower)}</span>
                                {st.shortcut && (
                                  <kbd className="rounded-[2px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] px-1.5 py-0.5 font-mono text-[9.5px] text-sh-accent-text">
                                    {st.shortcut}
                                  </kbd>
                                )}
                              </div>
                              <p className="mt-1 leading-relaxed text-[var(--sh-text-secondary)]">
                                {highlightText(st.detail, qLower)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {block.bullets && (
                        <ul className="space-y-2 pt-0.5">
                          {block.bullets.map((b, bIdx) => (
                            <li
                              key={bIdx}
                              className="rounded-[5px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--sh-text-secondary)]"
                            >
                              <strong className="font-semibold text-[var(--sh-text-primary)]">
                                {highlightText(b.lead, qLower)}:{' '}
                              </strong>
                              <span>{highlightText(b.detail, qLower)}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {block.table && (
                        <div className="overflow-x-auto rounded-[6px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)]">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] text-[10.5px] text-sh-accent-text uppercase">
                              <tr>
                                {block.table.headers.map((h, hIdx) => (
                                  <th key={hIdx} className="px-3.5 py-2 font-semibold">
                                    {highlightText(h, qLower)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--sh-border-subtle)]">
                              {block.table.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-[var(--sh-bg-elevated)]/60">
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`px-3.5 py-2 ${
                                        cIdx === 0
                                          ? 'w-52 font-mono text-[11px] font-semibold text-[var(--sh-text-primary)]'
                                          : 'text-[var(--sh-text-secondary)]'
                                      }`}
                                    >
                                      {highlightText(cell, qLower)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Code / PGN / JSON Snippet */}
                      {block.code && (
                        <div className="overflow-hidden rounded-[6px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)]">
                          <div className="flex items-center justify-between border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-3 py-1.5 text-[10.5px]">
                            <span className="font-medium text-[var(--sh-text-primary)]">
                              {highlightText(block.code.title, qLower)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopySnippet(sectionKey, block.code!.snippet)}
                              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-2 py-0.5 text-[10px] text-[var(--sh-text-secondary)] hover:text-[var(--sh-text-primary)]"
                            >
                              {copiedKey === sectionKey ? (
                                <>
                                  <Check className="h-3 w-3 text-sh-accent-text" />
                                  <span>{isNl ? 'Gekopieerd' : 'Copied'}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>{isNl ? 'Kopieer' : 'Copy'}</span>
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-[var(--sh-text-secondary)]">
                            {block.code.snippet}
                          </pre>
                        </div>
                      )}

                      {block.tip && (
                        <div className="flex items-start gap-2.5 rounded-[5px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--sh-text-primary)]">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sh-accent-text" />
                          <span>{highlightText(block.tip, qLower)}</span>
                        </div>
                      )}

                      {block.warning && (
                        <div className="flex items-start gap-2.5 rounded-[5px] border border-[var(--sh-status-warning-border)] bg-[var(--sh-status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--sh-status-warning)]">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{highlightText(block.warning, qLower)}</span>
                        </div>
                      )}

                      {block.technicalNote && (
                        <div className="flex items-start gap-2.5 rounded-[5px] border border-[var(--sh-status-info-border)] bg-[var(--sh-status-info-bg)] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[var(--sh-status-info)]">
                          <Terminal className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            <strong>{isNl ? 'Technisch: ' : 'Technical: '}</strong>
                            {highlightText(block.technicalNote, qLower)}
                          </span>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </article>

          {/* Right Sticky "On This Page" Mini-TOC (hidden in Basics for calmer 2-column reading) */}
          {showRightToc && (
            <aside className="hidden overflow-y-auto border-l border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-3 xl:flex xl:flex-col">
              <div className="mb-2 text-[9.5px] font-semibold tracking-wider text-[var(--sh-text-muted)] uppercase">
                {isNl ? 'Op deze pagina' : 'On this page'}
              </div>
              <div className="space-y-1">
                {visibleBlocks.map((block, idx) => {
                  const sectionKey = `${activeChapter?.id}-${idx}`;
                  return (
                    <button
                      key={sectionKey}
                      type="button"
                      onClick={() => scrollToSection(sectionKey)}
                      className="w-full rounded-[3px] px-2 py-1 text-left text-[11px] leading-snug text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-sh-accent-text"
                    >
                      {block.heading}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
