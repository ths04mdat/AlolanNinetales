import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PALETTE = Object.freeze({
  inkPrimary: '#26222B',
  inkSecondary: '#4E4754',
  inkMuted: '#5B5461',
  chalkBorder: '#776C66',
  overworldSurface: '#FAF7F3',
  recessedSlot: '#EDE7E1',
  recessedShadow: '#D5CEC6',
  recessedHighlight: '#FFFDF9',
  emptySlotNumber: '#8F8794',
  amber: '#F7B963',
  amberInk: '#7E4107',
  amberSoft: '#FDF3E3',
  soulCyan: '#6CE4F2',
  soulMid: '#3EB4C9',
  soulCore: '#F3FEFF',
  soulInk: '#0E5D6D',
  soulSoft: '#E7F9FC',
  xpLime: '#A3DE7E',
  xpInk: '#265D28',
  emerald: '#82D8AA',
  emeraldMid: '#4BB881',
  emeraldInk: '#155E3B',
  emeraldSoft: '#E9F7EF',
  lilac: '#C8A2F5',
  lilacInk: '#5D3792',
  lilacSoft: '#F4EEFD',
  oakBark: '#5D412C',
  oakFrame: '#CBB08B',
  oakHighlight: '#E5D2B5',
  oakLeather: '#9D6046',
  ironDark: '#332E38',
  ironSlate: '#69636E',
  ironBar: '#4E4754',
  craftLight: '#E4CBA9',
  craftMid: '#C4A07A',
  craftGrid: '#5D412C',
});

export const OVERWORLD_SLOTS = Object.freeze([
  Object.freeze({
    slot: 1,
    code: 'HUB',
    label: 'Hub',
    url: 'https://ths04.id.vn',
    accent: PALETTE.amberInk,
    bg: PALETTE.amberSoft,
    ink: PALETTE.amberInk,
    selected: true,
  }),
  Object.freeze({
    slot: 2,
    code: 'WRK',
    label: 'Work',
    url: 'https://ths04.id.vn/work',
    accent: PALETTE.emerald,
    bg: PALETTE.emeraldSoft,
    ink: PALETTE.emeraldInk,
  }),
  Object.freeze({
    slot: 3,
    code: 'GIT',
    label: 'GitHub',
    url: 'https://github.com/ths04mdat',
    accent: PALETTE.chalkBorder,
    bg: PALETTE.overworldSurface,
    ink: PALETTE.inkPrimary,
  }),
  Object.freeze({
    slot: 4,
    code: 'CHR',
    label: 'Chronicles',
    url: 'https://chronicles.ths04.id.vn',
    accent: PALETTE.lilac,
    bg: PALETTE.lilacSoft,
    ink: PALETTE.lilacInk,
  }),
  Object.freeze({
    slot: 5,
    code: 'TG',
    label: 'Telegram',
    url: 'https://t.me/ths04mdat',
    accent: PALETTE.soulCyan,
    bg: PALETTE.soulSoft,
    ink: PALETTE.soulInk,
  }),
  Object.freeze({ slot: 6, empty: true }),
  Object.freeze({ slot: 7, empty: true }),
  Object.freeze({ slot: 8, empty: true }),
  Object.freeze({ slot: 9, empty: true }),
]);

export const WORK_LINKS = Object.freeze([
  Object.freeze({
    label: 'ths04.id.vn/work',
    href: 'https://ths04.id.vn/work',
    color: PALETTE.emeraldInk,
    external: true,
  }),
  Object.freeze({
    label: 'github.com/ths04mdat',
    href: 'https://github.com/ths04mdat',
    color: PALETTE.inkPrimary,
    external: true,
  }),
  Object.freeze({
    label: 'contact@ths04.id.vn',
    href: 'mailto:contact@ths04.id.vn',
    color: PALETTE.soulInk,
    external: false,
  }),
]);

// Modeled after public/favicon-64x64.png: hanging iron ring, tapered slate cap,
// vertical bars, glowing cyan flame with bright core, iron pedestal,
// left cyan sparkle and right amber sparkle (9x9 @ 5px = 45x45px).
const SOUL_LANTERN_MATRIX = [
  '...DDD...',
  '...D.D...',
  '..SSSSS..',
  '.DDDDDDD.',
  'C.BMMMB..',
  '..BCWCB.A',
  '..BMMMB..',
  '.SSSSSSS.',
  '..DDDDD..',
];

