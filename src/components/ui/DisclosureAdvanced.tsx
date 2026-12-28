import { ChevronDown, ChevronRight } from 'lucide-react';
import React, { useId, useState } from 'react';

export interface DisclosureAdvancedProps {
  label: React.ReactNode;
  badge?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  testId?: string;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

export const DisclosureAdvanced: React.FC<DisclosureAdvancedProps> = ({
  label,
  badge,
  open,
  defaultOpen = false,
  onOpenChange,
  testId,
  className = '',
  contentClassName = '',
  children,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const panelId = useId();
  const isControlled = typeof open === 'boolean';
  const isOpen = isControlled ? open : internalOpen;

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      data-testid={testId}
      className={`rounded-[var(--sh-radius-card,4px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] ${className}`.trim()}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggle}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--sh-text-secondary)] transition hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--sh-accent-text)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--sh-text-muted)]" />
          )}
          <span className="truncate">{label}</span>
        </span>
        {badge && <span className="shrink-0">{badge}</span>}
      </button>
      {isOpen && (
        <div
          id={panelId}
          className={`border-t border-[var(--sh-border-subtle)] px-2.5 py-2 ${contentClassName}`.trim()}
        >
          {children}
        </div>
      )}
    </div>
  );
};
