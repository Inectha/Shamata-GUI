import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import {
  hasValidCustomEvalFile,
  isChess960Fen,
  parseShamataCapabilities,
  parseUciInfoLine,
  resolveValidSyzygyPath,
  SHAMATA_CAPABILITIES_PREFIX,
} from './uciParsers';

export class PersistentHorizonWorker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private enginePath = '';
  private uciReady = false;
  private options = new Map<string, string>();
  private evalFileDefaultIsEmbedded = false;
  private initPromise: Promise<void> | null = null;
  private readyWaiters: Array<() => void> = [];
  private idleTimer: NodeJS.Timeout | null = null;
  private resolveBundledNnue: (exePath: string) => string | null;
  private activeEval: {
    turn: 'w' | 'b';
    multiPv: number;
    pvMap: Map<
      number,
      { uciMove: string; scoreCp: number | null; scoreMate: number | null; pvUci: string[] }
    >;
    softTimer: NodeJS.Timeout | null;
    hardTimer: NodeJS.Timeout | null;
    resolve: (
      lines: Array<{
        uciMove: string;
        scoreCp: number | null;
        scoreMate: number | null;
        pvUci: string[];
      }>
    ) => void;
  } | null = null;

  constructor(resolveBundledNnue: (exePath: string) => string | null) {
    this.resolveBundledNnue = resolveBundledNnue;
  }

  public async evaluate(payload: {
    enginePath: string;
    fen: string;
    multiPv: number;
    movetimeMs: number;
    threads?: number;
    hash?: number;
    syzygyPath?: string;
    customOptions?: Record<string, string | number | boolean>;
  }): Promise<
    Array<{
      uciMove: string;
      scoreCp: number | null;
      scoreMate: number | null;
      pvUci: string[];
    }>
  > {
    if (!fs.existsSync(payload.enginePath)) return [];
    this.cancelCurrent();
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }

    try {
      await this.ensureStarted(payload.enginePath);
    } catch {
      return [];
    }

    if (payload.customOptions) {
      for (const [k, v] of Object.entries(payload.customOptions)) {
        if (v === undefined || v === null) continue;
        const lower = k.toLowerCase();
        if (
          lower === 'uci_limitstrength' ||
          lower === 'uci_elo' ||
          lower === 'skill level' ||
          lower === 'ownbook' ||
          lower === 'multipv'
        ) {
          continue;
        }
        if (
          lower === 'bookfile' &&
          typeof v === 'string' &&
          v.trim() &&
          !fs.existsSync(v.trim())
        ) {
          continue;
        }
        if (
          lower === 'evalfile' &&
          typeof v === 'string' &&
          v.trim() &&
          v.trim() !== '<embedded>' &&
          !fs.existsSync(v.trim())
        ) {
          continue;
        }
        this.setOption(lower, typeof v === 'boolean' ? String(v) : v);
      }
    }

    if (
      this.options.has('evalfile') &&
      !this.evalFileDefaultIsEmbedded &&
      !hasValidCustomEvalFile(payload.customOptions)
    ) {
      const bundledNet = this.resolveBundledNnue(payload.enginePath);
      if (bundledNet) {
        this.setOption('evalfile', bundledNet);
      }
    }
    this.setOption('ownbook', 'false');
    this.setOption('uci_limitstrength', 'false');
    this.setOption('uci_chess960', isChess960Fen(payload.fen) ? 'true' : 'false');
    this.setOption('threads', Math.max(1, Math.min(32, Math.round(payload.threads ?? 2))));
    this.setOption('hash', Math.max(16, Math.min(1024, Math.round(payload.hash ?? 128))));
    const clampedMpv = Math.max(1, Math.min(40, Math.round(payload.multiPv || 3)));
    this.setOption('multipv', clampedMpv);
    const validHorizonSyz = resolveValidSyzygyPath(payload.syzygyPath);
    if (validHorizonSyz) {
      this.setOption('syzygypath', validHorizonSyz);
    }

    const readyOk = await this.waitForReady(7000);
    if (!readyOk) {
      this.dispose();
      return [];
    }

    const turn: 'w' | 'b' = payload.fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';
    const movetime = Math.max(100, Math.min(15000, Math.round(payload.movetimeMs || 280)));

    return new Promise((resolve) => {
      const job: NonNullable<PersistentHorizonWorker['activeEval']> = {
        turn,
        multiPv: clampedMpv,
        pvMap: new Map(),
        softTimer: null,
        hardTimer: null,
        resolve: (lines) => {
          this.armIdleRelease();
          resolve(lines);
        },
      };
      this.activeEval = job;

      job.softTimer = setTimeout(() => {
        if (this.activeEval === job) {
          this.send('stop');
        }
      }, movetime + 1600);

      job.hardTimer = setTimeout(() => {
        if (this.activeEval === job) {
          this.finishActiveEval();
          this.dispose();
        }
      }, movetime + 4800);

      this.send(`position fen ${payload.fen}`);
      this.send(`go movetime ${movetime}`);
    });
  }

  public cancelCurrent(): void {
    if (!this.activeEval) return;
    const job = this.activeEval;
    this.activeEval = null;
    if (job.softTimer) clearTimeout(job.softTimer);
    if (job.hardTimer) clearTimeout(job.hardTimer);
    this.send('stop');
    job.resolve([]);
  }

  public dispose(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.cancelCurrent();
    this.readyWaiters.forEach((fn) => fn());
    this.readyWaiters = [];
    this.uciReady = false;
    this.initPromise = null;
    this.options.clear();
    if (this.proc) {
      const p = this.proc;
      this.proc = null;
      try {
        p.stdin.write('quit\n');
      } catch {
        // ignore
      }
      setTimeout(() => {
        try {
          p.kill();
        } catch {
          // ignore
        }
      }, 120);
    }
    this.enginePath = '';
  }

  private armIdleRelease(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (!this.activeEval) {
        this.dispose();
      }
    }, 20000);
  }

  private finishActiveEval(): void {
    const job = this.activeEval;
    if (!job) return;
    this.activeEval = null;
    if (job.softTimer) clearTimeout(job.softTimer);
    if (job.hardTimer) clearTimeout(job.hardTimer);
    const list = Array.from(job.pvMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, v]) => v);
    job.resolve(list);
  }

  private async ensureStarted(targetPath: string): Promise<void> {
    if (this.proc && this.uciReady && this.enginePath.toLowerCase() === targetPath.toLowerCase()) {
      return;
    }
    if (this.proc && this.enginePath.toLowerCase() !== targetPath.toLowerCase()) {
      this.dispose();
    }
    if (this.initPromise && this.enginePath.toLowerCase() === targetPath.toLowerCase()) {
      return this.initPromise;
    }

    this.enginePath = targetPath;
    this.uciReady = false;
    this.options.clear();

    this.initPromise = new Promise<void>((resolve, reject) => {
      const proc = spawn(targetPath, [], {
        cwd: path.dirname(targetPath),
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.proc = proc;

      let settled = false;
      const initTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.dispose();
          reject(new Error('Horizon UCI init timed out.'));
        }
      }, 8000);

      proc.on('error', (err) => {
        clearTimeout(initTimeout);
        if (!settled) {
          settled = true;
          this.dispose();
          reject(err);
        } else {
          this.finishActiveEval();
        }
      });

      proc.on('exit', () => {
        clearTimeout(initTimeout);
        if (this.proc === proc) {
          this.proc = null;
          this.uciReady = false;
          this.initPromise = null;
        }
        if (this.activeEval) {
          this.finishActiveEval();
        }
      });

      const rl = readline.createInterface({ input: proc.stdout });
      rl.on('line', (raw) => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith(SHAMATA_CAPABILITIES_PREFIX)) {
          const caps = parseShamataCapabilities(line);
          if (caps?.evalNet) this.evalFileDefaultIsEmbedded = true;
          return;
        }
        if (line.startsWith('option name ')) {
          const m = /^option name (.+?) type /.exec(line);
          if (m) {
            const lower = m[1].trim().toLowerCase();
            this.options.set(lower, m[1].trim());
            if (lower === 'evalfile' && /default\s+<embedded>/i.test(line)) {
              this.evalFileDefaultIsEmbedded = true;
            }
          }
          return;
        }
        if (line === 'uciok') {
          clearTimeout(initTimeout);
          this.uciReady = true;
          if (!settled) {
            settled = true;
            resolve();
          }
          return;
        }
        if (line === 'readyok') {
          const waiters = this.readyWaiters.splice(0, this.readyWaiters.length);
          waiters.forEach((fn) => fn());
          return;
        }
        if (line.startsWith('info ') && this.activeEval) {
          const info = parseUciInfoLine(line, this.activeEval.turn);
          if (info && !info.isBound && info.uciMoves && info.uciMoves.length > 0) {
            const mpv = info.multipv ?? 1;
            if (mpv <= this.activeEval.multiPv) {
              this.activeEval.pvMap.set(mpv, {
                uciMove: info.uciMoves[0],
                scoreCp: info.scoreCp !== undefined ? info.scoreCp : null,
                scoreMate: info.scoreMate !== undefined ? info.scoreMate : null,
                pvUci: info.uciMoves.slice(0, 6),
              });
            }
          }
          return;
        }
        if (line.startsWith('bestmove ')) {
          this.finishActiveEval();
        }
      });

      this.send('uci');
    });

    return this.initPromise;
  }

  private setOption(lowerKey: string, value: string | number): void {
    const exact = this.options.get(lowerKey);
    if (!exact) return;
    this.send(`setoption name ${exact} value ${value}`);
  }

  private waitForReady(timeoutMs: number): Promise<boolean> {
    if (!this.proc) return Promise.resolve(false);
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve(false);
        }
      }, timeoutMs);
      this.readyWaiters.push(() => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(true);
        }
      });
      this.send('isready');
    });
  }

  private send(cmd: string): void {
    if (!this.proc || !this.proc.stdin.writable) return;
    const sanitized = cmd.replace(/[\r\n]+/g, ' ').trim();
    if (!sanitized) return;
    try {
      this.proc.stdin.write(`${sanitized}\n`);
    } catch {
      // ignore
    }
  }
}
