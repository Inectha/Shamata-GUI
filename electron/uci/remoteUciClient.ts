import * as crypto from 'crypto';
import * as net from 'net';
import * as tls from 'tls';
import { isChess960Fen, parseUciInfoLine } from './uciParsers';

const MAX_REMOTE_PAYLOAD_BYTES = 4 * 1024 * 1024; // 4 MB cap

export interface RemoteUciQueryRequest {
  endpointUrl: string;
  apiKey?: string;
  fen: string;
  multiPv: number;
  movetimeMs?: number;
}

export interface RemoteUciPvLine {
  scoreCp: number | null;
  scoreMate: number | null;
  pvUci: string[];
}

export interface RemoteUciQueryResult {
  ok: boolean;
  depth?: number;
  knodes?: number;
  lines: RemoteUciPvLine[];
  error?: string;
}

export function isLoopbackOrLanHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  const m172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (m172) {
    const second = Number(m172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

export function validateRemoteUciEndpoint(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || /[\s\u0000-\u001f]/.test(trimmed)) {
    return { ok: false, error: 'Invalid or empty remote UCI endpoint URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Malformed remote UCI endpoint URL.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL userinfo credentials are not permitted; use Bearer API key.' };
  }
  const proto = parsed.protocol;
  if (proto === 'https:' || proto === 'wss:') {
    return { ok: true, url: parsed };
  }
  if (proto === 'http:' || proto === 'ws:') {
    if (!isLoopbackOrLanHost(parsed.hostname)) {
      return {
        ok: false,
        error:
          'Unencrypted http:// or ws:// is restricted to localhost/LAN (127.0.0.1, 10.x, 192.168.x, 172.16-31.x). Use https:// or wss:// for public hosts.',
      };
    }
    return { ok: true, url: parsed };
  }
  return { ok: false, error: 'Only https://, wss://, or loopback/LAN http:// & ws:// are allowed.' };
}

export function parseUciInfoPvLine(
  line: string,
  turn: 'w' | 'b'
): { multipv: number; depth: number; nodes: number; scoreCp: number | null; scoreMate: number | null; pvUci: string[] } | null {
  const info = parseUciInfoLine(line.trim(), turn);
  if (!info || !info.uciMoves || info.uciMoves.length === 0 || info.isBound) return null;
  return {
    multipv: info.multipv ?? 1,
    depth: info.depth ?? 0,
    nodes: info.nodes ?? 0,
    scoreCp: info.scoreCp ?? null,
    scoreMate: info.scoreMate ?? null,
    pvUci: info.uciMoves,
  };
}

function encodeWsTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8');
  const maskKey = crypto.randomBytes(4);
  let header: Buffer;
  if (payload.length < 126) {
    header = Buffer.alloc(6);
    header[0] = 0x81; // FIN + text frame
    header[1] = 0x80 | payload.length;
    maskKey.copy(header, 2);
  } else if (payload.length < 65536) {
    header = Buffer.alloc(8);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
    maskKey.copy(header, 4);
  } else {
    header = Buffer.alloc(14);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
    maskKey.copy(header, 10);
  }
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) {
    masked[i] = payload[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, masked]);
}

function decodeWsFrames(buffer: Buffer): { frames: Array<{ opcode: number; payload: Buffer }>; rest: Buffer } {
  const frames: Array<{ opcode: number; payload: Buffer }> = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const opcode = buffer[offset] & 0x0f;
    const masked = (buffer[offset + 1] & 0x80) !== 0;
    let payloadLen = buffer[offset + 1] & 0x7f;
    let headerLen = 2;
    if (payloadLen === 126) {
      if (offset + 4 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }
    const maskOffset = headerLen;
    if (masked) headerLen += 4;
    if (offset + headerLen + payloadLen > buffer.length) break;
    const raw = buffer.subarray(offset + headerLen, offset + headerLen + payloadLen);
    const payload = Buffer.from(raw);
    if (masked) {
      const key = buffer.subarray(offset + maskOffset, offset + maskOffset + 4);
      for (let i = 0; i < payload.length; i++) payload[i] ^= key[i & 3];
    }
    frames.push({ opcode, payload });
    offset += headerLen + payloadLen;
  }
  return { frames, rest: buffer.subarray(offset) };
}

