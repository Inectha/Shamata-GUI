import { STORAGE_KEYS } from './storageKeys';

export type ExperienceModeId = 'standard' | 'pro';

const EXPERIENCE_MODE_EVENT = 'shamata:experience-mode';
export const STOP_PRO_TASKS_EVENT = 'shamata:stop-pro-tasks';

export function loadExperienceMode(): ExperienceModeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.EXPERIENCE_MODE);
    if (saved === 'standard' || saved === 'pro') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'pro';
}

export function saveExperienceMode(mode: ExperienceModeId): void {
  try {
    localStorage.setItem(STORAGE_KEYS.EXPERIENCE_MODE, mode);
  } catch {
    // ignore storage access issues
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ExperienceModeId>(EXPERIENCE_MODE_EVENT, { detail: mode }));
    if (mode === 'standard') {
      window.dispatchEvent(new CustomEvent(STOP_PRO_TASKS_EVENT));
    }
  }
}

export function subscribeExperienceMode(cb: (mode: ExperienceModeId) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const ce = e as CustomEvent<ExperienceModeId>;
    if (ce.detail === 'standard' || ce.detail === 'pro') {
      cb(ce.detail);
    } else {
      cb(loadExperienceMode());
    }
  };
  window.addEventListener(EXPERIENCE_MODE_EVENT, handler);
  return () => window.removeEventListener(EXPERIENCE_MODE_EVENT, handler);
}

export const PRO_ONLY_PANEL_IDS: ReadonlySet<string> = new Set([
  'horizon',
  'engineMatch',
  'lichessBot',
  'eboard',
]);
