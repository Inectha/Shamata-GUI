import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoardArrowsLayer } from '../../components/board/BoardArrowsLayer';
import { MultiEnginePanel } from '../../components/MultiEnginePanel';
import { DEFAULT_CLOUD_ENGINES, queryCloudEngine } from '../cloudEngine';
import type { EngineLiveState } from '../../types/chess';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('Cloud Engine Cache-Miss UX & Board Arrow Legibility', () => {
  it('classifies Lichess 200 -> cached, 404 -> not_found, 429 -> error, and ChessDB hit/miss', async () => {
    const lichessCfg = { ...DEFAULT_CLOUD_ENGINES[0], enabled: true };
    const chessDbCfg = { ...DEFAULT_CLOUD_ENGINES[1], enabled: true };

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        depth: 42,
        knodes: 9000,
        pvs: [{ moves: 'e2e4 e7e5', cp: 25 }],
      }),
    }) as typeof fetch;
    const hit = await queryCloudEngine(lichessCfg, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 101');
    expect(hit.cloudLookupState).toBe('cached');
    expect(hit.lines).toHaveLength(1);

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
    }) as typeof fetch;
    const miss = await queryCloudEngine(lichessCfg, '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 102');
    expect(miss.status).toBe('ready');
    expect(miss.cloudLookupState).toBe('not_found');
    expect(miss.detectedName).not.toMatch(/niet gecachet/i);

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 429,
    }) as typeof fetch;
    const rateLimited = await queryCloudEngine(lichessCfg, '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 103');
    expect(rateLimited.status).toBe('error');
    expect(rateLimited.cloudLookupState).toBe('error');
    expect(rateLimited.error).toBe('RATE_LIMIT_429');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 'unknown', moves: [] }),
    }) as typeof fetch;
    const cdbMiss = await queryCloudEngine(chessDbCfg, '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 104');
    expect(cdbMiss.cloudLookupState).toBe('not_found');
  });

  it('never displays "Engine calculating position..." on cloud cache-miss or error in EN or NL', () => {
    const cloudCfg = { ...DEFAULT_CLOUD_ENGINES[0], enabled: true };
    const baseProps = {
      fen: '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25',
      analysisFen: '1bRr2k1/5pp1/1q2b2p/np2p3/4N3/3PPNP1/5PBP/1Q1R2K1 b - - 0 25',
      isThreatMode: false,
      isAnalyzing: true,
      blindCalcMode: false,
      showXRay: false,
      telemetry: null,
      horizonRunning: false,
      horizonStatus: null,
      horizonBranches: [],
      flipped: false,
      pieceSet: 'atelier' as const,
      boardTheme: 'walnut' as const,
      engineConfigs: [],
      engineStates: [],
      cloudEngineConfigs: [cloudCfg],
      onToggleAnalysis: () => {},
      onToggleBlindCalc: () => {},
      onToggleEngineEnabled: () => {},
      onRunHorizonExplore: () => {},
      onOpenEngineManager: () => {},
      onInsertPvLine: () => {},
    };

    const notFoundState: EngineLiveState = {
      engineId: cloudCfg.id,
      name: cloudCfg.name,
      color: cloudCfg.color,
      status: 'ready',
      fen: baseProps.analysisFen,
      depth: 0,
      nodes: 0,
      nps: 0,
      lines: [],
      cloudLookupState: 'not_found',
    };
    const loadingState: EngineLiveState = { ...notFoundState, status: 'analyzing', cloudLookupState: 'loading' };
    const errState: EngineLiveState = { ...notFoundState, status: 'error', error: 'RATE_LIMIT_429', cloudLookupState: 'error' };

    const enMiss = renderToStaticMarkup(React.createElement(MultiEnginePanel, { ...baseProps, lang: 'en', cloudEngineStates: [notFoundState] }));
    expect(enMiss).toContain('NO CACHE');
    expect(enMiss).not.toContain('Engine calculating position...');

    const nlMiss = renderToStaticMarkup(React.createElement(MultiEnginePanel, { ...baseProps, lang: 'nl', cloudEngineStates: [notFoundState] }));
    expect(nlMiss).toContain('GEEN CACHE');
    expect(nlMiss).not.toContain('Engine berekent stelling...');

    const enLoading = renderToStaticMarkup(React.createElement(MultiEnginePanel, { ...baseProps, lang: 'en', cloudEngineStates: [loadingState] }));
    expect(enLoading).toContain('LOOKUP');
    expect(enLoading).toContain('Looking up position in cloud cache...');

    const enErr = renderToStaticMarkup(React.createElement(MultiEnginePanel, { ...baseProps, lang: 'en', cloudEngineStates: [errState] }));
    expect(enErr).toContain('rate limit');
    expect(enErr).not.toContain('Engine calculating position...');
  });

  it('places short 1-square arrow badge at square border midpoint with crisp opacity >= 0.8 and renders 1·H/2·H labels', () => {
    const html = renderToStaticMarkup(
      React.createElement(BoardArrowsLayer, {
        flipped: false,
        hasActiveRefutation: false,
        refutationArrows: [],
        allArrows: [
          { from: 'c3', to: 'c8', color: '#C99A5B', opacity: 0.85, width: 14, label: '1', displayLabel: '1·H', kind: 'engine' },
          { from: 'b1', to: 'b4', color: '#56B4E9', opacity: 0.88, width: 12, dashed: true, label: '2', displayLabel: '2·H', kind: 'human' },
          { from: 'd3', to: 'd4', color: '#C99A5B', opacity: 0.3, width: 7, label: '3', kind: 'engine' },
        ],
      })
    );
    expect(html).toContain('data-layer="shafts"');
    expect(html).toContain('data-layer="badges"');
    expect(html).toContain('1·H');
    expect(html).toContain('2·H');
    // Badge '3' opacity must NOT stay at 0.3 (floor >= 0.8)
    expect(html).toMatch(/opacity="0\.8"[^>]*data-badge-text="3"/);
    // d3 -> d4 (unflipped): row 4..3 => border y=500 (rect height=18 => y=491)
    expect(html).toContain('y="491"');
  });

  it('separates collinear horizontal arrow badges (1·H d1->h1 and 3 d1->g1) with >= 4px bounding-box gap', () => {
    const html = renderToStaticMarkup(
      React.createElement(BoardArrowsLayer, {
        flipped: false,
        hasActiveRefutation: false,
        refutationArrows: [],
        allArrows: [
          { from: 'd1', to: 'h1', color: '#C99A5B', opacity: 0.9, width: 14, label: '1', displayLabel: '1·H', kind: 'engine' },
          { from: 'd1', to: 'g1', color: '#9A938A', opacity: 0.65, width: 10, label: '3', kind: 'engine' },
        ],
      })
    );
    const parseRect = (label: string) => {
      const m = html.match(
        new RegExp(`data-badge-text="${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>[\\s\\S]*?<rect[^>]*\\sx="([^"]+)"[^>]*\\swidth="([^"]+)"`)
      );
      expect(m, `Missing badge rect for ${label}`).not.toBeNull();
      const x = Number(m![1]);
      const width = Number(m![2]);
      return { left: x, right: x + width };
    };
    const b1 = parseRect('1·H');
    const b3 = parseRect('3');
    const gap = Math.max(b3.left - b1.right, b1.left - b3.right);
    expect(gap).toBeGreaterThanOrEqual(4);
  });
});
