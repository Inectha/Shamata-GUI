import './svgRawNodeShim';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { AHA_SAMPLE_FEN } from '../../../src/core/ahaSamplePosition';
import { getBoardPieces, getTurnFromFen } from '../../../src/core/chessRules';
import { buildCoachWorksheetHtml } from '../../../src/core/coachWorksheetExport';
import { buildStandalonePieceSvg } from '../../../src/core/exportPieceVectors';
import { getMainlineNodes, importPgnToTree } from '../../../src/core/gameTree';
import { buildEditorialGamePdfHtml } from '../../../src/core/pdfGameAndRepertoire';
import { buildOpponentScoutingPdfHtml } from '../../../src/core/pdfStudioDossiers';
import type { ShdbStyleErrorReport } from '../../../src/core/playerDiagnosticReport';
import type { GameTree, OpponentProfileResponse } from '../../../src/types/chess';
import { launchShamata } from '../fixtures/electronApp';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const SAMPLES_DIR = path.join(REPO_ROOT, 'docs', 'samples');
const PREVIEWS_DIR = path.join(REPO_ROOT, 'docs', 'screenshots', 'samples');
const LOGO_PATH = path.join(REPO_ROOT, 'public', 'shamata-logo.png');

const NAJDORF_SCOUT_FEN =
  'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N1B3/PPP2PPP/R2QKB1R b KQkq - 1 6';

function buildSampleBerlinPgn(): string {
  return [
    '[Event "Shamata Open Masters"]',
    '[Site "Wijk aan Zee"]',
    '[Date "2026.01.24"]',
    '[Round "9"]',
    '[White "GM E. Lindqvist"]',
    '[Black "GM D. Kovacs"]',
    '[WhiteElo "2714"]',
    '[BlackElo "2698"]',
    '[ECO "C65"]',
    '[Opening "Ruy Lopez: Berlin Defense"]',
    '[TimeControl "5400+30"]',
    '[Result "1-0"]',
    '',
    '{A rich 45-move annotated reference game showcasing 2-column SVG-FAN notation, classical Ink Engraving diagrams, and nested variations.}',
    '1. e4 {[%eval 0.22] [%clk 1:30:00]} 1... e5 {[%eval 0.24] [%clk 1:29:50]} 2. Nf3 {[%eval 0.26] [%clk 1:29:40]} (2. Nc3 Nf6 (2... Nc6 3. Nf3 Bb4 (3... Nf6 4. Bb5))) 2... Nc6 {[%eval 0.25] [%clk 1:29:32]}',
    '3. Bb5 {[%eval 0.22]} 3... Nf6 {[%eval 0.23]} 4. O-O {[%eval 0.20]} 4... Nxe4 {[%eval 0.21]}',
    '5. d4 {[%eval 0.25]} 5... Nd6 {[%eval 0.26]} 6. Bxc6 {[%eval 0.20]} 6... dxc6 {[%eval 0.22]}',
    '7. dxe5 {[%eval 0.21]} 7... Nf5 {[%eval 0.20]} 8. Qxd8+ {[%eval 0.18]} 8... Kxd8 {[%eval 0.19]}',
    '9. h3 {[%eval 0.15] [%cal Gh3g4,Rf5e3] Prophylactic control of g4 before mobilizing the queenside majority.} 9... Ke8 {[%eval 0.18]}',
    '10. Nc3 {[%eval 0.20]} 10... h6 {[%eval 0.22]} 11. b3 {[%eval 0.24]} 11... Be6 {[%eval 0.25]}',
    '12. Bb2 {[%eval 0.22]} 12... Rd8 {[%eval 0.24]} 13. Rad1 {[%eval 0.22]} 13... Rxd1 {[%eval 0.21]}',
    '14. Rxd1 {[%eval 0.20]} 14... Be7 {[%eval 0.22]} 15. Ne2 {[%eval 0.26]} 15... h5 {[%eval 0.30]}',
    '16. Nf4 {[%eval 0.35]} 16... Bc8 {[%eval 0.38]} 17. c4 {[%eval 0.42]} 17... Rh6 {[%eval 0.40]}',
    '18. Re1 {[%eval 0.45]} 18... g5 $6 {[%eval 1.65] [%cal Gf4d3,Rg5g4] Overextending the kingside pawns weakens f6 and e6 permanently.} (18... Nh4 19. Nxh4 Bxh4 20. e6 Bxe6) 19. Nd3 {[%eval 1.45]} 19... c5 {[%eval 1.50]}',
    '20. Nd2 {[%eval 1.55]} 20... b6 {[%eval 1.60]} 21. Ne4 {[%eval 1.75]} 21... Bb7 {[%eval 1.80]}',
    '22. Nf6+ {[%eval 1.90]} 22... Kd8 {[%eval 2.10]} 23. Bc1 {[%eval 2.15]} 23... Rg6 {[%eval 2.25]}',
    '24. Nxh5 {[%eval 2.40]} 24... Nh4 {[%eval 2.30]} 25. f3 {[%eval 2.35]} 25... Kc8 {[%eval 2.45]}',
    '26. Nf2 {[%eval 2.50]} 26... Rg8 {[%eval 2.60]} 27. Ng4 {[%eval 2.70]} 27... Rd8 {[%eval 2.80]}',
    '28. Kf2 {[%eval 2.85]} 28... Rd3 {[%eval 2.90]} 29. Re3 {[%eval 2.95]} 29... Rd1 {[%eval 3.05]}',
    '30. Re1 $2 {[%eval 0.40] [%cal Gd1c1,Re1d1] Allowing the rook swap relieves pressure unnecessarily.} (30. Bb2 Rd2+ 31. Re2 Rxe2+ 32. Kxe2 Nxg2) 30... Rd3 {[%eval 2.20]}',
    '31. Re3 {[%eval 2.25]} 31... Rd1 {[%eval 2.30]} 32. Ba3 {[%eval 2.40]} 32... Nf5 {[%eval 2.45]}',
    '33. Re1 {[%eval 2.50]} 33... Rd2+ {[%eval 2.55]} 34. Re2 {[%eval 2.60]} 34... Rd1 {[%eval 2.65]}',
    '35. Bb2 {[%eval 2.75]} 35... Nd4 {[%eval 2.80]} 36. Bxd4 {[%eval 2.90]} 36... cxd4 {[%eval 2.95]}',
    '37. Nhf6 {[%eval 3.10]} 37... d3 {[%eval 3.20]} 38. Re1 {[%eval 3.40]} 38... Bc5+ $4 {[%eval 0.85] [%cal Gc5d4,Rf6d5] Missing the intermediate bishop blockade.} (38... Rd2+ 39. Kg3 Rxa2) 39. Kf1 {[%eval 3.60]} 39... Rd2 {[%eval 3.65]}',
    '40. Ne4 {[%eval 3.80]} 40... Bxe4 {[%eval 3.90]} 41. fxe4 {[%eval 4.00]} 41... Rxa2 {[%eval 4.10]}',
    '42. Rd1 {[%eval 4.30]} 42... d2 {[%eval 4.40]} 43. Ke2 {[%eval 4.55]} 43... Rb2 {[%eval 4.70]}',
    '44. Rxd2 {[%eval 4.90]} 44... Rxb3 {[%eval 5.05]} 45. Rd3 {[%eval 5.20]} 45... Rb2+ {[%eval 5.40]} 1-0',
  ].join('\n');
}

