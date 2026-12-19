import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const TOQGER_DIR = path.join(PUBLIC_DIR, 'assets', 'toqger');
const RESSHA_DIR = path.join(TOQGER_DIR, 'ressha');

const SCENE_ASSETS = [
  'flank-steam-express.webp',
  'flank-shinkansen-convoy.webp',
  'header-rainbow-arch.webp',
  'footer-mini-train.webp',
  'about-rainbow-terminal.webp',
  'crest-express.png',
  'og-thumbnail.png',
] as const;

const RESSHA_ASSETS = [
  'red-steam.webp',
  'blue-shinkansen.webp',
  'yellow-commuter.webp',
  'green-express.webp',
  'pink-local.webp',
  'build-orange.webp',
  'hyper-gold.webp',
  'diesel-utility.webp',
  'fire-rescue.webp',
  'shield-police.webp',
] as const;

const FAVICON_ASSETS = [
  'favicon-32x32.png',
  'favicon-64x64.png',
  'apple-touch-icon.png',
] as const;

function collectDirBytes(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += collectDirBytes(full);
    } else if (entry.isFile()) {
      total += fs.statSync(full).size;
    }
  }
  return total;
}

describe('ToQGer static raster asset suite', () => {
  it('provides all 7 scene, crest, and OG social preview assets', () => {
    for (const file of SCENE_ASSETS) {
      const fullPath = path.join(TOQGER_DIR, file);
      expect(fs.existsSync(fullPath), `missing ${file}`).toBe(true);
      expect(fs.statSync(fullPath).size, `empty ${file}`).toBeGreaterThan(1000);
    }
  });

  it('provides all 10 Super Sentai Ressha train thumbnails', () => {
    for (const file of RESSHA_ASSETS) {
      const fullPath = path.join(RESSHA_DIR, file);
      expect(fs.existsSync(fullPath), `missing ressha/${file}`).toBe(true);
      expect(fs.statSync(fullPath).size, `empty ressha/${file}`).toBeGreaterThan(1000);
    }
  });

  it('replaces legacy Alolan favicon.svg with crisp multi-size PNG favicons', () => {
    for (const file of FAVICON_ASSETS) {
      const fullPath = path.join(PUBLIC_DIR, file);
      expect(fs.existsSync(fullPath), `missing ${file}`).toBe(true);
      expect(fs.statSync(fullPath).size, `empty ${file}`).toBeGreaterThan(500);
    }
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'favicon.svg'))).toBe(false);
  });

  it('keeps total public/assets/toqger footprint within the 2.5 MB static web budget', () => {
    const totalBytes = collectDirBytes(TOQGER_DIR);
    expect(totalBytes).toBeGreaterThan(50_000);
    expect(totalBytes).toBeLessThanOrEqual(2.5 * 1024 * 1024);
  });
});
