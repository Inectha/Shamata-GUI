import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCoachWorksheetHtml, extractCoachWorksheetPuzzles } from '../coachWorksheetExport';
import { computeEngineAutotune } from '../engineAutotune';
import { computeEngineDisagreement } from '../gmMetrics';
import { SecondantCommentaryTracker } from '../secondantCommentary';
import { buildShamataMoveStory } from '../shamataStory';
import { isValidPieceSetId } from '../themePresets';
import {
  addCustomExportPieceSet,
  buildClassicalFanSymbolDefsSvg,
  buildStandalonePieceSvg,
  DEFAULT_EXPORT_PIECE_STYLE,
  EXPORT_PIECE_STYLES,
  getCustomExportPieceDataUri,
  getExportPieceInnerSvg,
  getExportPieceStyle,
  removeCustomExportPieceSet,
} from '../exportPieceVectors';
import { importPgnToTree } from '../gameTree';
import { renderWdlBarHtml, renderMiniBoardSvgHtml } from '../pdfDiagrams';
import { formatSanToFanHtml } from '../pdfPrintTheme';
import { buildHorizonDossierPdfHtml, buildOpponentScoutingPdfHtml } from '../pdfStudioDossiers';
import {
  filterPieceCatalog,
  getShortLicenseBadge,
  PIECE_SET_CATALOG,
} from '../pieceSetCatalog';
import { isValidPieceSetSlug, sanitizePieceSvg } from '../../../electron/pieceSetHub';
import { parseShamataStudioJson } from '../../../electron/uci/uciParsers';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const UNICODE_CHESS_RE = /[\u2654-\u265F]/;