const SOUL_LANTERN_COLORS = Object.freeze({
  D: PALETTE.ironDark,
  S: PALETTE.ironSlate,
  B: PALETTE.ironBar,
  M: PALETTE.soulMid,
  C: PALETTE.soulCyan,
  W: PALETTE.soulCore,
  A: PALETTE.amber,
});

// Modeled after crafting-bench.webp + emerald-gem.webp: warm oak 3x3 crafting grid
// with amber center square and faceted octagonal Emerald at bottom-right (8x8 @ 6px = 48x48px).
const CRAFTING_EMERALD_MATRIX = [
  'LKLKL...',
  'KKKKK...',
  'LKAKO...',
  'KKKKDDD.',
  'OKODWGED',
  '...DGGED',
  '...DEEED',
  '....DDD.',
];

const CRAFTING_EMERALD_COLORS = Object.freeze({
  K: PALETTE.craftGrid,
  L: PALETTE.craftLight,
  O: PALETTE.craftMid,
  A: PALETTE.amber,
  D: PALETTE.emeraldInk,
  E: PALETTE.emeraldMid,
  G: PALETTE.emerald,
  W: PALETTE.recessedHighlight,
});

const FONT_SANS = "'Segoe UI',Arial,sans-serif";
const FONT_MONO = 'Consolas,monospace';

function minifyHtml(html) {
  return html
    .replace(/>\s+</g, '><')
    .replace(/\r?\n/g, '')
    .trim();
}

function renderLink(href, innerHtml, color, styleExtra, external) {
  const relAttrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  const extra = styleExtra ? `${styleExtra};` : '';
  return `<a href="${href}"${relAttrs} style="${extra}color:${color};text-decoration:none"><span style="color:${color};text-decoration:none">${innerHtml}</span></a>`;
}

/**
 * Run-length encodes a rectangular ASCII pixel matrix horizontally into colspan <td> cells.
 * Every cell includes &nbsp; plus explicit dimensions so Gmail/OxMail never collapse empty rows.
 */
export function compressPixelGrid(rows, colorMap, pixelSize = 5) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('compressPixelGrid requires at least one row');
  }
  if (!Number.isInteger(pixelSize) || pixelSize <= 0) {
    throw new Error('compressPixelGrid requires a positive integer pixelSize');
  }

  const width = rows[0].length;
  if (width === 0) {
    throw new Error('compressPixelGrid rows must not be empty');
  }

  const rowColSums = [];
  let cellCount = 0;
  const trParts = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (typeof row !== 'string' || row.length !== width) {
      throw new Error(`compressPixelGrid row ${r} length mismatch: expected ${width}`);
    }

    let sum = 0;
    const tdParts = [];
    let c = 0;

    while (c < width) {
      const key = row[c];
      if (key !== '.' && !Object.prototype.hasOwnProperty.call(colorMap, key)) {
        throw new Error(`compressPixelGrid unknown color key "${key}" at (${c},${r})`);
      }

      let runLength = 1;
      while (c + runLength < width && row[c + runLength] === key) {
        runLength++;
      }

      const cellWidth = runLength * pixelSize;
      const colspanAttr = runLength > 1 ? ` colspan="${runLength}"` : '';
      if (key === '.') {
        tdParts.push(`<td${colspanAttr} width="${cellWidth}" height="${pixelSize}">&nbsp;</td>`);
      } else {
        const hex = colorMap[key];
        tdParts.push(
          `<td${colspanAttr} width="${cellWidth}" height="${pixelSize}" bgcolor="${hex}" style="background-color:${hex}">&nbsp;</td>`,
        );
      }

      sum += runLength;
      cellCount++;
      c += runLength;
    }

    rowColSums.push(sum);
    trParts.push(`<tr>${tdParts.join('')}</tr>`);
  }

  const tableWidth = width * pixelSize;
  const html = `<table width="${tableWidth}" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-size:1px;line-height:${pixelSize}px">${trParts.join('')}</table>`;

  return {
    html,
    width,
    height: rows.length,
    cellCount,
    rowColSums,
  };
}

