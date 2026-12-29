import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchShamata } from '../fixtures/electronApp';

test.describe('22 — v3.0.0 Pro-Workflows, Minimal Set, BLE Adapters & Chess960 E-Board', () => {
  test('verifies provenance badge, minimal piece set, BLE cards, Chess960 E-Board ready pill & Light Sage Prep layout', async () => {
    const outDir = path.resolve(__dirname, '../../../test-results/v300-qa');
    fs.mkdirSync(outDir, { recursive: true });

    const session = await launchShamata({
      hudLabel: 'v3.0.0 BLE & Chess960 E-Board QA',
      viewport: { width: 1280, height: 720 },
    });

    try {
      const { page } = session;

      // 1. Open Engine Manager and verify Pure-RL provenance badge
      await page.locator('header nav > div').nth(2).locator('button').first().click();
      await page.getByRole('button', { name: /Manage UCI Engines|UCI Engines & Opties/i }).click();
      await expect(page.getByTestId('shamata-provenance-badge')).toBeVisible();
      await page.keyboard.press('Escape');

      // 2. Switch to Chess960 #356 via BoardSetupModal
      const boardMenu = page.locator('header nav > div').nth(1).locator('button').first();
      await boardMenu.click();
      await page.getByRole('button', { name: /Position Editor|Stelling-editor/i }).click();
      await page.getByTestId('board-setup-chess960-toggle').click();
      await page.getByTestId('board-setup-sp-input').fill('356');
      await page.getByRole('button', { name: /Open in Analysis|Open in Analyse/i }).click();
      await page.waitForTimeout(200);

      // 3. Switch piece set to Chessnut (replaced Atelier Minimal in v3.1.0) via Board menu
      await boardMenu.click();
      await page.getByRole('button', { name: /Chessnut/i }).click();
      await page.waitForTimeout(200);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'minimal-pieces-960-1280x720.png') });

      // 4. Open E-Board Setup, verify Web Bluetooth Experimental cards, and connect Virtual Simulator
      await boardMenu.click();
      await page.getByRole('button', { name: /E-Board Setup|E-Board Instellen/i }).click();
      await expect(page.getByTestId('eboard-adapter-card-chessnut-ble')).toBeVisible();
      await expect(page.getByTestId('eboard-adapter-card-dgt-pegasus-ble')).toBeVisible();
      await page.screenshot({ path: path.join(outDir, 'eboard-ble-cards-1280x720.png') });
      await page.getByTestId('eboard-adapter-card-virtual').click();
      await page.getByRole('button', { name: /^Connect$|^Verbinden$/i }).click();
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      await expect(page.getByTestId('eboard-chess960-ready-pill')).toBeVisible();
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'eboard-960-ready-1280x720.png') });

      // 5. 1400x900 Light Sage + Custom Accent Prep layout
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.getByTestId('pillar-btn-prep').click();
      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.setAttribute('data-tone', 'sage');
        document.documentElement.setAttribute('data-custom-accent', 'true');
        document.documentElement.style.setProperty('--shamata-accent', '#3B7A57');
        document.documentElement.style.setProperty('--sh-accent-text', '#24583B');
      });
      await page.waitForTimeout(250);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'prep-light-sage-1400x900.png') });

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });
});
