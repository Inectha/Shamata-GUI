import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchShamata } from '../fixtures/electronApp';

async function auditAccessibilityContract(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const seenIds = new Set<string>();
    for (const el of document.querySelectorAll('[id]')) {
      if (seenIds.has(el.id)) issues.push(`duplicate-id:${el.id}`);
      seenIds.add(el.id);
    }
    for (const btn of document.querySelectorAll('button')) {
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const name = (
        btn.getAttribute('aria-label') ||
        btn.getAttribute('title') ||
        btn.textContent ||
        ''
      ).trim();
      if (!name) issues.push(`unlabelled-button:${btn.outerHTML.slice(0, 80)}`);
    }
    for (const dlg of document.querySelectorAll('[role="dialog"]')) {
      if (dlg.getAttribute('aria-modal') !== 'true') {
        issues.push(`dialog-missing-aria-modal:${dlg.getAttribute('data-testid') || 'unknown'}`);
      }
    }
    return issues;
  });
}

test.describe('19 — v2.4.0 Studio 1.0.0, Keyboard Board, Standard↔Pro, Zero-Spoiler Sparring & A11y', () => {
  test('verifies A11y contract, keyboard e2->e4 move, Standard<->Pro toggle, sparring zero-spoiler & post-game Mind-Replay', async () => {
    const outDir = path.resolve(__dirname, '../../../test-results/v240-qa');
    fs.mkdirSync(outDir, { recursive: true });

    const session = await launchShamata({
      hudLabel: 'v2.4.0 Studio & Arena QA',
      viewport: { width: 1280, height: 720 },
    });

    try {
      const { page } = session;

      // 1. Clean-room A11y contract audit
      const a11yIssues = await auditAccessibilityContract(page);
      expect(a11yIssues).toEqual([]);
      expect(await session.auditLayoutOverflow()).toEqual([]);

      // 2. Main Chessboard Keyboard Move Input: e2 -> e4 (cursor starts at e2)
      const kbRoot = page.getByTestId('chessboard-keyboard-root');
      await expect(kbRoot).toBeVisible();
      await kbRoot.focus();
      await expect(page.getByTestId('board-keyboard-cursor')).toHaveAttribute('data-cursor-square', 'e2');
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await expect(page.getByTestId('board-keyboard-cursor')).toHaveAttribute('data-cursor-square', 'e4');
      await page.keyboard.press('Enter');
      await expect(page.getByText('e4').first()).toBeVisible();
      await expect(page.getByTestId('board-sr-announcer')).toBeAttached();

      // Capture Dark Analysis screenshot at 1280x720
      await page.screenshot({ path: path.join(outDir, 'analysis-dark-1280x720.png') });

      // 3. Toggle Standard <-> Pro via Workspace menu
      const workspaceMenuBtn = page.locator('header nav > div').nth(3).locator('button').first();
      await workspaceMenuBtn.click();
      const expToggle = page.getByTestId('menu-experience-mode-toggle');
      await expect(expToggle).toBeVisible();
      await expToggle.click();
      await expect(expToggle).toHaveAttribute('aria-pressed', 'false');
      await expToggle.click();
      await expect(expToggle).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');

      // 4. Sparring persona pills, Advanced Contempt slider, Zero-Spoiler & Post-Game Mind-Replay
      await page.getByTestId('pillar-btn-arena').click();
      await page.waitForTimeout(300);
      await expect(page.getByTestId('sparring-persona-attacker')).toBeVisible();
      await page.getByTestId('sparring-persona-attacker').click();
      await expect(page.getByTestId('sparring-unrated-tuning-note')).toBeVisible();
      await page.getByTestId('sparring-persona-balanced').click();
      await page.screenshot({ path: path.join(outDir, 'arena-dark-1280x720.png') });

      // Verify zero-spoiler overlays absent when starting sparring (only if engine available)
      const startBtn = page.getByRole('button', { name: /Start/i }).first();
      if (await startBtn.isEnabled().catch(() => false)) {
        await startBtn.click();
        await page.waitForTimeout(250);
        await expect(page.getByTestId('piece-eval-overlay-layer')).toHaveCount(0);
        await expect(page.getByTestId('sparring-mind-replay-card')).toHaveCount(0);
        const resignBtn = page.getByRole('button', { name: /Resign|Opgeven/i }).first();
        if (await resignBtn.isVisible().catch(() => false)) {
          await resignBtn.click();
          await expect(page.getByTestId('sparring-mind-replay-card')).toBeVisible();
        }
      }

      // 5. Light & Custom Accent checks at 1400x900
      await page.getByTestId('pillar-btn-analysis').click();
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.setAttribute('data-tone', 'warm');
      });
      await page.waitForTimeout(200);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'analysis-light-1400x900.png') });

      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.setAttribute('data-tone', 'cool');
        document.documentElement.setAttribute('data-custom-accent', 'true');
        document.documentElement.style.setProperty('--shamata-accent', '#2F8F9D');
        document.documentElement.style.setProperty('--sh-accent-text', '#7AD3E0');
      });
      await page.waitForTimeout(200);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'analysis-cool-accent-1400x900.png') });
    } finally {
      await session.close();
    }
  });
});