export function buildOverworldSignature() {
  const lantern = compressPixelGrid(SOUL_LANTERN_MATRIX, SOUL_LANTERN_COLORS, 5);

  const legendItems = OVERWORLD_SLOTS.filter((s) => !s.empty)
    .map((s) => renderLink(s.url, `${s.slot} ${s.label}`, s.ink, '', true))
    .join(' &middot; ');

  const hotbarCells = OVERWORLD_SLOTS.map((s) => {
    if (s.empty) {
      return `<td bgcolor="${PALETTE.recessedSlot}" style="border:1px solid ${PALETTE.recessedHighlight};border-top:2px solid ${PALETTE.recessedShadow};border-left:2px solid ${PALETTE.recessedShadow};color:${PALETTE.emptySlotNumber};padding:4px 0">${s.slot}</td>`;
    }

    const border = s.selected ? `2px solid ${PALETTE.amberInk}` : `1px solid ${s.accent}`;
    return `<td bgcolor="${s.bg}" style="border:${border};padding:3px 0">${renderLink(s.url, `${s.slot}<br><b>${s.code}</b>`, s.ink, '', true)}</td>`;
  }).join('');

  const xpSegments = [
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.recessedSlot,
  ]
    .map((hex, i) => `<td width="20%"${i === 0 ? ' height="5"' : ''} bgcolor="${hex}">&nbsp;</td>`)
    .join('');

  const html = `
<table cellpadding="0" cellspacing="0" border="0" role="presentation" bgcolor="${PALETTE.overworldSurface}" style="width:100%;max-width:480px;background-color:${PALETTE.overworldSurface};border-collapse:collapse;font-family:${FONT_SANS};color:${PALETTE.inkPrimary}">
  <tr style="font-size:1px;line-height:5px">
    <td width="5" height="5" bgcolor="${PALETTE.amber}">&nbsp;</td>
    <td style="border-top:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    <td width="5" height="5" bgcolor="${PALETTE.soulCyan}">&nbsp;</td>
  </tr>
  <tr>
    <td width="5" style="border-left:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    <td style="padding:8px 9px 9px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse">
        <tr>
          <td width="63" valign="middle" bgcolor="${PALETTE.oakFrame}" style="border:2px solid ${PALETTE.oakBark};padding:3px">
            <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;border:2px solid ${PALETTE.oakLeather}">
              <tr>
                <td bgcolor="${PALETTE.overworldSurface}" style="padding:2px">${lantern.html}</td>
              </tr>
            </table>
          </td>
          <td width="10">&nbsp;</td>
          <td valign="middle">
            <div style="margin:0 0 2px"><span style="background-color:${PALETTE.amberSoft};border:1px solid ${PALETTE.amber};padding:1px 5px;font:700 9px ${FONT_MONO};color:${PALETTE.amberInk};letter-spacing:0.05em">ADVANCEMENT</span></div>
            <div style="font-size:18px;line-height:1.15"><b>Minh Đạt</b></div>
            <div style="font-size:11px;font-weight:600;color:${PALETTE.inkSecondary};line-height:1.3">@mdat.ths04 &middot; CS Student &amp; Builder</div>
            <div style="font-size:10px;color:${PALETTE.inkMuted};line-height:1.3">${renderLink('mailto:contact@ths04.id.vn', 'contact@ths04.id.vn', PALETTE.soulInk, 'font-weight:600', false)} &middot; Vietnam (UTC+7)</div>
          </td>
        </tr>
      </table>
      <div style="font-size:10px;font-weight:600;color:${PALETTE.chalkBorder};margin:7px 0 3px;line-height:1.3">${legendItems}</div>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:separate;border-spacing:2px 0;margin-bottom:3px;font-size:1px;line-height:5px">
        <tr>
          <td width="19" style="font:700 10px/1 ${FONT_MONO};color:${PALETTE.xpInk}">04</td>
          ${xpSegments}
        </tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="width:100%;border-collapse:separate;border-spacing:2px 0;table-layout:fixed;text-align:center;font:9px/1.1 ${FONT_MONO}">
        <tr>${hotbarCells}</tr>
      </table>
    </td>
    <td width="5" style="border-right:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
  </tr>
  <tr style="font-size:1px;line-height:5px">
    <td width="5" height="5" bgcolor="${PALETTE.soulCyan}">&nbsp;</td>
    <td style="border-bottom:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    <td width="5" height="5" bgcolor="${PALETTE.amber}">&nbsp;</td>
  </tr>
</table>`;

  return minifyHtml(html);
}

