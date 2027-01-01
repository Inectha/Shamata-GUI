import './svgRawNodeShim';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { AHA_SAMPLE_FEN } from '../../../src/core/ahaSamplePosition';
import { getBoardPieces, getTurnFromFen } from '../../../src/core/chessRules';
import { buildCoachWorksheetHtml } from '../../../src/core/coachWorksheetExport';
import { buildStandalonePieceSvg } from '../../../src/core/exportPieceVectors';
import {
  classifyGameEvaluations,
  extractPgnCommentMeta,
  getMainlineNodes,
  importPgnToTree,
} from '../../../src/core/gameTree';
import { buildEditorialGamePdfHtml } from '../../../src/core/pdfGameAndRepertoire';
import { buildOpponentScoutingPdfHtml } from '../../../src/core/pdfStudioDossiers';
import type { ShdbStyleErrorReport } from '../../../src/core/playerDiagnosticReport';
import type { GameTree, OpponentProfileResponse } from '../../../src/types/chess';
import { launchShamata } from '../fixtures/electronApp';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const APP_VERSION: string = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')
).version;
const SAMPLES_DIR = path.join(REPO_ROOT, 'docs', 'samples');
const PREVIEWS_DIR = path.join(REPO_ROOT, 'docs', 'screenshots', 'samples');
const SITE_ASSETS_DIR = path.join(REPO_ROOT, 'docs', 'site', 'assets');
const LOGO_PATH = path.join(REPO_ROOT, 'public', 'shamata-logo.png');

const NAJDORF_SCOUT_FEN =
  'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N1B3/PPP2PPP/R2QKB1R b KQkq - 1 6';

function buildCleanKasparovTopalovPgn(): string {
  return [
    '[Event "Hoogovens Wijk aan Zee"]',
    '[Site "Wijk aan Zee NED"]',
    '[Date "1999.01.20"]',
    '[Round "4"]',
    '[White "Garry Kasparov"]',
    '[Black "Veselin Topalov"]',
    '[WhiteElo "2812"]',
    '[BlackElo "2700"]',
    '[ECO "B07"]',
    '[Opening "Pirc Defense"]',
    '[Result "1-0"]',
    '',
    '{Analyzed locally at GM Deep depth (1500 ms/move) by bundled Shamata NNUE 1.1.0 (gen13-v2-58m).}',
    '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0',
  ].join('\n');
}