describe('v3.1.0 WP5.7 Pre-Release Overhaul Gate', () => {
  it('ships 40+ curated piece sets metadata with zero external URLs in src/ and clean filtering', () => {
    expect(PIECE_SET_CATALOG.length).toBeGreaterThanOrEqual(40);
    const catalogSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'core', 'pieceSetCatalog.ts'),
      'utf8'
    );
    expect(catalogSrc).not.toMatch(/https?:\/\//i);
    expect(getShortLicenseBadge('GPL-2.0+')).toBe('GPL-2.0+');
    expect(getShortLicenseBadge('CC-BY-NC-SA-4.0')).toBe('CC BY-NC-SA');
    expect(getShortLicenseBadge('Apache-2.0')).toBe('Apache-2.0');

    const meridaHits = filterPieceCatalog(PIECE_SET_CATALOG, 'merida', 'classical', new Set());
    expect(meridaHits.some((e) => e.id === 'merida')).toBe(true);
    const installedHits = filterPieceCatalog(
      PIECE_SET_CATALOG,
      '',
      'installed',
      new Set(['cburnett'])
    );
    expect(installedHits.map((e) => e.id)).toEqual(['cburnett']);
  });

  it('sanitizes untrusted piece SVGs and blocks path traversal slugs in pieceSetHub', () => {
    expect(isValidPieceSetSlug('merida')).toBe(true);
    expect(isValidPieceSetSlug('kiwen-suwi')).toBe(true);
    expect(isValidPieceSetSlug('../evil')).toBe(false);
    expect(isValidPieceSetSlug('a/b')).toBe(false);
    expect(isValidPieceSetSlug('Merida')).toBe(false);
    expect(isValidPieceSetSlug('')).toBe(false);

    const malicious =
      '<?xml version="1.0"?><svg viewBox="0 0 45 45" onload="alert(1)"><script>alert(1)</script><foreignObject><div>x</div></foreignObject><path d="M0 0h10" href="https://evil.test/x"/><path fill="url(https://evil.test/g)" d="M0 0"/></svg>';
    const clean = sanitizePieceSvg(malicious);
    expect(clean).toBeTruthy();
    expect(clean!).not.toMatch(/<script|<foreignObject|onload=|javascript:|https?:\/\//i);
    expect(sanitizePieceSvg('not svg at all')).toBeNull();
    expect(sanitizePieceSvg('')).toBeNull();
  });

  it('scopes internal SVG IDs across multi-board diagrams and avoids OS Unicode in Coach Worksheet', () => {
    const a = getExportPieceInnerSvg('queen', 'b', 'chessnut', 'diag1');
    const b = getExportPieceInnerSvg('queen', 'b', 'ink_print', 'diag2');
    expect(a).toBeTruthy();
    expect(b).toContain('transform=');
    expect(a).not.toEqual(b);

    const standalone = buildStandalonePieceSvg('king', 'w', 'chessnut', 'mc-wK');
    expect(standalone).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(standalone).not.toMatch(UNICODE_CHESS_RE);

    // Built-in export styles are restricted to print-ready archival sets (ink_print default + chessnut)
    expect(DEFAULT_EXPORT_PIECE_STYLE).toBe('ink_print');
    expect(getExportPieceStyle()).toBe('ink_print');
    expect(EXPORT_PIECE_STYLES.map((s) => s.id)).toEqual(['ink_print', 'chessnut']);
    for (const style of EXPORT_PIECE_STYLES) {
      const inkKing = buildStandalonePieceSvg('king', 'b', style.id, `test-${style.id}`);
      expect(inkKing).toContain('<svg');
      expect(inkKing).toMatch(/<(?:g|path)\b/);
      expect(inkKing).not.toMatch(UNICODE_CHESS_RE);
    }

    // Custom export piece set lifecycle (add -> render PDF board & FAN defs -> remove)
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    });
    try {
      const sampleUri = 'data:image/svg+xml;base64,PHN2Zy8+';
      const added = addCustomExportPieceSet('Merida Print', {
        bN: sampleUri,
        wK: sampleUri,
        bK: sampleUri,
      });
      expect(added?.id).toBe('custom:merida-print');
      expect(getExportPieceStyle()).toBe('custom:merida-print');
      expect(getCustomExportPieceDataUri('custom:merida-print', 'knight', 'b')).toBe(sampleUri);
      expect(getCustomExportPieceDataUri('custom:merida-print', 'pawn', 'w')).toBeNull();
      const customBoard = renderMiniBoardSvgHtml(
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        180
      );
      expect(customBoard).toContain(`<image href="${sampleUri}"`);
      const fanDefs = buildClassicalFanSymbolDefsSvg('custom:merida-print');
      expect(fanDefs).toContain(`<image href="${sampleUri}"`);
      removeCustomExportPieceSet('custom:merida-print');
      expect(getExportPieceStyle()).toBe('ink_print');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }

    const pgn = `[White "Alice"]
[Black "Bob"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 1-0`;
    const tree = importPgnToTree(pgn)!;
    expect(tree).toBeTruthy();
    const puzzles = extractCoachWorksheetPuzzles(tree, 4);
    expect(puzzles.every((p) => p.ply > 6)).toBe(true);

    const html = buildCoachWorksheetHtml(tree, 'nl');
    expect(html).not.toMatch(UNICODE_CHESS_RE);
    expect(html).toContain('<svg');
    expect(html).toContain('Beter alternatief');
    expect(html).toContain('Antwoordenblad');
    expect(html).toContain('page-break-before: always');

    const museumSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'core', 'museumCardExport.ts'),
      'utf8'
    );
    expect(museumSrc).not.toMatch(UNICODE_CHESS_RE);
    expect(museumSrc).toContain('renderMuseumGameCardCanvasAsync');
    expect(museumSrc).toContain('slice(0, 4)');
  });

  it('upgrades FAN compact notation, WDL 100.0% rounding, Scouting NL charts, and multi-engine autotune', () => {
    const fan = formatSanToFanHtml('1.Nf3 1...Bg7');
    expect(fan).toContain('href="#fan-N"');
    expect(fan).toContain('href="#fan-B"');

    const boardSvg = renderMiniBoardSvgHtml(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      180,
      { showCoordinates: true, editorialBwPalette: true }
    );
    expect(boardSvg).toContain('#4A433B');
    expect(boardSvg).not.toMatch(UNICODE_CHESS_RE);

    const wdlHtml = renderWdlBarHtml(33.33, 33.33, 33.33, 'en');
    const pcts = [...wdlHtml.matchAll(/(\d+\.\d+)%/g)].slice(0, 3).map((m) => Number(m[1]));
    expect(Math.round(pcts.reduce((a, b) => a + b, 0) * 10) / 10).toBe(100);

    const scoutHtml = buildOpponentScoutingPdfHtml(
      {
        playerName: 'Rival',
        color: 'all',
        gamesCount: 20,
        wins: 10,
        draws: 5,
        losses: 5,
        scorePct: 62.5,
        avgOpponentElo: 2050,
        ecoStats: [],
        vulnerabilities: [],
        sampleGames: [],
      } as never,
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      'nl',
      {
        diagnosticReport: {
          playerName: 'Rival',
          colorFilter: 'all',
          totalGames: 20,
          totalMoves: 600,
          clockCoveragePct: 80,
          peerElo: 2000,
          dimensions: [
            {
              id: 'time_management',
              sampleSize: 20,
              minSampleSize: 10,
              confidenceTier: 'reliable',
              rawValue: 64,
              shrunkValue: 61,
              ciLower: 48,
              ciUpper: 73,
              peerBenchmark: 55,
              exampleGameIds: [],
            },
          ],
          riskSignature: {
            analyzedGames: 20,
            confidenceTier: 'reliable',
            riskAppetite: 50,
            practicalAlignment: 60,
            pressureInflicted: 55,
            clockFragility: 40,
            scoutingBullets: [],
          },
          phaseClockGrid: [
            { phase: 'opening', clockBucket: 'normal', accuracy: 88, moveCount: 120 },
            { phase: 'endgame', clockBucket: 'trouble', accuracy: 52, moveCount: 40 },
          ],
        },
      }
    );
    expect(scoutHtml).toContain('Tijdmanagement');
    expect(scoutHtml).toContain('Referentie');
    expect(scoutHtml).not.toContain('<th>Peer</th>');
    expect(scoutHtml).toContain('Tijdnood');

    const horizonHtml = buildHorizonDossierPdfHtml({
      rootFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      lang: 'nl',
      engineNames: ['Shamata NNUE'],
      config: { depthPly: 3, movetimeMs: 200, multiPv: 3, consensusMode: 'average' } as never,
      branches: [
        {
          candidateSan: 'Nf3',
          candidateUci: 'g1f3',
          directCp: 30,
          directMate: null,
          minimaxCp: -130,
          minimaxMate: null,
          swingCp: -160,
          tag: 'forced',
          principalLineSan: ['Nf3', 'd5'],
          principalLineUci: ['g1f3', 'd7d5'],
          endFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          engineScores: [],
        },
      ] as never,
    });
    expect(horizonHtml).toContain('GEDWONGEN');
    expect(horizonHtml).toContain('VALKUIL');

    const single = computeEngineAutotune({
      hardware: {
        platform: 'win32',
        arch: 'x64',
        cpuModel: 'Test CPU',
        logicalCores: 16,
        totalRamMb: 16384,
        freeRamMb: 10240,
      },
      engineName: 'Shamata',
      mode: 'analysis',
      concurrentSlots: 1,
    });
    const dual = computeEngineAutotune({
      hardware: {
        platform: 'win32',
        arch: 'x64',
        cpuModel: 'Test CPU',
        logicalCores: 16,
        totalRamMb: 16384,
        freeRamMb: 10240,
      },
      engineName: 'Shamata',
      mode: 'analysis',
      concurrentSlots: 2,
    });
    expect(dual.threads).toBeLessThan(single.threads);
    expect(dual.hashMb).toBeLessThanOrEqual(single.hashMb);
  });

  it('wires Download Hub piece-set Use Now, Pieces tab redirect, and Theme Studio installed list', () => {
    expect(isValidPieceSetId('hub:merida')).toBe(true);
    expect(isValidPieceSetId('hub:../evil')).toBe(false);

    const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.tsx'), 'utf8');
    expect(appSrc).toContain('isValidPieceSetId(saved)');
    expect(appSrc).toContain('isValidPieceSetId(set)');
    expect(appSrc).not.toContain('VALID_PIECE_SETS.has(');

    const hubSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'DownloadHubModal.tsx'),
      'utf8'
    );
    expect(hubSrc).not.toContain("sessionStorage.getItem('shamata.openHubTab')");
    expect(hubSrc).toContain('activePieceSet={pieceSet}');
    expect(hubSrc).toContain('activeBoardTheme={boardTheme}');
    expect(hubSrc).toContain('onSelectPieceSet={onChangePieceSet}');

    const topBarSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'StudioTopBar.tsx'),
      'utf8'
    );
    expect(topBarSrc).toContain("onOpenDownloadHub('pieces')");

    const themeStudioSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'ThemeStudioModal.tsx'),
      'utf8'
    );
    expect(themeStudioSrc).toContain('hubListInstalledPieceSets');
    expect(themeStudioSrc).toContain('theme-studio-installed-hub-pieces');
    expect(themeStudioSrc).toContain('activePieceSetLabel');
    expect(themeStudioSrc).toContain('export-piece-add-folder-btn');
    expect(themeStudioSrc).toContain('export-piece-promote-hub-');

    const moveSpeechSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'hooks', 'useMoveSpeech.ts'),
      'utf8'
    );
    expect(moveSpeechSrc).toContain('hasSystemVoiceForLang');
    expect(moveSpeechSrc).toContain('voiceschanged');
    expect(moveSpeechSrc).toContain('onMissingVoice');
  });

  it('delivers GM-secondant multi-engine PV disagreement, bilateral Story narratives, and motif-aware annotations', () => {
    // 1. Multi-engine disagreement with cross-MultiPV rank, 3-engine consensus & PV split
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
    const makeState = (
      id: string,
      name: string,
      lines: Array<{ uci: string[]; san: string[]; cp: number; depth?: number }>
    ) =>
      ({
        engineId: id,
        name,
        fen,
        depth: lines[0].depth ?? 18,
        seldepth: 24,
        nodes: 100000,
        nps: 500000,
        status: 'analyzing',
        lines: lines.map((l, idx) => ({
          multipv: idx + 1,
          depth: l.depth ?? 18,
          scoreCp: l.cp,
          scoreMate: null,
          uciMoves: l.uci,
          sanMoves: l.san,
        })),
        infoStrings: [],
      }) as never;

    const dis3 = computeEngineDisagreement(
      [
        makeState('e1', 'Shamata', [
          { uci: ['f8c5', 'c2c3', 'g8f6', 'd2d3'], san: ['Bc5', 'c3', 'Nf6', 'd3'], cp: 20 },
          { uci: ['g8f6', 'd2d3', 'f8e7'], san: ['Nf6', 'd3', 'Be7'], cp: 15 },
        ]),
        makeState('e2', 'Stockfish', [
          { uci: ['g8f6', 'f3g5', 'd7d5', 'e4d5'], san: ['Nf6', 'Ng5', 'd5', 'exd5'], cp: -55 },
          { uci: ['f8c5', 'c2c3', 'g8f6'], san: ['Bc5', 'c3', 'Nf6'], cp: 12 },
        ]),
        makeState('e3', 'Lc0', [
          { uci: ['f8c5', 'c2c3', 'g8f6'], san: ['Bc5', 'c3', 'Nf6'], cp: 18 },
        ]),
      ],
      'nl',
      fen
    );
    expect(dis3.hasDisagreement).toBe(true);
    expect(dis3.bullets?.length).toBeGreaterThanOrEqual(2);
    expect(dis3.bullets?.join(' ')).toContain('2 van 3');
    expect(dis3.bullets?.join(' ')).toContain('#2');

    // Same top move, diverging PV ply detection
    const sameMoveSplit = computeEngineDisagreement(
      [
        makeState('e1', 'Shamata', [{ uci: ['f8c5', 'c2c3', 'g8f6'], san: ['Bc5', 'c3', 'Nf6'], cp: 10 }]),
        makeState('e2', 'Stockfish', [{ uci: ['f8c5', 'd2d3', 'g8f6'], san: ['Bc5', 'd3', 'Nf6'], cp: -55 }]),
      ],
      'nl',
      fen
    );
    expect(sameMoveSplit.bestMoveDiffers).toBe(false);
    expect(sameMoveSplit.bullets?.join(' ')).toContain('Splitsing op halve zet 2');

    // 2. Bilateral Story narrative (Black to move with threat_move & zero leaked English)
    const storyNl = buildShamataMoveStory(
      {
        sharpness: 70,
        sharpness_label: 'Sharp',
        sharpness_tier: 'sharp',
        theme: 'king_attack',
        engine_move: 'g8f6',
        human_move: 'f8c5',
        threat_move: 'f3g5',
        obj_wdl: [280, 420, 300],
        human_wdl: [350, 400, 250],
        candidates: [
          {
            move: 'g8f6',
            obj_cp: 20,
            practical_cp: -10,
            risk: 58,
            computer_move: true,
            depth_jump: 10,
            opp_gap: 30,
            reason: 'deep tactical tightrope',
            pv: ['g8f6', 'f3g5', 'd7d5', 'e4d5'],
          },
          {
            move: 'f8c5',
            obj_cp: 15,
            practical_cp: 25,
            risk: 28,
            computer_move: false,
            depth_jump: 0,
            opp_gap: 10,
            reason: 'solid',
            pv: ['f8c5', 'c2c3', 'g8f6'],
          },
        ],
      },
      fen,
      'nl'
    );
    expect(storyNl.sideToMove).toBe('b');
    expect(storyNl.headline).toContain('Zwart');
    expect(storyNl.threatNote).toBeTruthy();
    expect(storyNl.threatNote).toContain('Dreiging van Wit');
    expect(storyNl.choiceSummary).toContain('risico');
    expect(storyNl.candidateStories[0].summary).not.toMatch(/deep tactical tightrope/i);

    // 3. SecondantCommentaryTracker: motif-aware blunder + strong find highlight (no circular dep)
    const tracker = new SecondantCommentaryTracker();
    const forkEv = {
      id: 'fork' as const,
      plyIndex: 1,
      actorSquare: 'c6',
      targetSquares: ['e1', 'a1'],
    };
    const err = tracker.evaluateMove(
      {
        ply: 20,
        moveNumber: 10,
        isWhiteMove: true,
        san: 'Re1',
        uci: 'f1e1',
        classification: 'blunder',
        beforeFen: fen,
        afterFen: fen,
        beforeCpWhite: 30,
        afterCpWhite: -280,
        beforeMateWhite: null,
        afterMateWhite: null,
        beforeLabel: '+0.30',
        afterLabel: '-2.80',
        lossCp: 310,
        bestMoveUci: 'd2d3',
        beforePvUci: ['d2d3', 'g8f6'],
        afterPvUci: ['g8f6', 'd2d3'],
        punishMotifs: [forkEv],
        missedMotifs: [forkEv],
      },
      'nl'
    );
    expect(err.broadcastComment).toContain('vork');
    expect(err.refutationClause).toContain('vork');

    const strongBlack = tracker.evaluateStrongMove(
      {
        ply: 22,
        moveNumber: 11,
        isWhiteMove: false,
        san: 'Nc6',
        beforeFen: fen,
        pvUci: ['g8f6', 'd2d3'],
        motifs: [forkEv],
        sharpness: 65,
      },
      'nl'
    );
    expect(strongBlack).toContain('vork');
  });

  it('surfaces all SHAMATA_JSON v2 fields without mutating human_move and contains zero living GM names', () => {
    const rawLine =
      'info string SHAMATA_JSON ' +
      JSON.stringify({
        schema_version: 2,
        live: false,
        depth: 18,
        sharpness: 68,
        sharpness_label: 'Sharp',
        sharpness_tier: 'sharp',
        obj_wdl: [450, 350, 200],
        human_wdl: [390, 340, 270],
        engine_move: 'f2f4',
        human_move: 'c3d5',
        tb_hit: true,
        time_pressure: 45,
        limit_strength: true,
        elo: 1850,
        sparring_focus: 'Tactics',
        tension_cp: 95,
        theme: 'attack',
        piece_eval: [
          { sq: 'e3', color: 'w', piece: 'b', delta_cp: 472 },
          { sq: 'e6', color: 'b', piece: 'b', delta_cp: -464 },
          { sq: 'b3', color: 'w', piece: 'n', delta_cp: 255 },
          { sq: 'd1', color: 'w', piece: 'r', delta_cp: 531 },
        ],
        candidates: [
          {
            move: 'f2f4',
            obj_cp: 85,
            practical_cp: 55,
            risk: 52,
            depth_jump: 12,
            own_gap: 95,
            opp_gap: 40,
            volatility_cp: 85,
            tension_cp: 88,
            root_nodes: 50000,
            computer_move: true,
            theme: 'attack',
            pv: ['f2f4', 'e5f4', 'e3f4'],
            reason: 'sharp',
          },
          {
            move: 'c3d5',
            obj_cp: 20,
            practical_cp: 40,
            risk: 25,
            depth_jump: 0,
            own_gap: 10,
            opp_gap: 15,
            volatility_cp: 20,
            tension_cp: 40,
            root_nodes: 45000,
            computer_move: false,
            theme: 'central_control',
            pv: ['c3d5', 'f6d5', 'e4d5'],
            reason: 'solid',
          },
        ],
      });

    const parsed = parseShamataStudioJson(rawLine);
    expect(parsed).not.toBeNull();
    expect(parsed?.tension_cp).toBe(95);
    expect(parsed?.theme).toBe('attack');
    expect(parsed?.tb_hit).toBe(true);
    expect(parsed?.time_pressure).toBe(45);
    expect(parsed?.limit_strength).toBe(true);
    expect(parsed?.elo).toBe(1850);
    expect(parsed?.sparring_focus).toBe('Tactics');
    expect(parsed?.human_move).toBe('c3d5');
    expect(parsed?.candidates[0].own_gap).toBe(95);
    expect(parsed?.candidates[0].volatility_cp).toBe(85);
    expect(parsed?.candidates[0].tension_cp).toBe(88);
    expect(parsed?.candidates[0].root_nodes).toBe(50000);
    expect(parsed?.candidates[1].theme).toBe('central_control');

    const fen = 'r2q1rk1/1p2bppp/p1npbn2/4p3/4P3/1NN1B3/PPPQBPPP/2KR3R w - - 4 18';
    const storyNl = buildShamataMoveStory(parsed!, fen, 'nl');
    expect(storyNl.pieceImpactSummary).toContain('Sleutelstukken');
    expect(storyNl.pieceImpactSummary).toContain('witte loper op e3 (+1.42)');
    expect(storyNl.pieceImpactSummary).toContain('Passief stuk');
    expect(storyNl.pieceImpactSummary).toContain('wit paard op b3 (-0.65)');

    const signalsNl = (storyNl.positionSignals ?? []).join(' ');
    expect(signalsNl).toContain('Syzygy-tablebase');
    expect(signalsNl).toContain('95 cp');
    expect(signalsNl).toContain('Tijdnood-model');
    expect(signalsNl).toContain('Elo 1850');
    expect(signalsNl).toContain('Tactiek');

    expect(storyNl.candidateStories[0].summary).toContain('enige volwaardige zet');
    expect(storyNl.candidateStories[0].summary).toContain('schommelende variant');
    expect(storyNl.candidateStories[1].boardBadge).toBe('H');
    expect(storyNl.candidateStories[1].badgeKind).toBe('human');
    expect(storyNl.candidateStories[1].summary).toContain('rekentijd');
    expect(storyNl.candidateStories[1].motifTags).toContain('Centrumcontrole en ruimte');
    expect(storyNl.candidateStories[1].motifTags?.join(' ')).not.toContain('central_control');
    expect(parsed?.human_move).toBe('c3d5');

    // Candidate-only tension_cp fallback (matches live shamata.exe payload)
    const candOnlyReport = { ...parsed!, tension_cp: undefined };
    const candOnlyStory = buildShamataMoveStory(candOnlyReport, fen, 'nl');
    expect((candOnlyStory.positionSignals ?? []).join(' ')).toContain('88 cp');

    const storyEn = buildShamataMoveStory(parsed!, fen, 'en');
    expect(storyEn.pieceImpactSummary).toContain('Key pieces');
    expect(storyEn.pieceImpactSummary).toContain('White bishop on e3 (+1.42)');
    expect(storyEn.pieceImpactSummary).toContain('Passive piece');
    expect(storyEn.pieceImpactSummary).toContain('White knight on b3 (-0.65)');
    expect(storyEn.candidateStories[0].summary).toContain('only-move lifeline');
    expect(storyEn.candidateStories[0].summary).toContain('volatile line');
    expect(storyEn.candidateStories[1].summary).toContain('heavy search effort');

    // Zero leaked English terms in Dutch story
    const combinedNl = [
      storyNl.headline,
      storyNl.practicalSummary,
      storyNl.choiceSummary,
      storyNl.pieceImpactSummary ?? '',
      signalsNl,
      ...storyNl.candidateStories.map((c) => `${c.summary} ${(c.motifTags ?? []).join(' ')}`),
    ].join(' ');
    expect(combinedNl).not.toMatch(/only-move|volatile line|central_control|deep tactical|Syzygy tablebase hit/i);

    // Zero living GM names across concept docs, commentary core, and Studio UI components
    const guardedFiles = [
      'SHAMATA_CONCEPT.md',
      'src/core/secondantCommentary.ts',
      'src/core/shamataStory.ts',
      'src/core/gmMetrics.ts',
      'src/components/ShamataStoryPanel.tsx',
      'src/components/ShamataStudioPanel.tsx',
      'src/components/UnifiedInsightPanel.tsx',
    ];
    for (const relPath of guardedFiles) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
      expect(content, `${relPath} must not reference Svidler or Leko`).not.toMatch(/Svidler|Leko/i);
    }
  });
});
