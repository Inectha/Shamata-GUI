import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchShamata } from '../fixtures/electronApp';

test.describe('21 — v2.5.0 Desktop Chess960, Pawn Structure, WebSerial Setup & Museum Exports', () => {
  test('switches to Chess960 #356 via BoardSetupModal, shows 960 badge, verifies WebSerial setup cards & multi-theme screenshots', async () => {
    const outDir = path.resolve(__dirname, '../../../test-results/v250-qa');
    fs.mkdirSync(outDir, { recursive: true });

    const session = await launchShamata({
      hudLabel: 'v2.5.0 Chess960 & Museum QA',
      viewport: { width: 1280, height: 720 },
    });

    try {
      const { page } = session;

      // 1. Open Board Setup via Board menu and switch to Chess960 #356
      const boardMenu = page.locator('header nav > div').nth(1).locator('button').first();
      await boardMenu.click();
      await page.getByRole('button', { name: /Position Editor|Stelling-editor/i }).click();
      await expect(page.getByTestId('board-setup-chess960-toggle')).toBeVisible();
      await page.getByTestId('board-setup-chess960-toggle').click();
      const spInput = page.getByTestId('board-setup-sp-input');
      await spInput.fill('356');
      await page.screenshot({ path: path.join(outDir, 'board-setup-960-1280x720.png') });
      await page.getByRole('button', { name: /Open in Analysis|Open in Analyse/i }).click();
      await page.waitForTimeout(250);

      // 2. Verify monochrome 960 · #356 badge on chessboard footer
      await expect(page.getByTestId('board-chess960-badge')).toBeVisible();
      await expect(page.getByTestId('board-chess960-badge')).toContainText('960');
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'chess960-board-1280x720.png') });

      // 3. Verify WebSerial Experimental cards appear in E-Board Setup Modal
      await boardMenu.click();
      await page.getByRole('button', { name: /E-Board Setup|E-Board instellen/i }).click();
      await expect(page.getByTestId('eboard-adapter-card-millennium-chesslink')).toBeVisible();
      await expect(page.getByTestId('eboard-adapter-card-dgt-serial')).toBeVisible();
      await page.screenshot({ path: path.join(outDir, 'eboard-webserial-1280x720.png') });
      await page.keyboard.press('Escape');

      // 4. Verify 1400x900 Light + Custom Accent Arena (MoveTree Collapse not clipped!)
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.getByTestId('pillar-btn-arena').click();
      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.setAttribute('data-tone', 'cool');
        document.documentElement.setAttribute('data-custom-accent', 'true');
        document.documentElement.style.setProperty('--shamata-accent', '#2F8F9D');
        document.documentElement.style.setProperty('--sh-accent-text', '#7AD3E0');
      });
      await page.waitForTimeout(200);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'arena-cool-accent-1400x900.png') });

      // 5. Verify File menu exposes Museum Card & Coach Worksheet commands without errors
      const fileMenu = page.locator('header nav > div').nth(0).locator('button').first();
      await fileMenu.click();
      await expect(page.getByRole('button', { name: /Museum Card|Museumdruk-kaart/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Coach Worksheet|Spoilervrij Werkblad/i })).toBeVisible();
      await page.keyboard.press('Escape');

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });
});
