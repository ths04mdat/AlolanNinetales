import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const COMPONENTS_ROOT = path.join(SRC_ROOT, 'components');

const MAX_PUBLIC_GZIP_BYTES = 95 * 1024;
const MAX_PUBLIC_BROTLI_BYTES = 80 * 1024;
const MAX_COMPONENT_LINES = 400;

const STUDIO_ONLY_SYMBOLS = [
  'StudioPreviewPane',
  'AddContentCatalog',
  'VaultRedactionCanvas',
  'PublishHistoryTab',
  'ShortlinksAnalyticsTab',
  'SyncAndWidgetsTab',
  'pdfjs-dist',
  'PDFWorker',
  'qrcode',
  'vaultPdfBaker',
  'ogCanvasRenderer',
  '@dnd-kit',
  'SortableContext',
  'DndContext',
] as const;

function collectFiles(dir: string, extensions: readonly string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '__tests__') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions));
    } else if (entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function toRel(filePath: string): string {
  return path.relative(REPO_ROOT, filePath).replace(/\\/g, '/');
}

function findPatternViolations(files: string[], patterns: readonly RegExp[]): string[] {
  const violations: string[] = [];
  for (const filePath of files) {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const pattern of patterns) {
        const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
        const lineRegex = new RegExp(pattern.source, flags);
        for (const match of line.matchAll(lineRegex)) {
          violations.push(`${toRel(filePath)}:${i + 1}: ${match[0]}`);
        }
      }
    }
  }
  return violations;
}

