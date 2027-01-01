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
  if (clean.length !== 6) throw new Error(`Invalid hex color: ${hex}`);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function blendRgb(fg: [number, number, number], alpha: number, bg: [number, number, number]): [number, number, number] {
  return [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];
}

function relativeLuminanceRgb([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrastRatioRgb(a: [number, number, number], b: [number, number, number]): number {
  const l1 = relativeLuminanceRgb(a);
  const l2 = relativeLuminanceRgb(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  return contrastRatioRgb(hexToRgb(fgHex), hexToRgb(bgHex));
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
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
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
  '--chalk-canvas': '#F4F0EC',
  '--chalk-card': '#FCF9F5',
  '--chalk-card-elev': '#FFFDF9',
  '--chalk-tile': '#EDE7E1',
  '--chalk-dusk': '#332E38',
  '--ink-primary': '#26222B',
  '--ink-secondary': '#4E4754',
  '--ink-muted': '#5B5461',
  '--chalk-border': '#776C66',
  '--chalk-on-accent': '#FFFDF9',
  '--qr-bg': '#FFFDF8',
  '--qr-fg': '#1F1B24',
  '--redaction-fill': '#1F1B24',
  '--mc-creaking-pastel': '#F7B963',
  '--mc-creaking-ink': '#7E4107',
  '--mc-soul-pastel': '#6CE4F2',
  '--mc-soul-ink': '#0E5D6D',
  '--mc-xp-pastel': '#A3DE7E',
  '--mc-xp-ink': '#265D28',
  '--mc-emerald-pastel': '#82D8AA',
  '--mc-emerald-ink': '#155E3B',
  '--mc-heart-pastel': '#F9AEC0',
  '--mc-heart-ink': '#942B4F',
  '--mc-enchant-pastel': '#D4B5FA',
  '--mc-enchant-ink': '#5D3792',
};

const MAX_DECORATIVE_WEBP_BYTES = 35 * 1024;
const MOJANG_DISCLAIMER =
  'Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.';

describe('Pastel Chalk v2 — Pale Garden Sunset x Stained Glass tokens and contrast', () => {
  it('defines a 3-layer DTCG token source with overworld, work, and studio Pale Garden sets', () => {
    const raw = readText('src/styles/design-tokens.json');
    const json = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(json)).toEqual(expect.arrayContaining(['primitive', 'semantic', 'component']));

    const css = readText('src/styles/design-tokens.css');
    expect(css).toContain('/* Design Tokens - Auto-generated */');
    for (const surface of ['overworld', 'work', 'studio']) {
      expect(css).toContain(`--primitive-pale-${surface}-canvas`);
      expect(css).toContain(`--primitive-pale-${surface}-card`);
    }
  });

  it('compiles all Pale Garden x Stained Glass tokens and polarity isolates', () => {
    const css = readText('src/styles/design-tokens.css');
    const vars = parseCssVars(css);
    for (const [token, expectedHex] of Object.entries(REQUIRED_TOKENS)) {
      const actual = vars.get(token);
      expect(actual, `Missing token ${token}`).toBeDefined();
      const resolved = resolveVar(actual!, vars).toUpperCase();
      expect(resolved, `Token ${token} mismatch`).toBe(expectedHex.toUpperCase());
    }
    expect(vars.get('--modal-scrim')).toBeDefined();
    expect(vars.get('--glass-stained-white')).toBeDefined();
  });

  it('meets WCAG 2.1 AA/AAA on solid White Stained Glass AND worst-case alpha-composited glass over #000000', () => {
    const css = readText('src/styles/design-tokens.css');
    const vars = parseCssVars(css);
    const cardSolid = hexToRgb(resolveVar(vars.get('--chalk-card')!, vars));
    const duskSolid = hexToRgb(resolveVar(vars.get('--chalk-dusk')!, vars));
    const onAccent = resolveVar(vars.get('--chalk-on-accent')!, vars);

    // Worst-case compositing: 0.80 White Stained Glass over 0.26 Pale Mist veil over pure #000000
    const veilOverBlack = blendRgb(hexToRgb('#F7F3EE'), 0.26, [0, 0, 0]);
    const worstCaseGlass = blendRgb(cardSolid, 0.80, veilOverBlack);

    expect(contrastRatioRgb(hexToRgb(resolveVar(vars.get('--ink-primary')!, vars)), worstCaseGlass)).toBeGreaterThanOrEqual(10.0);
    expect(contrastRatioRgb(hexToRgb(resolveVar(vars.get('--ink-secondary')!, vars)), worstCaseGlass)).toBeGreaterThanOrEqual(5.5);

    const aaInks = [
      '--ink-muted',
      '--mc-creaking-ink',
      '--mc-soul-ink',
      '--mc-xp-ink',
      '--mc-emerald-ink',
      '--mc-heart-ink',
      '--mc-enchant-ink',
    ];
    for (const token of aaInks) {
      const fg = hexToRgb(resolveVar(vars.get(token)!, vars));
      expect(
        contrastRatioRgb(fg, worstCaseGlass),
        `${token} on worst-case Stained Glass over #000000 must be >= 4.5:1`,
      ).toBeGreaterThanOrEqual(4.5);
    }

    // WCAG 1.4.11 non-text border contrast >= 3.0:1 even on worst-case glass
    const borderRgb = hexToRgb(resolveVar(vars.get('--chalk-border')!, vars));
    expect(contrastRatioRgb(borderRgb, worstCaseGlass)).toBeGreaterThanOrEqual(3.0);

    // Dusk Pale-Bark HUD / Toast / Tooltip contrast >= 7.0:1 (AAA)
    for (const duskToken of ['--ink-on-dusk', '--mc-creaking-pastel', '--mc-soul-pastel', '--mc-xp-pastel', '--mc-enchant-pastel', '--mc-heart-pastel']) {
      const fg = hexToRgb(resolveVar(vars.get(duskToken)!, vars));
      expect(contrastRatioRgb(fg, duskSolid), `${duskToken} on Dusk must be >= 7.0:1`).toBeGreaterThanOrEqual(7.0);
    }

    // On-accent button text >= 7.0:1 (AAA)
    for (const accent of ['--mc-torch', '--mc-diamond', '--mc-grass', '--mc-emerald', '--mc-redstone', '--mc-portal']) {
      const bg = resolveVar(vars.get(accent)!, vars);
      expect(contrastRatio(onAccent, bg), `--chalk-on-accent on ${accent} must be >= 7.0:1`).toBeGreaterThanOrEqual(7.0);
    }

    // All 8 colorful Stained Glass Panes meet WCAG AA even composited over worst-case #000000
    const inkPrimaryRgb = hexToRgb(resolveVar(vars.get('--ink-primary')!, vars));
    const inkMutedRgb = hexToRgb(resolveVar(vars.get('--ink-muted')!, vars));
    const bossInkRgb = hexToRgb(resolveVar(vars.get('--mc-boss-blue-ink')!, vars));
    const paneTokens = [
      '--glass-stained-sky',
      '--glass-stained-soul',
      '--glass-stained-amber',
      '--glass-stained-pink',
      '--glass-stained-lilac',
      '--glass-stained-mint',
      '--glass-stained-lime',
      '--glass-stained-yellow',
    ];
    for (const paneToken of paneTokens) {
      const raw = resolveVar(vars.get(paneToken)!, vars);
      const m = raw.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i);
      expect(m, `Expected rgba() for ${paneToken}`).not.toBeNull();
      const rgb: [number, number, number] = [Number(m![1]), Number(m![2]), Number(m![3])];
      const alpha = Number(m![4]);
      const worstPane = blendRgb(rgb, alpha, veilOverBlack);
      expect(contrastRatioRgb(inkPrimaryRgb, worstPane), `--ink-primary on ${paneToken}`).toBeGreaterThanOrEqual(8.5);
      expect(contrastRatioRgb(inkMutedRgb, worstPane), `--ink-muted on ${paneToken}`).toBeGreaterThanOrEqual(4.5);
      if (paneToken === '--glass-stained-sky') {
        expect(contrastRatioRgb(bossInkRgb, worstPane), `--mc-boss-blue-ink on sky glass`).toBeGreaterThanOrEqual(5.0);
      }
    }
  });
});

describe('Pale Garden Stained Glass stylesheet invariants', () => {
  it('imports Tailwind v4 and tokens, defines Stained Glass, HUD, fallbacks, and reduced-motion guards', () => {
    const css = readText('src/styles/chalk-theme.css');
    expect(css.trimStart().startsWith('@import "tailwindcss";')).toBe(true);
    expect(css).toContain('@import "./design-tokens.css";');
    expect(css).toContain('@theme');
    expect(css).toContain('Patrick Hand');
    expect(css).toContain('Be Vietnam Pro');
    expect(css).toContain('JetBrains Mono');

    expect(css).toContain('backdrop-filter');
    expect(css).toContain('@supports not (backdrop-filter: blur(1px))');
    expect(css).toContain('@media (prefers-reduced-transparency: reduce)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('scroll-padding-bottom');
    expect(css).toContain('.mc-scenic-backdrop');
    expect(css).toContain('.mc-item-frame');
    expect(css).toContain('.mc-item-frame-mini');
    expect(css).toContain('.mc-bossbar-track');
    expect(css).toContain('.mc-hud-chainmail');
    expect(css).toContain('.mc-hud-gold-heart');
    expect(css).toContain('.mc-hud-tropical-fish');
    expect(css).toContain('.mc-hud-frame');
    expect(css).toContain('.mc-voxel-card');
    for (const pane of ['sky', 'soul', 'amber', 'pink', 'lilac', 'mint', 'lime', 'yellow']) {
      expect(css).toContain(`.mc-glass-${pane}`);
    }
    expect(css).toMatch(/\[data-surface=["']work["']\]/);
    expect(css).toMatch(/\[data-surface=["']studio["']\]/);

    for (const shape of ['voxel-oct', 'portal-arch', 'shield', 'diamond', 'squircle', 'lobe']) {
      expect(css).toContain(`.mc-shape-${shape}`);
    }
    for (const hl of ['torch-glow', 'enchant-border', 'redstone-dot']) {
      expect(css).toContain(hl);
    }
  });

  it('enforces Firefox/Gecko WebRender 60fps invariants (no feTurbulence card tiles, no repaint keyframes, Gecko fast path)', () => {
    const css = readText('src/styles/chalk-theme.css');
    expect(css).not.toContain('feTurbulence');
    expect(css).toContain('@supports (-moz-appearance: none)');
    expect(css).toContain('.mc-hotbar-glint');

    const keyframeBlocks = Array.from(css.matchAll(/@keyframes\s+[^{]+\{([\s\S]*?\n\})/g)).map((m) => m[1]);
    expect(keyframeBlocks.length).toBeGreaterThan(0);
    for (const block of keyframeBlocks) {
      expect(block).not.toMatch(/\bbackground-position\s*:/i);
      expect(block).not.toMatch(/\bbox-shadow\s*:/i);
      expect(block).not.toMatch(/\bfilter\s*:/i);
    }
  });
});

describe('i18n dictionaries', () => {
  it('shares identical key sets across en, vi, and de with Mojang disclaimer and required sections', () => {
    const en = JSON.parse(readText('src/i18n/en.json')) as Record<string, unknown>;
    const vi = JSON.parse(readText('src/i18n/vi.json')) as Record<string, unknown>;
    const de = JSON.parse(readText('src/i18n/de.json')) as Record<string, unknown>;

    expect(flattenKeys(vi)).toEqual(flattenKeys(en));
    expect(flattenKeys(de)).toEqual(flattenKeys(en));

    for (const [name, dict] of [['en', en], ['vi', vi], ['de', de]] as const) {
      for (const value of getStringValues(dict)) {
        expect(value.trim().length, `${name} contains empty translation string`).toBeGreaterThan(0);
      }
    }

    expect((en.footer as Record<string, string>).disclaimer).toBe(MOJANG_DISCLAIMER);
    expect((vi.footer as Record<string, string>).disclaimer).toContain(MOJANG_DISCLAIMER);
    expect((de.footer as Record<string, string>).disclaimer).toContain(MOJANG_DISCLAIMER);
  });
});

describe('Original Pale Garden chalk & CC0 audio assets', () => {
  it('generates all 16 transparent motif WebPs, Pale Garden scenic WebPs, and diorama', () => {
    expect(CHALK_MOTIF_IDS).toHaveLength(16);
    for (const motifId of CHALK_MOTIF_IDS) {
      const filePath = path.join(ROOT, 'public/assets/chalk/motifs', `${motifId}.webp`);
      expect(fs.existsSync(filePath), `Missing motif ${motifId}`).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(0);
      expect(stat.size, `${motifId}.webp exceeds 35 KB`).toBeLessThanOrEqual(MAX_DECORATIVE_WEBP_BYTES);
      expect(isTransparentWebp(filePath), `${motifId}.webp must be transparent WebP`).toBe(true);
    }

    for (const scenic of ['scenic-pale-garden-desktop.webp', 'scenic-pale-garden-mobile.webp']) {
      const scenicPath = path.join(ROOT, 'public/assets/chalk', scenic);
      expect(fs.existsSync(scenicPath), `Missing ${scenic}`).toBe(true);
      expect(fs.statSync(scenicPath).size).toBeGreaterThan(10 * 1024);
    }

    const dioramaPath = path.join(ROOT, 'public/assets/chalk/diorama-overworld.webp');
    expect(fs.existsSync(dioramaPath), 'Missing diorama-overworld.webp').toBe(true);
    expect(fs.statSync(dioramaPath).size).toBeLessThanOrEqual(MAX_DECORATIVE_WEBP_BYTES);
    expect(isTransparentWebp(dioramaPath)).toBe(true);
  });

  it('hosts verified CC0 ambient audio and original procedural Web Audio engine modules', () => {
    const ambientPath = path.join(ROOT, 'public/assets/audio/ambient-pale-garden.mp3');
    expect(fs.existsSync(ambientPath), 'Missing CC0 audio ambient-pale-garden.mp3').toBe(true);
    expect(fs.statSync(ambientPath).size).toBeGreaterThan(1024);

    const creditsPath = path.join(ROOT, 'public/assets/audio/CREDITS.md');
    expect(fs.existsSync(creditsPath), 'Missing audio CREDITS.md').toBe(true);

    for (const modFile of [
      'src/lib/audio/audioEngine.ts',
      'src/lib/audio/sfxSynthesizer.ts',
      'src/lib/audio/ambientGenerator.ts',
      'src/lib/audio/natureSynth.ts',
      'src/lib/audio/reverbImpulse.ts',
    ]) {
      expect(fs.existsSync(path.join(ROOT, modFile)), `Missing audio module ${modFile}`).toBe(true);
    }
  });

  it('generates 1200x630 seed OG PNGs and favicons with exact dimensions', () => {
    for (const ogName of ['og-overworld.png', 'og-work.png']) {
      const ogPath = path.join(ROOT, 'public/assets/og', ogName);
      expect(fs.existsSync(ogPath), `Missing ${ogName}`).toBe(true);
      expect(readPngDimensions(ogPath)).toEqual({ width: 1200, height: 630 });
    }

    for (const [rel, size] of [
      ['public/favicon-32x32.png', 32],
      ['public/favicon-64x64.png', 64],
      ['public/apple-touch-icon.png', 180],
    ] as const) {
      const iconPath = path.join(ROOT, rel);
      expect(fs.existsSync(iconPath), `Missing ${rel}`).toBe(true);
      expect(readPngDimensions(iconPath)).toEqual({ width: size, height: size });
    }
  });
});
