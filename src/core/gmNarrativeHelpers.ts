/**
 * Focused, deterministic GM narrative helpers supporting both commentary pipelines
 * (Live Studio `ShamataStudioPanel`/`ShamataStoryPanel` and Broadcast/PDF Secondant)
 * without inflating `shamataStory.ts` or `motifTagger.ts`.
 */

export interface SplitIntentSummary {
  diverges: boolean;
  badge: string;
  tag: string;
  kind: 'aligned' | 'narrow_escape' | 'sharp_gamble' | 'cleaner_practical';
}

/**
 * Formats concise Zeitnot / clock pressure context when a player is low on time.
 */
export function formatClockPressureClause(
  remainingSec: number | null | undefined,
  isNl: boolean
): string | null {
  if (typeof remainingSec !== 'number' || !Number.isFinite(remainingSec) || remainingSec <= 0) {
    return null;
  }
  if (remainingSec < 30) {
    return isNl
      ? `In acute tijdnood (${Math.ceil(remainingSec)}s over)`
      : `In acute time trouble (${Math.ceil(remainingSec)}s left)`;
  }
  if (remainingSec < 60) {
    return isNl
      ? `Onder zware tijdsdruk (${Math.ceil(remainingSec)}s over)`
      : `Under heavy clock pressure (${Math.ceil(remainingSec)}s left)`;
  }
  if (remainingSec < 180) {
    const mins = Math.floor(remainingSec / 60);
    const secs = Math.floor(remainingSec % 60);
    return isNl
      ? `Met weinig tijd over (${mins}:${secs < 10 ? '0' : ''}${secs})`
      : `Low on clock (${mins}:${secs < 10 ? '0' : ''}${secs})`;
  }
  return null;
}

/**
 * Detects a sustained 3+ ply high-tension buildup before a turning point.
 */
export function summarizeTensionArc(
  sharpnessHistory: readonly number[],
  isNl: boolean
): string | null {
  if (!Array.isArray(sharpnessHistory) || sharpnessHistory.length < 3) return null;
  let streak = 0;
  for (let i = sharpnessHistory.length - 1; i >= 0; i--) {
    const val = sharpnessHistory[i];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 60) {
      streak += 1;
    } else {
      break;
    }
  }
  if (streak < 3) return null;
  return isNl
    ? `De spanning bouwt zich al ${streak} zetten op.`
    : `Tension has been building for ${streak} consecutive plies.`;
}

/**
 * Deterministic opener picker so long annotated games read like magazine prose
 * instead of repeating the same sentence stem (zero Math.random for Stress-Lab parity).
 */
export function pickDeterministicOpener(
  key: string,
  variants: readonly string[],
  seed: number
): string {
  if (variants.length === 0) return '';
  let hash = Math.abs(Math.floor(seed));
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return variants[hash % variants.length];
}

/**
 * Builds the 1-line "Split-Intent" micro-duel summary contrasting the objective
 * engine move (solid marker) against the practical human move (dashed marker).
 */
export function buildSplitIntentSummary(params: {
  engineSan: string;
  humanSan: string;
  engineRisk: number;
  humanRisk: number;
  gapCp: number | null;
  isNl: boolean;
}): SplitIntentSummary {
  const { engineSan, humanSan, engineRisk, humanRisk, gapCp, isNl } = params;
  const diverges = Boolean(engineSan && humanSan && engineSan !== humanSan);

  if (!diverges) {
    if (gapCp !== null && gapCp >= 140) {
      return {
        diverges: false,
        kind: 'narrow_escape',
        badge: isNl ? 'Enige zet' : 'Only move',
        tag: isNl
          ? 'Smalle ontsnapping — weinig speelruimte'
          : 'Narrow escape — little margin for error',
      };
    }
    return {
      diverges: false,
      kind: 'aligned',
      badge: isNl ? 'Eensgezind' : 'Aligned',
      tag: isNl
        ? 'Beste zet is ook praktisch het schoonst'
        : 'Best objective move is also cleanest practically',
    };
  }

  if (humanRisk > engineRisk + 10) {
    return {
      diverges: true,
      kind: 'sharp_gamble',
      badge: isNl ? 'Scherp offer' : 'Sharp gamble',
      tag: isNl
        ? `${humanSan} zoekt praktische druk`
        : `${humanSan} seeks practical pressure`,
    };
  }

  return {
    diverges: true,
    kind: 'cleaner_practical',
    badge: isNl ? 'Praktischer' : 'Cleaner practical',
    tag: isNl
      ? `${humanSan} speelt rustiger dan ${engineSan}`
      : `${humanSan} avoids complications vs ${engineSan}`,
  };
}
