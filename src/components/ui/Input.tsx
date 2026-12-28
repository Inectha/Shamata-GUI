import React from 'react';

export type InputSize = 'xs' | 'sm' | 'md';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: InputSize;
  mono?: boolean;
}

const SIZE_CLASSES: Record<InputSize, string> = {
  xs: 'h-6 px-2 text-[11px]',
  sm: 'h-7 px-2.5 text-xs',
  md: 'h-8 px-3 text-xs',
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ size = 'sm', mono = false, className = '', ...rest }, ref) => (
    <input
      ref={ref}
      className={`rounded-[var(--sh-radius-input,3px)] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-input)] text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:border-[var(--sh-accent-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${SIZE_CLASSES[size]} ${mono ? 'font-mono tabular-nums' : ''} ${className}`.trim()}
      {...rest}
    />
  )
);

Input.displayName = 'Input';
