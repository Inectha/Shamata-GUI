import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { launchShamata } from '../fixtures/electronApp';

async function closeTopDialog(page: Page, dialogName: string): Promise<void> {
  const dialogs = page.locator('[role="dialog"]:visible');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(160);
  if ((await dialogs.count()) > 0) {
    const closeBtn = dialogs
      .last()
      .locator('button[aria-label*="Close" i], button[aria-label*="Sluiten" i], button[title*="Close" i], button[title*="Sluiten" i]')
      .first();
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click();
      await page.waitForTimeout(160);
    }
  }
  await expect(dialogs, `Dialog "${dialogName}" did not close cleanly`).toHaveCount(0);
}

async function openMenuItem(page: Page, menuIndex: number, pattern: RegExp): Promise<void> {
  const menuBtn = page.locator('header nav > div').nth(menuIndex).locator('button').first();
  await menuBtn.click();
  await page.waitForTimeout(100);
  await page.locator('header nav > div').nth(menuIndex).getByRole('button', { name: pattern }).first().click();
  await page.waitForTimeout(180);
}

test.describe('23 — Exhaustive Click, Menu, Panel, Modal & Flow Audit (/test)', () => {
  test('exercises all 5 topbar menus, toggles, board bar modes, themes, EN/NL switch, 4 pillars & Pro panels at 1400x900 and 1280x720', async () => {
    test.setTimeout(180_000);
    const session = await launchShamata({
      hudLabel: 'Exhaustive Menus, Pillars & Panels',
      viewport: { width: 1400, height: 900 },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      // 1. All 5 topbar dropdown menus: open & verify zero scroll/overflow/clipping
      for (let menuIdx = 0; menuIdx < 5; menuIdx++) {
        const menuBtn = page.locator('header nav > div').nth(menuIdx).locator('button').first();
        await menuBtn.click();
        await page.waitForTimeout(120);
        const audit = await session.auditOpenTopbarDropdown(menuIdx);
        expect(audit.present, `Menu ${menuIdx} should open`).toBe(true);
        expect(audit.hasVerticalScroll, `Menu ${menuIdx} vertical scroll`).toBe(false);
        expect(audit.hasHorizontalOverflow, `Menu ${menuIdx} horizontal overflow`).toBe(false);
        expect(audit.clippedLeft || audit.clippedRight || audit.clippedBottom, `Menu ${menuIdx} clipped`).toBe(false);
        expect(audit.exceedsMaxHeight, `Menu ${menuIdx} exceeds max height`).toBe(false);
        expect(await session.auditLayoutOverflow(), `Menu ${menuIdx} button overflow`).toEqual([]);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(80);
      }

      // 2. Board menu toggles & all 4 board bar modes (then restore defaults)
      for (const toggleName of [
        /Flip Board|Bord draaien/i,
        /Flip Board|Bord draaien/i,
        /Sound|Geluid/i,
        /Sound|Geluid/i,
        /X-Ray|Röntgen/i,
        /X-Ray|Röntgen/i,
        /Engine Arrows|Engine-pijlen/i,
        /Engine Arrows|Engine-pijlen/i,
        /Board badge|Bordbadge/i,
        /Board badge|Bordbadge/i,
      ]) {
        await openMenuItem(page, 1, toggleName);
      }

      for (const mode of ['stacked', 'side_rail', 'hidden', 'auto'] as const) {
        const boardMenuBtn = page.locator('header nav > div').nth(1).locator('button').first();
        await boardMenuBtn.click();
        await page.waitForTimeout(100);
        await page.getByTestId(`board-bar-mode-${mode}`).click();
        await page.waitForTimeout(160);
      }

      // 3. Light/Dark toggle, Focus mode (F11), Broadcast Presentation Mode
      const lightDarkBtn = page.getByTestId('topbar-light-dark-toggle');
      const initialTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await lightDarkBtn.click();
      await page.waitForTimeout(150);
      const toggledTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      expect(toggledTheme).not.toBe(initialTheme);
      await lightDarkBtn.click();
      await page.waitForTimeout(150);

      const focusBtn = page.getByTestId('topbar-focus-btn');
      await focusBtn.click();
      await expect(focusBtn).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await expect(focusBtn).toHaveAttribute('aria-pressed', 'false');

      const bpBtn = page.getByTestId('topbar-broadcast-presentation-btn');
      if (await bpBtn.isVisible().catch(() => false)) {
        await bpBtn.click();
        await expect(bpBtn).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('Escape');
        await expect(bpBtn).toHaveAttribute('aria-pressed', 'false');
      }

      // 4. Switch Workspace Experience Mode to Pro so all 14 panels are exposed
      const wsMenuBtn = page.locator('header nav > div').nth(3).locator('button').first();
      await wsMenuBtn.click();
      await page.waitForTimeout(100);
      const expToggle = page.getByTestId('menu-experience-mode-toggle');
      if ((await expToggle.getAttribute('aria-pressed')) !== 'true') {
        await expToggle.click();
        await expect(expToggle).toHaveAttribute('aria-pressed', 'true');
      }
      await page.keyboard.press('Escape');

      // 5. All 4 workspace pillars across 1400x900 & 1280x720 + live NL <-> EN switch
      for (const vp of [
        { width: 1400, height: 900 },
        { width: 1280, height: 720 },
      ]) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(180);
        for (const pillar of ['analysis', 'prep', 'arena', 'live'] as const) {
          await page.getByTestId(`pillar-btn-${pillar}`).click();
          await page.waitForTimeout(260);
          const docOv = await session.auditDocumentOverflow();
          expect(docOv.hasHorizontalOverflow, `${pillar} @ ${vp.width}x${vp.height} horizontal doc overflow`).toBe(false);
          expect(docOv.hasVerticalOverflow, `${pillar} @ ${vp.width}x${vp.height} vertical doc overflow`).toBe(false);
          expect(await session.auditLayoutOverflow(), `${pillar} @ ${vp.width}x${vp.height} layout overflow`).toEqual([]);
          const tabClips = await session.auditDockviewTabClipping();
          expect(
            tabClips.filter((c) => c.clippedTabs.length > 0 && !c.hasOverflowAction),
            `${pillar} @ ${vp.width}x${vp.height} tab clips`
          ).toEqual([]);
        }
      }

      // 6. Toggle through extra Pro panels inside Workspace menu without runtime errors
      for (const panelLabel of [
        /Engine Match Arena/i,
        /Horizon Minimax/i,
        /Database Browser/i,
        /Opponent Scout|Tegenstander Scout/i,
        /Repertoire Studio/i,
        /Lichess Bot Studio/i,
      ]) {
        await openMenuItem(page, 3, panelLabel);
        await page.waitForTimeout(160);
      }
      await page.getByTestId('pillar-btn-analysis').click();
      await page.waitForTimeout(200);

      // 7. Live NL <-> EN switch
      await session.switchLanguage('nl');
      await expect(page.getByTestId('pillar-btn-prep')).toContainText(/Voorbereiding|Prep/i);
      await session.switchLanguage('en');
      await expect(page.getByTestId('pillar-btn-prep')).toContainText(/Prep/i);

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });

  test('opens, interacts inside, and cleanly closes every major modal without stuck backdrops', async () => {
    test.setTimeout(150_000);
    const session = await launchShamata({
      hudLabel: 'Exhaustive Modal Lifecycle',
      viewport: { width: 1400, height: 900 },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      // Player Profile / Welcome
      await openMenuItem(page, 0, /Player Profile|Spelersprofiel/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'Player Profile');

      // Board Setup (Standard <-> Chess960 <-> Randomize)
      await openMenuItem(page, 1, /Board Setup|Stelling opzetten/i);
      await expect(page.getByTestId('board-setup-chess960-toggle')).toBeVisible();
      await page.getByTestId('board-setup-chess960-toggle').click();
      await page.getByTestId('board-setup-random-960-btn').click();
      await page.getByTestId('board-setup-standard-toggle').click();
      await closeTopDialog(page, 'Board Setup');

      // Theme Studio
      await openMenuItem(page, 1, /Custom Theme|Eigen Thema/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'Theme Studio');

      // E-Board Setup
      await openMenuItem(page, 1, /E-Board Setup|E-Board instellen|Fysiek bord/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'E-Board Setup');

      // Engine Manager
      await openMenuItem(page, 2, /Manage UCI Engines|UCI Engines & Opties/i);
      await expect(page.getByTestId('bundled-shamata-badge').first()).toBeVisible();
      await closeTopDialog(page, 'Engine Manager');

      // Opponent Scouting Dossier (opens Dockview tab "Scout")
      await openMenuItem(page, 2, /Opponent Scouting|Tegenstander Scouting/i);
      await expect(page.locator('.dv-tab.dv-active-tab', { hasText: /Scout/i }).first()).toBeVisible();

      // Database Browser (opens Dockview tab "DB Browser")
      await openMenuItem(page, 0, /Open Database Browser|Database Browser openen/i);
      await expect(page.locator('.dv-tab.dv-active-tab', { hasText: /DB Browser|Database/i }).first()).toBeVisible();

      // Download Hub (all 4 tabs: PGN, Books, Engines, Pieces)
      await openMenuItem(page, 0, /Download Hub/i);
      for (const tabId of ['pgn', 'books', 'engines', 'pieces'] as const) {
        const tabBtn = page.getByTestId(`hub-tab-${tabId}`);
        await expect(tabBtn).toBeVisible();
        await tabBtn.click();
        await page.waitForTimeout(100);
      }
      await expect(page.getByTestId('download-hub-pieces-tab')).toBeVisible();
      await closeTopDialog(page, 'Download Hub');

      // Live Broadcasts
      await openMenuItem(page, 0, /Live Tournaments|Live Toernooien/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'Live Broadcasts');

      // Help Manual
      await openMenuItem(page, 4, /User Guide|Handleiding/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'Help Manual');

      // Update Modal
      await openMenuItem(page, 4, /Check for Updates|Controleren op updates/i);
      await expect(page.locator('[role="dialog"]:visible').first()).toBeVisible();
      await closeTopDialog(page, 'Update Modal');

      // Command Palette (Ctrl+K)
      await page.keyboard.press('Control+k');
      const cmdInput = page.locator('input[placeholder*="command" i], input[placeholder*="commando" i]').first();
      await expect(cmdInput).toBeVisible();
      await cmdInput.fill('board');
      await page.waitForTimeout(120);
      await closeTopDialog(page, 'Command Palette');

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });

  test('verifies keyboard SAN input, Notation toggles, thematic sparring unlock, live analysis Why-Not refutation, and real PDF export', async () => {
    test.setTimeout(150_000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shamata-full-audit-pdf-'));
    const pdfOutPath = path.join(tmpDir, 'shamata-exhaustive-audit.pdf');
    const session = await launchShamata({
      hudLabel: 'Core Flows: SAN, Spar, Why-Not, PDF',
      viewport: { width: 1400, height: 900 },
      dialogs: {
        'files:exportPdf': pdfOutPath,
      },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      // 1. Clean board -> Keyboard SAN input
      await openMenuItem(page, 0, /New Game \/ Empty Board|Nieuwe Partij \/ Leeg Bord/i);
      await page.getByTestId('chessboard-san-toggle').click();
      const sanInput = page.getByTestId('chessboard-san-input');
      await expect(sanInput).toBeVisible();
      for (const san of ['e4', 'e5', 'Nf3', 'Nc6']) {
        await sanInput.fill(san);
        await sanInput.press('Enter');
        await page.waitForTimeout(80);
      }
      const moveTree = page.getByTestId('move-tree-panel');
      await expect(moveTree.getByText('Nf3', { exact: true }).first()).toBeVisible();
      await expect(moveTree.getByText('Nc6', { exact: true }).first()).toBeVisible();
      await page.keyboard.press('Escape');

      // 2. Notation toolbar toggles
      for (const tid of [
        'movetree-toggle-evals',
        'movetree-toggle-comments',
        'movetree-toggle-clocks',
        'movetree-toggle-badges',
      ]) {
        const btn = page.getByTestId(tid);
        const before = await btn.getAttribute('aria-pressed');
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
        await btn.click();
      }

      // 3. Thematic sparring ("Spar this position") -> verify unlock on return to Analysis
      await page.getByTestId('pillar-btn-arena').click();
      const sparPosBtn = page.getByTestId('spar-this-position-btn');
      await expect(sparPosBtn).toBeVisible();
      await sparPosBtn.click();
      await page.waitForTimeout(250);
      const resignBtn = page.getByRole('button', { name: /Resign|Geef op|Stop|End/i }).first();
      if (await resignBtn.isVisible().catch(() => false)) {
        await resignBtn.click();
        await page.waitForTimeout(150);
        const confirmBtn = page.getByRole('button', { name: /Confirm|Leave|Bevestig|Verlaat/i }).first();
        if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click();
      }
      // Switch back to Analysis and confirm the "Leave active Sparring game?" dialog
      await page.getByTestId('pillar-btn-analysis').click();
      await page.waitForTimeout(200);
      const stopSessionBtn = page
        .getByRole('button', { name: /Stop session|Sessie stoppen|Leave|Verlaat|End Game/i })
        .first();
      if (await stopSessionBtn.isVisible().catch(() => false)) {
        await stopSessionBtn.click();
        await page.waitForTimeout(200);
      }
      await expect(page.getByTestId('board-lock-pill')).toHaveCount(0);

      // 4. Unannotated blunder game -> REAL "Analyze Game" (Shamata NNUE 200ms/ply) -> verify evals, badges & prose commentary in Notation + Why Not? arrows
      const unannotatedBlunderPgn = [
        '[Event "Exhaustive Auto-Analysis Study"]',
        '[White "Tester, A."]',
        '[Black "Tester, B."]',
        '[Result "*"]',
        '',
        '1. e4 e5 2. Nf3 f6 3. Bc4 g5 4. Nxg5 fxg5 5. Qh5+ Ke7 *',
      ].join('\n');
      await moveTree.locator('button[title*="Paste"], button[title*="Plak"]').first().click();
      await moveTree.locator('textarea').fill(unannotatedBlunderPgn);
      await moveTree.getByRole('button', { name: /^(Load|Laden|Inladen)$/i }).click();

      // Open Broadcast Analysis modal (Analyze Game) and run Fast (200 ms/move) with real bundled shamata.exe
      await openMenuItem(page, 2, /Shamata Broadcast Analysis|Shamata Broadcast Analyse/i);
      const analysisDialog = page.locator('[role="dialog"]:visible').first();
      await expect(analysisDialog).toBeVisible();
      const fastPresetBtn = analysisDialog.getByRole('button', { name: /Fast|Snel/i }).first();
      if (await fastPresetBtn.isVisible().catch(() => false)) {
        await fastPresetBtn.click();
      }
      await analysisDialog.getByRole('button', { name: /Start Analysis|Start Analyse/i }).first().click();

      // Wait until the Broadcast Analysis Report renders (turning-point controls or First Your Plan CTA)
      await expect(
        analysisDialog
          .locator('[data-testid^="why-not-"], [data-testid="broadcast-start-first-plan-btn"], button:has-text("Re-analyze"), button:has-text("Opnieuw analyseren")')
          .first()
      ).toBeVisible({ timeout: 45_000 });

      // Test "Why Not?" refutation button from the analysis report if a turning point exists
      const reportWhyNot = analysisDialog.locator('[data-testid^="why-not-"]').first();
      if (await reportWhyNot.isVisible().catch(() => false)) {
        await reportWhyNot.click();
        await page.waitForTimeout(200);
        if (await analysisDialog.isVisible().catch(() => false)) {
          await closeTopDialog(page, 'Shamata Broadcast Analysis');
        }
        await expect(page.getByTestId('refutation-arrows-layer')).toBeVisible({ timeout: 5_000 });
        await page.getByTestId('clear-refutation-arrows').click();
        await expect(page.getByTestId('refutation-arrows-layer')).toHaveCount(0);
      } else {
        await closeTopDialog(page, 'Shamata Broadcast Analysis');
      }

      // Ensure engine evals, classification badges & prose commentary landed inside move-tree-panel
      const evalToggleBtn = page.getByTestId('movetree-toggle-evals');
      if ((await evalToggleBtn.getAttribute('aria-pressed')) !== 'true') {
        await evalToggleBtn.click();
      }
      const treeTextAfterReview = await page.getByTestId('move-tree-scroll').innerText();
      expect(treeTextAfterReview, 'Engine eval numbers should appear in Notation after Analyze Game').toMatch(
        /[+-]\d+\.\d+|#M?\d+/
      );
      expect(
        await page.locator('[data-testid="move-classification-badge"], .nag-glyph').count(),
        'At least one classification badge or NAG glyph should appear after Analyze Game'
      ).toBeGreaterThan(0);
      expect(
        treeTextAfterReview,
        'Broadcast analysis prose commentary should appear inside Notation after Analyze Game'
      ).toMatch(/(Better was|Decisive|Minor loss|Stronger line|Fine resource|Beter was|Beslissend|Sterkere lijn)/i);

      // Ensure live Shamata Studio analysis & Why-Not refutation arrows work on the last move too
      await page.keyboard.press('End');
      const toggleAnalysisBtn = page.getByTestId('unified-toggle-analysis-btn').first();
      if (await toggleAnalysisBtn.isVisible().catch(() => false)) {
        const label = (await toggleAnalysisBtn.innerText()).trim();
        if (/^Start$/i.test(label)) {
          await toggleAnalysisBtn.click();
        }
        const whyNotBtn = page.getByTestId('unified-why-not-btn').first();
        if (await whyNotBtn.isVisible({ timeout: 15_000 }).catch(() => false)) {
          await whyNotBtn.click();
          await expect(page.getByTestId('refutation-arrows-layer')).toBeVisible({ timeout: 5_000 });
          await page.getByTestId('clear-refutation-arrows').click();
          await expect(page.getByTestId('refutation-arrows-layer')).toHaveCount(0);
        }
      }

      // Smoke-check "First Your Plan" from EvalGraphPanel (spoiler-lock + clean exit)
      const firstPlanBtn = page.getByTestId('eval-start-first-plan-btn');
      if (await firstPlanBtn.isVisible().catch(() => false)) {
        await firstPlanBtn.click();
        await expect(page.getByTestId('eval-graph-panel')).toHaveAttribute('data-spoiler-locked', 'true');
        await page.getByTestId('first-plan-close-btn').click();
        await expect(page.getByTestId('first-your-plan-bar')).toHaveCount(0);
      }

      // 5. Real PDF export via Electron printToPDF -> verify valid %PDF- bytes
      await openMenuItem(page, 0, /Export Game Report as \.PDF|Exporteer Partijrapport als \.PDF/i);
      await expect
        .poll(() => fs.existsSync(pdfOutPath) && fs.statSync(pdfOutPath).size > 4096, {
          timeout: 15_000,
        })
        .toBe(true);
      const headerBytes = fs.readFileSync(pdfOutPath).subarray(0, 5).toString('utf8');
      expect(headerBytes).toBe('%PDF-');

      // 5b. Museum Card (.PNG) & Coach Worksheet (.HTML) File menu triggers (zero runtime errors)
      await openMenuItem(page, 0, /Export Museum Card|Exporteer Museumdruk/i);
      await page.waitForTimeout(250);
      await openMenuItem(page, 0, /Export Coach Worksheet|Exporteer Spoilervrij Werkblad/i);
      await page.waitForTimeout(250);

      session.assertNoRuntimeErrors();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      await session.close();
    }
  });

  test('stress-tests 60-board Live Broadcast strip, 0:00:00 sentinel suppression, one-sided missing clock stability over 1s ticks & alert deduplication', async () => {
    test.setTimeout(120_000);
    const session = await launchShamata({
      hudLabel: 'Live Broadcast 60-Board & Clock Stress',
      viewport: { width: 1400, height: 900 },
    });

    try {
      const { page } = session;
      await session.dismissWelcomeModal();

      const boardGames: string[] = [
        [
          '[Event "54th Rilton Cup | U2200"]',
          '[Site "https://lichess.org/broadcast/stress-r3/kunz"]',
          '[White "Kunz, Andre"]',
          '[Black "Khandhar, Kaushal"]',
          '[WhiteElo "2103"]',
          '[BlackElo "1973"]',
          '[ECO "B40"]',
          '[Opening "Sicilian Defense"]',
          '[Result "*"]',
          '',
          '1. e4 { [%clk 0:00:00] } 1... c5 { [%clk 0:15:10] } 2. Nf3 2... e6 { [%clk 0:14:28] } *',
        ].join('\n'),
        [
          '[Event "54th Rilton Cup | U2200"]',
          '[Site "https://lichess.org/broadcast/stress-r3/mueller"]',
          '[White "Mueller-Ludwig, Kristin"]',
          '[Black "Mittelberger, Peter"]',
          '[WhiteElo "1989"]',
          '[BlackElo "2111"]',
          '[ECO "B06"]',
          '[Opening "Modern Defense"]',
          '[Result "*"]',
          '',
          '1. e4 { [%clk 0:00:00] } 1... g6 { [%clk 0:00:00] } *',
        ].join('\n'),
        [
          '[Event "54th Rilton Cup | U2200"]',
          '[Site "https://lichess.org/broadcast/stress-r3/advik"]',
          '[White "Advik, Rao"]',
          '[Black "Advik, Sharma"]',
          '[WhiteElo "2050"]',
          '[BlackElo "2040"]',
          '[ECO "C50"]',
          '[Opening "Italian Game"]',
          '[Result "*"]',
          '',
          '1. e4 { [%clk 0:00:45] } 1... e5 { [%clk 0:00:35] } *',
        ].join('\n'),
      ];

      for (let i = 4; i <= 60; i++) {
        boardGames.push(
          [
            '[Event "54th Rilton Cup | U2200"]',
            `[Site "https://lichess.org/broadcast/stress-r3/g${i}"]`,
            `[White "PlayerW${i}, Test"]`,
            `[Black "PlayerB${i}, Test"]`,
            `[WhiteElo "${2000 + i}"]`,
            `[BlackElo "${1990 + i}"]`,
            '[ECO "D30"]',
            '[Result "*"]',
            '',
            '1. d4 { [%clk 0:42:10] } 1... d5 { [%clk 0:41:50] } *',
          ].join('\n')
        );
      }

      const fullRoundPgn = boardGames.join('\n\n');

      await page.route('https://lichess.org/api/stream/broadcast/**', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/x-chess-pgn',
          body: fullRoundPgn,
        });
      });
      await page.route('https://lichess.org/api/broadcast**', async (route) => {
        const url = route.request().url();
        if (url.includes('/api/broadcast/top')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ active: [], upcoming: [], past: { currentPageResults: [] } }),
          });
          return;
        }
        if (url.includes('/api/broadcast/round/')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/x-chess-pgn',
            body: fullRoundPgn,
          });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/x-ndjson',
          body: JSON.stringify({
            tour: { id: 'rilton-stress', name: '54th Rilton Cup | U2200' },
            rounds: [{ id: 'stress-r3', name: 'Round 3', ongoing: true }],
          }),
        });
      });

      await openMenuItem(page, 0, /Live Tournaments|Live Toernooien/i);
      const dialog = page.getByRole('dialog', {
        name: /Live Tournaments \(Broadcasts\)|Live Toernooien \(Broadcasts\)/i,
      });
      await expect(dialog.getByText('Kunz, Andre')).toBeVisible();

      // Exercise in-modal <select> dropdowns (result, sort, tournament status)
      const resultSelect = dialog.getByTestId('broadcast-game-result');
      await resultSelect.selectOption('ongoing');
      await resultSelect.selectOption('all');
      const sortSelect = dialog.getByTestId('broadcast-game-sort');
      await sortSelect.selectOption('elo-desc');
      await sortSelect.selectOption('default');
      const tourStatus = dialog.getByTestId('broadcast-tour-status');
      await tourStatus.selectOption('live');
      await tourStatus.selectOption('all');

      await dialog.locator('div.sm\\:grid-cols-2 button').first().click();
      await expect(dialog).toBeHidden();

      const strip = page.getByTestId('live-broadcast-strip');
      await expect(strip).toBeVisible();

      // Zero 0:00:00 sentinel leakage in strip
      expect(await strip.innerText()).not.toContain('0:00:00');

      // Progressive rendering cap (40 of 60 boards) -> click Show More
      const showMoreBtn = page.getByTestId('broadcast-show-more-btn');
      await expect(showMoreBtn).toBeVisible();
      await showMoreBtn.click();
      await expect(strip.getByText('PlayerW60, Test')).toBeVisible();

      // One-sided missing clock stability across > 2 full 1s ticks (Kunz White = --:--, Khandhar Black = 0:14:28)
      const whiteUnavailable = page.getByTestId('live-clock-unavailable-w');
      await expect(whiteUnavailable).toBeVisible();
      await expect(page.getByTestId('live-clock-b')).toContainText(/0:14:2[5-8]/);
      await page.waitForTimeout(2300);
      await expect(whiteUnavailable).toBeVisible();

      // Rapid switch responsiveness to Mueller-Ludwig and Advik
      const t0 = Date.now();
      await strip.getByText('Mueller-Ludwig, Kristin').first().click();
      await expect(page.getByTestId('live-clock-unavailable-w')).toBeVisible();
      await expect(page.getByTestId('live-clock-unavailable-b')).toBeVisible();
      expect(Date.now() - t0).toBeLessThan(2500);

      await strip.getByText('Advik, Rao').first().click();
      await expect(page.getByTestId('live-clock-b')).toBeVisible();

      // Verify deduplicated alert pill count for the Advik game (at most 1 time-trouble pill per gameId)
      const advikTimeTroublePills = await page
        .locator('[data-testid^="broadcast-drama-alert-"]')
        .filter({ hasText: /Advik/i })
        .filter({ hasText: /Time Trouble|Tijdnood/i })
        .count();
      expect(advikTimeTroublePills).toBeLessThanOrEqual(1);

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });
});
