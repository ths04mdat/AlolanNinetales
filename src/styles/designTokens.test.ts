import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES_DIR = path.resolve(__dirname);

describe('ToQGer 3-layer design system tokens', () => {
  it('defines a valid W3C DTCG 3-layer token source (primitive, semantic, component)', () => {
    const jsonPath = path.join(STYLES_DIR, 'design-tokens.json');
    expect(fs.existsSync(jsonPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as Record<string, unknown>;
    expect(parsed.primitive).toBeDefined();
    expect(parsed.semantic).toBeDefined();
    expect(parsed.component).toBeDefined();
  });

  it('generates design-tokens.css with Primitive, Semantic, and Component layers', () => {
    const cssPath = path.join(STYLES_DIR, 'design-tokens.css');
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(css).toContain('/* === PRIMITIVES === */');
    expect(css).toContain('/* === SEMANTIC === */');
    expect(css).toContain('/* === COMPONENTS === */');
    expect(css).toContain('--primitive-color-cream-50: #FFFDF6;');
    expect(css).toContain('--primitive-color-cream-400: #EBDCB8;');
    expect(css).toContain('--primitive-color-ink-900: #241C14;');
    expect(css).toContain('--color-focus-ring: #3A6992;');
  });

  it('uses design-tokens.css in theme.css with ToQGer classes and zero legacy Alolan/frost artifacts', () => {
    const themeCss = fs.readFileSync(path.join(STYLES_DIR, 'theme.css'), 'utf8');
    expect(themeCss).toContain('@import "./design-tokens.css";');
    expect(themeCss).toContain('.tq-card-shell');
    expect(themeCss).toContain('.tq-rainbow-ribbon');
    expect(themeCss).toContain('.tq-item-surface');
    expect(themeCss).toContain('.tq-steam-mote');
    expect(themeCss).not.toMatch(/alolan|ninetales|#D6EEFC|an-snow-drift/i);
  });
});