function enrichTreeForCoachWorksheet(tree: GameTree): GameTree {
  const mainline = getMainlineNodes(tree);
  // Assign clear turning-point classifications across ply > 6 (mix of White & Black to move)
  const targetBySan: Array<{ san: string; moveNumber: number; classification: 'inaccuracy' | 'mistake' | 'blunder'; evalCp: number }> = [
    { san: 'g5', moveNumber: 18, classification: 'inaccuracy', evalCp: 165 },
    { san: 'Re1', moveNumber: 30, classification: 'mistake', evalCp: 40 },
    { san: 'Bc5+', moveNumber: 38, classification: 'blunder', evalCp: 85 },
    { san: 'Rxb3', moveNumber: 44, classification: 'inaccuracy', evalCp: 505 },
  ];
  for (const node of mainline) {
    const match = targetBySan.find(
      (item) => node.san === item.san && node.moveNumber === item.moveNumber
    );
    if (match) {
      node.classification = match.classification;
      node.evalCp = match.evalCp;
    }
  }
  return tree;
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

test.describe('v3.1.1 Export Samples for GitHub README', () => {
  test('generates 3 print-ready A4 PDFs, 3 Page-1 PNG previews, and 1080x1350 Museum Card PNG', async () => {
    fs.mkdirSync(SAMPLES_DIR, { recursive: true });
    fs.mkdirSync(PREVIEWS_DIR, { recursive: true });

    const logoDataUri = `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shamata-samples-'));
    const tmpPdfPath = path.join(tmpDir, 'export.pdf');

    const session = await launchShamata({
      hudLabel: 'v3.1.1 Export Sample Generator',
      viewport: { width: 1280, height: 720 },
      dialogs: {
        'files:exportPdf': tmpPdfPath,
      },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      // Prepare HTML payloads
      const gameTree = importPgnToTree(buildSampleBerlinPgn())!;
      const gameAnalysisHtml = buildEditorialGamePdfHtml(
        gameTree,
        gameTree.nodes[gameTree.rootId].fen,
        'en'
      );

      const { profile, diagnosticReport } = buildSampleOpponentProfile();
      const scoutingHtml = buildOpponentScoutingPdfHtml(profile, NAJDORF_SCOUT_FEN, 'en', {
        diagnosticReport,
      });

      const worksheetTree = enrichTreeForCoachWorksheet(
        importPgnToTree(buildSampleBerlinPgn())!
      );
      const coachWorksheetHtml = buildCoachWorksheetHtml(worksheetTree, 'en');

      const pdfJobs = [
        {
          name: 'Shamata-Game-Analysis-Sample.pdf',
          preview: 'sample-game-analysis.png',
          html: gameAnalysisHtml,
          minPages: 2,
          maxPages: 4,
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
          .replace(/__SHAMATA_APP_VERSION__/g, '3.1.1');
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
        console.log(`[PREVIEW PNG] ${job.preview} (${fs.statSync(destPreview).size} bytes)`);
      }

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
