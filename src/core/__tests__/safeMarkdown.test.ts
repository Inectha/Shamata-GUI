import { describe, expect, it } from 'vitest';
import {
  IN_APP_END_MARKER,
  parseSafeMarkdown,
  SAFE_MARKDOWN_MAX_BYTES,
  sanitizeHttpsUrl,
} from '../safeMarkdown';

describe('WP4 — Zero-Dep SafeMarkdown Parser (XSS, Protocol & ReDoS Gate)', () => {
  it('parses headings, lists, inline code, blockquotes, tables, codeblocks and https links', () => {
    const md = [
      '### What\'s new',
      '- **Multi-OS** builds with `SHA256SUMS.txt`',
      '- See [Release notes](https://github.com/Inectha/Shamata-GUI/releases/tag/v3.1.0)',
      '> Verified with *build provenance*',
      '',
      '| File | OS |',
      '| :--- | :--- |',
      '| Setup.exe | Windows |',
      '',
      '```bash',
      'xattr -cr /Applications/Shamata.app',
      '```',
      IN_APP_END_MARKER,
      '### Hidden below marker',
      '- Should not appear in modal',
    ].join('\n');

    const { blocks, truncated } = parseSafeMarkdown(md);
    expect(truncated).toBe(true);
    expect(blocks.some((b) => b.type === 'heading' && b.level === 3)).toBe(true);
    expect(blocks.some((b) => b.type === 'list' && !b.ordered && b.items.length === 2)).toBe(true);
    expect(blocks.some((b) => b.type === 'blockquote')).toBe(true);
    expect(blocks.some((b) => b.type === 'table' && b.headers.length === 2 && b.rows.length === 1)).toBe(true);
    expect(blocks.some((b) => b.type === 'codeblock' && b.code.includes('xattr -cr'))).toBe(true);
    expect(JSON.stringify(blocks)).not.toContain('Hidden below marker');
  });

  it('strictly blocks unsafe protocols and obfuscation bypasses', () => {
    expect(sanitizeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpsUrl('\tJaVaScRiPt:alert(1)')).toBeNull();
    expect(sanitizeHttpsUrl('file:///etc/passwd')).toBeNull();
    expect(sanitizeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeHttpsUrl('//evil.example/payload')).toBeNull();
    expect(sanitizeHttpsUrl('http://insecure.example')).toBeNull();
    expect(sanitizeHttpsUrl('https://github.com/Inectha/Shamata-GUI')).toBe(
      'https://github.com/Inectha/Shamata-GUI'
    );

    const xss = '[click](javascript:alert(1)) <script>alert(1)</script> <img src=x onerror=alert(1)>';
    const { blocks } = parseSafeMarkdown(xss);
    const serialized = JSON.stringify(blocks);
    expect(serialized).not.toContain('"type":"link"');
    expect(serialized).not.toContain('javascript:');
  });

  it('stays linear O(n) (< 50ms) and caps pathological 100KB ReDoS payloads', () => {
    const evil = `${'['.repeat(40000)}${'*'.repeat(40000)}${'('.repeat(25000)}`;
    expect(evil.length).toBeGreaterThan(SAFE_MARKDOWN_MAX_BYTES);

    const start = performance.now();
    const res = parseSafeMarkdown(evil);
    const elapsedMs = performance.now() - start;

    expect(res.truncated).toBe(true);
    expect(elapsedMs).toBeLessThan(50);
  });
});
