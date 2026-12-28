import React from 'react';

export type SelectSize = 'xs' | 'sm' | 'md';

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: SelectSize;
  mono?: boolean;
}

const SIZE_CLASSES: Record<SelectSize, string> = {
  xs: 'h-6 px-1.5 text-[11px]',
  sm: 'h-7 px-2 text-xs',
  md: 'h-8 px-2.5 text-xs',
};

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ size = 'sm', mono = false, className = '', children, ...rest }, ref) => (
    <select
      ref={ref}
      className={`rounded-[var(--sh-radius-input,3px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] text-[var(--sh-text-primary)] focus:border-[var(--sh-accent-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${SIZE_CLASSES[size]} ${mono ? 'font-mono tabular-nums' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </select>
  )
);

Select.displayName = 'Select';
