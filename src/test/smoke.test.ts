import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';
import liveConfigJson from '../data/profile.config.json';
import { validateProfileConfig } from '../lib/configValidation';
import { DEFAULT_SITE_URL, normalizeSiteUrl } from '../lib/siteUrl';
import type { ProfileConfig } from '../types/config';

const ROOT_DIR = resolve(__dirname, '../..');
const MEDIA_DIR = resolve(ROOT_DIR, 'public/assets/media');

const EXPECTED_MEDIA_FILES = [
  'avatar.gif',
  'instagram-featured.jpeg',
  'facebook.jpeg',
  'tiktok.jpeg',
  'locket.jpeg',
  'threads.jpeg',
  'youtube.jpeg',
  'telegram.jpeg',
  'reddit.jpeg',
  'x.jpeg',
  'biere-front.jpg',
  'biere-left.jpg',
  'biere-right.jpg',
  'spotify-1.jpeg',
  'spotify-2.jpeg',
  'spotify-3.jpeg',
  'yt-playlist-2.jpeg',
] as const;

describe('ToQGer Rainbow Line smoke & metadata checks', () => {
  it('vendors all 17 personal media assets in public/assets/media/ with non-empty size', () => {
    expect(EXPECTED_MEDIA_FILES).toHaveLength(17);

    for (const filename of EXPECTED_MEDIA_FILES) {
      const filePath = resolve(MEDIA_DIR, filename);
      expect(existsSync(filePath), `Expected vendored asset ${filename} to exist`).toBe(true);
      const stats = statSync(filePath);
      expect(stats.isFile(), `Expected ${filename} to be a file`).toBe(true);
      expect(stats.size, `Expected ${filename} to be non-empty`).toBeGreaterThan(0);
    }
  });

  it('defines ToQGer 3-layer design tokens and reduced-motion rules in theme.css', () => {
    const themePath = resolve(ROOT_DIR, 'src/styles/theme.css');
    expect(existsSync(themePath)).toBe(true);

    const css = readFileSync(themePath, 'utf8');
    expect(css).toContain('@import "./design-tokens.css";');
    expect(css).toContain('--backdrop-base');
    expect(css).toContain('prefers-reduced-motion');
  });

  it('configures jsdom test globals (crypto.subtle, matchMedia, clipboard) and renders App shell', () => {
    expect(globalThis.crypto?.subtle).toBeDefined();
    expect(typeof window.matchMedia).toBe('function');
    expect(typeof navigator.clipboard?.writeText).toBe('function');

    render(createElement(App));
    expect(screen.getByRole('heading', { name: 'Minh Đạt' })).toBeInTheDocument();
  });

  it('validates ToQGer seed profile.config.json preserving 16 real links, PBKDF2 auth, and Ressha defaults', () => {
    const validated = validateProfileConfig(liveConfigJson);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const cfg: ProfileConfig = validated.value;
    expect(cfg.profile.displayName).toBe('Minh Đạt');
    expect(cfg.profile.bio).toBe("bạc 'hà' xỉu");
    expect(cfg.profile.pageTitle).toBe('Minh Đạt (@mdat.ths04) · Rainbow Line Express');
    expect(cfg.studioAuth.salt).toBe('c0ff3b624ea8d3d818218770546d9610');
    expect(cfg.studioAuth.hash).toBe(
      '87a336f781652a0d810162ccb249ad8edbefb3865e7e8fe048dea38bbae93598',
    );
    expect(cfg.theme.atmosphereEnabled).toBe(true);
    expect(cfg.theme.atmosphereIntensity).toBe('subtle');

    expect(cfg.sections.map((s) => s.lineCode)).toEqual(['01', '02', '03']);
    expect(cfg.sections.map((s) => s.title)).toEqual([
      'Soziale Medien',
      'Musik Express',
      'Arbeitszimmer Depot',
    ]);
    const totalItems = cfg.sections.reduce((acc, s) => acc + s.items.length, 0);
    expect(totalItems).toBe(16);

    const github = cfg.sections[2].items.find((i) => i.id === 'item-github');
    const achievement = cfg.sections[2].items.find((i) => i.id === 'item-achievement');
    expect(github?.resshaId).toBe('diesel-utility');
    expect(achievement?.resshaId).toBe('hyper-gold');
    expect(cfg.sections[0].items[0].thumbnailUrl).toBeTruthy();
  });

  it('configures index.html with PNG favicons, ToQGer typography, and normalized SITE_URL OG placeholders', () => {
    const html = readFileSync(resolve(ROOT_DIR, 'index.html'), 'utf8');
    expect(html).toContain('./favicon-32x32.png');
    expect(html).toContain('./favicon-64x64.png');
    expect(html).toContain('./apple-touch-icon.png');
    expect(html).toContain('Plus+Jakarta+Sans');
    expect(html).toContain('IBM+Plex+Sans');
    expect(html).toContain('JetBrains+Mono');
    expect(html).toContain('%SITE_URL%assets/toqger/og-thumbnail.png');
    expect(html).not.toMatch(/alolan|ninetales|favicon\.svg/i);

    expect(DEFAULT_SITE_URL).toBe('https://ths04mdat.github.io/AlolanNinetales/');
    expect(normalizeSiteUrl(undefined)).toBe('https://ths04mdat.github.io/AlolanNinetales/');
    expect(normalizeSiteUrl('https://example.com/bio')).toBe('https://example.com/bio/');
    expect(normalizeSiteUrl('https://example.com/bio///')).toBe('https://example.com/bio/');
  });
});