function resolveBuiltAssetRoot(): string {
  const candidates = [
    path.join(REPO_ROOT, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets'),
    path.join(REPO_ROOT, 'dist', 'client'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  throw new Error(
    `Built client assets not found (checked ${candidates.map(toRel).join(', ')}). Run npm run build before architectureGuards.test.ts.`,
  );
}

function extractInitialJsAssets(indexHtml: string): {
  uniqueChunks: string[];
  forbiddenStaticRefs: string[];
} {
  const refs: string[] = [];
  const forbiddenStaticRefs: string[] = [];

  const recordStaticCandidate = (rawRef: string) => {
    const clean = rawRef.split('?')[0].split('#')[0].replace(/^\.?\//, '');
    const base = path.posix.basename(clean);
    if (/^(StudioApp-|pdf[.-]).*\.m?js$/i.test(base)) {
      forbiddenStaticRefs.push(clean);
    }
    return clean;
  };

  for (const match of indexHtml.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = match[1];
    const srcMatch = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (!srcMatch) continue;
    const clean = recordStaticCandidate(srcMatch[1]);
    if (/\btype\s*=\s*["']module["']/i.test(attrs)) {
      refs.push(clean);
    }
  }

  for (const match of indexHtml.matchAll(/<link\b([^>]*)>/gi)) {
    const attrs = match[1];
    if (!/\brel\s*=\s*["'][^"']*\bmodulepreload\b[^"']*["']/i.test(attrs)) continue;
    const hrefMatch = /\bhref\s*=\s*["']([^"']+\.m?js(?:\?[^"'#]*)?(?:#[^"']*)?)["']/i.exec(attrs);
    if (!hrefMatch) continue;
    const clean = recordStaticCandidate(hrefMatch[1]);
    refs.push(clean);
  }

  return {
    uniqueChunks: Array.from(new Set(refs)),
    forbiddenStaticRefs: Array.from(new Set(forbiddenStaticRefs)),
  };
}

describe('Architecture & Bundle Compliance Guards', () => {
  it('Guard 1: zero hardcoded hex or rgb/rgba colors in src/components/', () => {
    const files = collectFiles(COMPONENTS_ROOT, ['.tsx']);
    expect(files.length).toBeGreaterThan(0);
    const violations = findPatternViolations(files, [/#[0-9a-fA-F]{3,8}\b/g, /\brgba?\s*\(/gi]);
    expect(violations, `Hardcoded colors found:\n${violations.join('\n')}`).toEqual([]);
  });

  it('Guard 2: zero dark blackboard (#000000/#12151B/#181C24) regressions in src/styles/ and zero raw Tailwind backdrop-blur utilities in src/components/', () => {
    const styleFiles = collectFiles(path.join(SRC_ROOT, 'styles'), ['.css', '.json']);
    const darkViolations = findPatternViolations(styleFiles, [/#000000\b|#12151B\b|#181C24\b/gi]);
    expect(darkViolations, `Dark blackboard color regression found:\n${darkViolations.join('\n')}`).toEqual([]);

    const componentFiles = collectFiles(COMPONENTS_ROOT, ['.tsx']);
    const blurViolations = findPatternViolations(componentFiles, [/\bbackdrop-blur\b/gi]);
    expect(blurViolations, `Un-tokenized backdrop-blur class in components:\n${blurViolations.join('\n')}`).toEqual([]);
  });

  it('Guard 3: zero window.open() calls in cards/ and profile/', () => {
    const files = [
      ...collectFiles(path.join(COMPONENTS_ROOT, 'cards'), ['.tsx']),
      ...collectFiles(path.join(COMPONENTS_ROOT, 'profile'), ['.tsx']),
    ];
    expect(files.length).toBeGreaterThan(0);
    const violations = findPatternViolations(files, [/window\.open\s*\(/g]);
    expect(violations, `window.open() found:\n${violations.join('\n')}`).toEqual([]);
  });

  it('Guard 4: every .tsx component under src/components/ has <= 400 lines', () => {
    const files = collectFiles(COMPONENTS_ROOT, ['.tsx']);
    expect(files.length).toBeGreaterThan(0);
    const oversized = files
      .map((filePath) => ({
        file: toRel(filePath),
        lines: fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length,
      }))
      .filter((entry) => entry.lines > MAX_COMPONENT_LINES)
      .map((entry) => `${entry.file}: ${entry.lines} lines (max ${MAX_COMPONENT_LINES})`);
    expect(oversized, `Oversized components:\n${oversized.join('\n')}`).toEqual([]);
  });

  it('Guard 5: public initial JS stays <= 95 kB gzip-9, <= 80 kB Brotli, and strictly excludes Studio/PDF/DnD internals', () => {
    const assetRoot = resolveBuiltAssetRoot();
    const indexHtml = fs.readFileSync(path.join(assetRoot, 'index.html'), 'utf8');
    const { uniqueChunks, forbiddenStaticRefs } = extractInitialJsAssets(indexHtml);

    expect(
      forbiddenStaticRefs,
      `index.html must not statically load or modulepreload Studio/PDF chunks: ${forbiddenStaticRefs.join(', ')}`,
    ).toEqual([]);
    expect(uniqueChunks.length).toBeGreaterThan(0);

    const buffers: Buffer[] = [];
    const symbolLeaks: string[] = [];

    for (const relChunk of uniqueChunks) {
      const fullChunkPath = path.join(assetRoot, relChunk);
      expect(fs.existsSync(fullChunkPath), `Missing initial JS chunk: ${fullChunkPath}`).toBe(true);
      const buf = fs.readFileSync(fullChunkPath);
      buffers.push(buf);

      const text = buf.toString('utf8');
      for (const symbol of STUDIO_ONLY_SYMBOLS) {
        if (text.includes(symbol)) {
          symbolLeaks.push(`${relChunk}: ${symbol}`);
        }
      }
    }

    expect(symbolLeaks, `Studio-only internals leaked into public initial JS:\n${symbolLeaks.join('\n')}`).toEqual([]);

    const combined = Buffer.concat(buffers);
    const gzipBytes = zlib.gzipSync(combined, { level: 9 }).byteLength;
    const brotliBytes = zlib.brotliCompressSync(combined).byteLength;

    expect(
      gzipBytes,
      `Public initial JS gzip-9 size ${gzipBytes} bytes (${(gzipBytes / 1024).toFixed(2)} KiB) exceeds ${MAX_PUBLIC_GZIP_BYTES} bytes (95 KiB)`,
    ).toBeLessThanOrEqual(MAX_PUBLIC_GZIP_BYTES);

    expect(
      brotliBytes,
      `Public initial JS Brotli size ${brotliBytes} bytes (${(brotliBytes / 1024).toFixed(2)} KiB) exceeds ${MAX_PUBLIC_BROTLI_BYTES} bytes (80 KiB)`,
    ).toBeLessThanOrEqual(MAX_PUBLIC_BROTLI_BYTES);
  });
});