export function queryRemoteUciWebSocket(
  parsedUrl: URL,
  req: RemoteUciQueryRequest,
  timeoutMs = 10000
): Promise<RemoteUciQueryResult> {
  return new Promise((resolve) => {
    const isSecure = parsedUrl.protocol === 'wss:';
    const host = parsedUrl.hostname.replace(/^\[|\]$/g, '');
    const port = parsedUrl.port ? Number(parsedUrl.port) : isSecure ? 443 : 80;
    const pathAndQuery = `${parsedUrl.pathname || '/'}${parsedUrl.search || ''}`;
    const multiPv = Math.max(1, Math.min(5, req.multiPv || 3));
    const movetimeMs = Math.max(150, Math.min(8000, req.movetimeMs || 1200));
    const turn: 'w' | 'b' = req.fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';

    let settled = false;
    let upgraded = false;
    let phase: 'handshake' | 'uci' | 'ready' | 'go' = 'handshake';
    let rawBuf: Buffer = Buffer.alloc(0);
    let textRemainder = '';
    const lineMap = new Map<number, { depth: number; nodes: number; scoreCp: number | null; scoreMate: number | null; pvUci: string[] }>();

    const socket: net.Socket | tls.TLSSocket = isSecure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    const finish = (result: RemoteUciQueryResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (upgraded && !socket.destroyed) socket.write(encodeWsTextFrame('quit\n'));
        socket.destroy();
      } catch {
        // ignore close errors
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish({ ok: false, error: 'Remote UCI WebSocket timeout.', lines: [] }), timeoutMs);

    const handleUciLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line) return;
      if (phase === 'uci' && line === 'uciok') {
        phase = 'ready';
        const chess960Cmd = isChess960Fen(req.fen)
          ? 'setoption name UCI_Chess960 value true\n'
          : '';
        socket.write(
          encodeWsTextFrame(`${chess960Cmd}setoption name MultiPV value ${multiPv}\nisready\n`)
        );
        return;
      }
      if (phase === 'ready' && line === 'readyok') {
        phase = 'go';
        socket.write(encodeWsTextFrame(`position fen ${req.fen.trim()}\ngo movetime ${movetimeMs}\n`));
        return;
      }
      if (phase === 'go') {
        if (line.startsWith('info ')) {
          const parsed = parseUciInfoPvLine(line, turn);
          if (parsed) lineMap.set(parsed.multipv, parsed);
        } else if (line.startsWith('bestmove ')) {
          const sorted = Array.from(lineMap.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([, v]) => v);
          finish({
            ok: true,
            depth: sorted[0]?.depth ?? 0,
            knodes: sorted[0] ? Math.round(sorted[0].nodes / 1000) : 0,
            lines: sorted.map((l) => ({ scoreCp: l.scoreCp, scoreMate: l.scoreMate, pvUci: l.pvUci })),
          });
        }
      }
    };

    socket.on('error', (err) => finish({ ok: false, error: err.message, lines: [] }));
    socket.on('close', () => {
      if (!settled) {
        const sorted = Array.from(lineMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([, v]) => v);
        if (sorted.length > 0) {
          finish({
            ok: true,
            depth: sorted[0]?.depth ?? 0,
            knodes: sorted[0] ? Math.round(sorted[0].nodes / 1000) : 0,
            lines: sorted.map((l) => ({ scoreCp: l.scoreCp, scoreMate: l.scoreMate, pvUci: l.pvUci })),
          });
        } else {
          finish({ ok: false, error: 'Remote UCI WebSocket closed before bestmove.', lines: [] });
        }
      }
    });

    socket.on('connect', () => {
      const wsKey = crypto.randomBytes(16).toString('base64');
      const headers = [
        `GET ${pathAndQuery} HTTP/1.1`,
        `Host: ${parsedUrl.host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${wsKey}`,
        'Sec-WebSocket-Version: 13',
      ];
      if (req.apiKey && req.apiKey.trim()) {
        headers.push(`Authorization: Bearer ${req.apiKey.trim()}`);
      }
      socket.write(`${headers.join('\r\n')}\r\n\r\n`);
    });

    socket.on('data', (chunk: Buffer) => {
      if (rawBuf.length + chunk.length > MAX_REMOTE_PAYLOAD_BYTES) {
        finish({ ok: false, error: 'Remote UCI WebSocket response exceeded 4 MB limit.', lines: [] });
        return;
      }
      rawBuf = Buffer.concat([rawBuf, chunk]);
      if (!upgraded) {
        const sep = rawBuf.indexOf('\r\n\r\n');
        if (sep === -1) return;
        const head = rawBuf.subarray(0, sep).toString('utf8');
        if (!/^HTTP\/1\.1 101\b/i.test(head)) {
          finish({ ok: false, error: 'Remote UCI WebSocket handshake rejected.', lines: [] });
          return;
        }
        upgraded = true;
        phase = 'uci';
        rawBuf = rawBuf.subarray(sep + 4);
        socket.write(encodeWsTextFrame('uci\n'));
      }
      const decoded = decodeWsFrames(rawBuf);
      rawBuf = decoded.rest;
      for (const frame of decoded.frames) {
        if (frame.opcode === 0x8) {
          finish({
            ok: lineMap.size > 0,
            depth: Array.from(lineMap.values())[0]?.depth ?? 0,
            lines: Array.from(lineMap.entries())
              .sort((a, b) => a[0] - b[0])
              .map(([, v]) => ({ scoreCp: v.scoreCp, scoreMate: v.scoreMate, pvUci: v.pvUci })),
            error: lineMap.size === 0 ? 'Remote UCI server closed socket.' : undefined,
          });
          return;
        }
        if (frame.opcode === 0x1 || frame.opcode === 0x0) {
          textRemainder += frame.payload.toString('utf8');
          const rows = textRemainder.split(/\r?\n/);
          textRemainder = rows.pop() ?? '';
          for (const r of rows) handleUciLine(r);
        }
      }
    });
  });
}

