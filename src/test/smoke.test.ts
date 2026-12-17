import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import App from '../App';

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

describe('Task 1 smoke checks', () => {
  it('vendors all 17 media assets in public/assets/media/ with non-empty size', () => {
    expect(EXPECTED_MEDIA_FILES).toHaveLength(17);

    for (const filename of EXPECTED_MEDIA_FILES) {
      const filePath = resolve(MEDIA_DIR, filename);
      expect(existsSync(filePath), `Expected vendored asset ${filename} to exist`).toBe(true);
      const stats = statSync(filePath);
      expect(stats.isFile(), `Expected ${filename} to be a file`).toBe(true);
      expect(stats.size, `Expected ${filename} to be non-empty`).toBeGreaterThan(0);
    }
  });

  it('defines Buttercream Aurora tokens and reduced-motion rules in theme.css', () => {
    const themePath = resolve(ROOT_DIR, 'src/styles/theme.css');
    expect(existsSync(themePath)).toBe(true);

    const css = readFileSync(themePath, 'utf8');
    expect(css).toContain('--backdrop-base');
    expect(css).toContain('#EAE0C5');
    expect(css).toContain('prefers-reduced-motion');
  });

  it('configures jsdom test globals (crypto.subtle, matchMedia, clipboard) and renders App shell', () => {
    expect(globalThis.crypto?.subtle).toBeDefined();
    expect(typeof window.matchMedia).toBe('function');
    expect(typeof navigator.clipboard?.writeText).toBe('function');

    render(createElement(App));
    expect(screen.getByRole('heading', { name: 'Minh Đạt' })).toBeInTheDocument();
  });

  it('uses an authentic Alolan Ninetales nine-tailed fox SVG in public/favicon.svg', () => {
    const faviconPath = resolve(ROOT_DIR, 'public/favicon.svg');
    expect(existsSync(faviconPath)).toBe(true);

    const svg = readFileSync(faviconPath, 'utf8');
    expect(svg).toMatch(/<svg[\s>]/i);
    expect(svg).toContain('</svg>');
    expect(svg).toContain('data-icon="alolan-ninetales-fox"');
  });
});
