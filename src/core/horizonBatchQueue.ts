import type { RepertoireChapter } from '../types/chess';
import { importPgnToTree } from './gameTree';

export type HorizonQueueItemStatus = 'pending' | 'running' | 'done' | 'failed' | 'cancelled';

export interface HorizonQueueItem {
  id: string;
  fen: string;
  label: string;
  source: 'manual' | 'repertoire';
  status: HorizonQueueItemStatus;
  bestScoreCp?: number | null;
  topMoveUci?: string | null;
  error?: string;
}

export interface HorizonBatchQueueConfig {
  depthLimit: number;
  timeLimitMs: number;
}

export interface HorizonBatchQueueState {
  items: HorizonQueueItem[];
  config: HorizonBatchQueueConfig;
  running: boolean;
  paused: boolean;
  cancelled: boolean;
  completedCount: number;
  currentItemId: string | null;
}

export function createHorizonBatchQueue(
  items: HorizonQueueItem[],
  config: Partial<HorizonBatchQueueConfig> = {}
): HorizonBatchQueueState {
  return {
    items: items.map((i) => ({ ...i })),
    config: {
      depthLimit: Math.max(6, Math.min(30, config.depthLimit ?? 16)),
      timeLimitMs: Math.max(300, Math.min(30000, config.timeLimitMs ?? 3000)),
    },
    running: false,
    paused: false,
    cancelled: false,
    completedCount: items.filter((i) => i.status === 'done').length,
    currentItemId: null,
  };
}

export function extractRepertoireQueueItems(
  chapters: RepertoireChapter[],
  maxItems = 12
): HorizonQueueItem[] {
  const out: HorizonQueueItem[] = [];
  const seenFens = new Set<string>();

  for (const ch of chapters) {
    const parsedTree = ch.pgn ? importPgnToTree(ch.pgn) : null;
    const nodes = Object.values(parsedTree?.nodes ?? {});
    // Prefer leaf / critical decision positions ordered by ply
    const leaves = nodes
      .filter((n) => n && n.fen && (n.children.length === 0 || n.children.length >= 2) && n.ply >= 4)
      .sort((a, b) => b.children.length - a.children.length || a.ply - b.ply);

    for (const node of leaves) {
      if (out.length >= maxItems) return out;
      const fenKey = node.fen.split(/\s+/).slice(0, 4).join(' ');
      if (seenFens.has(fenKey)) continue;
      seenFens.add(fenKey);
      out.push({
        id: `rep_${ch.id}_${node.id}`,
        fen: node.fen,
        label: `${ch.title} · ply ${node.ply}${node.san ? ` (${node.san})` : ''}`,
        source: 'repertoire',
        status: 'pending',
      });
    }
  }
  return out;
}

export function parseManualFenQueueInput(rawText: string): HorizonQueueItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  return lines.map((line, idx) => {
    const [fenPart, labelPart] = line.split('|').map((s) => s.trim());
    return {
      id: `manual_${idx}_${Date.now()}`,
      fen: fenPart,
      label: labelPart || `Position ${idx + 1}`,
      source: 'manual',
      status: 'pending',
    };
  });
}

export interface BatchQueueControlSignal {
  isPaused: () => boolean;
  isCancelled: () => boolean;
}

/**
 * Strictly sequential worker-isolated Horizon Batch Queue runner.
 * Guarantees at most ONE position is evaluated at any instant.
 */
export async function runHorizonBatchQueueSequential(
  initial: HorizonBatchQueueState,
  evaluator: (
    item: HorizonQueueItem,
    config: HorizonBatchQueueConfig
  ) => Promise<{ bestScoreCp?: number | null; topMoveUci?: string | null }>,
  control: BatchQueueControlSignal,
  onProgress?: (state: HorizonBatchQueueState) => void
): Promise<HorizonBatchQueueState> {
  const items = initial.items.map((i) => ({ ...i }));
  let state: HorizonBatchQueueState = {
    ...initial,
    items,
    running: true,
    paused: false,
    cancelled: false,
  };
  onProgress?.(state);

  for (let i = 0; i < items.length; i++) {
    if (control.isCancelled()) {
      for (let j = i; j < items.length; j++) {
        if (items[j].status === 'pending' || items[j].status === 'running') {
          items[j].status = 'cancelled';
        }
      }
      state = {
        ...state,
        items: [...items],
        running: false,
        cancelled: true,
        currentItemId: null,
        completedCount: items.filter((x) => x.status === 'done').length,
      };
      onProgress?.(state);
      return state;
    }

    if (control.isPaused()) {
      state = {
        ...state,
        items: [...items],
        running: false,
        paused: true,
        currentItemId: null,
        completedCount: items.filter((x) => x.status === 'done').length,
      };
      onProgress?.(state);
      return state;
    }

    if (items[i].status !== 'pending') continue;

    items[i].status = 'running';
    state = { ...state, items: [...items], currentItemId: items[i].id };
    onProgress?.(state);

    try {
      const res = await evaluator(items[i], state.config);
      items[i].status = 'done';
      items[i].bestScoreCp = res.bestScoreCp ?? null;
      items[i].topMoveUci = res.topMoveUci ?? null;
    } catch (err) {
      items[i].status = 'failed';
      items[i].error = err instanceof Error ? err.message : String(err);
    }

    state = {
      ...state,
      items: [...items],
      completedCount: items.filter((x) => x.status === 'done').length,
      currentItemId: null,
    };
    onProgress?.(state);
  }

  state = {
    ...state,
    items: [...items],
    running: false,
    currentItemId: null,
    completedCount: items.filter((x) => x.status === 'done').length,
  };
  onProgress?.(state);
  return state;
}