export function buildWorkSignature() {
  const emblem = compressPixelGrid(CRAFTING_EMERALD_MATRIX, CRAFTING_EMERALD_COLORS, 6);

  const linkRow = WORK_LINKS.map((item) =>
    renderLink(item.href, item.label, item.color, '', item.external),
  ).join(' &middot; ');

  const footerBar = [
    ['38%', PALETTE.emerald],
    ['18%', PALETTE.emeraldMid],
    ['14%', PALETTE.amber],
    ['30%', PALETTE.chalkBorder],
  ]
    .map(([w, hex], i) => `<td width="${w}"${i === 0 ? ' height="3"' : ''} bgcolor="${hex}">&nbsp;</td>`)
    .join('');

  const html = `
<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="width:100%;max-width:480px;border-collapse:collapse;font-family:${FONT_SANS};color:${PALETTE.inkPrimary}">
  <tr style="font-size:1px;line-height:4px">
    <td width="4" height="4" bgcolor="${PALETTE.emerald}">&nbsp;</td>
    <td style="border-top:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    <td width="4" height="4" bgcolor="${PALETTE.amber}">&nbsp;</td>
  </tr>
  <tr>
    <td colspan="3" style="padding:9px 2px 7px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse">
        <tr>
          <td width="54" valign="middle" style="border:1px dashed ${PALETTE.chalkBorder};padding:3px">${emblem.html}</td>
          <td width="11">&nbsp;</td>
          <td valign="middle">
            <div style="font:700 9px/1.2 ${FONT_MONO};color:${PALETTE.emeraldInk};letter-spacing:0.06em;margin:0 0 2px">CRAFTING BENCH &middot; PORTFOLIO</div>
            <div style="font-size:18px;line-height:1.15;margin:0 0 2px"><b>Minh Đạt</b></div>
            <div style="font-size:11px;font-weight:600;color:${PALETTE.inkSecondary};line-height:1.3">Computer Science Student &middot; Android &amp; Full-Stack Builder</div>
            <div style="font-size:10px;color:${PALETTE.inkMuted};line-height:1.3">Vietnam (UTC+7)</div>
          </td>
        </tr>
      </table>
      <div style="border-top:1px dashed ${PALETTE.chalkBorder};margin-top:8px;padding:6px 0 2px;font-size:11px;font-weight:600;color:${PALETTE.chalkBorder};line-height:1.4">${linkRow}</div>
    </td>
  </tr>
  <tr>
    <td colspan="3">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-size:1px;line-height:3px">
        <tr>${footerBar}</tr>
      </table>
    </td>
  </tr>
</table>`;

  return minifyHtml(html);
}

/**
 * Stub for Task 2 workbench HTML builder.
 */
export function buildWorkbenchHtml(_payload) {
  return '';
}

export function buildAll(options = {}) {
  const overworld = buildOverworldSignature();
  const work = buildWorkSignature();
  const workbench = buildWorkbenchHtml({ overworld, work });

  if (options.write) {
    const outDir = path.dirname(fileURLToPath(import.meta.url));
    fs.writeFileSync(path.join(outDir, 'overworld.html'), overworld, 'utf8');
    fs.writeFileSync(path.join(outDir, 'work.html'), work, 'utf8');
    if (workbench.length > 0) {
      fs.writeFileSync(path.join(outDir, 'workbench.html'), workbench, 'utf8');
    }
  }

  return { overworld, work, workbench };
}

const isCliEntry =
  typeof process.argv[1] === 'string' &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isCliEntry) {
  const { overworld, work, workbench } = buildAll({ write: true });
  console.log(`Generated email-signature/overworld.html (${overworld.length} chars)`);
  console.log(`Generated email-signature/work.html (${work.length} chars)`);
  if (workbench.length > 0) {
    console.log(`Generated email-signature/workbench.html (${workbench.length} chars)`);
  }
}
