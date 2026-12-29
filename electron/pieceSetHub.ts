import * as fs from 'node:fs';
import * as https from 'node:https';
import * as path from 'node:path';
import type { BrowserWindow, IpcMain } from 'electron';
import { app } from 'electron';

const PIECE_KEYS = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'] as const;
const PREVIEW_KEYS = ['wK', 'wQ', 'bN', 'bP'] as const;
const SAFE_SET_ID_RE = /^[a-z0-9_-]{1,40}$/;
const LILA_RAW_BASE = 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece';
const MAX_SVG_BYTES = 250_000;

export interface InstalledPieceSetMeta {
  id: string;
  name: string;
  author: string;
  license: string;
  installedAt: number;
  previews: Record<string, string>;
}

const previewMemoryCache = new Map<string, Record<string, string>>();
const activeCancels = new Set<string>();

export function isValidPieceSetSlug(id: unknown): id is string {
  return typeof id === 'string' && SAFE_SET_ID_RE.test(id);
}

/**
 * Whitelist SVG sanitizer: strips active scripts, foreignObject, embeds, inline event
 * handlers, javascript: URIs, and external http(s) references. Returns null if invalid.
 */
export function sanitizePieceSvg(rawSvg: string): string | null {
  if (typeof rawSvg !== 'string') return null;
  if (rawSvg.length === 0 || rawSvg.length > MAX_SVG_BYTES) return null;
  let clean = rawSvg.trim();
  if (!/<svg\b/i.test(clean) || !/<\/svg>/i.test(clean)) return null;

  clean = clean.replace(/<\?xml[\s\S]*?\?>/gi, '');
  clean = clean.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  clean = clean.replace(/<!--[\s\S]*?-->/g, '');
  clean = clean.replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[\s\S]*?<\/\1>/gi, '');
  clean = clean.replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[^>]*\/?>/gi, '');
  clean = clean.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  clean = clean.replace(/\s(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|data:text\/html|https?:|file:)[^"]*"|'\s*(?:javascript:|data:text\/html|https?:|file:)[^']*')/gi, '');
  clean = clean.replace(/url\(\s*["']?\s*(?:https?:|javascript:|file:)[^)]*\)/gi, 'none');
  clean = clean.replace(/javascript:/gi, '');

  if (!/<svg\b/i.test(clean) || !/<\/svg>/i.test(clean)) return null;
  return clean.trim();
}

function toSvgDataUri(sanitizedSvg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(sanitizedSvg, 'utf8').toString('base64')}`;
}

function getPieceSetsRootDir(): string {
  const userData = app.getPath('userData');
  const dir = path.join(userData, 'piece-sets');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function fetchHttpsText(url: string, timeoutMs = 12_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'raw.githubusercontent.com') {
      reject(new Error('Disallowed host'));
      return;
    }
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Shamata-Desktop/3.1.0',
          Accept: 'image/svg+xml, text/plain, */*',
        },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode ?? 0}`));
          return;
        }
        let bytes = 0;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > MAX_SVG_BYTES) {
            req.destroy(new Error('SVG exceeds size limit'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', reject);
  });
}

function readInstalledMeta(setDir: string, id: string): InstalledPieceSetMeta | null {
  try {
    const metaPath = path.join(setDir, 'meta.json');
    if (!fs.existsSync(metaPath)) return null;
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<InstalledPieceSetMeta>;
    const previews: Record<string, string> = {};
    for (const k of PREVIEW_KEYS) {
      const fp = path.join(setDir, `${k}.svg`);
      if (!fs.existsSync(fp)) return null;
      const clean = sanitizePieceSvg(fs.readFileSync(fp, 'utf8'));
      if (!clean) return null;
      previews[k] = toSvgDataUri(clean);
    }
    return {
      id,
      name: typeof raw.name === 'string' && raw.name ? raw.name : id,
      author: typeof raw.author === 'string' ? raw.author : 'Open Source',
      license: typeof raw.license === 'string' ? raw.license : 'Unknown',
      installedAt: typeof raw.installedAt === 'number' ? raw.installedAt : Date.now(),
      previews,
    };
  } catch {
    return null;
  }
}

export function cancelPieceSetDownload(id?: string): void {
  if (!id) {
    activeCancels.add('*');
    return;
  }
  if (isValidPieceSetSlug(id)) activeCancels.add(id);
}

