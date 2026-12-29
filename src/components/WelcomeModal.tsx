import {
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  Globe,
  ShieldCheck,
  Sparkles,
  Swords,
  UserCheck,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { t } from '../core/i18n';
import type { FideTitleId, LanguageId, UiThemeId, UserPlayerProfile } from '../types/chess';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

export type WelcomeQuickGoal = 'analysis' | 'import_online' | 'prep' | 'arena';

interface WelcomeModalProps {
  open: boolean;
  lang: LanguageId;
  uiTheme: UiThemeId;
  appVersion: string;
  engineLabel?: string;
  profile: UserPlayerProfile;
  onChangeLanguage: (lang: LanguageId) => void;
  onChangeUiTheme: (theme: UiThemeId) => void;
  onSaveProfile: (next: UserPlayerProfile) => void;
  onQuickStartGoal?: (goal: WelcomeQuickGoal, profilePatch: UserPlayerProfile) => void;
  onClose: () => void;
}

const FIDE_TITLES: FideTitleId[] = ['', 'GM', 'IM', 'FM', 'CM', 'WGM', 'WIM', 'WFM', 'WCM'];

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  lang,
  uiTheme,
  appVersion,
  engineLabel = 'Shamata NNUE 1.0.0',
  profile,
  onChangeLanguage,
  onChangeUiTheme,
  onSaveProfile,
  onQuickStartGoal,
  onClose,
}) => {
  const isNl = lang === 'nl';
  const [draft, setDraft] = useState<UserPlayerProfile>(profile);
  const [profileExpanded, setProfileExpanded] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(profile);
      setProfileExpanded(false);
    }
  }, [open, profile]);

  if (!open) return null;

  const buildSavedProfile = (): UserPlayerProfile => ({
    ...draft,
    playerName: draft.playerName.trim(),
    elo: draft.elo.replace(/[^\d]/g, '').slice(0, 4),
    defaultSite: draft.defaultSite.trim(),
    club: draft.club.trim(),
    completedOnboarding: true,
    lastSeenVersion: appVersion,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(buildSavedProfile());
  };

  const handleGoal = (goal: WelcomeQuickGoal) => {
    const nextProfile = buildSavedProfile();
    if (onQuickStartGoal) {
      onQuickStartGoal(goal, nextProfile);
    } else {
      onSaveProfile(nextProfile);
    }
  };

  const themePills: Array<{ id: UiThemeId; label: string }> = [
    { id: 'dark', label: 'Espresso' },
    { id: 'dark_cool', label: isNl ? 'Nachtblauw' : 'Midnight' },
    { id: 'light', label: isNl ? 'Perkament' : 'Parchment' },
    { id: 'light_cool', label: isNl ? 'Porselein' : 'Porcelain' },
  ];

  const goals: Array<{
    id: WelcomeQuickGoal;
    icon: typeof Sparkles;
    title: string;
    desc: string;
  }> = isNl
    ? [
        {
          id: 'analysis',
          icon: Sparkles,
          title: 'Analyseer een partij',
          desc: 'Open de rustige analysestudio met directe engine-pijlen, eval-grafiek en menselijke uitleg.',
        },
        {
          id: 'prep',
          icon: Compass,
          title: 'Oefen openingen',
          desc: 'Blader door partijen, bouw je repertoire en herhaal moeilijke stellingen op je eigen tempo.',
        },
        {
          id: 'arena',
          icon: Swords,
          title: 'Speel & spar',
          desc: 'Speel tegen de ingebouwde engine op jouw speelsterkte of toets twee engines tegen elkaar.',
        },
      ]
    : [
        {
          id: 'analysis',
          icon: Sparkles,
          title: 'Analyze a game',
          desc: 'Open the calm analysis workbench with live arrows, evaluation graph, and clear human explanations.',
        },
        {
          id: 'prep',
          icon: Compass,
          title: 'Practice openings',
          desc: 'Browse games, build your opening repertoire, and drill tricky positions at your own pace.',
        },
        {
          id: 'arena',
          icon: Swords,
          title: 'Play & spar',
          desc: 'Play against the built-in engine calibrated to your level or run head-to-head engine matches.',
        },
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isNl ? 'Welkom bij Shamata' : 'Welcome to Shamata'}
        data-testid="welcome-modal"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[6px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-primary)] shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
      >
        {/* Header: Brand + Version + Engine Badge + Close */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-6 py-4">
          <div className="flex items-center gap-3.5">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-[var(--sh-border-strong)] shadow-sm">
              <img
                src="./shamata-logo.png"
                alt="Shamata Logo"
                className="block h-full w-full scale-[1.06] object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--sh-text-primary)]">
                  SHAMATA
                </h2>
                <Badge variant="elevated" size="sm">
                  <span className="font-mono">v{appVersion}</span>
                </Badge>
                <Badge variant="subtle" size="sm" statusDot="accent" data-testid="welcome-engine-badge">
                  <span>{engineLabel}</span>
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--sh-text-muted)]">
                {isNl
                  ? 'Rustige desktop-werkbank voor schaakanalyse, openingen en training.'
                  : 'Calm desktop workbench for chess analysis, openings, and training.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="welcome-close-btn"
            onClick={onClose}
            aria-label={isNl ? 'Sluiten' : 'Close'}
            className="rounded p-1.5 text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Quick Language & Calm Theme Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-0.5 rounded-[3px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-0.5 text-[11px]">
              <Globe className="mr-0.5 ml-1.5 h-3.5 w-3.5 text-[var(--sh-text-muted)]" />
              <button
                type="button"
                data-testid="welcome-lang-en"
                aria-pressed={lang === 'en'}
                onClick={() => onChangeLanguage('en')}
                className={`rounded-[2px] border px-2 py-0.5 font-medium transition ${
                  lang === 'en'
                    ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                    : 'border-transparent text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="welcome-lang-nl"
                aria-pressed={lang === 'nl'}
                onClick={() => onChangeLanguage('nl')}
                className={`rounded-[2px] border px-2 py-0.5 font-medium transition ${
                  lang === 'nl'
                    ? 'border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                    : 'border-transparent text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
                }`}
              >
                NL
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {themePills.map((th) => {
                const active = uiTheme === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeUiTheme(th.id)}
                    className={`rounded-[3px] border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-accent-text)]'
                        : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]'
                    }`}
                  >
                    {th.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Direct Task-Goal Buttons */}
          <div className="space-y-2.5">
            <div className="text-[10.5px] font-semibold tracking-wider text-[var(--sh-accent-text)] uppercase">
              {isNl ? 'Waarmee wil je starten?' : 'Where would you like to start?'}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {goals.map((g) => {
                const Icon = g.icon;
                return (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={`welcome-goal-${g.id}`}
                    onClick={() => handleGoal(g.id)}
                    className="group flex flex-col justify-between rounded-[5px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-3.5 text-left transition hover:border-[var(--sh-accent-text)] hover:bg-[var(--sh-bg-elevated)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="h-4 w-4 text-[var(--sh-accent-text)]" />
                        <ChevronRight className="h-3.5 w-3.5 text-[var(--sh-text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--sh-accent-text)]" />
                      </div>
                      <div className="mt-2.5 text-xs font-semibold text-[var(--sh-text-primary)]">
                        {g.title}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--sh-text-muted)]">
                        {g.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="welcome-goal-aha-example"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('shamata:load-aha-example'));
                  handleGoal('analysis');
                }}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--sh-accent-text)] transition hover:bg-[var(--sh-primary-bg-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t(lang, 'ahaExampleCta')}</span>
              </button>
              <button
                type="button"
                data-testid="welcome-goal-import-online"
                onClick={() => handleGoal('import_online')}
                className="inline-flex items-center gap-1.5 rounded-[3px] px-2 py-1 text-[11px] font-medium text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {isNl
                    ? 'Partijen importeren van Lichess / Chess.com'
                    : 'Import games from Lichess / Chess.com'}
                </span>
              </button>
            </div>
          </div>

          {/* Collapsible Player Profile Form (Collapsed by default) */}
          <form
            onSubmit={handleSubmit}
            className="overflow-hidden rounded-[5px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)]"
          >
            <button
              type="button"
              data-testid="welcome-profile-toggle"
              aria-expanded={profileExpanded}
              onClick={() => setProfileExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-[var(--sh-bg-elevated)]"
            >
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--sh-accent-text)]" />
                <div>
                  <div className="text-xs font-semibold text-[var(--sh-text-primary)]">
                    {isNl
                      ? 'Spelersprofiel & standaard partijgegevens (optioneel)'
                      : 'Player profile & PGN defaults (optional)'}
                  </div>
                  <div className="text-[10.5px] text-[var(--sh-text-muted)]">
                    {draft.playerName
                      ? `${draft.playerName}${draft.elo ? ` (${draft.elo})` : ''}`
                      : isNl
                        ? 'Vul je naam, Elo of club in voor automatische PGN-kopteksten.'
                        : 'Add your name, Elo, or club for automatic PGN headers.'}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[var(--sh-text-muted)] transition ${
                  profileExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {profileExpanded && (
              <div className="space-y-3 border-t border-[var(--sh-border-subtle)] px-4 py-3.5 text-xs">
                <label className="block space-y-1">
                  <span className="font-medium text-[var(--sh-text-secondary)]">
                    {isNl ? 'Naam speler (Achternaam, Voornaam)' : 'Player Name (Last, First)'}
                  </span>
                  <input
                    type="text"
                    value={draft.playerName}
                    onChange={(e) => setDraft({ ...draft, playerName: e.target.value })}
                    placeholder={isNl ? 'bijv. Jansen, Jan' : 'e.g. Smith, Alex'}
                    className="w-full rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-3 py-1.5 text-xs text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-[var(--sh-text-secondary)]">Elo Rating</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={draft.elo}
                      onChange={(e) =>
                        setDraft({ ...draft, elo: e.target.value.replace(/[^\d]/g, '').slice(0, 4) })
                      }
                      placeholder="1950"
                      className="w-full rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-3 py-1.5 font-mono text-xs text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-[var(--sh-text-secondary)]">
                      {isNl ? 'FIDE-titel' : 'FIDE Title'}
                    </span>
                    <select
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value as FideTitleId })}
                      className="w-full rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-3 py-1.5 text-xs text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                    >
                      {FIDE_TITLES.map((title) => (
                        <option key={title || 'none'} value={title}>
                          {title || (isNl ? 'Geen titel' : 'None')}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-[var(--sh-text-secondary)]">
                      {isNl ? 'Plaats / Site' : 'Site / City'}
                    </span>
                    <input
                      type="text"
                      value={draft.defaultSite}
                      onChange={(e) => setDraft({ ...draft, defaultSite: e.target.value })}
                      placeholder="Amsterdam, NL"
                      className="w-full rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-3 py-1.5 text-xs text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-[var(--sh-text-secondary)]">
                      {isNl ? 'Club / Bond' : 'Club / Federation'}
                    </span>
                    <input
                      type="text"
                      value={draft.club}
                      onChange={(e) => setDraft({ ...draft, club: e.target.value })}
                      placeholder={isNl ? 'bijv. KNSB' : 'e.g. Local Club'}
                      className="w-full rounded-[3px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] px-3 py-1.5 text-xs text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--sh-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={draft.autoApplyToPgn}
                    onChange={(e) => setDraft({ ...draft, autoApplyToPgn: e.target.checked })}
                  />
                  <span>
                    {isNl
                      ? 'Automatisch invullen bij nieuwe partijen, sparren en PGN-exports.'
                      : 'Automatically apply to new games, sparring, and PGN exports.'}
                  </span>
                </label>

                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" size="sm">
                    <span>{isNl ? 'Profiel opslaan & starten' : 'Save profile & start'}</span>
                  </Button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Footer: Offline Privacy & SHA-512 Trust Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-6 py-3 text-[11px] text-[var(--sh-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--sh-accent-text)]" />
            <span>
              {isNl
                ? '100% lokaal & privé · Open source · Geverifieerde updates'
                : '100% offline & private · Open source · Verified updates'}
            </span>
          </span>
          <Button variant="secondary" size="xs" onClick={onClose}>
            <span>{isNl ? 'Open werkbank' : 'Open workbench'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