export async function queryRemoteUciEndpoint(req: RemoteUciQueryRequest): Promise<RemoteUciQueryResult> {
  if (/[\r\n\u0000]/.test(req.fen || '') || (req.apiKey && /[\r\n\u0000]/.test(req.apiKey))) {
    return { ok: false, error: 'Invalid control characters in remote UCI request.', lines: [] };
  }
  const valid = validateRemoteUciEndpoint(req.endpointUrl);
  if (!valid.ok) return { ok: false, error: valid.error, lines: [] };

  const parsedUrl = valid.url;
  if (parsedUrl.protocol === 'ws:' || parsedUrl.protocol === 'wss:') {
    return queryRemoteUciWebSocket(parsedUrl, req);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (req.apiKey && req.apiKey.trim()) {
      headers.Authorization = `Bearer ${req.apiKey.trim()}`;
    }

    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers,
      redirect: 'error',
      body: JSON.stringify({
        fen: req.fen,
        multiPv: Math.max(1, Math.min(5, req.multiPv || 3)),
        movetimeMs: Math.max(150, Math.min(10000, req.movetimeMs || 1200)),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}`, lines: [] };
    }

    const rawText = await response.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_REMOTE_PAYLOAD_BYTES) {
      return { ok: false, error: 'Remote UCI HTTP response exceeded 4 MB limit.', lines: [] };
    }
    try {
      const json = JSON.parse(rawText) as {
        depth?: number;
        knodes?: number;
        lines?: Array<{ scoreCp?: number | null; scoreMate?: number | null; pvUci?: string[] }>;
        pvs?: Array<{ cp?: number; mate?: number; moves?: string }>;
      };
      const rawLines = Array.isArray(json.lines)
        ? json.lines.map((l) => ({
            scoreCp: l.scoreCp ?? null,
            scoreMate: l.scoreMate ?? null,
            pvUci: Array.isArray(l.pvUci) ? l.pvUci : [],
          }))
        : Array.isArray(json.pvs)
          ? json.pvs.map((p) => ({
              scoreCp: typeof p.cp === 'number' ? p.cp : null,
              scoreMate: typeof p.mate === 'number' ? p.mate : null,
              pvUci: (p.moves ?? '').trim().split(/\s+/).filter(Boolean),
            }))
          : [];
      return { ok: true, depth: json.depth ?? 24, knodes: json.knodes ?? 0, lines: rawLines };
    } catch {
      const turn: 'w' | 'b' = req.fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';
      const lineMap = new Map<number, { depth: number; scoreCp: number | null; scoreMate: number | null; pvUci: string[] }>();
      for (const row of rawText.split(/\r?\n/)) {
        const parsed = parseUciInfoPvLine(row, turn);
        if (parsed) lineMap.set(parsed.multipv, parsed);
      }
      const sorted = Array.from(lineMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => v);
      return {
        ok: true,
        depth: sorted[0]?.depth ?? 20,
        knodes: 0,
        lines: sorted.map((v) => ({ scoreCp: v.scoreCp, scoreMate: v.scoreMate, pvUci: v.pvUci })),
      };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      lines: [],
    };
  } finally {
    clearTimeout(timer);
  }
}
