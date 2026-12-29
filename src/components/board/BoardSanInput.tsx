import { Keyboard } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { playSanOnFen } from '../../core/chessRules';
import { t } from '../../core/i18n';
import type { LanguageId, PieceRole } from '../../types/chess';

interface BoardSanInputProps {
  lang: LanguageId;
  fen: string;
  disabled?: boolean;
  onPlayMove: (from: string, to: string, promotion?: PieceRole) => void;
}

function normalizeSanForParse(raw: string): string {
  return raw
    .trim()
    .replace(/^0-0-0([+#!?]*)$/, 'O-O-O$1')
    .replace(/^0-0([+#!?]*)$/, 'O-O$1');
}

function extractPromotionRole(san: string): PieceRole | undefined {
  const match = san.match(/=([QRBN])/i);
  if (!match) return undefined;
  const map: Record<string, PieceRole> = {
    Q: 'queen',
    R: 'rook',
    B: 'bishop',
    N: 'knight',
  };
  return map[match[1].toUpperCase()];
}

export const BoardSanInput: React.FC<BoardSanInputProps> = ({
  lang,
  fen,
  disabled = false,
  onPlayMove,
}) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (disabled) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeSanForParse(value);
    if (!cleaned) return;
    const played = playSanOnFen(fen, cleaned);
    if (!played) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setValue('');
    onPlayMove(played.from, played.to, extractPromotionRole(cleaned));
  };

  if (!open) {
    return (
      <button
        type="button"
        data-testid="chessboard-san-toggle"
        aria-label={t(lang, 'sanInputLabel')}
        title={t(lang, 'sanInputLabel')}
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="btn-ghost inline-flex shrink-0 items-center justify-center rounded-[3px] p-1 text-[var(--sh-text-muted)] transition hover:text-[var(--sh-text-primary)]"
      >
        <Keyboard className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="inline-flex shrink-0 items-center gap-1">
      <input
        ref={inputRef}
        type="text"
        data-testid="chessboard-san-input"
        aria-label={t(lang, 'sanInputLabel')}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={t(lang, 'sanInputPlaceholder')}
        onChange={(e) => {
          setValue(e.target.value);
          if (invalid) setInvalid(false);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            setInvalid(false);
            setValue('');
            setOpen(false);
          }
        }}
        onBlur={() => {
          if (!value.trim()) {
            setInvalid(false);
            setOpen(false);
          }
        }}
        className={`h-6 w-[142px] rounded-[2px] border bg-[var(--sh-bg-subtle)] px-1.5 font-mono text-[11px] text-[var(--sh-text-primary)] placeholder:text-[var(--sh-text-muted)] focus:outline-none ${
          invalid
            ? 'border-[var(--sh-status-danger-text,var(--sh-accent-text))]'
            : 'border-[var(--sh-border-strong)] focus:border-[var(--sh-accent-text)]'
        }`}
      />
      {invalid && (
        <span
          role="alert"
          className="text-[10px] font-medium text-[var(--sh-status-danger-text,var(--sh-accent-text))]"
        >
          {t(lang, 'sanInputInvalid')}
        </span>
      )}
    </form>
  );
};
