import { describe, expect, it } from 'vitest';
import {
  OVERWORLD_SLOTS,
  WORK_LINKS,
  buildOverworldSignature,
  buildWorkSignature,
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
    expect(result.html).toContain('background-color:#6CE4F2');
    expect(result.html).toContain('bgcolor="#F3FEFF"');
    expect(result.html).toContain('cellpadding="0" cellspacing="0" border="0" role="presentation"');
    expect(result.html).toContain('font-size:1px;line-height:5px');

    const doc = new DOMParser().parseFromString(result.html, 'text/html');
    const rows = Array.from(doc.querySelectorAll('tr'));
    expect(rows).toHaveLength(2);

    const cells = Array.from(doc.querySelectorAll('td'));
    expect(cells).toHaveLength(8);

    // Every pixel cell MUST include non-breaking space so Gmail/OxMail never collapses it
    for (const cell of cells) {
      expect(cell.textContent).toBe('\u00a0');
      expect(cell.getAttribute('height')).toBe('5');
      expect(Number(cell.getAttribute('width'))).toBeGreaterThanOrEqual(5);
    }

    // Transparent cells must omit bgcolor and background-color
    const firstCell = rows[0].querySelector('td');
    expect(firstCell?.hasAttribute('bgcolor')).toBe(false);
    expect(firstCell?.getAttribute('style') ?? '').not.toContain('background-color');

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
    expect(html.length).toBeLessThanOrEqual(8800);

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
      expect(xpCell.getAttribute('style') ?? '').toContain(`background-color:${bg}`);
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
  it('stays well under 5,500 chars with transparent card surface and exact links', () => {
    expect(WORK_LINKS).toHaveLength(3);

    const html = buildWorkSignature();
    expect(html.length).toBeLessThanOrEqual(5500);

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

    // 4 tiny corner accents (#82D8AA / #F7B963) + top and bottom dashed chalk rules + segmented footer bar
    const rootRows = Array.from(rootTable!.querySelectorAll(':scope > tbody > tr, :scope > tr'));
    expect(rootRows.length).toBeGreaterThanOrEqual(4);
    const topCornerRow = rootRows[0];
    const bottomCornerRow = rootRows[rootRows.length - 2];
    const footerBarRow = rootRows[rootRows.length - 1];

    expect(topCornerRow.children[0].getAttribute('bgcolor')).toBe('#82D8AA');
    expect(topCornerRow.children[1].getAttribute('style') ?? '').toContain('border-top:1px dashed #776C66');
    expect(topCornerRow.children[2].getAttribute('bgcolor')).toBe('#F7B963');

    expect(bottomCornerRow.children[0].getAttribute('bgcolor')).toBe('#F7B963');
    expect(bottomCornerRow.children[1].getAttribute('style') ?? '').toContain('border-bottom:1px dashed #776C66');
    expect(bottomCornerRow.children[2].getAttribute('bgcolor')).toBe('#82D8AA');

    const footerSegs = Array.from(footerBarRow.querySelectorAll('td'));
    expect(footerSegs).toHaveLength(3);
    expect(footerSegs.map((td) => td.getAttribute('bgcolor'))).toEqual(['#82D8AA', '#4BB881', '#F7B963']);

    const hrefs = Array.from(doc.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://ths04.id.vn/work',
      'https://github.com/ths04mdat',
      'mailto:contact@ths04.id.vn',
    ]);
  });
});
