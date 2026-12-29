import { X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

export interface ModalShellProps {
  open?: boolean;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  heightClass?: string;
  ariaLabel: string;
  testId?: string;
  closeLabel?: string;
  disableClose?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export const ModalShell: React.FC<ModalShellProps> = ({
  open = true,
  title,
  subtitle,
  icon,
  headerRight,
  footer,
  maxWidthClass = 'max-w-3xl',
  heightClass = 'max-h-[90vh]',
  ariaLabel,
  testId,
  closeLabel = 'Close',
  disableClose = false,
  onClose,
  children,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = dialogRef.current;
    if (dialog) {
      const firstFocusable = dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        dialog.focus();
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!disableClose) onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose, disableClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableClose) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-testid={testId}
        tabIndex={-1}
        className={`flex w-full ${maxWidthClass} ${heightClass} flex-col overflow-hidden rounded-[var(--sh-radius-modal,5px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-surface)] text-[var(--sh-text-primary)] shadow-[0_24px_64px_rgba(0,0,0,0.68)] outline-none`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-wide text-[var(--sh-text-primary)]">
                {title}
              </div>
              {subtitle && (
                <div className="truncate text-[11px] text-[var(--sh-text-muted)]">
                  {subtitle}
                </div>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="rounded-[var(--sh-radius-btn,3px)] p-1.5 text-[var(--sh-text-muted)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>

        {footer && (
          <div className="shrink-0 border-t border-[var(--sh-border-subtle)] bg-[var(--sh-bg-panel)] px-5 py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
