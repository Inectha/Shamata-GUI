import React from 'react';
import { BipolarSlider } from '../ui/BipolarSlider';
import { DisclosureAdvanced } from '../ui/DisclosureAdvanced';
import { Select } from '../ui/Select';

interface SparringPersonaSectionProps {
  isNl: boolean;
  stylePreset: string;
  sparringFocus: string;
  dynamicContempt: number;
  onSelectPersona: (style: string, focus: string, contempt: number) => void;
  onChangeContempt: (val: number) => void;
  onChangeFocus: (focus: string) => void;
}

export const SparringPersonaSection: React.FC<SparringPersonaSectionProps> = ({
  isNl,
  stylePreset,
  sparringFocus,
  dynamicContempt,
  onSelectPersona,
  onChangeContempt,
  onChangeFocus,
}) => (
  <div className="space-y-2 rounded-lg border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-surface)] p-2">
    <div className="text-[11px] font-semibold text-[var(--sh-text-secondary)]">
      {isNl ? 'Tegenstander Stijl' : 'Opponent Persona'}
    </div>
    <div className="grid grid-cols-4 gap-1">
      {(
        [
          { id: 'balanced', label: isNl ? 'Balans' : 'Balanced', style: 'Normal', focus: 'Normal', contempt: 0 },
          { id: 'attacker', label: isNl ? 'Aanvaller' : 'Attacker', style: 'Aggressive', focus: 'Tactical', contempt: 20 },
          { id: 'defender', label: isNl ? 'Verdediger' : 'Defender', style: 'Positional', focus: 'Endgame', contempt: -10 },
          { id: 'practical', label: isNl ? 'Praktisch' : 'Practical', style: 'Human', focus: 'Positional', contempt: 10 },
        ] as const
      ).map((p) => {
        const active = stylePreset === p.style && sparringFocus === p.focus;
        return (
          <button
            key={p.id}
            type="button"
            data-testid={`sparring-persona-${p.id}`}
            aria-pressed={active}
            onClick={() => onSelectPersona(p.style, p.focus, p.contempt)}
            className={`rounded border px-1 py-1 text-[10.5px] font-medium transition ${
              active
                ? 'border-[var(--sh-accent-text)] bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]'
                : 'border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] text-[var(--sh-text-muted)] hover:text-[var(--sh-text-primary)]'
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
    <DisclosureAdvanced
      label={isNl ? 'Geavanceerde afstemming (Pro)' : 'Advanced Opponent Tuning (Pro)'}
      testId="sparring-advanced-tuning"
    >
      <div className="space-y-2.5">
        <BipolarSlider
          label="DynamicContempt"
          value={dynamicContempt}
          min={-100}
          max={100}
          step={5}
          formatValueText={(v) =>
            v < 0
              ? `${v} (${isNl ? 'Solid / Remise' : 'Solid / Drawish'})`
              : v > 0
                ? `+${v} (${isNl ? 'Scherp / Winst' : 'Sharp / Play to win'})`
                : '0'
          }
          resetLabel="Reset 0"
          testId="sparring-dynamic-contempt-slider"
          onChange={onChangeContempt}
        />
        <label className="block space-y-1 text-[10.5px] text-[var(--sh-text-secondary)]">
          <span>{isNl ? 'Trainingsfocus' : 'SparringFocus'}</span>
          <Select value={sparringFocus} onChange={(e) => onChangeFocus(e.target.value)}>
            <option value="Normal">{isNl ? 'Normaal' : 'Normal'}</option>
            <option value="Tactical">{isNl ? 'Tactisch' : 'Tactical'}</option>
            <option value="Positional">{isNl ? 'Positioneel' : 'Positional'}</option>
            <option value="Endgame">{isNl ? 'Eindspel' : 'Endgame'}</option>
          </Select>
        </label>
      </div>
    </DisclosureAdvanced>
  </div>
);
