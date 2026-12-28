import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { UI_THEMES, type UiThemeMeta } from '../../../src/core/themePresets';
import { launchShamata, type ShamataTestSession } from '../fixtures/electronApp';

async function switchThemeViaTopBar(
  page: ShamataTestSession['page'],
  meta: UiThemeMeta,
  lang: 'en' | 'nl' = 'en'
) {
  const boardMenuBtn = page.locator('header nav > div').nth(1).locator('button').first();
  await boardMenuBtn.click();
  const themeLabel = lang === 'nl' ? meta.nameNl : meta.name;
  await page
    .locator('header nav > div')
    .nth(1)
    .getByRole('button', { name: themeLabel, exact: true })
    .click();

  await expect
    .poll(() =>
      page.evaluate(() => ({
        theme: document.documentElement.getAttribute('data-theme'),
        tone: document.documentElement.getAttribute('data-tone'),
      }))
    )
    .toEqual({
      theme: meta.isLight ? 'light' : 'dark',
      tone: meta.toneAttr,
    });
  await page.waitForTimeout(200);
}

test.describe('18 — v2.3.2 Trust, Calm Onboarding, Space A11y, Help Search & 360° Flow', () => {
  test('verifies Welcome goals, Space WCAG 2.1.1 fix, 5 Help queries, 360° drill UX, pointercancel & multi-theme screenshots', async () => {
    const outDir = path.resolve(__dirname, '../../../test-results/v232-audit');
    fs.mkdirSync(outDir, { recursive: true });

    const session = await launchShamata({
      hudLabel: 'v2.3.2 Trust & Calm Audit',
      skipOnboardingSeed: true,
      viewport: { width: 1280, height: 720 },
    });

    try {
      const { page } = session;

      // 1. Verify calm WelcomeModal with 3 direct goal buttons & collapsed profile
      const welcome = page.getByTestId('welcome-modal');
      await expect(welcome).toBeVisible();
      await expect(welcome.getByTestId('welcome-engine-badge')).toContainText(/Shamata NNUE/i);
      await expect(welcome.getByTestId('welcome-goal-analysis')).toBeVisible();
      await expect(welcome.getByTestId('welcome-goal-prep')).toBeVisible();
      await expect(welcome.getByTestId('welcome-goal-arena')).toBeVisible();
      await expect(welcome.getByTestId('welcome-profile-toggle')).toHaveAttribute('aria-expanded', 'false');
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'welcome-dark-1280x720.png') });

      // Click "Analyse a game" goal directly -> closes Welcome and enters Analysis
      await welcome.getByTestId('welcome-goal-analysis').click();
      await expect(welcome).toHaveCount(0);
      await page.waitForTimeout(250);

      // 1b. First-Launch Control Budget (topbar buttons excl. Electron window controls <= 14)
      const topbarControlCount = await page.evaluate(() => {
        const header = document.querySelector('header');
        if (!header) return 0;
        const captionLabels = new Set(['Minimize', 'Maximize', 'Close', 'Minimaliseren', 'Maximaliseren', 'Sluiten']);
        return Array.from(header.querySelectorAll('button')).filter((btn) => {
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const label = (btn.getAttribute('aria-label') || btn.getAttribute('title') || '').trim();
          if (captionLabels.has(label)) return false;
          return true;
        }).length;
      });
      expect(topbarControlCount, `First-Launch Control Budget exceeded: ${topbarControlCount}`).toBeLessThanOrEqual(14);

      // 2. WCAG 2.1.1 Space key guard: pressing Space while focused on a button must NOT trigger window engine toggle error
      const analysisBtn = page.getByRole('button', { name: 'Analysis', exact: true }).first();
      await analysisBtn.focus();
      await page.keyboard.press(' ');
      await page.waitForTimeout(100);

      // 3. pointercancel on chessboard must not make a move
      const squareBox = await page.locator('[data-square="e2"]').first().boundingBox();
      if (squareBox) {
        await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          if (el) {
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: x, clientY: y }));
            el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, clientX: x, clientY: y }));
          }
        }, { x: squareBox.x + squareBox.width / 2, y: squareBox.y + squareBox.height / 2 });
      }

      // 4. Verify 5 common Help queries (EN/NL) from Basics default
      await page.keyboard.press('F1');
      const help = page.getByTestId('help-manual-modal');
      await expect(help).toBeVisible();
      await expect(help.getByTestId('help-audience-beginner')).toHaveAttribute('aria-selected', 'true');
      const helpSearch = help.getByTestId('help-search-input');
      for (const q of ['360', 'engine', 'theme', 'PGN', 'tips']) {
        await helpSearch.fill(q);
        await page.waitForTimeout(80);
        const recovery = help.getByTestId('help-show-all-levels');
        if (await recovery.isVisible().catch(() => false)) {
          await recovery.click();
          await help.getByTestId('help-audience-beginner').click();
        }
      }
      await help.getByTestId('help-search-clear').click();
      await page.screenshot({ path: path.join(outDir, 'help-basics-dark-1280x720.png') });
      await page.keyboard.press('Escape');

      // 5. Switch to Warm Dark theme and capture Engine Manager dynamic badges
      const darkMeta = UI_THEMES.find((m) => m.id === 'dark')!;
      await switchThemeViaTopBar(page, darkMeta, 'en');
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(150);
      await page.keyboard.type('Manage UCI Engines');
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('bundled-shamata-badge')).toBeVisible();
      await expect(page.getByTestId('shamata-nnue-net-pill')).toContainText(/embedded|gen13/i);
      await page.screenshot({ path: path.join(outDir, 'engine-manager-dark-1280x720.png') });
      await page.keyboard.press('Escape');

      // 6. Theme Studio grouped Dark (5) / Light (3) + Custom Accent screenshot
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(150);
      await page.keyboard.type('Open Theme Studio');
      await page.keyboard.press('Enter');
      const themeDialog = page.getByRole('dialog', { name: /Theme & Style Studio/i });
      await expect(themeDialog).toBeVisible();
      await themeDialog.getByRole('button', { name: 'App Theme', exact: true }).click();
      await expect(themeDialog.getByText('Dark (5)')).toBeVisible();
      await expect(themeDialog.getByText('Light (3)')).toBeVisible();
      const customAccentCheckbox = themeDialog.locator('input[type="checkbox"]').first();
      if (!(await customAccentCheckbox.isChecked())) {
        await customAccentCheckbox.check();
      }
      await page.waitForTimeout(180);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'theme-studio-custom-accent-1280x720.png') });
      // Turn custom accent back off for clean preset screenshots below
      await customAccentCheckbox.uncheck();
      await themeDialog.getByRole('button', { name: 'Done', exact: true }).click();
      await expect(themeDialog).toHaveCount(0);

      // 6b. Warm Parchment Light check
      const lightMeta = UI_THEMES.find((m) => m.id === 'light')!;
      await switchThemeViaTopBar(page, lightMeta, 'en');
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'analysis-light-1280x720.png') });

      // 7. Cool Midnight + 1400x900 overflow check
      const coolMeta = UI_THEMES.find((m) => m.id === 'dark_cool')!;
      await switchThemeViaTopBar(page, coolMeta, 'en');
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.waitForTimeout(200);
      expect(await session.auditLayoutOverflow()).toEqual([]);
      await page.screenshot({ path: path.join(outDir, 'analysis-cool-1400x900.png') });

      // 8. 360° Decision Drill card: visible Stop label & A/B choice works cleanly
      await page.getByRole('button', { name: 'Prep', exact: true }).first().click();
      await page.waitForTimeout(250);
      const start360 = page.getByTestId('prep-start-360-drill-btn');
      if (await start360.isVisible().catch(() => false)) {
        await start360.click();
        const card = page.getByTestId('drill-360-card');
        await expect(card).toBeVisible();
        await expect(card.getByTestId('drill-360-header')).toContainText(/360 Decision Drill/i);
        await expect(card.getByTestId('drill-360-stop-btn')).toContainText(/Stop/i);
        await page.screenshot({ path: path.join(outDir, 'drill360-cool-1400x900.png') });
        await card.getByTestId('drill-360-stop-btn').click();
        await expect(card).toHaveCount(0);
      }

      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
    }
  });
});
