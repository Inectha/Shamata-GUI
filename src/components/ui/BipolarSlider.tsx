import { RotateCcw } from 'lucide-react';
import React from 'react';

export interface BipolarSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  resetLabel?: string;
  formatValueText?: (val: number) => string;
  testId?: string;
  onChange: (next: number) => void;
}

export const BipolarSlider: React.FC<BipolarSliderProps> = ({
  label,
  value,
  min = -100,
  max = 100,
  step = 5,
  disabled = false,
  resetLabel = 'Reset to 0',
  formatValueText,
  testId,
  onChange,
}) => {
  const clamped = Math.max(min, Math.min(max, value));
  const span = Math.max(1, max - min);
  const zeroPct = ((0 - min) / span) * 100;
  const valPct = ((clamped - min) / span) * 100;
  const leftPct = Math.min(zeroPct, valPct);
  const fillWidthPct = Math.abs(valPct - zeroPct);
  const formattedVal = clamped > 0 ? `+${clamped}` : String(clamped);
  const valueText = formatValueText ? formatValueText(clamped) : formattedVal;

  return (
    <div data-testid={testId} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[var(--sh-text-secondary)]">{label}</span>
        <div className="flex items-center gap-1.5">
          {clamped !== 0 && !disabled && (
            <button
              type="button"
              aria-label={resetLabel}
              title={resetLabel}
              onClick={() => onChange(0)}
              className="inline-flex items-center gap-0.5 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1 py-0.5 text-[9.5px] text-[var(--sh-text-muted)] transition hover:border-[var(--sh-border-strong)] hover:text-[var(--sh-text-primary)]"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>0</span>
            </button>
          )}
          <span className="min-w-[38px] text-right font-mono text-[11px] font-semibold tabular-nums text-[var(--sh-accent-text)]">
            {formattedVal}
          </span>
        </div>
      </div>

      <div className="relative flex h-5 items-center">
        {/* Background track */}
        <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-[2px] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-input)]" />
        {/* Dual-direction fill from 0 notch */}
        {fillWidthPct > 0 && (
          <div
            className="pointer-events-none absolute h-1.5 rounded-[1px]"
            style={{
              left: `${leftPct}%`,
              width: `${fillWidthPct}%`,
              backgroundColor:
                clamped > 0 ? 'var(--sh-accent-text)' : 'var(--sh-status-info)',
              opacity: 0.65,
            }}
          />
        )}
        {/* Center 0 notch */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-3.5 w-[2px] -translate-x-1/2 rounded-full bg-[var(--sh-border-strong)]"
          style={{ left: `${zeroPct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={clamped}
          disabled={disabled}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamped}
          aria-valuetext={valueText}
          onChange={(e) => onChange(Number(e.target.value))}
          className="relative z-10 w-full cursor-pointer bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
          style={{ background: 'transparent', border: 'none' }}
        />
      </div>

      <div className="flex justify-between font-mono text-[9.5px] tabular-nums text-[var(--sh-text-muted)]">
        <span>{min}</span>
        <span>0</span>
        <span>+{max}</span>
      </div>
    </div>
  );
};
