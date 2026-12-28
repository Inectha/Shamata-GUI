import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchShamata } from '../fixtures/electronApp';

test.describe('20 — v2.4.5 Windows DPI-Scaling Gate (125% / 150%) & Fresh Profile', () => {
  test('verifies layout overflow & dockview tab clipping across 1.25x & 1.5x zoom at 1280x720 and 1400x900', async () => {
    const outDir = path.resolve(__dirname, '../../../test-results/v245-dpi');
    fs.mkdirSync(outDir, { recursive: true });

    const session = await launchShamata({
      hudLabel: 'v2.4.5 DPI Scaling Gate',
      viewport: { width: 1280, height: 720 },
    });

    try {
      const { page } = session;

      for (const factor of [1.25, 1.5] as const) {
        await session.app.evaluate(({ BrowserWindow }, zoom) => {
          const win = BrowserWindow.getAllWindows()[0];
          win?.webContents.setZoomFactor(zoom);
        }, factor);
        await page.waitForTimeout(250);

        const tabClips = await session.auditDockviewTabClipping();
        expect(tabClips, `Tab clipping at ${factor}x zoom 1280x720`).toEqual([]);

        if (factor === 1.25) {
          await page.screenshot({ path: path.join(outDir, 'dpi-125-dark-1280x720.png') });
        } else {
          await page.evaluate(() => {
            document.documentElement.setAttribute('data-theme', 'light');
            document.documentElement.setAttribute('data-tone', 'warm');
          });
          await page.waitForTimeout(200);
          await page.screenshot({ path: path.join(outDir, 'dpi-150-light-1280x720.png') });
        }
      }

      // Reset zoom & check 1400x900 with 1.25x Custom Accent
      await page.setViewportSize({ width: 1400, height: 900 });
      await session.app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        win?.webContents.setZoomFactor(1.25);
      });
      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.setAttribute('data-tone', 'cool');
        document.documentElement.setAttribute('data-custom-accent', 'true');
        document.documentElement.style.setProperty('--shamata-accent', '#2F8F9D');
        document.documentElement.style.setProperty('--sh-accent-text', '#7AD3E0');
      });
      await page.waitForTimeout(250);
      expect(await session.auditDockviewTabClipping()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'dpi-125-cool-accent-1400x900.png') });

      await session.app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        win?.webContents.setZoomFactor(1.0);
      });
    } finally {
      await session.close();
    }
  });
});