export function registerPieceSetHubIpc(
  ipcMain: IpcMain,
  getMainWindow: () => BrowserWindow | null
): void {
  ipcMain.handle('hub:listInstalledPieceSets', () => {
    const root = getPieceSetsRootDir();
    const out: InstalledPieceSetMeta[] = [];
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !isValidPieceSetSlug(entry.name)) continue;
      const meta = readInstalledMeta(path.join(root, entry.name), entry.name);
      if (meta) out.push(meta);
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  });

  ipcMain.handle('hub:previewPieceSet', async (_evt, id: string) => {
    if (!isValidPieceSetSlug(id)) return { ok: false, error: 'Invalid piece set ID' };
    if (previewMemoryCache.has(id)) {
      return { ok: true, previews: previewMemoryCache.get(id)! };
    }
    const localDir = path.join(getPieceSetsRootDir(), id);
    const localMeta = readInstalledMeta(localDir, id);
    if (localMeta) {
      previewMemoryCache.set(id, localMeta.previews);
      return { ok: true, previews: localMeta.previews };
    }
    try {
      const previews: Record<string, string> = {};
      await Promise.all(
        PREVIEW_KEYS.map(async (k) => {
          const raw = await fetchHttpsText(`${LILA_RAW_BASE}/${id}/${k}.svg`);
          const clean = sanitizePieceSvg(raw);
          if (!clean) throw new Error(`Invalid SVG for ${id}/${k}`);
          previews[k] = toSvgDataUri(clean);
        })
      );
      previewMemoryCache.set(id, previews);
      return { ok: true, previews };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Preview unavailable' };
    }
  });

  ipcMain.handle(
    'hub:downloadPieceSet',
    async (
      _evt,
      payload: { id: string; name: string; license: string; author: string }
    ) => {
      const id = payload?.id;
      if (!isValidPieceSetSlug(id)) return { ok: false, error: 'Invalid piece set ID' };
      activeCancels.delete(id);
      activeCancels.delete('*');

      const root = getPieceSetsRootDir();
      const targetDir = path.join(root, id);
      const tmpDir = path.join(root, `.tmp-${id}-${process.pid}-${Date.now()}`);
      const win = getMainWindow();
      const images: Record<string, string> = {};

      try {
        fs.mkdirSync(tmpDir, { recursive: true });
        for (let i = 0; i < PIECE_KEYS.length; i++) {
          if (activeCancels.has(id) || activeCancels.has('*')) {
            throw new Error('Cancelled');
          }
          const k = PIECE_KEYS[i];
          const raw = await fetchHttpsText(`${LILA_RAW_BASE}/${id}/${k}.svg`);
          const clean = sanitizePieceSvg(raw);
          if (!clean) throw new Error(`Sanitization rejected ${id}/${k}.svg`);
          fs.writeFileSync(path.join(tmpDir, `${k}.svg`), clean, 'utf8');
          images[k] = toSvgDataUri(clean);
          win?.webContents.send('hub:progress', {
            itemId: `piece-${id}`,
            percent: Math.round(((i + 1) / PIECE_KEYS.length) * 100),
            status: 'downloading',
          });
        }
        const meta = {
          id,
          name: String(payload.name || id).slice(0, 64),
          author: String(payload.author || 'Open Source').slice(0, 80),
          license: String(payload.license || 'Open Source').slice(0, 40),
          installedAt: Date.now(),
        };
        fs.writeFileSync(path.join(tmpDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');

        // Atomic swap
        fs.rmSync(targetDir, { recursive: true, force: true });
        fs.renameSync(tmpDir, targetDir);

        const previews: Record<string, string> = {};
        for (const k of PREVIEW_KEYS) previews[k] = images[k];
        previewMemoryCache.set(id, previews);
        return { ok: true, id, images, meta: { ...meta, previews } };
      } catch (err) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Download failed',
        };
      } finally {
        activeCancels.delete(id);
      }
    }
  );

  ipcMain.handle('hub:loadPieceSet', (_evt, id: string) => {
    if (!isValidPieceSetSlug(id)) return { ok: false, error: 'Invalid piece set ID' };
    const setDir = path.join(getPieceSetsRootDir(), id);
    if (!fs.existsSync(setDir)) return { ok: false, error: 'Not installed' };
    try {
      const images: Record<string, string> = {};
      for (const k of PIECE_KEYS) {
        const fp = path.join(setDir, `${k}.svg`);
        if (!fs.existsSync(fp)) return { ok: false, error: `Missing ${k}.svg` };
        const clean = sanitizePieceSvg(fs.readFileSync(fp, 'utf8'));
        if (!clean) return { ok: false, error: `Invalid ${k}.svg` };
        images[k] = toSvgDataUri(clean);
      }
      return { ok: true, id, images };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Read failed' };
    }
  });

  ipcMain.handle('hub:removePieceSet', (_evt, id: string) => {
    if (!isValidPieceSetSlug(id)) return { ok: false, error: 'Invalid piece set ID' };
    try {
      fs.rmSync(path.join(getPieceSetsRootDir(), id), { recursive: true, force: true });
      previewMemoryCache.delete(id);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Remove failed' };
    }
  });
}
