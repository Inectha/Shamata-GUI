import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..', '..');

describe('v2.4.5 — engine-manifest.json, Linux Targets & udev Rules', () => {
  it('verifies resources/engines/engine-manifest.json matches bundled shamata.exe SHA-256 and metadata', () => {
    const manifestPath = path.join(ROOT, 'resources', 'engines', 'engine-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.schema_version).toBe(1);
    expect(manifest.uci_schema_version).toBe(2);
    expect(manifest.embedded_nnue).toBe(true);
    expect(manifest.chess960).toBe(true);

    const binPath = path.join(ROOT, 'resources', 'engines', manifest.binary);
    expect(fs.existsSync(binPath)).toBe(true);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(binPath)).digest('hex');
    expect(hash).toBe(manifest.sha256);
  });

  it('configures Linux AppImage/deb packaging targets and Chessnut WebHID udev rules', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.build?.linux?.target).toContain('AppImage');
    expect(pkg.build?.linux?.target).toContain('deb');

    const udevPath = path.join(ROOT, 'resources', 'linux', '99-shamata-eboard.rules');
    expect(fs.existsSync(udevPath)).toBe(true);
    const udev = fs.readFileSync(udevPath, 'utf8');
    expect(udev).toContain('2d80');
    expect(udev).toContain('hidraw');

    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.ts'), 'utf8');
    expect(mainSrc).toContain("backgroundColor: '#161514'");
    expect(mainSrc).toContain("'hiddenInset'");
  });
});
