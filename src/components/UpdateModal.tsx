import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { t } from '../core/i18n';
import type { LanguageId } from '../types/chess';
import { Button } from './ui/Button';
import { ModalShell } from './ui/ModalShell';
import { SafeMarkdown } from './ui/SafeMarkdown';

export type UpdateInfo = Awaited<
  ReturnType<NonNullable<Window['shamata']>['updaterCheck']>
>;

interface UpdateModalProps {
  open: boolean;
  lang: LanguageId;
  initialInfo: UpdateInfo | null;
  onClose: () => void;
  onUpdateInfoChange: (info: UpdateInfo) => void;
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

const MAC_XATTR_COMMAND = 'xattr -cr /Applications/Shamata.app';

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  lang,
  initialInfo,
  onClose,
  onUpdateInfoChange,
}) => {
  const [info, setInfo] = useState<UpdateInfo | null>(initialInfo);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [notesTruncated, setNotesTruncated] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [progress, setProgress] = useState<{
    status: string;
    percent: number;
    message: string;
  } | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  const platformName =
    (typeof window !== 'undefined' && window.shamata?.platform) ||
    (typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)
      ? 'darwin'
      : typeof navigator !== 'undefined' && /linux/i.test(navigator.platform)
        ? 'linux'
        : 'win32');
  const isMac = platformName === 'darwin';
  const isLinux = platformName === 'linux';

  useEffect(() => {
    setInfo(initialInfo);
  }, [initialInfo]);

  useEffect(() => {
    if (!open || !window.shamata?.onUpdaterProgress) return;
    return window.shamata.onUpdaterProgress((prog) => {
      setProgress(prog);
      if (prog.status === 'error') {
        setInstalling(false);
        setInstallError(prog.message);
      }
    });
  }, [open]);

  const handleCheck = useCallback(async () => {
    if (!window.shamata?.updaterCheck) return;
    setChecking(true);
    setInstallError(null);
    try {
      const res = await window.shamata.updaterCheck();
      setInfo(res);
      onUpdateInfoChange(res);
    } finally {
      setChecking(false);
    }
  }, [onUpdateInfoChange]);

  useEffect(() => {
    if (open && !info && !checking) {
      void handleCheck();
    }
  }, [open, info, checking, handleCheck]);

  const openExternal = useCallback((url: string) => {
    if (window.shamata?.openExternalHttps) {
      void window.shamata.openExternalHttps(url);
    } else if (window.shamata?.updaterOpenReleasePage) {
      void window.shamata.updaterOpenReleasePage(url);
    }
  }, []);

  if (!open) return null;

  const handleInstall = async () => {
    if (!window.shamata?.updaterInstall || !info?.downloadUrl || !info?.assetName) return;
    setInstalling(true);
    setInstallError(null);
    setProgress({
      status: 'downloading',
      percent: 0,
      message: t(lang, 'updaterDownloading'),
    });
    const res = await window.shamata.updaterInstall({
      downloadUrl: info.downloadUrl,
      assetName: info.assetName,
    });
    if (!res.ok) {
      setInstalling(false);
      setInstallError(res.error || t(lang, 'updaterFailed'));
    }
  };

  const handleCancelDownload = async () => {
    try {
      await window.shamata?.updaterCancelDownload?.();
    } finally {
      setInstalling(false);
      setProgress(null);
    }
  };

  const handleCopyMacCmd = async () => {
    try {
      if (window.shamata?.copyText) {
        await window.shamata.copyText(MAC_XATTR_COMMAND);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(MAC_XATTR_COMMAND);
      }
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const canAutoInstall = Boolean(
    info?.updateAvailable &&
      info?.downloadUrl &&
      info?.assetName &&
      info?.isPackaged &&
      info?.platformSupported
  );

  const primaryDownloadUrl = info?.downloadUrl || info?.htmlUrl || '';

  return (
    <ModalShell
      open={open}
      title={t(lang, 'updaterTitle')}
      icon={<Sparkles className="h-4 w-4 text-[var(--sh-accent-text)]" />}
      ariaLabel={t(lang, 'updaterTitle')}
      testId="update-modal"
      maxWidthClass="max-w-xl"
      disableClose={installing}
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCheck()}
              disabled={checking || installing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{t(lang, 'updaterCheckAgain')}</span>
            </Button>
            {info?.htmlUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openExternal(info.htmlUrl)}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t(lang, 'updaterOpenReleasePage')}</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {installing && progress?.status === 'downloading' ? (
              <Button
                variant="danger"
                size="sm"
                data-testid="updater-cancel-btn"
                onClick={() => void handleCancelDownload()}
              >
                <X className="h-3.5 w-3.5" />
                <span>{t(lang, 'updaterCancelDownload')}</span>
              </Button>
            ) : canAutoInstall ? (
              <Button
                variant="primary"
                size="sm"
                data-testid="updater-install-btn"
                onClick={() => void handleInstall()}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t(lang, 'updaterInstallNow')}</span>
              </Button>
            ) : info?.updateAvailable && primaryDownloadUrl && (isLinux || isMac) ? (
              <Button
                variant="primary"
                size="sm"
                data-testid="updater-os-download-btn"
                onClick={() => openExternal(primaryDownloadUrl)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {isMac ? t(lang, 'updaterDownloadMac') : t(lang, 'updaterDownloadLinux')}
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="space-y-4 p-5 text-xs">
        {checking && !info ? (
          <div className="flex items-center gap-2.5 py-6 text-[var(--sh-text-secondary)]">
            <RefreshCw className="h-4 w-4 animate-spin text-[var(--sh-accent-text)]" />
            <span>{t(lang, 'updaterChecking')}</span>
          </div>
        ) : info ? (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-3">
                <div className="text-[10px] font-semibold tracking-wide text-[var(--sh-text-muted)] uppercase">
                  {t(lang, 'updaterCurrentVersion')}
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[var(--sh-text-primary)] tabular-nums">
                  v{info.currentVersion}
                </div>
              </div>
              <div className="rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-3">
                <div className="text-[10px] font-semibold tracking-wide text-[var(--sh-text-muted)] uppercase">
                  {t(lang, 'updaterLatestVersion')}
                </div>
                <div className="mt-1 flex items-center gap-2 font-mono text-base font-bold text-[var(--sh-accent-text)] tabular-nums">
                  <span>v{info.latestVersion}</span>
                  {info.updateAvailable ? (
                    <span className="rounded-[2px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] px-1.5 py-0.5 font-sans text-[9px] font-semibold text-[var(--sh-accent-text)] uppercase">
                      {t(lang, 'updaterNewBadge')}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {info.error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] p-3 text-[var(--sh-status-danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">{t(lang, 'updaterServerError')}</div>
                  <div className="mt-0.5 text-[11px] opacity-90">{info.error}</div>
                </div>
              </div>
            ) : info.updateAvailable ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sh-text-secondary)]">
                  <span className="truncate font-semibold text-[var(--sh-text-primary)]">
                    {info.releaseName}
                  </span>
                  {info.assetSize ? (
                    <span className="shrink-0 font-mono text-[var(--sh-text-muted)] tabular-nums">
                      {formatBytes(info.assetSize)}
                    </span>
                  ) : null}
                </div>

                {info.releaseNotes ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold tracking-wide text-[var(--sh-text-muted)] uppercase">
                      <span>{t(lang, 'updaterReleaseNotesLabel')}</span>
                      {notesTruncated && info.htmlUrl && (
                        <button
                          type="button"
                          onClick={() => openExternal(info.htmlUrl)}
                          className="inline-flex items-center gap-1 font-normal normal-case text-[var(--sh-accent-text)] underline underline-offset-2"
                        >
                          <span>{t(lang, 'updaterViewFullNotes')}</span>
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div
                      tabIndex={0}
                      role="region"
                      aria-label={t(lang, 'updaterReleaseNotesLabel')}
                      data-testid="update-release-notes-region"
                      className="max-h-[min(16rem,42vh)] overflow-y-auto rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] p-3.5 focus-visible:outline-2"
                    >
                      <SafeMarkdown
                        markdown={info.releaseNotes}
                        opensInBrowserLabel={t(lang, 'updaterOpensInBrowser')}
                        onOpenExternal={openExternal}
                        onTruncatedDetected={setNotesTruncated}
                      />
                    </div>
                  </div>
                ) : null}

                {isMac && (
                  <div className="space-y-1.5 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-3 text-[11px] text-[var(--sh-text-secondary)]">
                    <p>{t(lang, 'updaterMacCommunityHint')}</p>
                    <div className="flex items-center justify-between gap-2 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--sh-text-primary)]">
                      <code className="min-w-0 truncate">{MAC_XATTR_COMMAND}</code>
                      <Button variant="ghost" size="xs" onClick={() => void handleCopyMacCmd()}>
                        {copiedCmd ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedCmd ? t(lang, 'updaterCopiedCommand') : t(lang, 'updaterCopyCommand')}</span>
                      </Button>
                    </div>
                  </div>
                )}

                {isLinux && (
                  <div className="rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-2.5 text-[11px] text-[var(--sh-text-secondary)]">
                    {t(lang, 'updaterLinuxHint')}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] p-3 text-[var(--sh-text-primary)]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sh-accent-text)]" />
                <span>{t(lang, 'updaterUpToDate')}</span>
              </div>
            )}

            {info.updateAvailable && !info.isPackaged && (
              <div className="rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-2.5 text-[11px] text-[var(--sh-text-secondary)]">
                {t(lang, 'updaterDevNotice')}
              </div>
            )}

            {progress && (
              <div
                aria-live="polite"
                className="space-y-1.5 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] p-3"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--sh-accent-text)]">{progress.message}</span>
                  <span className="font-mono text-[var(--sh-text-muted)] tabular-nums">
                    {progress.percent}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1.5 w-full overflow-hidden rounded-[1px] bg-[var(--sh-bg-elevated)]"
                >
                  <div
                    className="h-full rounded-[1px] bg-[var(--sh-accent-text)] transition-all duration-200"
                    style={{ width: `${Math.max(4, progress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            {installError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-status-danger-border)] bg-[var(--sh-status-danger-bg)] p-2.5 text-[11px] text-[var(--sh-status-danger)]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{installError}</span>
              </div>
            )}
          </>
        ) : null}
      </div>
    </ModalShell>
  );
};
