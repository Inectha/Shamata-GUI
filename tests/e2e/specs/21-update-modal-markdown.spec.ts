import { expect, test } from '@playwright/test';
import * as http from 'node:http';
import { launchShamata } from '../fixtures/electronApp';

test.describe('WP4 — UpdateModal SafeMarkdown & Cross-OS UI Gate', () => {
  test('renders formatted Markdown release notes, truncates at <!-- in-app-end -->, blocks unsafe links, and stays overflow-free', async () => {
    const mockBody = [
      '### What\'s new',
      '- **Multi-OS** builds with `SHA256SUMS.txt` and build provenance',
      '- Formatted notes with [safe link](https://github.com/Inectha/Shamata-GUI/releases)',
      '- Unsafe [evil](javascript:alert(1)) link stays plain text',
      '> Clean-room zero-dependency Markdown renderer',
      '',
      '| File | Platform |',
      '| :--- | :--- |',
      '| Shamata-Setup-9.9.9-win-x64.exe | Windows |',
      '| Shamata-9.9.9-linux-x64.AppImage | Linux |',
      '',
      '<!-- in-app-end -->',
      '### Hidden below marker',
      'Should never appear in the in-app modal.',
    ].join('\n');

    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          tag_name: 'v9.9.9',
          name: 'Shamata v9.9.9',
          body: mockBody,
          published_at: '2026-12-29T10:00:00Z',
          html_url: 'https://github.com/Inectha/Shamata-GUI/releases/tag/v9.9.9',
          assets: [
            {
              name: 'Shamata-Setup-9.9.9-win-x64.exe',
              browser_download_url: 'https://example.invalid/setup.exe',
              size: 85_000_000,
            },
          ],
        })
      );
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    const session = await launchShamata({
      updaterApiUrl: `http://127.0.0.1:${port}/releases/latest`,
      viewport: { width: 1280, height: 720 },
    });

    try {
      await session.dismissWelcomeModal();
      const updateBadge = session.page.getByRole('button', { name: /v9\.9\.9/i });
      await expect(updateBadge).toBeVisible({ timeout: 15_000 });
      await updateBadge.click();

      const modal = session.page.getByTestId('update-modal');
      await expect(modal).toBeVisible();
      const notes = session.page.getByTestId('update-release-notes-region');
      await expect(notes).toBeVisible();
      await expect(notes).toContainText('Multi-OS');
      await expect(notes).toContainText('SHA256SUMS.txt');
      await expect(notes).not.toContainText('Hidden below marker');
      // Unsafe javascript: links must never render as anchor tags
      expect(await notes.locator('a[href^="javascript:"]').count()).toBe(0);
      expect(await notes.locator('a').count()).toBe(0);

      // Verify zero overflow on 1280x720
      const issues = await session.auditLayoutOverflow();
      expect(issues).toEqual([]);

      // Escape closes cleanly when not installing
      await session.page.keyboard.press('Escape');
      await expect(modal).not.toBeVisible();
      session.assertNoRuntimeErrors();
    } finally {
      await session.close();
      server.close();
    }
  });
});
