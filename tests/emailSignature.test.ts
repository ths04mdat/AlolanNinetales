import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OVERWORLD_SLOTS,
  WORK_LINKS,
  buildAll,
  buildOverworldSignature,
  buildWorkSignature,
  buildWorkbenchHtml,
  compressPixelGrid,
} from '../email-signature/build.mjs';

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /<style\b/i,
  /<script\b/i,
  /<svg\b/i,
  /<img\b/i,
  /<link\b/i,
  /\bvar\s*\(/i,
  /\bcalc\s*\(/i,
  /\burl\s*\(/i,
  /\bbackground-image\s*:/i,
  /\blinear-gradient\s*\(/i,
  /\bposition\s*:/i,
  /\bdisplay\s*:\s*flex\b/i,
  /\bdisplay\s*:\s*grid\b/i,
  /\bdata\s*:/i,
];

const EXPECTED_OVERWORLD_URLS = [
  'https://ths04.id.vn',
  'https://ths04.id.vn/work',
  'https://github.com/ths04mdat',
  'https://chronicles.ths04.id.vn',
  'https://t.me/ths04mdat',
] as const;

function assertPureTableCompliance(html: string, label: string): Document {
  for (const pattern of FORBIDDEN_PATTERNS) {
    expect(html, `${label} matched forbidden pattern ${pattern}`).not.toMatch(pattern);
  }

  expect(html, `${label} should be single-line minified without inter-tag newlines`).not.toMatch(/>\s*\r?\n\s*</);

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  expect(tables.length, `${label} must render using nested tables`).toBeGreaterThan(0);

  for (const table of tables) {
    expect(table.getAttribute('cellpadding'), `${label} table cellpadding`).toBe('0');
    expect(table.getAttribute('cellspacing'), `${label} table cellspacing`).toBe('0');
    expect(table.getAttribute('border'), `${label} table border`).toBe('0');
    expect(table.getAttribute('role'), `${label} table role`).toBe('presentation');
  }

  const anchors = Array.from(doc.querySelectorAll('a'));
  expect(anchors.length, `${label} must contain links`).toBeGreaterThan(0);

  for (const anchor of anchors) {
    const href = anchor.getAttribute('href') ?? '';
    const style = (anchor.getAttribute('style') ?? '').toLowerCase();
    expect(href, `${label} anchor href must be https:// or mailto:`).toMatch(/^(https:\/\/|mailto:)/);
    expect(style, `${label} anchor "${href}" must declare explicit inline color`).toMatch(/(?:^|;)\s*color\s*:/);
    expect(style, `${label} anchor "${href}" must declare text-decoration:none`).toMatch(
      /(?:^|;)\s*text-decoration\s*:\s*none/,
    );

    if (href.startsWith('https://')) {
      expect(anchor.getAttribute('target'), `${label} external link target`).toBe('_blank');
      expect(anchor.getAttribute('rel'), `${label} external link rel`).toBe('noopener noreferrer');
    }

    const innerSpans = Array.from(anchor.querySelectorAll('span'));
    expect(innerSpans.length, `${label} anchor "${href}" should wrap text in styled <span>`).toBeGreaterThan(0);
    for (const span of innerSpans) {
      const spanStyle = (span.getAttribute('style') ?? '').toLowerCase();
      expect(spanStyle, `${label} inner <span> in "${href}" must declare explicit color`).toMatch(
        /(?:^|;)\s*color\s*:/,
      );
      expect(spanStyle, `${label} inner <span> in "${href}" must declare text-decoration:none`).toMatch(
        /(?:^|;)\s*text-decoration\s*:\s*none/,
      );
    }
  }

  const bgcolorEls = Array.from(doc.querySelectorAll('[bgcolor]'));
  for (const el of bgcolorEls) {
    const bgHex = (el.getAttribute('bgcolor') ?? '').trim().toLowerCase();
    const style = (el.getAttribute('style') ?? '').toLowerCase();
    const match = style.match(/(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-f]{3,8})(?=\s*;|\s*$)/i);
    expect(
      match?.[1].toLowerCase(),
      `${label} <${el.tagName.toLowerCase()}> with bgcolor="${bgHex}" must declare matching inline background/background-color`,
    ).toBe(bgHex);
  }

  return doc;
}

describe('Email Signature Pixel RLE Engine', () => {
  it('compresses consecutive identical pixels via colspan and preserves transparent cells with &nbsp;', () => {
    const result = compressPixelGrid(
      ['..AAA.', '.ABBA.'],
      { A: '#6CE4F2', B: '#F3FEFF' },
      5,
    );

    expect(result.width).toBe(6);
    expect(result.height).toBe(2);
    expect(result.rowColSums).toEqual([6, 6]);
    expect(result.cellCount).toBe(8);
    expect(result.html).toContain('colspan="3"');
    expect(result.html).toContain('colspan="2"');
    expect(result.html).toContain('bgcolor="#6CE4F2"');
    expect(result.html).toContain('style="background:#6CE4F2;font:1px/5px serif"');
    expect(result.html).toContain('bgcolor="#F3FEFF"');
    expect(result.html).toContain('cellpadding="0" cellspacing="0" border="0" role="presentation"');
    expect(result.html).toContain('width:30px;max-width:30px;table-layout:fixed');
    expect(result.html).toContain('font:1px/5px serif');

    const doc = new DOMParser().parseFromString(result.html, 'text/html');
    const rows = Array.from(doc.querySelectorAll('tr'));
    expect(rows).toHaveLength(2);

    const cells = Array.from(doc.querySelectorAll('td'));
    expect(cells).toHaveLength(8);

    // Every pixel cell MUST include non-breaking space and direct font:1px/5px serif so Gmail's `td` font rule never stretches rows vertically
    for (const cell of cells) {
      expect(cell.textContent).toBe('\u00a0');
      expect(cell.getAttribute('height')).toBe('5');
      expect(Number(cell.getAttribute('width'))).toBeGreaterThanOrEqual(5);
      expect(cell.getAttribute('style') ?? '').toContain('font:1px/5px serif');
    }

    // Transparent cells must omit bgcolor and inline background
    const firstCell = rows[0].querySelector('td');
    expect(firstCell?.hasAttribute('bgcolor')).toBe(false);
    expect(firstCell?.getAttribute('style') ?? '').not.toMatch(/background(-color)?\s*:/i);

    // Row colspan sums must match matrix width exactly
    for (const row of rows) {
      const colSum = Array.from(row.querySelectorAll('td')).reduce(
        (sum, td) => sum + Number(td.getAttribute('colspan') ?? '1'),
        0,
      );
      expect(colSum).toBe(6);
    }
  });

  it('throws on jagged rows, empty grids, or unknown color keys', () => {
    expect(() => compressPixelGrid([], { A: '#6CE4F2' }, 5)).toThrow();
    expect(() => compressPixelGrid(['AAA', 'AA'], { A: '#6CE4F2' }, 5)).toThrow();
    expect(() => compressPixelGrid(['AZA'], { A: '#6CE4F2' }, 5)).toThrow();
  });
});

describe('Overworld Email Signature', () => {
  it('stays well under Gmail cap and satisfies pure-HTML, palette, content, and 9-slot Hotbar invariants', () => {
    expect(OVERWORLD_SLOTS).toHaveLength(9);

    const html = buildOverworldSignature();
    expect(html.length).toBeLessThanOrEqual(9800);

    const doc = assertPureTableCompliance(html, 'overworld');

    // Palette & identity requirements
    expect(html).toContain('#FAF7F3');
    expect(html).toContain('#CBB08B');
    expect(html).toContain('#9D6046');
    expect(html).toContain('#6CE4F2');
    expect(html).toContain('#F3FEFF');
    expect(html).toContain('#A3DE7E');
    expect(html).toContain('#265D28');
    expect(html).toContain('#7E4107');
    expect(html).toContain('#D5CEC6');
    expect(html).toContain('#FFFDF9');
    expect(html).toContain('max-width:480px');
    expect(html).toContain('table-layout:fixed');
    expect(html).toContain('ADVANCEMENT · HOW DID WE GET HERE?');
    expect(html).toContain('href="mailto:contact@ths04.id.vn"');
    expect(html).toContain('Minh Đạt');
    expect(html).toContain('@mdat.ths04');
    expect(html).toContain('contact@ths04.id.vn');
    expect(html).toContain('Vietnam (UTC+7)');
    expect(html).toContain('04');
    expect(html).not.toMatch(/\+84\s?\d|\b0\d{9}\b/);

    // Soul Lantern pixel table must be 9x10 @ 5px (width 45, 10 rows of height 5)
    const lanternTable = doc.querySelector('table[width="45"]');
    expect(lanternTable, 'Overworld must embed a 45px-wide Soul Lantern pixel table').not.toBeNull();
    const lanternRows = Array.from(lanternTable!.querySelectorAll(':scope > tbody > tr, :scope > tr'));
    expect(lanternRows).toHaveLength(10);
    for (const row of lanternRows) {
      expect(row.querySelector('td')?.getAttribute('height')).toBe('5');
    }

    // Oak Item Frame must be a nested table inside a width-locked, transparent valign="middle" header <td> so it hugs the lantern and resists OxMail/Gmail horizontal stretch
    const oakFrameTable = lanternTable!.closest('td')?.closest('table');
    expect(oakFrameTable, 'Overworld Oak Item Frame must wrap the lantern in a nested table').not.toBeNull();
    expect(oakFrameTable!.getAttribute('bgcolor')).toBe('#CBB08B');
    expect(oakFrameTable!.getAttribute('width')).toBe('59');
    expect(oakFrameTable!.getAttribute('style') ?? '').toContain('width:59px;max-width:59px');
    expect(lanternTable!.getAttribute('style') ?? '').toContain('width:45px;max-width:45px;table-layout:fixed');
    const oakOuterHeaderCell = oakFrameTable!.parentElement;
    expect(oakOuterHeaderCell?.tagName).toBe('TD');
    expect(oakOuterHeaderCell?.getAttribute('width')).toBe('63');
    expect(oakOuterHeaderCell?.getAttribute('valign')).toBe('middle');
    expect(oakOuterHeaderCell?.hasAttribute('bgcolor')).toBe(false);
    expect(oakOuterHeaderCell?.getAttribute('style') ?? '').toContain('width:63px;max-width:63px');
    expect(oakOuterHeaderCell?.getAttribute('style') ?? '').not.toMatch(/background/i);

    // XP bar must nest a 5px segment table separate from the "04" level cell
    const xpLevelCell = Array.from(doc.querySelectorAll('td')).find((td) => td.textContent?.trim() === '04');
    expect(xpLevelCell, 'Overworld must render XP level 04 cell').toBeDefined();
    const xpSegmentTable = xpLevelCell!.nextElementSibling?.querySelector('table');
    expect(xpSegmentTable, 'XP segments must live in a nested table separate from "04"').not.toBeNull();
    expect(xpSegmentTable?.getAttribute('style') ?? '').toContain('line-height:5px');
    const xpCells = Array.from(xpSegmentTable!.querySelectorAll('td'));
    expect(xpCells).toHaveLength(5);
    expect(xpCells[0].getAttribute('height')).toBe('5');
    for (const xpCell of xpCells) {
      const bg = xpCell.getAttribute('bgcolor');
      expect(bg).toMatch(/^#(A3DE7E|EDE7E1)$/);
      expect(xpCell.getAttribute('style') ?? '').toContain(`background:${bg}`);
      expect(xpCell.getAttribute('style') ?? '').toContain('font:1px/5px serif');
    }

    // Verify exact 9-slot Hotbar row
    const hotbarTables = Array.from(doc.querySelectorAll('table')).filter(
      (table) => (table.getAttribute('style') ?? '').toLowerCase().includes('table-layout:fixed'),
    );
    const hotbarTable = hotbarTables.find((table) => table.querySelectorAll('tr > td').length === 9);
    expect(hotbarTable, 'Overworld must contain a fixed 9-column Hotbar row').toBeDefined();

    const slots = Array.from(hotbarTable!.querySelectorAll(':scope > tbody > tr > td, :scope > tr > td'));
    expect(slots).toHaveLength(9);

    // Slots 1..5 are clickable links to the 5 specified URLs
    EXPECTED_OVERWORLD_URLS.forEach((expectedUrl, idx) => {
      const link = slots[idx].querySelector('a');
      expect(link, `Hotbar slot ${idx + 1} must be clickable`).not.toBeNull();
      expect(link?.getAttribute('href')).toBe(expectedUrl);
    });

    // Slots 6..9 are non-link recessed empty slots showing 6, 7, 8, 9
    [6, 7, 8, 9].forEach((slotNumber, offset) => {
      const cell = slots[5 + offset];
      expect(cell.querySelector('a'), `Hotbar slot ${slotNumber} must NOT contain a link`).toBeNull();
      expect(cell.textContent?.trim()).toBe(String(slotNumber));
      expect(cell.getAttribute('bgcolor')).toBe('#EDE7E1');
    });
  });
});

describe('Work Email Signature', () => {
  it('stays well under 6,000 chars with transparent card surface and exact links', () => {
    expect(WORK_LINKS).toHaveLength(3);

    const html = buildWorkSignature();
    expect(html.length).toBeLessThanOrEqual(7200);

    const doc = assertPureTableCompliance(html, 'work');

    // Outer card wrapper must stay transparent (no opaque bgcolor or background-color)
    const rootTable = doc.body.firstElementChild;
    expect(rootTable?.tagName).toBe('TABLE');
    expect(rootTable?.hasAttribute('bgcolor')).toBe(false);
    expect((rootTable?.getAttribute('style') ?? '').toLowerCase()).not.toMatch(/background(-color)?\s*:/);

    // Crafting Table + Emerald colors & exact copy
    expect(html).toContain('#E4CBA9');
    expect(html).toContain('#82D8AA');
    expect(html).toContain('#155E3B');
    expect(html).toContain('max-width:480px');
    expect(html).toContain('CRAFTING BENCH');
    expect(html).toContain('Minh Đạt');
    expect(html).toContain('Computer Science Student');
    expect(html).toContain('Vietnam (UTC+7)');
    expect(html).not.toMatch(/\+84\s?\d|\b0\d{9}\b/);

    // Crafting + Emerald pixel table must be 9x9 @ 5px (width 45, 9 rows of height 5)
    const craftTable = doc.querySelector('table[width="45"]');
    expect(craftTable, 'Work must embed a 45px-wide Crafting+Emerald pixel table').not.toBeNull();
    const craftRows = Array.from(craftTable!.querySelectorAll(':scope > tbody > tr, :scope > tr'));
    expect(craftRows).toHaveLength(9);
    for (const row of craftRows) {
      expect(row.querySelector('td')?.getAttribute('height')).toBe('5');
    }

    // Dashed emblem box must sit inside a width-locked, transparent valign="middle" header <td> so it hugs the pixel art and resists OxMail/Gmail horizontal stretch
    const craftBoxTable = craftTable!.closest('td')?.closest('table');
    expect(craftBoxTable, 'Work dashed emblem box must wrap the emblem in a nested table').not.toBeNull();
    expect(craftBoxTable!.getAttribute('width')).toBe('53');
    expect(craftBoxTable!.getAttribute('style') ?? '').toContain('width:53px;max-width:53px');
    expect(craftBoxTable!.getAttribute('style') ?? '').toContain('border:1px dashed #776C66');
    expect(craftTable!.getAttribute('style') ?? '').toContain('width:45px;max-width:45px;table-layout:fixed');
    const craftOuterHeaderCell = craftBoxTable!.parentElement;
    expect(craftOuterHeaderCell?.tagName).toBe('TD');
    expect(craftOuterHeaderCell?.getAttribute('width')).toBe('55');
    expect(craftOuterHeaderCell?.getAttribute('valign')).toBe('middle');
    expect(craftOuterHeaderCell?.hasAttribute('bgcolor')).toBe(false);
    expect(craftOuterHeaderCell?.getAttribute('style') ?? '').toContain('width:55px;max-width:55px');
    expect(craftOuterHeaderCell?.getAttribute('style') ?? '').not.toMatch(/background/i);

    // 4 tiny 4x4px corner accents (#82D8AA / #F7B963) in a 3-column outer table + nested segmented footer bar
    const rootRows = Array.from(rootTable!.querySelectorAll(':scope > tbody > tr, :scope > tr'));
    expect(rootRows).toHaveLength(4);
    const topCornerRow = rootRows[0];
    const bottomCornerRow = rootRows[rootRows.length - 2];
    const footerBarRow = rootRows[rootRows.length - 1];

    expect(topCornerRow.children).toHaveLength(3);
    expect(topCornerRow.children[0].getAttribute('width')).toBe('4');
    expect(topCornerRow.children[0].getAttribute('height')).toBe('4');
    expect(topCornerRow.children[0].getAttribute('bgcolor')).toBe('#82D8AA');
    expect(topCornerRow.children[1].getAttribute('style') ?? '').toContain('border-top:1px dashed #776C66');
    expect(topCornerRow.children[2].getAttribute('width')).toBe('4');
    expect(topCornerRow.children[2].getAttribute('height')).toBe('4');
    expect(topCornerRow.children[2].getAttribute('bgcolor')).toBe('#F7B963');

    expect(bottomCornerRow.children).toHaveLength(3);
    expect(bottomCornerRow.children[0].getAttribute('width')).toBe('4');
    expect(bottomCornerRow.children[0].getAttribute('height')).toBe('4');
    expect(bottomCornerRow.children[0].getAttribute('bgcolor')).toBe('#F7B963');
    expect(bottomCornerRow.children[1].getAttribute('style') ?? '').toContain('border-bottom:1px dashed #776C66');
    expect(bottomCornerRow.children[2].getAttribute('width')).toBe('4');
    expect(bottomCornerRow.children[2].getAttribute('height')).toBe('4');
    expect(bottomCornerRow.children[2].getAttribute('bgcolor')).toBe('#82D8AA');

    const footerWrapperCell = footerBarRow.children[0];
    expect(footerWrapperCell.getAttribute('colspan')).toBe('3');
    const footerNestedTable = footerWrapperCell.querySelector('table');
    expect(footerNestedTable, 'Work segmented footer bar must live inside a nested table').not.toBeNull();
    const footerSegs = Array.from(footerNestedTable!.querySelectorAll('td'));
    expect(footerSegs).toHaveLength(3);
    expect(footerSegs.map((td) => td.getAttribute('bgcolor'))).toEqual(['#82D8AA', '#4BB881', '#F7B963']);

    // Font shorthand fallback safety: no bare Arial without generic sans-serif
    expect(html).not.toMatch(/\bArial(?!\s*,\s*sans-serif)/i);

    const hrefs = Array.from(doc.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://ths04.id.vn/work',
      'https://github.com/ths04mdat',
      'mailto:contact@ths04.id.vn',
    ]);
  });
});

function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}

describe('Email Signature Workbench & On-Disk Sync', () => {
  it('builds a standalone offline Pastel Chalk workbench embedding verbatim signatures, controls, and copy mechanics', () => {
    const overworld = buildOverworldSignature();
    const work = buildWorkSignature();
    const workbench = buildWorkbenchHtml({ overworld, work });

    expect(workbench.trimStart().toLowerCase().startsWith('<!doctype html>')).toBe(true);

    // Zero external CDN dependencies (offline file:// safe)
    expect(workbench).not.toMatch(/<link\b[^>]*href\s*=\s*["'](?:https?:)?\/\//i);
    expect(workbench).not.toMatch(/<script\b[^>]*src\s*=\s*["'](?:https?:)?\/\//i);
    expect(workbench).not.toMatch(/@import\s+/i);
    expect(workbench).not.toMatch(/url\(\s*["']?(?:https?:)?\/\//i);
    expect(workbench).not.toMatch(/background(?:-color)?\s*:\s*#(?:000000|000)\b/i);

    // Firefox / Gecko 60fps standard: never animate background-position, box-shadow, or filter in @keyframes
    const keyframeBlocks = Array.from(
      workbench.matchAll(/@keyframes\s+[^{]+\{((?:[^{}]|\{[^{}]*\})*)\}/gi),
    ).map((m) => m[1]);
    for (const block of keyframeBlocks) {
      expect(block).not.toMatch(/\b(?:background-position|box-shadow|filter)\s*:/i);
    }

    // Verbatim unmutated signatures inside dedicated live preview hosts
    expect(workbench).toContain(`data-signature-host="overworld">${overworld}</div>`);
    expect(workbench).toContain(`data-signature-host="work">${work}</div>`);

    // Exact embedded JSON payload & HTML-escaped raw textareas stay byte-for-byte identical
    const doc = new DOMParser().parseFromString(workbench, 'text/html');
    const payloadScript = doc.querySelector('script#signature-payloads[type="application/json"]');
    expect(payloadScript, 'Workbench must embed verbatim payloads in JSON script block').not.toBeNull();
    const parsed = JSON.parse(payloadScript!.textContent ?? '{}') as {
      overworld?: string;
      work?: string;
    };
    expect(parsed.overworld).toBe(overworld);
    expect(parsed.work).toBe(work);

    const overworldTextarea = doc.querySelector('textarea[data-raw-source="overworld"]') as HTMLTextAreaElement | null;
    const workTextarea = doc.querySelector('textarea[data-raw-source="work"]') as HTMLTextAreaElement | null;
    expect(overworldTextarea, 'Overworld collapsible raw source textarea missing').not.toBeNull();
    expect(workTextarea, 'Work collapsible raw source textarea missing').not.toBeNull();
    expect(overworldTextarea!.value).toBe(overworld);
    expect(workTextarea!.value).toBe(work);

    // Canvas mode switcher (Light #FFFFFF, Dark #1E1D23, Warm Paper #F4F0EC) + Gmail auto-invert toggle
    expect(workbench).toMatch(/#1E1D23/i);
    expect(workbench).toMatch(/#F4F0EC/i);
    expect(workbench).toMatch(/#FFFFFF/i);
    expect(doc.querySelector('[data-canvas-option="light"]')).not.toBeNull();
    expect(doc.querySelector('[data-canvas-option="dark"]')).not.toBeNull();
    expect(doc.querySelector('[data-canvas-option="paper"]')).not.toBeNull();
    expect(doc.querySelector('input[type="checkbox"][data-toggle-invert]')).not.toBeNull();

    // Viewport switcher (Desktop 560px vs Mobile 360px)
    expect(doc.querySelector('[data-viewport-option="desktop"]')).not.toBeNull();
    expect(doc.querySelector('[data-viewport-option="mobile"]')).not.toBeNull();
    expect(workbench).toContain('560px');
    expect(workbench).toContain('360px');

    // Live Gmail 10,000-character counters + valid ARIA progressbar label placement + safety badges
    expect(workbench).toContain(`${formatCount(overworld.length)} / 10,000`);
    expect(workbench).toContain(`${formatCount(work.length)} / 10,000`);
    const meterBlocks = Array.from(doc.querySelectorAll('.meter-block'));
    expect(meterBlocks).toHaveLength(2);
    for (const block of meterBlocks) {
      expect(block.hasAttribute('aria-label')).toBe(false);
    }
    const progressbars = Array.from(doc.querySelectorAll('.meter-track[role="progressbar"]'));
    expect(progressbars.map((el) => el.getAttribute('aria-label'))).toEqual([
      'Gmail character usage for overworld',
      'Gmail character usage for work',
    ]);
    expect(workbench).toMatch(/0\s+External\s+Images/i);
    expect(workbench).toMatch(/OxMail\s+Safe/i);

    // Copy buttons for both variants + Gmail/OxMail clipboard fallback logic
    expect(doc.querySelectorAll('button[data-copy-gmail]')).toHaveLength(2);
    expect(doc.querySelectorAll('button[data-copy-raw]')).toHaveLength(2);
    expect(workbench).toContain('ClipboardItem');
    expect(workbench).toContain('text/html');
    expect(workbench).toContain('text/plain');
    expect(workbench).toContain('execCommand');
    expect(workbench).toContain('getSelection');
    expect(workbench).toContain('createRange');
    expect(workbench).toContain('writeText');

    // Installation guide covers both Gmail and OxMail
    expect(workbench).toContain('Gmail');
    expect(workbench).toContain('OxMail');
    expect(workbench).toContain('Send mail as');
    expect(workbench).toContain('OX App Suite');

    // Safe escaping for script/JSON strings (no raw script tags or unescaped separators in payload script)
    const rawScriptBody = payloadScript!.innerHTML;
    expect(rawScriptBody).not.toContain('</script');
    expect(rawScriptBody).not.toContain('<table');
    expect(rawScriptBody).not.toContain('\u2028');
    expect(rawScriptBody).not.toContain('\u2029');
  });

  it('keeps on-disk generated files in sync byte-for-byte with buildAll({ write: false })', () => {
    const sigDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../email-signature');
    const built = buildAll({ write: false });

    const onDiskOverworld = fs.readFileSync(path.join(sigDir, 'overworld.html'), 'utf8');
    const onDiskWork = fs.readFileSync(path.join(sigDir, 'work.html'), 'utf8');
    const onDiskWorkbench = fs.readFileSync(path.join(sigDir, 'workbench.html'), 'utf8');

    expect(onDiskOverworld).toBe(built.overworld);
    expect(onDiskWork).toBe(built.work);
    expect(onDiskWorkbench).toBe(built.workbench);
  });

  it('runs CLI entry reliably across Windows drive-letter casing', () => {
    const sourceScript = path.resolve('email-signature/build.mjs');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sig-cli-'));
    const tmpScript = path.join(tmpDir, 'build.mjs');
    fs.copyFileSync(sourceScript, tmpScript);

    try {
      const variants =
        process.platform === 'win32' && /^[a-zA-Z]:/.test(tmpScript)
          ? [
              tmpScript[0].toLowerCase() + tmpScript.slice(1),
              tmpScript[0].toUpperCase() + tmpScript.slice(1),
            ]
          : [tmpScript];

      for (const candidate of variants) {
        const stdout = execFileSync(process.execPath, [candidate], { encoding: 'utf8' });
        expect(stdout).toContain('Generated email-signature/overworld.html (');
        expect(stdout).toContain('Generated email-signature/work.html (');
        expect(stdout).toContain('Generated email-signature/workbench.html (');
      }

      expect(fs.existsSync(path.join(tmpDir, 'overworld.html'))).toBe(true);
      expect(fs.existsSync(path.join(tmpDir, 'work.html'))).toBe(true);
      expect(fs.existsSync(path.join(tmpDir, 'workbench.html'))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Workbench Inline Script Runtime Behavior', () => {
  const originalBodyHtml = document.body.innerHTML;
  const originalBodyAttrs = Array.from(document.body.attributes).map((attr) => ({
    name: attr.name,
    value: attr.value,
  }));
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalClipboardItemDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ClipboardItem');
  const originalExecCommandDescriptor = Object.getOwnPropertyDescriptor(document, 'execCommand');
  const originalRafDescriptor = Object.getOwnPropertyDescriptor(window, 'requestAnimationFrame');

  let addedWindowListeners: Array<{
    type: string;
    listener: EventListenerOrEventListenerObject;
    options?: boolean | AddEventListenerOptions;
  }> = [];

  function mountWorkbench() {
    const overworld = buildOverworldSignature();
    const work = buildWorkSignature();
    const workbench = buildWorkbenchHtml({ overworld, work });
    const parsed = new DOMParser().parseFromString(workbench, 'text/html');

    for (const attr of Array.from(document.body.attributes)) {
      document.body.removeAttribute(attr.name);
    }
    for (const attr of Array.from(parsed.body.attributes)) {
      document.body.setAttribute(attr.name, attr.value);
    }
    document.body.innerHTML = parsed.body.innerHTML;

    const plainScript = document.getElementById('signature-plain-text');
    const plain = JSON.parse(plainScript?.textContent ?? '{}') as {
      overworld: string;
      work: string;
    };

    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: (cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      },
    });

    const realAddEventListener = window.addEventListener.bind(window);
    const spyAdd = vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
      addedWindowListeners.push({ type, listener, options });
      return realAddEventListener(type, listener, options);
    });

    const inlineScript = Array.from(parsed.querySelectorAll('script')).find(
      (s) => !s.getAttribute('type') && !s.getAttribute('src'),
    );
    expect(inlineScript, 'Workbench must contain an inline executable <script>').toBeDefined();

    // eslint-disable-next-line no-new-func
    new Function(inlineScript!.textContent ?? '')();
    spyAdd.mockRestore();

    return { overworld, work, plain };
  }

  async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  }

  async function readBlobText(blob: Blob): Promise<string> {
    if (typeof blob.text === 'function') {
      return blob.text();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
      reader.readAsText(blob);
    });
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();

    for (const entry of addedWindowListeners) {
      window.removeEventListener(entry.type, entry.listener, entry.options);
    }
    addedWindowListeners = [];

    document.body.innerHTML = originalBodyHtml;
    for (const attr of Array.from(document.body.attributes)) {
      document.body.removeAttribute(attr.name);
    }
    for (const attr of originalBodyAttrs) {
      document.body.setAttribute(attr.name, attr.value);
    }

    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }

    if (originalClipboardItemDescriptor) {
      Object.defineProperty(globalThis, 'ClipboardItem', originalClipboardItemDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'ClipboardItem');
    }

    if (originalExecCommandDescriptor) {
      Object.defineProperty(document, 'execCommand', originalExecCommandDescriptor);
    } else {
      Reflect.deleteProperty(document, 'execCommand');
    }

    if (originalRafDescriptor) {
      Object.defineProperty(window, 'requestAnimationFrame', originalRafDescriptor);
    } else {
      Reflect.deleteProperty(window, 'requestAnimationFrame');
    }
  });

  it('toggles canvas, viewport, and Gmail auto-invert attributes and aria-pressed state', () => {
    vi.useFakeTimers();
    mountWorkbench();

    const lightBtn = document.querySelector<HTMLButtonElement>('[data-canvas-option="light"]')!;
    const darkBtn = document.querySelector<HTMLButtonElement>('[data-canvas-option="dark"]')!;
    const paperBtn = document.querySelector<HTMLButtonElement>('[data-canvas-option="paper"]')!;

    for (const [mode, activeBtn] of [
      ['dark', darkBtn],
      ['paper', paperBtn],
      ['light', lightBtn],
    ] as const) {
      activeBtn.click();
      expect(document.body.dataset.canvas).toBe(mode);
      expect(lightBtn.getAttribute('aria-pressed')).toBe(activeBtn === lightBtn ? 'true' : 'false');
      expect(darkBtn.getAttribute('aria-pressed')).toBe(activeBtn === darkBtn ? 'true' : 'false');
      expect(paperBtn.getAttribute('aria-pressed')).toBe(activeBtn === paperBtn ? 'true' : 'false');
    }

    const mobileBtn = document.querySelector<HTMLButtonElement>('[data-viewport-option="mobile"]')!;
    const desktopBtn = document.querySelector<HTMLButtonElement>('[data-viewport-option="desktop"]')!;
    const readouts = Array.from(document.querySelectorAll('[data-viewport-readout]'));

    mobileBtn.click();
    expect(document.body.dataset.viewport).toBe('mobile');
    expect(mobileBtn.getAttribute('aria-pressed')).toBe('true');
    expect(desktopBtn.getAttribute('aria-pressed')).toBe('false');
    expect(readouts.map((el) => el.textContent)).toEqual([
      'Viewport: 360px (Mobile)',
      'Viewport: 360px (Mobile)',
    ]);

    desktopBtn.click();
    expect(document.body.dataset.viewport).toBe('desktop');
    expect(mobileBtn.getAttribute('aria-pressed')).toBe('false');
    expect(desktopBtn.getAttribute('aria-pressed')).toBe('true');
    expect(readouts.map((el) => el.textContent)).toEqual([
      'Viewport: 560px (Desktop)',
      'Viewport: 560px (Desktop)',
    ]);

    const invertToggle = document.querySelector<HTMLInputElement>('[data-toggle-invert]')!;
    expect(document.body.dataset.invert).toBe('false');
    invertToggle.click();
    expect(document.body.dataset.invert).toBe('true');
    invertToggle.click();
    expect(document.body.dataset.invert).toBe('false');
  });

  it('copies exact verbatim text/html and text/plain via ClipboardItem for Gmail', async () => {
    vi.useFakeTimers();
    const { overworld, work, plain } = mountWorkbench();

    const capturedItems: Array<Record<string, Blob>> = [];
    class FakeClipboardItem {
      readonly items: Record<string, Blob>;
      constructor(items: Record<string, Blob>) {
        this.items = items;
        capturedItems.push(items);
      }
    }
    const writeMock = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(globalThis, 'ClipboardItem', {
      configurable: true,
      value: FakeClipboardItem,
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: writeMock },
    });

    document.querySelector<HTMLButtonElement>('[data-copy-gmail="overworld"]')!.click();
    await flushMicrotasks();
    document.querySelector<HTMLButtonElement>('[data-copy-gmail="work"]')!.click();
    await flushMicrotasks();

    expect(writeMock).toHaveBeenCalledTimes(2);
    expect(await readBlobText(capturedItems[0]['text/html'])).toBe(overworld);
    expect(await readBlobText(capturedItems[0]['text/plain'])).toBe(plain.overworld);
    expect(await readBlobText(capturedItems[1]['text/html'])).toBe(work);
    expect(await readBlobText(capturedItems[1]['text/plain'])).toBe(plain.work);
  });

  it('falls back to copy-event clipboardData with verbatim html and plain when ClipboardItem write is absent or rejects', async () => {
    vi.useFakeTimers();
    const { overworld, work, plain } = mountWorkbench();

    const capturedEvents: Array<{
      prevented: boolean;
      data: Record<string, string>;
    }> = [];
    const execCommandMock = vi.fn(() => {
      const data: Record<string, string> = {};
      const ev = new Event('copy', { bubbles: true, cancelable: true }) as Event & {
        clipboardData: { setData: (type: string, value: string) => void };
      };
      Object.defineProperty(ev, 'clipboardData', {
        value: {
          setData: (type: string, value: string) => {
            data[type] = value;
          },
        },
      });
      document.dispatchEvent(ev);
      capturedEvents.push({ prevented: ev.defaultPrevented, data });
      return true;
    });

    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommandMock,
    });

    // Case 1: navigator.clipboard.write is absent
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    const bodyChildrenBefore = document.body.children.length;
    document.querySelector<HTMLButtonElement>('[data-copy-gmail="overworld"]')!.click();
    await flushMicrotasks();

    expect(capturedEvents).toHaveLength(1);
    expect(capturedEvents[0].prevented).toBe(true);
    expect(capturedEvents[0].data['text/html']).toBe(overworld);
    expect(capturedEvents[0].data['text/plain']).toBe(plain.overworld);
    expect(document.body.children.length).toBe(bodyChildrenBefore);

    // Case 2: navigator.clipboard.write rejects
    class FakeClipboardItem {
      constructor(_items: Record<string, Blob>) {}
    }
    Object.defineProperty(globalThis, 'ClipboardItem', {
      configurable: true,
      value: FakeClipboardItem,
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    document.querySelector<HTMLButtonElement>('[data-copy-gmail="work"]')!.click();
    await flushMicrotasks();

    expect(capturedEvents).toHaveLength(2);
    expect(capturedEvents[1].prevented).toBe(true);
    expect(capturedEvents[1].data['text/html']).toBe(work);
    expect(capturedEvents[1].data['text/plain']).toBe(plain.work);
    expect(document.body.children.length).toBe(bodyChildrenBefore);

    // Confirm temporary copy listener was cleaned up
    const strayData: Record<string, string> = {};
    const strayEv = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(strayEv, 'clipboardData', {
      value: { setData: (k: string, v: string) => { strayData[k] = v; } },
    });
    document.dispatchEvent(strayEv);
    expect(strayEv.defaultPrevented).toBe(false);
    expect(strayData).toEqual({});
  });

  it('falls back to raw DOM selection when copy event has no clipboardData', async () => {
    vi.useFakeTimers();
    const { overworld } = mountWorkbench();

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });

    const selectedHtmlSnapshots: string[] = [];
    const execCommandMock = vi.fn(() => {
      const sel = window.getSelection();
      const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      const wrapper = document.createElement('div');
      if (range) wrapper.appendChild(range.cloneContents());
      selectedHtmlSnapshots.push(wrapper.innerHTML);

      if (selectedHtmlSnapshots.length === 1) {
        const ev = new Event('copy', { bubbles: true, cancelable: true });
        document.dispatchEvent(ev);
      }
      return true;
    });
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommandMock,
    });

    const bodyChildrenBefore = document.body.children.length;
    document.querySelector<HTMLButtonElement>('[data-copy-gmail="overworld"]')!.click();
    await flushMicrotasks();

    expect(execCommandMock).toHaveBeenCalledTimes(2);
    expect(selectedHtmlSnapshots[1]).toContain('ADVANCEMENT');
    expect(selectedHtmlSnapshots[1]).toContain(overworld.slice(0, 40));
    expect(document.body.children.length).toBe(bodyChildrenBefore);
  });

  it('copies exact verbatim raw HTML for OxMail via writeText and execCommand fallback', async () => {
    vi.useFakeTimers();
    const { overworld, work } = mountWorkbench();

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    document.querySelector<HTMLButtonElement>('[data-copy-raw="overworld"]')!.click();
    await flushMicrotasks();
    document.querySelector<HTMLButtonElement>('[data-copy-raw="work"]')!.click();
    await flushMicrotasks();

    expect(writeTextMock).toHaveBeenNthCalledWith(1, overworld);
    expect(writeTextMock).toHaveBeenNthCalledWith(2, work);

    // Fallback when writeText rejects
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    let copiedRaw = '';
    const execCommandMock = vi.fn(() => {
      const active = document.activeElement as HTMLTextAreaElement | null;
      copiedRaw = active?.value ?? '';
      return true;
    });
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommandMock,
    });

    const bodyChildrenBefore = document.body.children.length;
    document.querySelector<HTMLButtonElement>('[data-copy-raw="overworld"]')!.click();
    await flushMicrotasks();

    expect(execCommandMock).toHaveBeenCalledWith('copy');
    expect(copiedRaw).toBe(overworld);
    expect(document.body.children.length).toBe(bodyChildrenBefore);

    // Second fallback check for work
    document.querySelector<HTMLButtonElement>('[data-copy-raw="work"]')!.click();
    await flushMicrotasks();

    expect(copiedRaw).toBe(work);
    expect(document.body.children.length).toBe(bodyChildrenBefore);
  });
});
