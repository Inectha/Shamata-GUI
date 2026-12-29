import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import {
  isChess960Fen,
  parseShamataCapabilities,
  parseUciInfoLine,
  resolveValidSyzygyPath,
  SHAMATA_CAPABILITIES_PREFIX,
  type BatchEvalRequestItem,
  type BatchEvalResultItem,
} from './uciParsers';

export interface BatchProgressPayload {
  completed: number;
  total: number;
  stage?: 'pass1' | 'pass2';
}

export interface BatchReviewOptions {
  movetimeMs: number;
  syzygyPath?: string;
  twoPass?: boolean;
  selectiveMultiPv?: boolean;
  maxPass2Nodes?: number;
}

function evalToScoreCp(item: BatchEvalResultItem): number {
  if (typeof item.scoreMate === 'number' && item.scoreMate !== 0) {
    return item.scoreMate > 0 ? 1200 : -1200;
  }
  if (typeof item.scoreCp === 'number' && Number.isFinite(item.scoreCp)) {
    return Math.max(-1200, Math.min(1200, item.scoreCp));
  }
  return 0;
}

/**
 * Selects critical indices for Pass 2 deeper verification (and optional selective MultiPV=2).
 * Includes positions before/after big eval swings (|Δcp| >= 120), mate transitions, and
 * sharp non-opening candidate moves with strong potential.
 */
export function identifyCriticalPass2Indices(
  results: BatchEvalResultItem[],
  maxNodes = 8
): number[] {
  if (results.length <= 2 || maxNodes <= 0) return [];
  const scored: Array<{ idx: number; priority: number }> = [];
  const seen = new Set<number>();

  const pushCandidate = (idx: number, priority: number) => {
    if (idx < 0 || idx >= results.length || priority <= 0) return;
    if (seen.has(idx)) {
      const existing = scored.find((s) => s.idx === idx);
      if (existing && priority > existing.priority) existing.priority = priority;
      return;
    }
    seen.add(idx);
    scored.push({ idx, priority });
  };

  for (let i = 1; i < results.length; i++) {
    const prev = results[i - 1];
    const curr = results[i];
    const prevCp = evalToScoreCp(prev);
    const currCp = evalToScoreCp(curr);
    const delta = Math.abs(currCp - prevCp);
    const mateFlip =
      (prev.scoreMate !== null && curr.scoreMate === null) ||
      (prev.scoreMate === null && curr.scoreMate !== null) ||
      (prev.scoreMate !== null &&
        curr.scoreMate !== null &&
        Math.sign(prev.scoreMate) !== Math.sign(curr.scoreMate));

    if (mateFlip) {
      pushCandidate(i - 1, 1000 + delta);
      pushCandidate(i, 950 + delta);
    } else if (delta >= 120) {
      pushCandidate(i - 1, delta);
      pushCandidate(i, Math.max(1, delta - 10));
    } else if (i >= 6 && delta <= 20 && Math.abs(currCp) <= 450) {
      // Potential quiet unique/brilliant move candidate (before-move position)
      pushCandidate(i - 1, 45);
    }
  }

  scored.sort((a, b) => b.priority - a.priority || a.idx - b.idx);
  return scored.slice(0, maxNodes).map((s) => s.idx).sort((a, b) => a - b);
}

interface PassJob {
  resultIndex: number;
  item: BatchEvalRequestItem;
  stage: 'pass1' | 'pass2';
  movetimeMs: number;
  multiPv: number;
}

export class BatchGameReviewRunner {
  private cancelled = false;
  private activeProc: ChildProcessWithoutNullStreams | null = null;
  private activeRl: readline.Interface | null = null;
  private activeResolve: ((results: BatchEvalResultItem[]) => void) | null = null;

  constructor(
    private readonly resolveBundledNnue: (enginePath: string) => string | null,
    private readonly spawnFn: typeof spawn = spawn
  ) {}

  public isRunning(): boolean {
    return this.activeProc !== null;
  }

  public cancel(): void {
    this.cancelled = true;
    if (this.activeRl) {
      try {
        this.activeRl.close();
      } catch {
        // ignore
      }
      this.activeRl = null;
    }
    const proc = this.activeProc;
    this.activeProc = null;
    if (proc) {
      try {
        proc.stdin.write('stop\n');
        proc.stdin.write('setoption name MultiPV value 1\n');
        proc.stdin.write('quit\n');
      } catch {
        // ignore
      }
      if (proc.exitCode === null) {
        try {
          proc.kill();
        } catch {
          // ignore
        }
      }
    }
    const res = this.activeResolve;
    this.activeResolve = null;
    if (res) res([]);
  }

