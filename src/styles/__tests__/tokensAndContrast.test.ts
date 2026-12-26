import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHALK_MOTIF_IDS } from '../../../shared/motifs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function parseCssVars(css: string): Map<string, string> {
  const vars = new Map<string, string>();
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(css)) !== null) {
    vars.set(match[1].trim(), match[2].trim());
  }
  return vars;
}

function resolveVar(value: string, vars: Map<string, string>, depth = 0): string {
  if (depth > 8) return value;
  const match = value.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (!match) return value;
  const next = vars.get(match[1]);
  return next ? resolveVar(next, vars, depth + 1) : value;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length !== 6) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

function getStringValues(obj: Record<string, unknown>): string[] {
  const values: string[] = [];
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      values.push(...getStringValues(v as Record<string, unknown>));
    } else if (typeof v === 'string') {
      values.push(v);
    }
  }
  return values;
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buf.subarray(0, 8).equals(pngSig), `${filePath} must have valid PNG signature`).toBe(true);
  expect(buf.subarray(12, 16).toString('ascii'), `${filePath} must contain IHDR`).toBe('IHDR');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function isTransparentWebp(filePath: string): boolean {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 30) return false;
  if (buf.subarray(0, 4).toString('ascii') !== 'RIFF') return false;
  if (buf.subarray(8, 12).toString('ascii') !== 'WEBP') return false;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'VP8X' && offset + 9 <= buf.length) {
      const flags = buf.readUInt8(offset + 8);
      if ((flags & 0x10) !== 0) return true;
    }
    if (chunkId === 'ALPH') return true;
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return false;
}

const REQUIRED_TOKENS: Record<string, string> = {
  '--chalk-board': '#12151B',
  '--chalk-card': '#181C24',
  '--chalk-card-elev': '#1F242F',
  '--chalk-tile': '#242A37',
  '--chalk-tile-active': '#2C3343',
  '--chalk-shadow-hard': '#080A0E',
  '--chalk-white': '#F3EFE6',
  '--chalk-dust': '#BCB7AE',
  '--chalk-faint': '#928E86',
  '--chalk-on-accent': '#12151B',
  '--mc-torch': '#F5C97B',
  '--mc-diamond': '#8BE3E8',
  '--mc-grass': '#A3DE94',
  '--mc-emerald': '#82DBA8',
  '--mc-redstone': '#F29A9A',
  '--mc-portal': '#CFAEF7',
};

const MAX_DECORATIVE_WEBP_BYTES = 35 * 1024;
const MOJANG_DISCLAIMER =
  'Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.';