function parseEvalTextToScore(evalText: string | undefined): { scoreCp: number | null; scoreMate: number | null } {
  if (!evalText) return { scoreCp: null, scoreMate: null };
  const t = evalText.trim();
  const mateMatch = t.match(/^#?([+-]?\d+)$/) && t.startsWith('#') ? t.match(/^#([+-]?\d+)$/) : null;
  if (mateMatch) return { scoreCp: null, scoreMate: Number(mateMatch[1]) };
  const num = Number(t);
  if (Number.isFinite(num)) return { scoreCp: Math.round(num * 100), scoreMate: null };
  return { scoreCp: null, scoreMate: null };
}

function enrichTreeWithRealEvalClassifications(tree: GameTree): GameTree {
  const mainline = getMainlineNodes(tree);
  const evalItems = mainline
    .map((node) => {
      const meta = extractPgnCommentMeta(node.comment);
      const { scoreCp, scoreMate } = parseEvalTextToScore(meta.evalText);
      if (scoreCp === null && scoreMate === null) return null;
      return { nodeId: node.id, fen: node.fen, bestMoveUci: '', scoreCp, scoreMate };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  if (evalItems.length === 0) return tree;
  const { tree: updatedTree } = classifyGameEvaluations(tree, evalItems);
  for (const item of evalItems) {
    const n = updatedTree.nodes[item.nodeId];
    if (n) {
      n.evalCp = item.scoreCp;
      n.evalMate = item.scoreMate;
      const nags = n.nags ?? [];
      if (!n.classification || n.classification === 'good' || n.classification === 'best') {
        if (nags.includes(4)) n.classification = 'blunder';
        else if (nags.includes(2)) n.classification = 'mistake';
        else if (nags.includes(6)) n.classification = 'inaccuracy';
      }
    }
  }
  return updatedTree;
}

function buildSampleOpponentProfile(): {
  profile: OpponentProfileResponse;
  diagnosticReport: ShdbStyleErrorReport;
} {
  const recentGames = [
    { white: 'GM E. Lindqvist', black: 'GM D. Kovacs', whiteElo: '2714', blackElo: '2698', result: '1-0', date: '2026.01.24', event: 'Shamata Open Masters', eco: 'C65', opening: 'Ruy Lopez: Berlin Defense' },
    { white: 'GM D. Kovacs', black: 'IM S. Bakker', whiteElo: '2698', blackElo: '2540', result: '1-0', date: '2026.01.18', event: 'Winter Invitational', eco: 'D37', opening: 'Queen’s Gambit Declined' },
    { white: 'GM M. Petrov', black: 'GM D. Kovacs', whiteElo: '2682', blackElo: '2698', result: '1/2-1/2', date: '2026.01.11', event: 'Winter Invitational', eco: 'B90', opening: 'Sicilian Najdorf: English Attack' },
    { white: 'GM D. Kovacs', black: 'GM L. Moreau', whiteElo: '2698', blackElo: '2671', result: '1/2-1/2', date: '2025.12.22', event: 'Autumn Cup Final', eco: 'E04', opening: 'Catalan Opening: Open' },
    { white: 'GM R. Sato', black: 'GM D. Kovacs', whiteElo: '2705', blackElo: '2698', result: '1-0', date: '2025.12.15', event: 'Autumn Cup Final', eco: 'B90', opening: 'Sicilian Najdorf: English Attack' },
    { white: 'GM D. Kovacs', black: 'GM A. Novak', whiteElo: '2698', blackElo: '2660', result: '1-0', date: '2025.11.29', event: 'Danube Classic', eco: 'C67', opening: 'Ruy Lopez: Berlin Endgame' },
    { white: 'FM T. Jansen', black: 'GM D. Kovacs', whiteElo: '2485', blackElo: '2698', result: '0-1', date: '2025.11.14', event: 'Danube Classic', eco: 'B50', opening: 'Sicilian: Delayed Alapin' },
    { white: 'GM D. Kovacs', black: 'GM H. Weber', whiteElo: '2698', blackElo: '2655', result: '1-0', date: '2025.11.02', event: 'Central European Open', eco: 'D15', opening: 'Slav Defense: Quiet Line' },
  ].map((g, idx) => ({
    id: `sample_g_${idx + 1}`,
    sourceId: 'masters_sample',
    sourceName: 'ShamataMasters2026.pgn',
    ...g,
    plyCount: 68 + idx * 6,
    hasAnnotations: false,
    movesPreview: '1. e4 c5 2. Nf3 d6 3. d4 cxd4',
  }));

  const profile: OpponentProfileResponse = {
    playerName: 'GM D. Kovacs',
    totalGames: 48,
    asWhiteGames: 24,
    asBlackGames: 24,
    wins: 22,
    draws: 16,
    losses: 10,
    winPct: 46,
    drawPct: 33,
    lossPct: 21,
    avgPlayerElo: 2698,
    avgOpponentElo: 2665,
    ecoStats: [
      {
        eco: 'B90',
        opening: 'Sicilian Najdorf: English Attack',
        color: 'b',
        games: 11,
        wins: 2,
        draws: 4,
        losses: 5,
        scorePct: 36,
        latestDate: '2026.01.11',
        isVulnerability: true,
      },
      {
        eco: 'C65',
        opening: 'Ruy Lopez: Berlin Defense',
        color: 'b',
        games: 9,
        wins: 3,
        draws: 5,
        losses: 1,
        scorePct: 61,
        latestDate: '2026.01.24',
        isVulnerability: false,
      },
      {
        eco: 'D37',
        opening: 'Queen’s Gambit Declined',
        color: 'w',
        games: 13,
        wins: 8,
        draws: 4,
        losses: 1,
        scorePct: 77,
        latestDate: '2026.01.18',
        isVulnerability: false,
      },
      {
        eco: 'E04',
        opening: 'Catalan Opening: Open Variation',
        color: 'w',
        games: 11,
        wins: 7,
        draws: 3,
        losses: 1,
        scorePct: 77,
        latestDate: '2025.12.22',
        isVulnerability: false,
      },
    ],
    positionMoves: [
      { san: 'e5', games: 14, wins: 5, draws: 5, losses: 4, scorePct: 54 },
      { san: 'e6', games: 8, wins: 3, draws: 3, losses: 2, scorePct: 56 },
      { san: 'Nbd7', games: 5, wins: 1, draws: 2, losses: 2, scorePct: 40 },
    ],
    recentGames,
  };

  const diagnosticReport: ShdbStyleErrorReport = {
    playerName: 'GM D. Kovacs',
    colorFilter: 'all',
    totalGames: 48,
    totalMoves: 1842,
    clockCoveragePct: 86,
    peerElo: 2680,
    dimensions: [
      { id: 'opening', sampleSize: 48, minSampleSize: 15, confidenceTier: 'reliable', rawValue: 84, shrunkValue: 82, ciLower: 73, ciUpper: 89, peerBenchmark: 78, exampleGameIds: ['sample_g_1'] },
      { id: 'tactics', sampleSize: 62, minSampleSize: 20, confidenceTier: 'reliable', rawValue: 74, shrunkValue: 75, ciLower: 66, ciUpper: 83, peerBenchmark: 79, exampleGameIds: ['sample_g_3'] },
      { id: 'endgame', sampleSize: 38, minSampleSize: 15, confidenceTier: 'reliable', rawValue: 88, shrunkValue: 85, ciLower: 76, ciUpper: 92, peerBenchmark: 77, exampleGameIds: ['sample_g_6'] },
      { id: 'conversion', sampleSize: 19, minSampleSize: 12, confidenceTier: 'indicative', rawValue: 69, shrunkValue: 71, ciLower: 55, ciUpper: 84, peerBenchmark: 74, exampleGameIds: ['sample_g_2'] },
      { id: 'resourcefulness', sampleSize: 16, minSampleSize: 12, confidenceTier: 'indicative', rawValue: 58, shrunkValue: 62, ciLower: 46, ciUpper: 76, peerBenchmark: 66, exampleGameIds: ['sample_g_5'] },
      { id: 'time_management', sampleSize: 41, minSampleSize: 15, confidenceTier: 'reliable', rawValue: 64, shrunkValue: 65, ciLower: 53, ciUpper: 75, peerBenchmark: 72, exampleGameIds: ['sample_g_5'] },
    ],
    riskSignature: {
      analyzedGames: 48,
      confidenceTier: 'reliable',
      riskAppetite: 42,
      practicalAlignment: 68,
      pressureInflicted: 61,
      clockFragility: 74,
      scoutingBullets: [
        'Struggles disproportionately under <5 min time trouble in sharp Sicilian structures.',
        'Very reliable in quiet Catalan and Berlin endgames — steer toward concrete tactical imbalances early.',
      ],
    },
    phaseClockGrid: [
      { phase: 'opening', clockBucket: 'normal', accuracy: 91, moveCount: 384 },
      { phase: 'opening', clockBucket: 'trouble', accuracy: 82, moveCount: 42 },
      { phase: 'middlegame', clockBucket: 'normal', accuracy: 83, moveCount: 648 },
      { phase: 'middlegame', clockBucket: 'trouble', accuracy: 67, moveCount: 164 },
      { phase: 'endgame', clockBucket: 'normal', accuracy: 89, moveCount: 412 },
      { phase: 'endgame', clockBucket: 'trouble', accuracy: 74, moveCount: 192 },
    ],
  };

  return { profile, diagnosticReport };
}

function countPdfPages(pdfBuffer: Buffer): number {
  const text = pdfBuffer.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page(?!s)\b/g);
  return matches ? matches.length : 0;
}

test.describe(`v${APP_VERSION} Export Samples for GitHub README & Pages`, () => {
  test('generates 3 print-ready A4 PDFs (GM-deep Shamata NNUE analyzed), 3 Page-1 PNG previews, and 1080x1350 Museum Card PNG', async () => {
    test.setTimeout(360_000);
    fs.mkdirSync(SAMPLES_DIR, { recursive: true });
    fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
    fs.mkdirSync(SITE_ASSETS_DIR, { recursive: true });

    const logoDataUri = `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shamata-samples-'));
    const tmpPdfPath = path.join(tmpDir, 'export.pdf');
    const tmpPgnPath = path.join(tmpDir, 'gm-analyzed.pgn');

    const session = await launchShamata({
      hudLabel: `v${APP_VERSION} GM-Deep Sample Generator`,
      viewport: { width: 1280, height: 720 },
      dialogs: {
        'files:exportPdf': tmpPdfPath,
        'files:savePgn': tmpPgnPath,
      },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      // Load clean unannotated Kasparov vs Topalov (1999) PGN into Move Tree
      const moveTree = page.getByTestId('move-tree-panel');
      await expect(moveTree).toBeVisible();
      await moveTree.locator('button[title*="Paste"], button[title*="Plak"]').first().click();
      await moveTree.locator('textarea').fill(buildCleanKasparovTopalovPgn());
      await moveTree.getByRole('button', { name: /^(Load|Laden|Inladen)$/i }).click();
      await page.waitForTimeout(250);

      // Run REAL GM-deep Shamata Broadcast Analysis (Deep / GM, 1500 ms/move) with bundled Shamata NNUE 1.1.0
      await page.locator('header nav > div').nth(2).locator('button').first().click();
      await page.waitForTimeout(100);
      await page.locator('header nav > div').nth(2).getByRole('button', { name: /Shamata Broadcast Analysis|Shamata Broadcast Analyse/i }).first().click();
      const analysisDialog = page.locator('[role="dialog"]:visible').first();
      await expect(analysisDialog).toBeVisible();
      await analysisDialog.getByRole('button', { name: /Deep \/ GM|Diep \/ GM/i }).click();
      await analysisDialog.getByRole('button', { name: /Start Analysis|Start Analyse/i }).click();

      console.log('[GM-DEEP] Running real Shamata NNUE 1.1.0 Deep/GM analysis (1500 ms/move) on Kasparov vs Topalov...');
      await expect(
        analysisDialog
          .locator('button:has-text("Done"), button:has-text("Gereed"), button:has-text("Reconfigure"), button:has-text("Opnieuw instellen")')
          .first()
      ).toBeVisible({ timeout: 300_000 });
      console.log('[GM-DEEP] Analysis completed!');

      const doneBtn = analysisDialog.getByRole('button', { name: /^(Done|Gereed)$/i }).first();
      if (await doneBtn.isVisible().catch(() => false)) {
        await doneBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(300);

      // Save the real GM-analyzed PGN via File -> Save as .PGN...
      await page.locator('header nav > div').nth(0).locator('button').first().click();
      await page.waitForTimeout(100);
      await page.locator('header nav > div').nth(0).getByRole('button', { name: /Save as \.PGN|Opslaan als \.PGN/i }).first().click();
      await expect.poll(() => fs.existsSync(tmpPgnPath) && fs.statSync(tmpPgnPath).size > 200, {
        timeout: 10_000,
      }).toBe(true);

      const analyzedPgn = fs.readFileSync(tmpPgnPath, 'utf8');
      expect(analyzedPgn).not.toMatch(/\[%cal\s/i);
      expect(analyzedPgn).not.toMatch(/Nbxd5[^}]*pin/i);
      expect(analyzedPgn).not.toMatch(/Re7\+[^}]*pin/i);
      expect(analyzedPgn).not.toMatch(/Qxh6[^}]*pin/i);
      expect(analyzedPgn).not.toContain('+0.00');
      const evalTagMatches = analyzedPgn.match(/\[%eval\s+[^\]]+\]/g) ?? [];
      expect(evalTagMatches.length, 'Expected real [%eval] tags across Kasparov-Topalov').toBeGreaterThan(50);

      // Programmatic chess-logic sanity check: verify NAGs match mover eval direction (no reversed-sign blunders!)
      const rawTree = importPgnToTree(analyzedPgn)!;
      const analyzedTree = enrichTreeWithRealEvalClassifications(rawTree);
      const analyzedMain = getMainlineNodes(analyzedTree);
      let nagCount = 0;
      let commentCount = 0;
      for (let i = 1; i < analyzedMain.length; i++) {
        const cur = analyzedMain[i];
        const prev = analyzedMain[i - 1];
        const curMeta = extractPgnCommentMeta(cur.comment);
        const prevMeta = extractPgnCommentMeta(prev.comment);
        if (curMeta.cleanText.trim().length > 0) commentCount++;
        const nags = cur.nags ?? [];
        const hasErrorNag = nags.includes(2) || nags.includes(4) || nags.includes(6);
        if (hasErrorNag) {
          nagCount++;
          const curScore = parseEvalTextToScore(curMeta.evalText);
          const prevScore = parseEvalTextToScore(prevMeta.evalText);
          if (curScore.scoreCp !== null && prevScore.scoreCp !== null) {
            const mover = cur.turnBefore ?? (cur.ply % 2 === 1 ? 'w' : 'b');
            const deltaForMover =
              mover === 'w' ? curScore.scoreCp - prevScore.scoreCp : prevScore.scoreCp - curScore.scoreCp;
            expect(
              deltaForMover,
              `NAG on ${cur.moveNumber}${mover === 'w' ? '.' : '...'} ${cur.san} contradicts eval shift (${prevScore.scoreCp} -> ${curScore.scoreCp})`
            ).toBeLessThan(100);
          }
        }
      }
      console.log(`[GM-DEEP] Verified PGN: ${evalTagMatches.length} [%eval] tags, ${commentCount} comments, ${nagCount} error NAGs, 0 illegal [%cal] arrows.`);

      // Prepare HTML payloads
      const gameAnalysisHtml = buildEditorialGamePdfHtml(
        analyzedTree,
        analyzedTree.nodes[analyzedTree.rootId].fen,
        'en'
      );
      expect(gameAnalysisHtml).not.toContain('+0.00');
      expect(gameAnalysisHtml).not.toMatch(/\s\|\s/);

      const { profile, diagnosticReport } = buildSampleOpponentProfile();
      const scoutingHtml = buildOpponentScoutingPdfHtml(profile, NAJDORF_SCOUT_FEN, 'en', {
        diagnosticReport,
      });

      const coachWorksheetHtml = buildCoachWorksheetHtml(analyzedTree, 'en');

      const pdfJobs = [
        {
          name: 'Shamata-Game-Analysis-Sample.pdf',
          preview: 'sample-game-analysis.png',
          html: gameAnalysisHtml,
          minPages: 1,
          maxPages: 6,
        },
        {
          name: 'Shamata-Scouting-Dossier-Sample.pdf',
          preview: 'sample-scouting-dossier.png',
          html: scoutingHtml,
          minPages: 1,
          maxPages: 4,
        },
        {
          name: 'Shamata-Coach-Worksheet-Sample.pdf',
          preview: 'sample-coach-worksheet.png',
          html: coachWorksheetHtml,
          minPages: 2,
          maxPages: 3,
        },
      ];

      for (const job of pdfJobs) {
        if (fs.existsSync(tmpPdfPath)) fs.unlinkSync(tmpPdfPath);
        const res = await page.evaluate(
          async ({ defaultName, htmlContent }) => {
            const w = window as unknown as {
              shamata?: {
                exportPdf: (payload: {
                  defaultName: string;
                  htmlContent: string;
                  lang: 'en' | 'nl';
                }) => Promise<{ saved: boolean; filePath?: string; error?: string }>;
              };
            };
            return w.shamata!.exportPdf({ defaultName, htmlContent, lang: 'en' });
          },
          { defaultName: job.name, htmlContent: job.html }
        );
        expect(res.saved, `${job.name} exportPdf failed: ${res.error ?? 'unknown'}`).toBe(true);
        const destPdf = path.join(SAMPLES_DIR, job.name);
        fs.copyFileSync(tmpPdfPath, destPdf);
        const buf = fs.readFileSync(destPdf);
        expect(buf.length, `${job.name} unexpectedly small`).toBeGreaterThan(20_000);
        const pages = countPdfPages(buf);
        expect(pages, `${job.name} page count`).toBeGreaterThanOrEqual(job.minPages);
        expect(pages, `${job.name} page count`).toBeLessThanOrEqual(job.maxPages);
        console.log(`[SAMPLE PDF] ${job.name} (${buf.length} bytes, ${pages} pages)`);
      }

      // Generate Museum Card PNG (1080x1350) inside the Electron renderer so local studio fonts render accurately
      const museumPieces = getBoardPieces(AHA_SAMPLE_FEN);
      const uniquePieceKeys = new Set(museumPieces.map((p) => `${p.color}-${p.role}`));
      const svgMap: Record<string, string> = {};
      for (const k of uniquePieceKeys) {
        const [color, role] = k.split('-') as ['w' | 'b', string];
        svgMap[k] = buildStandalonePieceSvg(role, color, undefined, `mc-${color}-${role}`);
      }

      const museumPngDataUrl = await page.evaluate(
        async ({ fen, flip, pieces, pieceSvgs }) => {
          if ('fonts' in document) {
            await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.catch(
              () => undefined
            );
          }
          const canvas = document.createElement('canvas');
          canvas.width = 1080;
          canvas.height = 1350;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D context unavailable');

          const matBg = '#F6F1E7';
          const cardBorder = '#CFC3AF';
          const textPrimary = '#1E1A16';
          const textMuted = '#574E44';
          const accent = '#8A5D1F';
          const lightSq = '#EFE7D8';
          const darkSq = '#9E7F61';
          const coordColor = '#4A433B';

          ctx.fillStyle = matBg;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          ctx.strokeStyle = cardBorder;
          ctx.lineWidth = 3;
          ctx.strokeRect(42, 42, 996, 1266);
          ctx.lineWidth = 1;
          ctx.strokeRect(54, 54, 972, 1242);

          ctx.fillStyle = accent;
          ctx.font = '600 22px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('SICILIAN NAJDORF · B90', 540, 118);

          ctx.fillStyle = textPrimary;
          ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
          ctx.fillText('What would you play as White?', 540, 184);

          ctx.fillStyle = textMuted;
          ctx.font = '500 26px "Inter", "Segoe UI", sans-serif';
          ctx.fillText('Model Game  —  Practical Defense   ·   Move 18', 540, 232);

          const boardX = 140;
          const boardY = 276;
          const boardSize = 800;
          const sqSize = boardSize / 8;

          ctx.fillStyle = '#4A3B2D';
          ctx.fillRect(boardX - 10, boardY - 10, boardSize + 20, boardSize + 20);

          for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
              ctx.fillStyle = (r + f) % 2 === 0 ? lightSq : darkSq;
              ctx.fillRect(boardX + f * sqSize, boardY + r * sqSize, sqSize, sqSize);
            }
          }

          const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
          ctx.fillStyle = coordColor;
          ctx.font = '600 20px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let col = 0; col < 8; col++) {
            ctx.fillText(files[flip ? 7 - col : col], boardX + col * sqSize + sqSize / 2, boardY + boardSize + 34);
          }
          for (let row = 0; row < 8; row++) {
            ctx.fillText(String(flip ? row + 1 : 8 - row), boardX - 34, boardY + row * sqSize + sqSize / 2);
          }

          ctx.fillStyle = textMuted;
          ctx.font = '400 18px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(fen.split(/\s+/).slice(0, 4).join(' ').slice(0, 56), boardX, 1185);

          // Shamata crown seal icon (matches src/core/museumCardExport.ts)
          ctx.save();
          ctx.translate(boardX + boardSize - 42, 1164);
          ctx.scale(42 / 44, 42 / 44);
          const sealRect = (rx: number, ry: number, rw: number, rh: number, rr: number) => {
            ctx.beginPath();
            ctx.moveTo(rx + rr, ry);
            ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
            ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
            ctx.arcTo(rx, ry + rh, rx, ry, rr);
            ctx.arcTo(rx, ry, rx + rw, ry, rr);
            ctx.closePath();
          };
          sealRect(0, 0, 44, 44, 12);
          ctx.fillStyle = '#F5F0E6';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#B69973';
          ctx.stroke();
          sealRect(3.5, 3.5, 37, 37, 9);
          ctx.lineWidth = 1.35;
          ctx.strokeStyle = '#7A5218';
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(13, 27.5);
          ctx.lineTo(10.5, 17.5);
          ctx.lineTo(17.2, 21.5);
          ctx.lineTo(22, 13.5);
          ctx.lineTo(26.8, 21.5);
          ctx.lineTo(33.5, 17.5);
          ctx.lineTo(31, 27.5);
          ctx.closePath();
          ctx.lineWidth = 2.3;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#6B4718';
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(14, 31);
          ctx.lineTo(30, 31);
          ctx.lineWidth = 2.3;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();

          const loadImg = (svg: string) =>
            new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = reject;
              img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
            });

          const imgCache = new Map<string, HTMLImageElement>();
          await Promise.all(
            Object.entries(pieceSvgs).map(async ([k, svg]) => {
              const img = await loadImg(svg);
              if (typeof img.decode === 'function') await img.decode().catch(() => undefined);
              imgCache.set(k, img);
            })
          );

          for (const p of pieces) {
            const col = flip ? 7 - p.file : p.file;
            const row = flip ? p.rank : 7 - p.rank;
            const x = boardX + col * sqSize;
            const y = boardY + row * sqSize;
            ctx.save();
            ctx.fillStyle = 'rgba(20, 18, 16, 0.24)';
            ctx.beginPath();
            ctx.ellipse(x + sqSize / 2, y + sqSize / 2 + sqSize * 0.34, sqSize * 0.31, sqSize * 0.08, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            const img = imgCache.get(`${p.color}-${p.role}`);
            if (img) {
              const pad = sqSize * 0.05;
              ctx.drawImage(img, x + pad, y + pad, sqSize - pad * 2, sqSize - pad * 2);
            }
          }

          return canvas.toDataURL('image/png');
        },
        {
          fen: AHA_SAMPLE_FEN,
          flip: getTurnFromFen(AHA_SAMPLE_FEN) === 'b',
          pieces: museumPieces,
          pieceSvgs: svgMap,
        }
      );

      const b64Png = museumPngDataUrl.replace(/^data:image\/png;base64,/, '');
      const museumBuf = Buffer.from(b64Png, 'base64');
      expect(museumBuf.length).toBeGreaterThan(30_000);
      const museumDest = path.join(SAMPLES_DIR, 'Shamata-Museum-Card-Sample.png');
      fs.writeFileSync(museumDest, museumBuf);
      console.log(`[SAMPLE PNG] Shamata-Museum-Card-Sample.png (${museumBuf.length} bytes)`);

      // Render crisp A4 Page-1 PNG previews for the 3 PDFs (reuse session.page; Electron forbids newPage())
      await page.setViewportSize({ width: 794, height: 1123 });
      for (const job of pdfJobs) {
        const previewHtml = job.html
          .replace(/__SHAMATA_LOGO_DATA_URI__/g, logoDataUri)
          .replace(/__SHAMATA_APP_VERSION__/g, APP_VERSION);
        await page.setContent(previewHtml, { waitUntil: 'load' });
        await page.addStyleTag({
          content:
            'html, body { scrollbar-width: none !important; overflow: hidden !important; } ::-webkit-scrollbar { display: none !important; }' +
            (job.preview === 'sample-coach-worksheet.png'
              ? ' .ws-key { display: none !important; }'
              : ''),
        });
        await page.evaluate(async () => {
          if ('fonts' in document) {
            await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.catch(
              () => undefined
            );
          }
        });
        await page.waitForTimeout(150);
        const destPreview = path.join(PREVIEWS_DIR, job.preview);
        await page.screenshot({ path: destPreview, fullPage: false });
        fs.copyFileSync(destPreview, path.join(SITE_ASSETS_DIR, job.preview));
        fs.copyFileSync(path.join(SAMPLES_DIR, job.name), path.join(SITE_ASSETS_DIR, job.name));
        console.log(`[PREVIEW PNG] ${job.preview} (${fs.statSync(destPreview).size} bytes)`);
      }
      fs.copyFileSync(museumDest, path.join(SITE_ASSETS_DIR, 'Shamata-Museum-Card-Sample.png'));

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
