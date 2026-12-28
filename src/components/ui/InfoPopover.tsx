import { Info, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

export interface InfoPopoverProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

export const InfoPopover: React.FC<InfoPopoverProps> = ({
  label,
  children,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onOutside);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`.trim()}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-[var(--sh-radius-btn,3px)] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute top-6 right-0 z-50 w-64 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-3 text-[11px] leading-relaxed text-[var(--sh-text-secondary)] shadow-xl"
        >
          <div className="mb-1 flex items-center justify-between gap-2 font-semibold text-[var(--sh-text-primary)]">
            <span>{label}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="rounded p-0.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          {children}
        </div>
      )}
    </div>
  );
};

export interface FeatureIntroCardProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  dismissLabel?: string;
  onDismiss?: () => void;
  action?: React.ReactNode;
}

export const FeatureIntroCard: React.FC<FeatureIntroCardProps> = ({
  title,
  description,
  icon,
  dismissLabel = 'Dismiss',
  onDismiss,
  action,
}) => (
  <div className="flex items-start justify-between gap-3 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] p-3 text-xs">
    <div className="flex min-w-0 items-start gap-2.5">
      {icon && <div className="mt-0.5 shrink-0 text-[var(--sh-accent-text)]">{icon}</div>}
      <div className="min-w-0 space-y-1">
        <div className="font-semibold text-[var(--sh-text-primary)]">{title}</div>
        <p className="text-[11px] leading-relaxed text-[var(--sh-text-secondary)]">
          {description}
        </p>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="shrink-0 rounded p-0.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-panel)] hover:text-[var(--sh-text-primary)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);