describe('Nocturne Chalk x Minecraft design tokens and contrast', () => {
  it('defines a 3-layer DTCG token source with primitive slate sets', () => {
    const raw = readText('src/styles/design-tokens.json');
    const json = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(json)).toEqual(expect.arrayContaining(['primitive', 'semantic', 'component']));

    const css = readText('src/styles/design-tokens.css');
    expect(css).toContain('/* Design Tokens - Auto-generated */');
    for (const surface of ['overworld', 'work', 'nether']) {
      expect(css).toContain(`--primitive-slate-${surface}-board`);
      expect(css).toContain(`--primitive-slate-${surface}-card`);
    }
  });

  it('compiles all Spec §6 tokens with exact hex values', () => {
    const css = readText('src/styles/design-tokens.css');
    const vars = parseCssVars(css);
    for (const [token, expectedHex] of Object.entries(REQUIRED_TOKENS)) {
      const actual = vars.get(token);
      expect(actual, `Missing token ${token}`).toBeDefined();
      const resolved = resolveVar(actual!, vars).toUpperCase();
      expect(resolved, `Token ${token} mismatch`).toBe(expectedHex.toUpperCase());
    }
  });

  it('meets WCAG AAA (>= 7.0:1) for primary text & pastel accents and AA (>= 4.5:1) for metadata', () => {
    const css = readText('src/styles/design-tokens.css');
    const vars = parseCssVars(css);
    const overworldCard = resolveVar(vars.get('--chalk-card')!, vars);
    const workCard = resolveVar(vars.get('--primitive-slate-work-card')!, vars);
    const overworldElev = resolveVar(vars.get('--chalk-card-elev')!, vars);
    const overworldTileActive = resolveVar(vars.get('--chalk-tile-active')!, vars);
    const onAccent = resolveVar(vars.get('--chalk-on-accent')!, vars);

    const aaaTokens = [
      '--chalk-white',
      '--chalk-dust',
      '--mc-torch',
      '--mc-diamond',
      '--mc-grass',
      '--mc-emerald',
      '--mc-redstone',
      '--mc-portal',
    ];

    for (const token of aaaTokens) {
      const fg = resolveVar(vars.get(token)!, vars);
      expect(
        contrastRatio(fg, overworldCard),
        `${token} (${fg}) on Overworld card (${overworldCard}) must be >= 7.0:1`,
      ).toBeGreaterThanOrEqual(7.0);
      expect(
        contrastRatio(fg, workCard),
        `${token} (${fg}) on Work card (${workCard}) must be >= 7.0:1`,
      ).toBeGreaterThanOrEqual(7.0);
    }

    const faint = resolveVar(vars.get('--chalk-faint')!, vars);
    expect(contrastRatio(faint, overworldCard)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(faint, workCard)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(faint, overworldElev)).toBeGreaterThanOrEqual(4.5);

    const dust = resolveVar(vars.get('--chalk-dust')!, vars);
    expect(contrastRatio(dust, overworldTileActive)).toBeGreaterThanOrEqual(4.5);

    for (const accent of [
      '--mc-torch',
      '--mc-diamond',
      '--mc-grass',
      '--mc-emerald',
      '--mc-redstone',
      '--mc-portal',
    ]) {
      const bg = resolveVar(vars.get(accent)!, vars);
      expect(
        contrastRatio(onAccent, bg),
        `--chalk-on-accent on ${accent} must be >= 8.5:1`,
      ).toBeGreaterThanOrEqual(8.5);
    }
  });
});

