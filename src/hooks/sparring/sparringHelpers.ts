import type { EngineConfig, EnginePaceId } from '../../types/chess';

export function formatPgnClockTag(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `[%clk ${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}]`;
}

export function computeEngineMovetimeMs(
  pace: EnginePaceId,
  engineRemainingMs: number | null
): number {
  switch (pace) {
    case 'fast':
      return 700;
    case 'normal':
      return 1500;
    case 'deep':
      return 3400;
    case 'clock':
      if (engineRemainingMs === null) return 1500;
      if (engineRemainingMs >= 1_200_000) {
        return Math.max(1200, Math.min(15000, Math.round(engineRemainingMs * 0.012)));
      }
      if (engineRemainingMs >= 300_000) {
        return Math.max(800, Math.min(8000, Math.round(engineRemainingMs * 0.02)));
      }
      return Math.max(400, Math.min(4500, Math.round(engineRemainingMs * 0.035)));
  }
}

export function engineSupportsNativeHumanPacing(
  cfg: EngineConfig | null | undefined
): boolean {
  if (!cfg) return false;
  if (cfg.name.toLowerCase().includes('shamata') || cfg.id === 'builtin-shamata') {
    return true;
  }
  return Boolean(
    cfg.probedOptions?.some((o) => o.name.toLowerCase() === 'humanpacing')
  );
}
