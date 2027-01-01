import React from 'react';
import {
  SHAMATA_SPARRING_FOCUS_OPTIONS,
  SHAMATA_STYLE_OPTIONS,
} from '../../core/shamataProfiles';
import { BipolarSlider } from '../ui/BipolarSlider';
import { DisclosureAdvanced } from '../ui/DisclosureAdvanced';
import { InfoPopover } from '../ui/InfoPopover';
import { Select } from '../ui/Select';

export interface SparringPersonaPreset {
  id: 'balanced' | 'attacker' | 'defender' | 'practical';
  labelEn: string;
  labelNl: string;
  style: (typeof SHAMATA_STYLE_OPTIONS)[number];
  focus: (typeof SHAMATA_SPARRING_FOCUS_OPTIONS)[number];
  contempt: number;
}

export const SPARRING_PERSONA_PRESETS: readonly SparringPersonaPreset[] = [
  { id: 'balanced', labelEn: 'Balanced', labelNl: 'Balans', style: 'Balanced', focus: 'Normal', contempt: 0 },
  { id: 'attacker', labelEn: 'Attacker', labelNl: 'Aanvaller', style: 'Attack', focus: 'TestTactics', contempt: 20 },
  { id: 'defender', labelEn: 'Defender', labelNl: 'Verdediger', style: 'Defense', focus: 'TestDefense', contempt: -10 },
  { id: 'practical', labelEn: 'Practical', labelNl: 'Praktisch', style: 'Practical', focus: 'Normal', contempt: 10 },
] as const;

const FOCUS_LABELS: Record<(typeof SHAMATA_SPARRING_FOCUS_OPTIONS)[number], { en: string; nl: string }> = {
  Normal: { en: 'Normal', nl: 'Normaal' },
  TestTactics: { en: 'Tactical', nl: 'Tactisch' },
  TestDefense: { en: 'Defense', nl: 'Verdediging' },
  TestEndgame: { en: 'Endgame', nl: 'Eindspel' },
};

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
    <div className="grid grid-cols-2 gap-1">
      {SPARRING_PERSONA_PRESETS.map((p) => {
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
            {isNl ? p.labelNl : p.labelEn}
          </button>
        );
      })}
    </div>
    <DisclosureAdvanced
      label={
        <span className="inline-flex items-center gap-1">
          <span>{isNl ? 'Geavanceerde afstemming (Pro)' : 'Advanced Opponent Tuning (Pro)'}</span>
          <InfoPopover label={isNl ? 'Geavanceerde afstemming' : 'Advanced Opponent Tuning'}>
            {isNl
              ? 'Stem DynamicContempt en trainingsfocus af om de stijl en praktische druk van je sparringpartner te sturen.'
              : 'Fine-tune DynamicContempt and training focus to shape your sparring opponent style and practical pressure.'}
          </InfoPopover>
        </span>
      }
      testId="sparring-advanced-tuning"
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10.5px] text-[var(--sh-text-secondary)]">
            <InfoPopover label="DynamicContempt">
              {isNl
                ? 'Negatief: speelt degelijk en remise-gericht. Positief: vermijdt vereenvoudigingen en zoekt praktische winstkansen.'
                : 'Negative: plays solid and drawish. Positive: avoids simplifications and presses for practical winning chances.'}
            </InfoPopover>
            <span className="text-[10px] text-[var(--sh-text-muted)]">
              {isNl ? 'Risico- & remiseneiging' : 'Draw / win bias'}
            </span>
          </div>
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
        </div>
        <label className="block space-y-1 text-[10.5px] text-[var(--sh-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span>{isNl ? 'Trainingsfocus' : 'SparringFocus'}</span>
            <InfoPopover label={isNl ? 'Trainingsfocus' : 'SparringFocus'}>
              {isNl
                ? 'Stuurt het soort stellingen dat de engine opzoekt (Tactisch, Verdedigend of Eindspel) zonder kunstmatige blunders.'
                : 'Biases the type of positions the engine aims for (Tactical, Defense, or Endgame) without artificial blunders.'}
            </InfoPopover>
          </span>
          <Select value={sparringFocus} onChange={(e) => onChangeFocus(e.target.value)}>
            {SHAMATA_SPARRING_FOCUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {isNl ? FOCUS_LABELS[opt].nl : FOCUS_LABELS[opt].en}
              </option>
            ))}
          </Select>
        </label>
      </div>
    </DisclosureAdvanced>
  </div>
);