describe('Living chalkboard stylesheet invariants', () => {
  it('imports Tailwind v4 and generated tokens, defines surface themes, shapes, highlights, and zero blur', () => {
    const css = readText('src/styles/chalk-theme.css');
    const trimmed = css.trimStart();
    expect(trimmed.startsWith('@import "tailwindcss";')).toBe(true);
    expect(css).toContain('@import "./design-tokens.css";');
    expect(css).toContain('@theme');
    expect(css).toContain('Patrick Hand');
    expect(css).toContain('Be Vietnam Pro');
    expect(css).toContain('JetBrains Mono');

    expect(css).not.toMatch(/backdrop-filter/i);
    expect(css).not.toMatch(/backdrop-blur/i);
    expect(readText('src/styles/design-tokens.css')).not.toMatch(/backdrop-filter|backdrop-blur/i);

    expect(css).toMatch(/\[data-surface=["']work["']\][\s\S]*?var\(--primitive-/);
    expect(css).toMatch(/\[data-surface=["']nether["']\][\s\S]*?var\(--primitive-/);

    expect(css).toContain('.mc-chalkboard-surface');
    expect(css).toContain('.mc-voxel-card');
    expect(css).toContain('4px 4px 0 var(--chalk-shadow-hard)');
    expect(css).toContain('translate(-1px, -1px)');
    expect(css).toContain('5px 5px 0');
    expect(css).toContain('translate(2px, 2px)');
    expect(css).toContain('2px 2px 0');

    for (const shape of ['voxel-oct', 'portal-arch', 'shield', 'diamond', 'squircle', 'lobe']) {
      expect(css).toContain(`.mc-shape-${shape}`);
    }
    for (const hl of ['torch-glow', 'enchant-border', 'redstone-dot']) {
      expect(css).toContain(hl);
    }

    expect(css).toContain(':focus-visible');
    expect(css).toContain('2px solid var(--mc-torch)');
    expect(css).toContain('scroll-padding-top');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

describe('i18n dictionaries', () => {
  it('shares identical key sets across en, vi, and de with Mojang disclaimer and required sections', () => {
    const en = JSON.parse(readText('src/i18n/en.json')) as Record<string, unknown>;
    const vi = JSON.parse(readText('src/i18n/vi.json')) as Record<string, unknown>;
    const de = JSON.parse(readText('src/i18n/de.json')) as Record<string, unknown>;

    const enKeys = flattenKeys(en);
    const viKeys = flattenKeys(vi);
    const deKeys = flattenKeys(de);

    expect(viKeys).toEqual(enKeys);
    expect(deKeys).toEqual(enKeys);

    for (const section of [
      'topbar',
      'portal',
      'hotbar',
      'statusEffects',
      'advancement',
      'liveWidgets',
      'cards',
      'modals',
      'share',
      'vault',
      'footer',
      'locale',
      'schedule',
    ]) {
      expect(en).toHaveProperty(section);
    }

    for (const [name, dict] of [
      ['en', en],
      ['vi', vi],
      ['de', de],
    ] as const) {
      for (const value of getStringValues(dict)) {
        expect(value.trim().length, `${name} contains empty translation string`).toBeGreaterThan(0);
      }
    }

    const enFooter = en.footer as Record<string, string>;
    expect(enFooter.disclaimer).toBe(MOJANG_DISCLAIMER);
    expect((vi.footer as Record<string, string>).disclaimer).toContain(MOJANG_DISCLAIMER);
    expect((de.footer as Record<string, string>).disclaimer).toContain(MOJANG_DISCLAIMER);
  });
});

describe('Original chalk-Minecraft assets', () => {
  it('generates all 12 transparent motif WebPs and Overworld diorama within 35 KB', () => {
    expect(CHALK_MOTIF_IDS).toHaveLength(12);
    for (const motifId of CHALK_MOTIF_IDS) {
      const filePath = path.join(ROOT, 'public/assets/chalk/motifs', `${motifId}.webp`);
      expect(fs.existsSync(filePath), `Missing motif ${motifId}`).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(0);
      expect(stat.size, `${motifId}.webp exceeds 35 KB`).toBeLessThanOrEqual(
        MAX_DECORATIVE_WEBP_BYTES,
      );
      expect(isTransparentWebp(filePath), `${motifId}.webp must be transparent WebP`).toBe(true);
    }

    const dioramaPath = path.join(ROOT, 'public/assets/chalk/diorama-overworld.webp');
    expect(fs.existsSync(dioramaPath), 'Missing diorama-overworld.webp').toBe(true);
    const dioramaStat = fs.statSync(dioramaPath);
    expect(dioramaStat.size).toBeGreaterThan(0);
    expect(dioramaStat.size).toBeLessThanOrEqual(MAX_DECORATIVE_WEBP_BYTES);
    expect(isTransparentWebp(dioramaPath), 'diorama-overworld.webp must be transparent WebP').toBe(
      true,
    );
  });

  it('generates 1200x630 seed OG PNGs and favicons with exact dimensions', () => {
    for (const ogName of ['og-overworld.png', 'og-work.png']) {
      const ogPath = path.join(ROOT, 'public/assets/og', ogName);
      expect(fs.existsSync(ogPath), `Missing ${ogName}`).toBe(true);
      const dims = readPngDimensions(ogPath);
      expect(dims).toEqual({ width: 1200, height: 630 });
    }

    const iconChecks: Array<[string, number]> = [
      ['public/favicon-32x32.png', 32],
      ['public/favicon-64x64.png', 64],
      ['public/apple-touch-icon.png', 180],
    ];
    for (const [rel, size] of iconChecks) {
      const iconPath = path.join(ROOT, rel);
      expect(fs.existsSync(iconPath), `Missing ${rel}`).toBe(true);
      expect(readPngDimensions(iconPath)).toEqual({ width: size, height: size });
    }
  });
});