  public async run(
    enginePath: string,
    items: BatchEvalRequestItem[],
    options: BatchReviewOptions,
    onProgress: (completed: number, total: number, stage: 'pass1' | 'pass2') => void
  ): Promise<BatchEvalResultItem[]> {
    this.cancel();
    this.cancelled = false;

    if (!fs.existsSync(enginePath) || items.length === 0) {
      return [];
    }

    const baseMovetimeMs = Math.max(80, Math.round(options.movetimeMs));
    const twoPass = Boolean(options.twoPass && items.length > 3);
    const selectiveMultiPv = Boolean(options.selectiveMultiPv && twoPass);
    const maxPass2Nodes = Math.max(1, Math.min(10, options.maxPass2Nodes ?? 8));

    return new Promise((resolve, reject) => {
      const proc = this.spawnFn(enginePath, [], {
        cwd: path.dirname(enginePath),
        windowsHide: true,
      });
      proc.stdin.on('error', () => {
        // Ignore async EPIPE when engine exits or is cancelled mid-write
      });
      this.activeProc = proc;
      this.activeResolve = resolve;

      const uciOptions = new Map<string, string>();
      let evalFileDefaultIsEmbedded = false;
      let multiPvActive = 1;
      let pass1Done = false;

      const results: BatchEvalResultItem[] = new Array(items.length);
      const queue: PassJob[] = items.map((item, idx) => ({
        resultIndex: idx,
        item,
        stage: 'pass1',
        movetimeMs: baseMovetimeMs,
        multiPv: 1,
      }));
      let queuePos = 0;
      let totalPlanned = queue.length;
      let currentJob: PassJob | null = null;
      let currentTurn: 'w' | 'b' = 'w';
      let currentCp: number | null = null;
      let currentMate: number | null = null;
      let currentWdl: [number, number, number] | undefined;
      let currentPvUci: string[] = [];
      let secondCp: number | null = null;
      let secondMate: number | null = null;
      let secondMoveUci: string | null = null;
      let lastReportedCompleted = 0;
      let settled = false;

      const finish = (out: BatchEvalResultItem[], err?: unknown) => {
        if (settled) return;
        settled = true;
        if (this.activeResolve === resolve) this.activeResolve = null;
        if (this.activeRl) {
          try {
            this.activeRl.close();
          } catch {
            // ignore
          }
          this.activeRl = null;
        }
        if (this.activeProc === proc) this.activeProc = null;
        try {
          if (multiPvActive !== 1 && uciOptions.has('multipv')) {
            proc.stdin.write(`setoption name ${uciOptions.get('multipv')} value 1\n`);
          }
          proc.stdin.write('quit\n');
        } catch {
          // ignore
        }
        setTimeout(() => {
          try {
            proc.kill();
          } catch {
            // ignore
          }
        }, 150);
        if (err !== undefined) reject(err);
        else resolve(out);
      };

      const startNextJob = () => {
        if (this.cancelled) {
          finish([]);
          return;
        }
        if (queuePos >= queue.length) {
          if (!pass1Done && twoPass) {
            pass1Done = true;
            const pass2Indices = identifyCriticalPass2Indices(results, maxPass2Nodes);
            if (pass2Indices.length > 0) {
              const pass2Ms = Math.min(2500, Math.round(baseMovetimeMs * 2));
              for (const idx of pass2Indices) {
                queue.push({
                  resultIndex: idx,
                  item: items[idx],
                  stage: 'pass2',
                  movetimeMs: pass2Ms,
                  multiPv: selectiveMultiPv ? 2 : 1,
                });
              }
              totalPlanned = queue.length;
              onProgress(lastReportedCompleted, totalPlanned, 'pass2');
            }
          }
          if (queuePos >= queue.length) {
            finish(results);
            return;
          }
        }

        const job = queue[queuePos];
        currentJob = job;
        currentTurn = job.item.fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';
        currentCp = 0;
        currentMate = null;
        currentWdl = undefined;
        currentPvUci = [];
        secondCp = null;
        secondMate = null;
        secondMoveUci = null;

        if (uciOptions.has('multipv') && multiPvActive !== job.multiPv) {
          proc.stdin.write(`setoption name ${uciOptions.get('multipv')} value ${job.multiPv}\n`);
          multiPvActive = job.multiPv;
        }
        proc.stdin.write(
          `setoption name UCI_Chess960 value ${isChess960Fen(job.item.fen) ? 'true' : 'false'}\n`
        );
        proc.stdin.write(`position fen ${job.item.fen}\n`);
        proc.stdin.write(`go movetime ${job.movetimeMs}\n`);
      };

      proc.on('error', (err) => {
        if (this.cancelled) finish([]);
        else finish([], err);
      });

      const rl = readline.createInterface({ input: proc.stdout });
      this.activeRl = rl;
      rl.on('line', (raw) => {
        if (settled || this.cancelled) return;
        const line = raw.trim();
        if (line.startsWith(SHAMATA_CAPABILITIES_PREFIX)) {
          const caps = parseShamataCapabilities(line);
          if (caps?.evalNet) evalFileDefaultIsEmbedded = true;
          return;
        }
        if (line.startsWith('option name ')) {
          const m = /^option name (.+?) type /.exec(line);
          if (m) {
            const lower = m[1].trim().toLowerCase();
            uciOptions.set(lower, m[1].trim());
            if (lower === 'evalfile' && /default\s+<embedded>/i.test(line)) {
              evalFileDefaultIsEmbedded = true;
            }
          }
          return;
        }
        if (line === 'uciok') {
          if (uciOptions.has('evalfile') && !evalFileDefaultIsEmbedded) {
            const bundledNet = this.resolveBundledNnue(enginePath);
            if (bundledNet) {
              proc.stdin.write(`setoption name ${uciOptions.get('evalfile')} value ${bundledNet}\n`);
            }
          }
          if (uciOptions.has('threads')) {
            proc.stdin.write(`setoption name ${uciOptions.get('threads')} value 2\n`);
          }
          if (uciOptions.has('hash')) {
            proc.stdin.write(`setoption name ${uciOptions.get('hash')} value 128\n`);
          }
          if (uciOptions.has('uci_showwdl')) {
            proc.stdin.write(`setoption name ${uciOptions.get('uci_showwdl')} value true\n`);
          }
          const validBatchSyz = resolveValidSyzygyPath(options.syzygyPath);
          if (validBatchSyz && uciOptions.has('syzygypath')) {
            proc.stdin.write(
              `setoption name ${uciOptions.get('syzygypath')} value ${validBatchSyz}\n`
            );
          }
          proc.stdin.write('isready\n');
          return;
        }
        if (line === 'readyok') {
          startNextJob();
          return;
        }
        if (line.startsWith('info ')) {
          const info = parseUciInfoLine(line, currentTurn);
          if (!info || info.isBound) return;
          const mpv = info.multipv ?? 1;
          if (mpv === 1) {
            if (info.scoreCp !== undefined && info.scoreCp !== null) {
              currentCp = info.scoreCp;
              currentMate = null;
            }
            if (info.scoreMate !== undefined && info.scoreMate !== null) {
              currentMate = info.scoreMate;
              currentCp = null;
            }
            if (info.wdl) currentWdl = info.wdl;
            if (info.uciMoves && info.uciMoves.length > 0) {
              currentPvUci = info.uciMoves;
            }
          } else if (mpv === 2) {
            if (info.scoreCp !== undefined && info.scoreCp !== null) {
              secondCp = info.scoreCp;
              secondMate = null;
            }
            if (info.scoreMate !== undefined && info.scoreMate !== null) {
              secondMate = info.scoreMate;
              secondCp = null;
            }
            if (info.uciMoves && info.uciMoves.length > 0) {
              secondMoveUci = info.uciMoves[0];
            }
          }
          return;
        }
        if (line.startsWith('bestmove ')) {
          const parts = line.split(/\s+/);
          const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
          if (currentJob) {
            const nextEntry: BatchEvalResultItem = {
              nodeId: currentJob.item.nodeId,
              fen: currentJob.item.fen,
              scoreCp: currentCp,
              scoreMate: currentMate,
              bestMoveUci,
              wdl: currentWdl,
              pvUci: currentPvUci.length > 0 ? currentPvUci : undefined,
              ...(currentJob.multiPv >= 2 && secondMoveUci
                ? {
                    secondBestCp: secondCp,
                    secondBestMate: secondMate,
                    secondBestMoveUci: secondMoveUci,
                  }
                : {}),
            };
            // Atomic replacement on Pass 2 preserves Pass 1 if engine aborted early
            results[currentJob.resultIndex] = nextEntry;
          }
          queuePos += 1;
          lastReportedCompleted = queuePos;
          onProgress(lastReportedCompleted, totalPlanned, currentJob?.stage ?? 'pass1');
          startNextJob();
        }
      });

      proc.stdin.write('uci\n');
    });
  }
}
