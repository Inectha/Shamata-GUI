import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  detectHostSimdTier,
  resolveBestBundledEngineBinary,
} from '../../../electron/uci/uciDiscovery';
import {
  queryRemoteUciEndpoint,
  validateRemoteUciEndpoint,
} from '../../../electron/uci/remoteUciClient';
import { PIECE_SETS } from '../../components/ChessPieces';
import { VALID_PIECE_SETS } from '../themePresets';
import { CHESSNUT_PIECES_SVG } from '../bundledClassicalPiecesSvg';
import {
  createHorizonBatchQueue,
  runHorizonBatchQueueSequential,
} from '../horizonBatchQueue';
import { analyzeMultiGameErrorPatterns } from '../multiGameErrorPatterns';
import {
  analyzeRepertoireAntiPrep,
  isHighAntiPrepRiskDeviation,
} from '../repertoireAntiPrep';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function encodeServerTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8');
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  }
  const head = Buffer.alloc(4);
  head[0] = 0x81;
  head[1] = 126;
  head.writeUInt16BE(payload.length, 2);
  return Buffer.concat([head, payload]);
}

describe('v2.6.0 — Multi-Arch CPU Selection, Remote-UCI WS, Pro-Workflows, Minimal Set & Pages Hub', () => {
  it('selects optimal SIMD tier and falls back cleanly to available bundled binaries', () => {
    expect(detectHostSimdTier({ arch: 'arm64', envTier: '' })).toBe('arm64-neon');
    expect(detectHostSimdTier({ arch: 'x64', cpuModel: 'AMD Ryzen 9 7950X Zen 4', envTier: '' })).toBe('avx512');
    expect(detectHostSimdTier({ arch: 'x64', cpuModel: 'Intel Celeron N4020', envTier: '' })).toBe('x86-64-v2');
    expect(detectHostSimdTier({ arch: 'x64', cpuModel: 'Intel Core i5-12400', envTier: '' })).toBe('avx2');
    expect(detectHostSimdTier({ envTier: 'x86-64-v2' })).toBe('x86-64-v2');

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shamata-simd-'));
    try {
      const binName = process.platform === 'win32' ? 'shamata.exe' : 'shamata';
      fs.writeFileSync(path.join(tmp, binName), 'stub');
      expect(resolveBestBundledEngineBinary(tmp, 'avx512')).toBe(path.join(tmp, binName));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('enforces Remote-UCI TLS/loopback policy and completes a loopback WebSocket UCI search', async () => {
    expect(validateRemoteUciEndpoint('ws://public.example.com/uci').ok).toBe(false);
    expect(validateRemoteUciEndpoint('https://user:pass@example.com/uci').ok).toBe(false);
    expect(validateRemoteUciEndpoint('wss://engine.example.com/uci').ok).toBe(true);
    expect(validateRemoteUciEndpoint('ws://127.0.0.1:9999/uci').ok).toBe(true);
    expect(validateRemoteUciEndpoint('http://192.168.1.40:8080/eval').ok).toBe(true);
    const crlfRes = await queryRemoteUciEndpoint({
      endpointUrl: 'ws://127.0.0.1:9999/uci',
      apiKey: 'tok\r\nX-Injected: 1',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      multiPv: 1,
    });
    expect(crlfRes.ok).toBe(false);

    const server = http.createServer();
    server.on('upgrade', (req, socket) => {
      const key = req.headers['sec-websocket-key'];
      const accept = crypto
        .createHash('sha1')
        .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
        .digest('base64');
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`
      );
      socket.on('data', (chunk: Buffer) => {
        const len = chunk[1] & 0x7f;
        const mask = chunk.subarray(2, 6);
        const body = Buffer.from(chunk.subarray(6, 6 + len));
        for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
        const msg = body.toString('utf8');
        if (msg.includes('uci')) {
          socket.write(encodeServerTextFrame('id name MockRemote\nuciok\n'));
        } else if (msg.includes('isready')) {
          socket.write(encodeServerTextFrame('readyok\n'));
        } else if (msg.includes('go ')) {
          socket.write(
            encodeServerTextFrame(
              'info depth 12 multipv 1 score cp 34 pv e2e4 e7e5\nbestmove e2e4\n'
            )
          );
        } else if (msg.includes('quit')) {
          socket.destroy();
        }
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    try {
      const port = (server.address() as { port: number }).port;
      const res = await queryRemoteUciEndpoint({
        endpointUrl: `ws://127.0.0.1:${port}/uci`,
        apiKey: 'secret-token',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        multiPv: 1,
        movetimeMs: 250,
      });
      expect(res.ok).toBe(true);
      expect(res.depth).toBe(12);
      expect(res.lines[0]?.scoreCp).toBe(34);
      expect(res.lines[0]?.pvUci).toEqual(['e2e4', 'e7e5']);
    } finally {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('computes Repertoire Health / Anti-Prep risk and runs Horizon Batch Queue strictly sequentially', async () => {
    expect(isHighAntiPrepRiskDeviation({ games: 4, maxElo: 1800 })).toBe(true);
    expect(isHighAntiPrepRiskDeviation({ games: 1, maxElo: 2300 })).toBe(true);
    expect(isHighAntiPrepRiskDeviation({ games: 1, maxElo: 1700 })).toBe(false);

    const rep = analyzeRepertoireAntiPrep(
      {
        id: 'ch1',
        title: 'London',
        side: 'w',
        pgn: '[Event "Study"]\n\n1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3 Nc6 *',
        notes: '',
        updatedAt: 0,
      },
      null,
      null,
      'nl'
    );
    expect(rep.healthScore).toBeGreaterThanOrEqual(0);
    expect(rep.healthScore).toBeLessThanOrEqual(100);
    expect(rep.coachingNote.length).toBeGreaterThan(10);

    let concurrent = 0;
    let maxConcurrent = 0;
    const queue = createHorizonBatchQueue([
      { id: 'q1', fen: 'f1', label: 'A', source: 'manual', status: 'pending' },
      { id: 'q2', fen: 'f2', label: 'B', source: 'manual', status: 'pending' },
      { id: 'q3', fen: 'f3', label: 'C', source: 'manual', status: 'pending' },
    ]);
    let pauseAfterFirst = false;
    const paused = await runHorizonBatchQueueSequential(
      queue,
      async (item) => {
        concurrent += 1;
        maxConcurrent = Math.max(maxConcurrent, concurrent);
        await new Promise((r) => setTimeout(r, 15));
        concurrent -= 1;
        if (item.id === 'q1') pauseAfterFirst = true;
        return { bestScoreCp: 42, topMoveUci: 'e2e4' };
      },
      { isPaused: () => pauseAfterFirst, isCancelled: () => false }
    );
    expect(maxConcurrent).toBe(1);
    expect(paused.paused).toBe(true);
    expect(paused.completedCount).toBe(1);

    const resumed = await runHorizonBatchQueueSequential(
      paused,
      async () => ({ bestScoreCp: 10, topMoveUci: 'd2d4' }),
      { isPaused: () => false, isCancelled: () => false }
    );
    expect(resumed.completedCount).toBe(3);
  });

  it('aggregates 25-game multi-game error patterns across phase x clock-bucket', () => {
    const games = Array.from({ length: 25 }, (_, i) => ({
      id: `g${i}`,
      white: 'Hero',
      black: 'Rival',
      result: '1-0',
      pgn: '[White "Hero"]\n[Black "Rival"]\n\n1. e4 {[%clk 0:05:00]} e5 2. Nf3 {[%clk 0:00:45]} Nc6 3. Bb5? {[%clk 0:00:30]} a6 4. Ba4?? {[%clk 0:00:15]} Nf6 1-0',
    }));
    const report = analyzeMultiGameErrorPatterns(games, 'Hero', 'en', 50);
    expect(report.analyzedGames).toBe(25);
    expect(report.worstCell?.clockBucket).toBe('scramble');
    expect(report.topLeakSummary).toContain('scramble');
  });

  it('ships complete 12-piece classical bundled set and CSP-safe GitHub Pages hub', () => {
    expect(PIECE_SETS.some((s) => s.id === 'chessnut')).toBe(true);
    expect(PIECE_SETS.some((s) => s.id === 'spatial')).toBe(true);
    expect(PIECE_SETS.every((p) => VALID_PIECE_SETS.has(p.id as never))).toBe(true);
    for (const id of ['wK', 'wQ', 'wB', 'wN', 'wR', 'wP', 'bK', 'bQ', 'bB', 'bN', 'bR', 'bP']) {
      expect(CHESSNUT_PIECES_SVG[id]).toBeTruthy();
    }
    const hubHtml = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'site', 'index.html'), 'utf8');
    expect(hubHtml).toContain("script-src 'self'");
    expect(hubHtml).toMatch(/58\.3\d*M/);
    const banned = new RegExp(`\\b(?:${['shred' + 'der', 'fri' + 'tz'].join('|')})\\b`, 'i');
    expect(hubHtml).not.toMatch(banned);
  });
});
