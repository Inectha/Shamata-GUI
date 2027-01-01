import { Info, X } from 'lucide-react';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface InfoPopoverProps {
  label: string;
  children: React.ReactNode;
  className?: string;
  /** Hover-intent delay in ms before opening (default 380ms). */
  hoverIntentMs?: number;
  /** Hide delay in ms after mouse leave (default 120ms). */
  hideDelayMs?: number;
  /** Disable hover open and only respond to click/focus. */
  disableHover?: boolean;
}

export const InfoPopover: React.FC<InfoPopoverProps> = ({
  label,
  children,
  className = '',
  hoverIntentMs = 380,
  hideDelayMs = 120,
  disableHover = false,
}) => {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const recomputePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const gap = 6;
    const popW =
      popoverRef.current?.offsetWidth || Math.min(256, Math.max(120, window.innerWidth - margin * 2));
    const popH = popoverRef.current?.offsetHeight || 110;

    const centeredLeft = rect.left + rect.width / 2 - popW / 2;
    const left = Math.max(
      margin,
      Math.min(Math.max(margin, window.innerWidth - popW - margin), centeredLeft)
    );

    let top = rect.bottom + gap;
    if (top + popH > window.innerHeight - margin && rect.top - popH - gap >= margin) {
      top = rect.top - popH - gap;
    }
    top = Math.max(
      margin,
      Math.min(Math.max(margin, window.innerHeight - popH - margin), top)
    );

    setCoords({ top: Math.round(top), left: Math.round(left) });
  }, []);

  useEffect(() => () => clearTimers(), []);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    recomputePosition();
    const raf = window.requestAnimationFrame(recomputePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, recomputePosition]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setPinned(false);
        setOpen(false);
      }
    };
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      clearTimers();
      setPinned(false);
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', recomputePosition);
    window.addEventListener('scroll', recomputePosition, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', recomputePosition);
      window.removeEventListener('scroll', recomputePosition, true);
    };
  }, [open, recomputePosition]);

  const handleMouseEnter = () => {
    if (disableHover) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (open) return;
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setOpen(true);
    }, hoverIntentMs);
  };

  const handleMouseLeave = () => {
    if (disableHover || pinned) return;
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);
    }, hideDelayMs);
  };

  const popoverNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role={pinned ? 'dialog' : 'tooltip'}
            aria-label={label}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{
              position: 'fixed',
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              visibility: coords ? 'visible' : 'hidden',
            }}
            className="fixed z-[9999] w-64 max-w-[min(16rem,calc(100vw-1rem))] rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] p-3 text-[11px] leading-relaxed text-[var(--sh-text-secondary)] shadow-xl"
          >
            <div className="mb-1 flex items-center justify-between gap-2 font-semibold text-[var(--sh-text-primary)]">
              <span>{label}</span>
              {pinned && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearTimers();
                    setPinned(false);
                    setOpen(false);
                  }}
                  aria-label="Close"
                  className="rounded p-0.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            {children}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={rootRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative inline-flex ${className}`.trim()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          clearTimers();
          if (open && pinned) {
            setPinned(false);
            setOpen(false);
          } else {
            setPinned(true);
            setOpen(true);
          }
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-[var(--sh-radius-btn,3px)] text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--sh-accent-text)]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {popoverNode}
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
  dismissLabel = 'Got it',
  onDismiss,
  action,
}) => (
  <div className="flex items-start gap-2.5 rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-elevated)] p-2.5 text-[11px]">
    {icon && (
      <div className="mt-0.5 shrink-0 text-[var(--sh-accent-text)]">{icon}</div>
    )}
    <div className="min-w-0 flex-1 space-y-1">
      <div className="font-semibold text-[var(--sh-text-primary)]">{title}</div>
      <p className="leading-snug text-[var(--sh-text-secondary)]">{description}</p>
      {(action || onDismiss) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--sh-text-secondary)] hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]"
            >
              {dismissLabel}
            </button>
          )}
        </div>
      )}
    </div>
  </div>
);
