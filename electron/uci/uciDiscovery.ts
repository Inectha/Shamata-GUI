import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as readline from 'readline';
import {
  parseShamataCapabilities,
  parseUciOptionLine,
  prettifyEngineName,
  SHAMATA_CAPABILITIES_PREFIX,
  type DiscoveredEngine,
  type ProbedUciEngine,
  type ShamataCapabilities,
  type UciOptionDescriptor,
} from './uciParsers';

export type CpuSimdTier = 'avx512' | 'avx2' | 'x86-64-v2' | 'arm64-neon';

export function getPlatformEngineBinaryName(): string {
  return process.platform === 'win32' ? 'shamata.exe' : 'shamata';
}

export function detectHostSimdTier(opts?: {
  platform?: string;
  arch?: string;
  cpuModel?: string;
  envTier?: string;
}): CpuSimdTier {
  const envRaw = (opts?.envTier ?? process.env.SHAMATA_SIMD_TIER ?? '').trim().toLowerCase();
  if (envRaw === 'avx512' || envRaw === 'avx2' || envRaw === 'x86-64-v2' || envRaw === 'arm64-neon') {
    return envRaw;
  }
  const arch = opts?.arch ?? process.arch;
  if (arch === 'arm64') return 'arm64-neon';
  const model = (opts?.cpuModel ?? os.cpus()[0]?.model ?? '').toLowerCase();
  if (/zen\s*[45]|ryzen\s*(?:[79]\s*[789]\d{3}|ai)|xeon\s*(?:platinum|gold|scalable)|i[79]-1[01]/.test(model) && !/11\d{2}g/.test(model)) {
    return 'avx512';
  }
  if (/celeron|pentium|atom|core\s*2|athlon\s*ii|phenom/.test(model)) {
    return 'x86-64-v2';
  }
  return 'avx2';
}

export function resolveBestBundledEngineBinary(
  enginesDir: string,
  preferredTier?: CpuSimdTier
): string {
  const tier = preferredTier ?? detectHostSimdTier();
  const isWin = process.platform === 'win32';
  const fallbackName = getPlatformEngineBinaryName();
  const candidatesByTier: Record<CpuSimdTier, string[]> = isWin
    ? {
        avx512: ['shamata-avx512.exe', 'shamata.exe', 'shamata-v2.exe'],
        avx2: ['shamata.exe', 'shamata-v2.exe'],
        'x86-64-v2': ['shamata-v2.exe', 'shamata.exe'],
        'arm64-neon': ['shamata-arm64.exe', 'shamata.exe'],
      }
    : {
        avx512: ['shamata-avx512', 'shamata', 'shamata-v2'],
        avx2: ['shamata', 'shamata-v2'],
        'x86-64-v2': ['shamata-v2', 'shamata'],
        'arm64-neon': ['shamata-arm64', 'shamata'],
      };

  const candidates = [...candidatesByTier[tier], fallbackName];
  const seen = new Set<string>();
  for (const fileName of candidates) {
    if (seen.has(fileName)) continue;
    seen.add(fileName);
    const fullPath = path.join(enginesDir, fileName);
    if (fs.existsSync(fullPath)) {
      ensureExecutablePermissions(fullPath);
      return fullPath;
    }
  }
  return '';
}

export function ensureExecutablePermissions(filePath: string): void {
  if (process.platform === 'win32' || !filePath) return;
  try {
    const stat = fs.statSync(filePath);
    if ((stat.mode & 0o111) === 0) {
      fs.chmodSync(filePath, 0o755);
    }
  } catch {
    // Read-only AppImage / /opt mount — ignore cleanly
  }
}

export function scanDirectoryForUciEngines(rootDir: string): DiscoveredEngine[] {
  if (!rootDir || !fs.existsSync(rootDir)) return [];

  const found: DiscoveredEngine[] = [];
  const skipDirNames = new Set(['winboard', 'observer', 'w32']);
  const isWin = process.platform === 'win32';

  function isCandidateBinary(entryName: string, fullPath: string): boolean {
    const lower = entryName.toLowerCase();
    if (
      lower.includes('unins') ||
      lower.includes('setup') ||
      lower.includes('wcrafty') ||
      lower.includes('w32') ||
      lower.endsWith('.json') ||
      lower.endsWith('.md') ||
      lower.endsWith('.nnue') ||
      lower.endsWith('.bin') ||
      lower.endsWith('.txt')
    ) {
      return false;
    }
    if (isWin) return lower.endsWith('.exe');
    if (lower.endsWith('.exe')) return false;
    try {
      const st = fs.statSync(fullPath);
      return (st.mode & 0o111) !== 0 || lower === 'shamata' || lower.includes('stockfish');
    } catch {
      return false;
    }
  }

  function walk(dir: string, depth: number): void {
    if (depth > 4) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skipDirNames.has(entry.name.toLowerCase())) {
          walk(fullPath, depth + 1);
        }
      } else if (entry.isFile() && isCandidateBinary(entry.name, fullPath)) {
        ensureExecutablePermissions(fullPath);
        found.push({
          name: prettifyEngineName(entry.name),
          path: fullPath,
        });
      }
    }
  }

  walk(rootDir, 0);

  found.sort((a, b) => {
    const score = (n: string) => {
      const l = n.toLowerCase();
      if (l.includes('stockfish')) return 0;
      if (l.includes('lc0') || l.includes('leela')) return 1;
      if (l.includes('deep')) return 2;
      return 3;
    };
    return score(a.name) - score(b.name);
  });

  return found;
}

export async function probeUciEngine(exePath: string): Promise<ProbedUciEngine> {
  if (!exePath || !fs.existsSync(exePath)) {
    return {
      ok: false,
      path: exePath,
      options: [],
      error: `Executable not found: ${exePath}`,
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    let detectedName: string | undefined;
    let detectedAuthor: string | undefined;
    let capabilities: ShamataCapabilities | undefined;
    const options: UciOptionDescriptor[] = [];

    let proc: ChildProcessWithoutNullStreams;
    try {
      proc = spawn(exePath, [], {
        cwd: path.dirname(exePath),
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      resolve({
        ok: false,
        path: exePath,
        options: [],
        error: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    const done = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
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
      resolve({
        ok,
        path: exePath,
        detectedName,
        detectedAuthor,
        options,
        capabilities,
        error,
      });
    };

    const timer = setTimeout(() => {
      done(false, 'Engine did not respond with uciok within 6 seconds (not a UCI engine?).');
    }, 6000);

    proc.on('error', (err) => done(false, err.message));
    proc.on('exit', (code) => {
      if (!settled) {
        done(false, `Engine exited early with code ${code ?? 'unknown'}.`);
      }
    });

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (raw) => {
      const line = raw.trim();
      if (!line) return;
      if (line.startsWith('id name ')) {
        detectedName = line.slice('id name '.length).trim();
        return;
      }
      if (line.startsWith('id author ')) {
        detectedAuthor = line.slice('id author '.length).trim();
        return;
      }
      if (line.startsWith(SHAMATA_CAPABILITIES_PREFIX)) {
        const parsedCaps = parseShamataCapabilities(line);
        if (parsedCaps) capabilities = parsedCaps;
        return;
      }
      if (line.startsWith('option name ')) {
        const parsed = parseUciOptionLine(line);
        if (parsed) options.push(parsed);
        return;
      }
      if (line === 'uciok') {
        done(true);
      }
    });

    try {
      proc.stdin.write('uci\n');
    } catch (err) {
      done(false, err instanceof Error ? err.message : String(err));
    }
  });
}
