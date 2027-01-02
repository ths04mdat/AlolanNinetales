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
// iron brim, vertical bars, glowing soul cyan flame with white core,
// left cyan & right amber sparkles, and 3-tier pedestal (9x10 @ 5px = 45x50px).
const SOUL_LANTERN_MATRIX = [
  '...DDD...',
  '...D.D...',
  '..SSSSS..',
  '.DDDDDDD.',
  'C.BMMMB..',
  '..BWWWB.A',
  '..BCCCB..',
  '.DDDDDDD.',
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
// with amber center square and faceted octagonal Emerald at bottom-right (9x9 @ 5px = 45x45px).
const CRAFTING_EMERALD_MATRIX = [
  'LKLKL....',
  'KKKKK....',
  'LKAKO....',
  'KKKKKDDD.',
  'OKOKDWGGD',
  '....DGGED',
  '....DEEED',
  '.....DDD.',
  '.........',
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

const FONT_SANS = 'Arial,sans-serif';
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
      const cellFont = `font:1px/${pixelSize}px serif`;
      if (key === '.') {
        tdParts.push(
          `<td${colspanAttr} width="${cellWidth}" height="${pixelSize}" style="${cellFont}">&nbsp;</td>`,
        );
      } else {
        const hex = colorMap[key];
        tdParts.push(
          `<td${colspanAttr} width="${cellWidth}" height="${pixelSize}" bgcolor="${hex}" style="background:${hex};${cellFont}">&nbsp;</td>`,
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
  const html = `<table width="${tableWidth}" cellpadding="0" cellspacing="0" border="0" role="presentation" style="width:${tableWidth}px;max-width:${tableWidth}px;table-layout:fixed;border-collapse:collapse;font:1px/${pixelSize}px serif">${trParts.join('')}</table>`;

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
    .map((s) => `<span style="color:${s.ink}">${s.slot} ${s.label}</span>`)
    .join(' · ');

  const hotbarCells = OVERWORLD_SLOTS.map((s) => {
    if (s.empty) {
      return `<td bgcolor="${PALETTE.recessedSlot}" style="background:${PALETTE.recessedSlot};border:1px solid ${PALETTE.recessedHighlight};border-top:2px solid ${PALETTE.recessedShadow};border-left:2px solid ${PALETTE.recessedShadow};font:9px/1.1 monospace;color:${PALETTE.emptySlotNumber};padding:4px 0">${s.slot}</td>`;
    }

    const border = s.selected ? `2px solid ${PALETTE.amberInk}` : `1px solid ${s.accent}`;
    return `<td bgcolor="${s.bg}" style="background:${s.bg};border:${border};font:9px/1.1 monospace;padding:3px 0">${renderLink(s.url, `${s.slot}<br><b>${s.code}</b>`, s.ink, '', true)}</td>`;
  }).join('');

  const xpSegments = [
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.xpLime,
    PALETTE.recessedSlot,
  ]
    .map(
      (hex, i) =>
        `<td${i === 0 ? ' height="5"' : ''} bgcolor="${hex}" style="background:${hex};font:1px/5px serif">&nbsp;</td>`,
    )
    .join('');

  const cornerCell = (hex) =>
    `<td width="5" height="5" bgcolor="${hex}" style="width:5px;height:5px;font:1px/5px serif;background:${hex}">&nbsp;</td>`;

  const html = `
<table cellpadding="0" cellspacing="0" border="0" role="presentation" bgcolor="${PALETTE.overworldSurface}" style="width:100%;max-width:480px;table-layout:fixed;background:${PALETTE.overworldSurface};border-collapse:collapse;font-family:${FONT_SANS};color:${PALETTE.inkPrimary}">
  <tr>
    ${cornerCell(PALETTE.amber)}
    <td height="5" style="font:1px/5px serif;border-top:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    ${cornerCell(PALETTE.soulCyan)}
  </tr>
  <tr>
    <td width="5" style="width:5px;font:1px/1px serif;border-left:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    <td style="padding:8px">
      <table cellpadding="0" cellspacing="0" border="0" role="presentation">
        <tr>
          <td width="63" valign="middle" style="width:63px;max-width:63px">
            <table width="59" cellpadding="0" cellspacing="0" border="0" role="presentation" bgcolor="${PALETTE.oakFrame}" style="width:59px;max-width:59px;background:${PALETTE.oakFrame};border-collapse:separate;border-spacing:3px;border:2px solid ${PALETTE.oakBark}">
              <tr>
                <td bgcolor="${PALETTE.overworldSurface}" style="background:${PALETTE.overworldSurface};border:2px solid ${PALETTE.oakLeather};padding:2px">${lantern.html}</td>
              </tr>
            </table>
          </td>
          <td style="padding-left:10px;line-height:1.3">
            <span style="background:${PALETTE.amberSoft};border:1px solid ${PALETTE.amber};padding:1px 4px;font:700 8px ${FONT_MONO};color:${PALETTE.amberInk};white-space:nowrap">ADVANCEMENT · HOW DID WE GET HERE?</span><br>
            <b style="font-size:18px">Minh Đạt</b><br>
            <span style="font-size:11px;font-weight:600;color:${PALETTE.inkSecondary}">@mdat.ths04 · CS Student &amp; Builder</span><br>
            <span style="font-size:10px;color:${PALETTE.inkMuted}">${renderLink('mailto:contact@ths04.id.vn', 'contact@ths04.id.vn', PALETTE.soulInk, '', false)} · Vietnam (UTC+7)</span>
          </td>
        </tr>
      </table>
      <div style="font:600 10px/1.3 ${FONT_SANS};color:${PALETTE.chalkBorder};margin:7px 0 3px">${legendItems}</div>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="margin-bottom:3px">
        <tr>
          <td width="19" style="width:19px;font:700 10px/1 ${FONT_MONO};color:${PALETTE.xpInk}">04</td>
          <td style="width:100%">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:separate;border-spacing:2px 0;table-layout:fixed;font-size:1px;line-height:5px">
              <tr>${xpSegments}</tr>
            </table>
          </td>
        </tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:separate;border-spacing:2px 0;table-layout:fixed;text-align:center;font:9px/1.1 ${FONT_MONO}">
        <tr>${hotbarCells}</tr>
      </table>
    </td>
    <td width="5" style="width:5px;font:1px/1px serif;border-right:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
  </tr>
  <tr>
    ${cornerCell(PALETTE.soulCyan)}
    <td height="5" style="font:1px/5px serif;border-bottom:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    ${cornerCell(PALETTE.amber)}
  </tr>
</table>`;

  return minifyHtml(html);
}

export function buildWorkSignature() {
  const emblem = compressPixelGrid(CRAFTING_EMERALD_MATRIX, CRAFTING_EMERALD_COLORS, 5);

  const linkRow = WORK_LINKS.map((item) =>
    renderLink(item.href, item.label, item.color, '', item.external),
  ).join(' · ');

  const workCorner = (hex) =>
    `<td width="4" height="4" bgcolor="${hex}" style="width:4px;height:4px;font:1px/4px serif;background:${hex}">&nbsp;</td>`;

  const html = `
<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="width:100%;max-width:480px;table-layout:fixed;border-collapse:collapse;font-family:${FONT_SANS};color:${PALETTE.inkPrimary}">
  <tr>
    ${workCorner(PALETTE.emerald)}
    <td height="4" style="font:1px/4px serif;border-top:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    ${workCorner(PALETTE.amber)}
  </tr>
  <tr>
    <td colspan="3" style="padding:8px 0">
      <table cellpadding="0" cellspacing="0" border="0" role="presentation">
        <tr>
          <td width="55" valign="middle" style="width:55px;max-width:55px">
            <table width="53" cellpadding="0" cellspacing="0" border="0" role="presentation" style="width:53px;max-width:53px;border:1px dashed ${PALETTE.chalkBorder}">
              <tr>
                <td style="padding:3px">${emblem.html}</td>
              </tr>
            </table>
          </td>
          <td style="padding-left:10px;line-height:1.3">
            <span style="font:700 9px monospace;color:${PALETTE.emeraldInk}">CRAFTING BENCH · PORTFOLIO</span><br>
            <b style="font-size:18px">Minh Đạt</b><br>
            <span style="font-size:11px;font-weight:600;color:${PALETTE.inkSecondary}">Computer Science Student · Android &amp; Full-Stack Builder</span><br>
            <span style="font-size:10px;color:${PALETTE.inkMuted}">Vietnam (UTC+7)</span>
          </td>
        </tr>
      </table>
      <div style="border-top:1px dashed ${PALETTE.chalkBorder};margin-top:8px;padding-top:6px;font:600 11px/1.4 sans-serif;color:${PALETTE.chalkBorder}">${linkRow}</div>
    </td>
  </tr>
  <tr>
    ${workCorner(PALETTE.amber)}
    <td height="4" style="font:1px/4px serif;border-bottom:1px dashed ${PALETTE.chalkBorder}">&nbsp;</td>
    ${workCorner(PALETTE.emerald)}
  </tr>
  <tr>
    <td colspan="3">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font:1px/3px serif">
        <tr>
          <td width="38%" height="3" bgcolor="${PALETTE.emerald}" style="font:1px/3px serif;background:${PALETTE.emerald}">&nbsp;</td>
          <td width="22%" height="3" bgcolor="${PALETTE.emeraldMid}" style="font:1px/3px serif;background:${PALETTE.emeraldMid}">&nbsp;</td>
          <td width="40%" height="3" bgcolor="${PALETTE.amber}" style="font:1px/3px serif;background:${PALETTE.amber}">&nbsp;</td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;

  return minifyHtml(html);
}

const GMAIL_CHAR_CAP = 10000;

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeScriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatNumber(n) {
  return n.toLocaleString('en-US');
}

function buildPlainTextFallbacks() {
  return {
    overworld: [
      'Minh Đạt (@mdat.ths04 · CS Student & Builder)',
      'contact@ths04.id.vn · Vietnam (UTC+7)',
      '',
      ...OVERWORLD_SLOTS.filter((s) => !s.empty).map((s) => `${s.slot}. ${s.label}: ${s.url}`),
    ].join('\n'),
    work: [
      'Minh Đạt',
      'Computer Science Student · Android & Full-Stack Builder',
      'Vietnam (UTC+7)',
      '',
      ...WORK_LINKS.map((item) =>
        item.href.startsWith('mailto:')
          ? item.label
          : `${item.label} — ${item.href}`,
      ),
    ].join('\n'),
  };
}

function renderWorkbenchCard(config) {
  const {
    id,
    eyebrow,
    title,
    usage,
    filename,
    html,
    toAddress,
    subject,
    message,
    accentClass,
    extraBadge,
    gmailBtnLabel,
  } = config;
  const charCount = html.length;
  const byteCount = Buffer.byteLength(html, 'utf8');
  const remaining = Math.max(0, GMAIL_CHAR_CAP - charCount);
  const pct = Math.min(100, (charCount / GMAIL_CHAR_CAP) * 100);
  const meterClass = pct >= 80 ? 'meter-fill is-warm' : 'meter-fill is-safe';

  return `
      <section class="sig-card ${accentClass}" aria-labelledby="title-${id}">
        <span class="corner corner-tl" aria-hidden="true"></span>
        <span class="corner corner-tr" aria-hidden="true"></span>
        <span class="corner corner-bl" aria-hidden="true"></span>
        <span class="corner corner-br" aria-hidden="true"></span>

        <div class="card-head">
          <div>
            <p class="eyebrow">${escapeHtml(eyebrow)}</p>
            <h2 id="title-${id}">${escapeHtml(title)}</h2>
            <p class="card-usage">${escapeHtml(usage)}</p>
          </div>
          <code class="file-pill">${escapeHtml(filename)}</code>
        </div>

        <div class="metrics-strip">
          <div class="meter-block">
            <div class="meter-top">
              <span class="mono meter-count"><strong>${formatNumber(charCount)} / 10,000</strong> chars</span>
              <span class="mono meter-meta">${formatNumber(remaining)} left · ${formatNumber(byteCount)} B</span>
            </div>
            <div class="meter-track" role="progressbar" aria-label="Gmail character usage for ${escapeHtml(id)}" aria-valuemin="0" aria-valuemax="10000" aria-valuenow="${charCount}">
              <span class="${meterClass}" style="width:${pct.toFixed(2)}%"></span>
            </div>
          </div>
          <ul class="badge-row" aria-label="Compatibility badges">
            <li class="badge badge-emerald">0 External Images</li>
            <li class="badge badge-cyan">100% Inline CSS</li>
            <li class="badge badge-amber">OxMail Safe</li>
            <li class="badge badge-neutral">${escapeHtml(extraBadge)}</li>
          </ul>
        </div>

        <div class="preview-stage">
          <div class="stage-bar">
            <span class="mono stage-chip" data-viewport-readout>Viewport: 560px (Desktop)</span>
            <span class="mono stage-chip stage-fit" data-overflow-check="${id}">Checking fit…</span>
          </div>
          <div class="email-viewport" data-viewport-frame>
            <div class="email-shell">
              <div class="email-meta">
                <div><span>From:</span> <strong>Minh Đạt</strong> &lt;contact@ths04.id.vn&gt;</div>
                <div><span>To:</span> ${escapeHtml(toAddress)}</div>
                <div><span>Subject:</span> <strong>${escapeHtml(subject)}</strong></div>
              </div>
              <p class="email-body">${escapeHtml(message)}</p>
              <div class="sig-divider" aria-hidden="true"></div>
              <div class="sig-host" data-signature-host="${id}">${html}</div>
            </div>
          </div>
          <p class="dark-note" data-dark-note>
            Preview dark adaptation &amp; Gmail auto-invert CSS are visual simulations only — copied HTML stays 100% verbatim.
          </p>
        </div>

        <div class="action-row">
          <button type="button" class="btn btn-primary" data-copy-gmail="${id}">
            ${escapeHtml(gmailBtnLabel)}
          </button>
          <button type="button" class="btn btn-secondary" data-copy-raw="${id}">
            Copy Raw HTML (OxMail)
          </button>
        </div>

        <details class="source-panel" data-source-details="${id}">
          <summary>View raw minified HTML source (${formatNumber(charCount)} chars · ${escapeHtml(filename)})</summary>
          <div class="source-inner">
            <textarea readonly spellcheck="false" data-raw-source="${id}" aria-label="${escapeHtml(title)} raw signature HTML">${escapeHtml(html)}</textarea>
          </div>
        </details>
      </section>`;
}

/**
 * Generates a self-contained offline Pastel Chalk v2 preview & 1-click copy workbench
 * embedding both compiled signatures verbatim for Gmail (Rich HTML) and OxMail (Raw HTML).
 */
export function buildWorkbenchHtml({ overworld, work }) {
  if (typeof overworld !== 'string' || typeof work !== 'string') {
    throw new Error('buildWorkbenchHtml requires { overworld, work } strings');
  }

  const payloadsJson = escapeScriptJson({ overworld, work });
  const plainJson = escapeScriptJson(buildPlainTextFallbacks());

  const overworldCard = renderWorkbenchCard({
    id: 'overworld',
    eyebrow: 'OVERWORLD · PERSONAL / COMMUNITY / INDIE',
    title: 'Pale Garden Field Card + 9-Slot HUD',
    usage: 'Full Minecraft × Pastel Chalk card with Oak Item Frame, Soul Lantern pixel art, XP bar 04, and 9-slot Hotbar.',
    filename: 'overworld.html',
    html: overworld,
    toAddress: 'hello@indie-builders.dev',
    subject: 'Notes & links from HowDidWeGetHere',
    message: 'Hey! Sharing my updated links below — always happy to chat about Android, web craft, or side projects.',
    accentClass: 'card-overworld',
    extraBadge: '9-Slot Hotbar',
    gmailBtnLabel: 'Copy for Gmail (Rich HTML)',
  });

  const workCard = renderWorkbenchCard({
    id: 'work',
    eyebrow: 'WORK · RECRUITERS / ACADEMIA / PARTNERS',
    title: 'Crafting Bench Minimal Card',
    usage: 'Calm transparent card with Crafting Table + Emerald emblem that blends seamlessly into corporate Light and Dark inboxes.',
    filename: 'work.html',
    html: work,
    toAddress: 'hiring@company.example',
    subject: 'Follow-up — Software Engineering Opportunity',
    message: 'Thank you for your time today. My portfolio, GitHub, and direct contact details are included below for reference.',
    accentClass: 'card-work',
    extraBadge: 'Transparent Surface',
    gmailBtnLabel: 'Copy for Gmail (Rich HTML)',
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>contact@ths04.id.vn — Email Signature Workbench</title>
  <style>
    :root {
      --bg-paper: #F4F0EC;
      --surface: #FAF7F3;
      --surface-soft: #EDE7E1;
      --inbox-light: #FFFFFF;
      --inbox-dark: #1E1D23;
      --inbox-dark-text: #ECE8F0;
      --inbox-dark-muted: #C2BACB;
      --inbox-dark-border: #3A3542;
      --ink: #26222B;
      --ink-2: #4E4754;
      --ink-muted: #5B5461;
      --chalk: #776C66;
      --chalk-soft: #D5CEC6;
      --amber: #F7B963;
      --amber-ink: #7E4107;
      --amber-soft: #FDF3E3;
      --soul: #6CE4F2;
      --soul-ink: #0E5D6D;
      --soul-soft: #E7F9FC;
      --emerald: #82D8AA;
      --emerald-mid: #4BB881;
      --emerald-ink: #155E3B;
      --emerald-soft: #E9F7EF;
      --xp-lime: #A3DE7E;
      --xp-ink: #265D28;
      --oak-bark: rgba(93, 65, 44, 0.11);
      --font-sans: ui-rounded, "Segoe UI", system-ui, -apple-system, sans-serif;
      --font-mono: ui-monospace, "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html {
      background-color: var(--bg-paper);
      color: var(--ink);
      font-family: var(--font-sans);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    body {
      margin: 0;
      padding: 28px 16px 56px;
      background-color: var(--bg-paper);
      background-image:
        radial-gradient(circle at 8% 4%, rgba(108, 228, 242, 0.14), transparent 34%),
        radial-gradient(circle at 92% 6%, rgba(247, 185, 99, 0.16), transparent 36%),
        radial-gradient(rgba(119, 108, 102, 0.14) 1px, transparent 1px);
      background-size: 100% 100%, 100% 100%, 20px 20px;
    }

    .mono {
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }

    .wrap {
      max-width: 920px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 22px;
    }

    .hero {
      position: relative;
      background: var(--surface);
      border: 1.5px dashed var(--chalk);
      border-radius: 14px;
      padding: 22px 24px 20px;
      box-shadow: 0 8px 24px var(--oak-bark);
    }

    .hero-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }

    .eyebrow {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--amber-ink);
      text-transform: uppercase;
    }

    .card-work .eyebrow {
      color: var(--emerald-ink);
    }

    .chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .hero h1 {
      margin: 0 0 6px;
      font-size: clamp(22px, 3vw, 28px);
      line-height: 1.2;
      color: var(--ink);
      letter-spacing: -0.015em;
    }

    .hero p.subtitle {
      margin: 0 0 18px;
      color: var(--ink-2);
      font-size: 14px;
      max-width: 68ch;
    }

    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 16px;
      padding-top: 14px;
      border-top: 1px dashed var(--chalk-soft);
    }

    .control-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .control-label {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      color: var(--ink-muted);
      margin-right: 2px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .seg-track {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 3px;
      border-radius: 10px;
      background: var(--surface-soft);
      border: 1px solid var(--chalk-soft);
    }

    .seg-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: var(--ink-2);
      font-family: var(--font-sans);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 120ms ease, opacity 120ms ease;
    }

    .seg-btn:hover {
      color: var(--ink);
      background: rgba(250, 247, 243, 0.7);
    }

    .seg-btn[aria-pressed="true"] {
      background: var(--surface);
      color: var(--ink);
      border-color: var(--chalk);
      box-shadow: 0 1px 3px var(--oak-bark);
    }

    .seg-btn:active {
      transform: scale(0.98);
    }

    .seg-btn:focus-visible,
    .btn:focus-visible,
    .invert-toggle:focus-within,
    summary:focus-visible,
    textarea:focus-visible {
      outline: 2px solid var(--soul-ink);
      outline-offset: 2px;
    }

    .swatch {
      width: 12px;
      height: 12px;
      border-radius: 3px;
      border: 1px solid var(--chalk);
      flex: none;
    }

    .swatch-light { background: var(--inbox-light); }
    .swatch-dark { background: var(--inbox-dark); }
    .swatch-paper { background: var(--bg-paper); }

    .invert-toggle {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 9px;
      border: 1px dashed var(--chalk);
      background: var(--amber-soft);
      color: var(--amber-ink);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      user-select: none;
    }

    .invert-toggle input {
      width: 16px;
      height: 16px;
      accent-color: var(--amber-ink);
      cursor: pointer;
      margin: 0;
    }

    .sig-card {
      position: relative;
      background: var(--surface);
      border: 1.5px dashed var(--chalk);
      border-radius: 14px;
      padding: 20px 22px;
      box-shadow: 0 6px 20px var(--oak-bark);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .corner {
      position: absolute;
      width: 9px;
      height: 9px;
      border-radius: 2px;
      pointer-events: none;
    }

    .corner-tl { top: -5px; left: -5px; }
    .corner-tr { top: -5px; right: -5px; }
    .corner-bl { bottom: -5px; left: -5px; }
    .corner-br { bottom: -5px; right: -5px; }

    .card-overworld .corner-tl,
    .card-overworld .corner-br { background: var(--amber); }
    .card-overworld .corner-tr,
    .card-overworld .corner-bl { background: var(--soul); }

    .card-work .corner-tl,
    .card-work .corner-br { background: var(--emerald); }
    .card-work .corner-tr,
    .card-work .corner-bl { background: var(--amber); }

    .card-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px 16px;
    }

    .card-head h2 {
      margin: 3px 0 4px;
      font-size: 20px;
      line-height: 1.25;
      color: var(--ink);
    }

    .card-usage {
      margin: 0;
      font-size: 13.5px;
      color: var(--ink-2);
      max-width: 62ch;
    }

    .file-pill {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 700;
      color: var(--ink);
      background: var(--surface-soft);
      border: 1px solid var(--chalk-soft);
      border-radius: 8px;
      padding: 6px 10px;
      white-space: nowrap;
    }

    .metrics-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 18px;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--bg-paper);
      border: 1px solid var(--chalk-soft);
    }

    .meter-block {
      flex: 1 1 260px;
      min-width: 220px;
    }

    .meter-top {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 12px;
    }

    .meter-count {
      color: var(--ink);
    }

    .meter-meta {
      color: var(--ink-muted);
      font-size: 11.5px;
    }

    .meter-track {
      height: 8px;
      border-radius: 999px;
      background: var(--surface-soft);
      border: 1px solid var(--chalk-soft);
      overflow: hidden;
    }

    .meter-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
    }

    .meter-fill.is-warm {
      background: var(--amber);
      border-right: 2px solid var(--amber-ink);
    }

    .meter-fill.is-safe {
      background: var(--xp-lime);
      border-right: 2px solid var(--xp-ink);
    }

    .badge-row {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 8px;
      border-radius: 6px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .badge-emerald {
      background: var(--emerald-soft);
      color: var(--emerald-ink);
      border-color: var(--emerald);
    }

    .badge-cyan {
      background: var(--soul-soft);
      color: var(--soul-ink);
      border-color: var(--soul);
    }

    .badge-amber {
      background: var(--amber-soft);
      color: var(--amber-ink);
      border-color: var(--amber);
    }

    .badge-neutral {
      background: var(--surface);
      color: var(--ink-2);
      border-color: var(--chalk-soft);
    }

    .preview-stage {
      padding: 14px;
      border-radius: 11px;
      background: var(--surface-soft);
      border: 1px dashed var(--chalk);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .stage-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .stage-chip {
      font-size: 11px;
      font-weight: 700;
      color: var(--ink-2);
      background: var(--surface);
      border: 1px solid var(--chalk-soft);
      border-radius: 6px;
      padding: 3px 8px;
    }

    .stage-fit {
      color: var(--xp-ink);
      background: var(--emerald-soft);
      border-color: var(--emerald);
    }

    .stage-fit.is-overflow {
      color: var(--amber-ink);
      background: var(--amber-soft);
      border-color: var(--amber);
    }

    .email-viewport {
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
    }

    body[data-viewport="mobile"] .email-viewport {
      max-width: 360px;
    }

    .email-shell {
      background: var(--inbox-light);
      color: var(--ink);
      border: 1px solid #DDD6CE;
      border-radius: 10px;
      padding: 16px;
      box-shadow: 0 3px 12px var(--oak-bark);
      overflow-x: auto;
    }

    body[data-viewport="mobile"] .email-shell {
      padding: 12px 9px;
    }

    body[data-canvas="paper"] .email-shell {
      background: var(--bg-paper);
      border-color: #CFC5BC;
    }

    body[data-canvas="dark"] .email-shell {
      background: var(--inbox-dark);
      color: var(--inbox-dark-text);
      border-color: var(--inbox-dark-border);
    }

    .email-meta {
      font-size: 12px;
      line-height: 1.5;
      color: var(--ink-muted);
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 1px solid #E8E1DA;
      word-break: break-word;
    }

    .email-meta span {
      font-weight: 600;
    }

    .email-meta strong {
      color: var(--ink);
    }

    body[data-canvas="dark"] .email-meta {
      color: var(--inbox-dark-muted);
      border-bottom-color: var(--inbox-dark-border);
    }

    body[data-canvas="dark"] .email-meta strong {
      color: var(--inbox-dark-text);
    }

    .email-body {
      margin: 0 0 12px;
      font-size: 13px;
      line-height: 1.5;
      color: var(--ink-2);
    }

    body[data-canvas="dark"] .email-body {
      color: var(--inbox-dark-text);
    }

    .sig-divider {
      height: 1px;
      width: 48px;
      background: var(--chalk-soft);
      margin-bottom: 12px;
    }

    body[data-canvas="dark"] .sig-divider {
      background: var(--inbox-dark-border);
    }

    .sig-host {
      max-width: 100%;
    }

    /* Native Dark Mode preview adaptation for Work's transparent card (CSS-only, never mutates DOM) */
    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] table {
      color: #ECE8F0 !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] span[style*="color:#4E4754"] {
      color: #CFC8D6 !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] span[style*="color:#5B5461"] {
      color: #B8B0C2 !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] a[style*="color:#155E3B"],
    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] span[style*="color:#155E3B"] {
      color: #8EE6B8 !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] a[style*="color:#0E5D6D"],
    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] span[style*="color:#0E5D6D"] {
      color: #82ECFA !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] a[style*="color:#26222B"],
    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] span[style*="color:#26222B"] {
      color: #ECE8F0 !important;
    }

    body[data-canvas="dark"]:not([data-invert="true"]) [data-signature-host="work"] [style*="dashed #776C66"] {
      border-color: #9A8F89 !important;
    }

    /* Aggressive Gmail Mobile dark auto-invert simulation (static toggle, never animated) */
    body[data-canvas="dark"][data-invert="true"] .sig-host {
      filter: invert(0.88) hue-rotate(180deg);
    }

    .dark-note {
      display: none;
      margin: 0;
      font-size: 12px;
      color: var(--ink-2);
      text-align: center;
    }

    body[data-canvas="dark"] .dark-note {
      display: block;
    }

    .action-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 18px;
      border-radius: 10px;
      font-family: var(--font-sans);
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      border: 1.5px solid transparent;
      transition: transform 120ms ease, opacity 120ms ease;
      flex: 1 1 220px;
    }

    .btn:active {
      transform: scale(0.985);
    }

    .btn:hover {
      opacity: 0.92;
    }

    .card-overworld .btn-primary {
      background: var(--amber-ink);
      color: var(--surface);
      border-color: var(--amber-ink);
    }

    .card-work .btn-primary {
      background: var(--emerald-ink);
      color: var(--surface);
      border-color: var(--emerald-ink);
    }

    .btn-secondary {
      background: var(--soul-soft);
      color: var(--soul-ink);
      border-color: var(--soul-ink);
    }

    .source-panel {
      border: 1px dashed var(--chalk-soft);
      border-radius: 10px;
      background: var(--bg-paper);
      overflow: hidden;
    }

    .source-panel summary {
      min-height: 44px;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      cursor: pointer;
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 700;
      color: var(--ink-2);
      list-style: none;
    }

    .source-panel summary::before {
      content: "+";
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      margin-right: 8px;
      border-radius: 5px;
      background: var(--surface);
      border: 1px solid var(--chalk-soft);
      color: var(--ink);
      flex: none;
    }

    .source-panel[open] summary::before {
      content: "−";
    }

    .source-panel summary::-webkit-details-marker {
      display: none;
    }

    .source-inner {
      padding: 0 12px 12px;
    }

    .source-inner textarea {
      width: 100%;
      min-height: 150px;
      resize: vertical;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--chalk-soft);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--font-mono);
      font-size: 11.5px;
      line-height: 1.45;
      word-break: break-all;
    }

    .guide-card {
      background: var(--surface);
      border: 1.5px dashed var(--chalk);
      border-radius: 14px;
      padding: 20px 22px;
      box-shadow: 0 6px 20px var(--oak-bark);
    }

    .guide-card h2 {
      margin: 0 0 14px;
      font-size: 19px;
      color: var(--ink);
    }

    .guide-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
    }

    .guide-box {
      background: var(--bg-paper);
      border: 1px solid var(--chalk-soft);
      border-radius: 10px;
      padding: 14px 16px;
    }

    .guide-box h3 {
      margin: 0 0 8px;
      font-size: 15px;
      color: var(--ink);
    }

    .guide-box ol {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      color: var(--ink-2);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .guide-box strong {
      color: var(--ink);
    }

    .guide-box code {
      font-family: var(--font-mono);
      font-size: 11.5px;
      background: var(--surface);
      border: 1px solid var(--chalk-soft);
      border-radius: 4px;
      padding: 1px 4px;
      color: var(--ink);
    }

    .footer {
      text-align: center;
      font-size: 12px;
      color: var(--ink-muted);
      line-height: 1.6;
      padding-top: 4px;
    }

    .toast {
      position: fixed;
      right: 18px;
      bottom: 18px;
      max-width: min(360px, calc(100vw - 36px));
      padding: 12px 16px;
      border-radius: 10px;
      background: var(--ink);
      color: var(--surface);
      border: 1.5px solid var(--amber);
      font-size: 13px;
      font-weight: 600;
      opacity: 0;
      transform: translateY(10px);
      pointer-events: none;
      transition: opacity 160ms ease, transform 160ms ease;
      z-index: 20;
    }

    .toast.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    @media (max-width: 600px) {
      body {
        padding: 16px 10px 44px;
      }

      .hero,
      .sig-card,
      .guide-card {
        padding: 16px 14px;
      }

      .preview-stage {
        padding: 10px 8px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .seg-btn,
      .btn,
      .toast {
        transition: none;
      }

      .toast.is-visible {
        transform: none;
      }
    }
  </style>
</head>
<body data-canvas="light" data-viewport="desktop" data-invert="false">
  <main class="wrap">
    <header class="hero">
      <div class="hero-top">
        <p class="eyebrow">Pastel Chalk v2 · Pale Garden Sunset × Pure HTML</p>
        <div class="chip-row">
          <span class="badge badge-emerald">0 External Images</span>
          <span class="badge badge-cyan">Offline Ready (file://)</span>
          <span class="badge badge-amber">OxMail Safe</span>
        </div>
      </div>
      <h1>contact@ths04.id.vn — Email Signature Workbench</h1>
      <p class="subtitle">
        Live preview and 1-click copy tool for the dual <strong>Overworld</strong> and <strong>Work</strong> pure-HTML email signatures. Toggle inbox backgrounds, check the <code>360px</code> mobile Hotbar fit, and copy exact unmutated markup for Gmail or OxMail.
      </p>

      <div class="controls" aria-label="Global preview controls">
        <div class="control-group" role="group" aria-label="Canvas mode">
          <span class="control-label">Canvas</span>
          <div class="seg-track">
            <button type="button" class="seg-btn" data-canvas-option="light" aria-pressed="true">
              <span class="swatch swatch-light" aria-hidden="true"></span>Light Inbox
            </button>
            <button type="button" class="seg-btn" data-canvas-option="dark" aria-pressed="false">
              <span class="swatch swatch-dark" aria-hidden="true"></span>Dark Inbox
            </button>
            <button type="button" class="seg-btn" data-canvas-option="paper" aria-pressed="false">
              <span class="swatch swatch-paper" aria-hidden="true"></span>Warm Paper
            </button>
          </div>
        </div>

        <div class="control-group" role="group" aria-label="Viewport width">
          <span class="control-label">Viewport</span>
          <div class="seg-track">
            <button type="button" class="seg-btn" data-viewport-option="desktop" aria-pressed="true">
              Desktop · 560px
            </button>
            <button type="button" class="seg-btn" data-viewport-option="mobile" aria-pressed="false">
              Mobile · 360px
            </button>
          </div>
        </div>

        <label class="invert-toggle">
          <input type="checkbox" data-toggle-invert>
          <span>Simulate Gmail Dark Auto-Invert</span>
        </label>
      </div>
    </header>
${overworldCard}
${workCard}

    <section class="guide-card" aria-labelledby="setup-guide-title">
      <h2 id="setup-guide-title">Setup Guide — Gmail &amp; OxMail</h2>
      <div class="guide-grid">
        <article class="guide-box">
          <h3>Gmail (Web + Send mail as)</h3>
          <ol>
            <li>Click <strong>Copy for Gmail (Rich HTML)</strong> on the Overworld or Work card above.</li>
            <li>In Gmail Web, open <strong>Settings</strong> → <strong>See all settings</strong> → <strong>General</strong> → <strong>Signature</strong>.</li>
            <li>Click <strong>Create new</strong>, name it <code>Overworld</code> or <code>Work</code>, and paste with <code>Ctrl+V</code> (<code>Cmd+V</code> on macOS).</li>
            <li>Under <strong>Signature defaults</strong>, assign the signature to your <strong>Send mail as</strong> address (<code>contact@ths04.id.vn</code>).</li>
            <li>Click <strong>Save Changes</strong> at the bottom of the page. Always configure from a desktop browser to preserve inline table styling.</li>
          </ol>
        </article>

        <article class="guide-box">
          <h3>OxMail (OX App Suite)</h3>
          <ol>
            <li>Click <strong>Copy Raw HTML (OxMail)</strong> on your chosen signature card above.</li>
            <li>Open OxMail (OX App Suite) → <strong>Settings</strong> → <strong>Mail</strong> → <strong>Signatures</strong> → <strong>Add new signature</strong>.</li>
            <li>Switch the editor to HTML source view (<code>&lt;&gt;</code>) and paste the raw minified HTML — or use <strong>Copy for Gmail (Rich HTML)</strong> directly in the visual editor.</li>
            <li>Set your default signature for <code>contact@ths04.id.vn</code> and switch between Overworld and Work from the compose toolbar when needed.</li>
            <li>Save and send a quick test email to both Gmail Web and Mobile Dark Mode to confirm rendering.</li>
          </ol>
        </article>
      </div>
    </section>

    <footer class="footer">
      <div>Generated offline by <code class="mono">email-signature/build.mjs</code> · Zero external assets · Zero tracking pixels.</div>
      <div>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</div>
    </footer>
  </main>

  <div class="toast" role="status" aria-live="polite" data-toast></div>

  <script id="signature-payloads" type="application/json">${payloadsJson}</script>
  <script id="signature-plain-text" type="application/json">${plainJson}</script>
  <script>
    (function () {
      var payloadsEl = document.getElementById('signature-payloads');
      var plainEl = document.getElementById('signature-plain-text');
      var PAYLOADS = JSON.parse(payloadsEl.textContent);
      var PLAIN = JSON.parse(plainEl.textContent);
      var toastEl = document.querySelector('[data-toast]');
      var toastTimer = null;

      function showToast(message) {
        if (!toastEl) return;
        toastEl.textContent = message;
        toastEl.classList.add('is-visible');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          toastEl.classList.remove('is-visible');
        }, 2600);
      }

      function setButtonFeedback(btn, label) {
        var original = btn.getAttribute('data-original-label');
        if (!original) {
          original = btn.textContent.trim();
          btn.setAttribute('data-original-label', original);
        }
        btn.textContent = label;
        if (btn._resetTimer) clearTimeout(btn._resetTimer);
        btn._resetTimer = setTimeout(function () {
          btn.textContent = original;
          btn._resetTimer = null;
        }, 1800);
      }

      function updateOverflowChecks() {
        var isMobile = document.body.getAttribute('data-viewport') === 'mobile';
        var readouts = document.querySelectorAll('[data-viewport-readout]');
        for (var i = 0; i < readouts.length; i++) {
          readouts[i].textContent = isMobile ? 'Viewport: 360px (Mobile)' : 'Viewport: 560px (Desktop)';
        }

        var checks = document.querySelectorAll('[data-overflow-check]');
        for (var j = 0; j < checks.length; j++) {
          var badge = checks[j];
          var id = badge.getAttribute('data-overflow-check');
          var host = document.querySelector('[data-signature-host="' + id + '"]');
          if (!host) continue;
          var diff = host.scrollWidth - host.clientWidth;
          if (diff > 1) {
            badge.textContent = 'Overflow: +' + diff + 'px';
            badge.classList.add('is-overflow');
          } else {
            badge.textContent = 'Fits cleanly · 0px overflow';
            badge.classList.remove('is-overflow');
          }
        }
      }

      function fallbackCopyRichHtml(html, plain) {
        var selection = window.getSelection();
        if (!selection) return false;

        var container = document.createElement('div');
        container.style.cssText = 'all:initial;display:block;position:fixed;left:-9999px;top:0;background:transparent;pointer-events:none;';
        container.textContent = plain;
        document.body.appendChild(container);

        var sawEvent = false;
        var handled = false;
        function onCopy(e) {
          sawEvent = true;
          if (e.clipboardData) {
            e.preventDefault();
            e.clipboardData.setData('text/html', html);
            e.clipboardData.setData('text/plain', plain);
            handled = true;
          }
        }

        document.addEventListener('copy', onCopy);
        var ok = false;
        var range = document.createRange();
        try {
          range.selectNodeContents(container);
          selection.removeAllRanges();
          selection.addRange(range);
          ok = document.execCommand('copy');
          if (sawEvent && !handled) {
            document.removeEventListener('copy', onCopy);
            container.innerHTML = html;
            range.selectNodeContents(container);
            selection.removeAllRanges();
            selection.addRange(range);
            ok = document.execCommand('copy');
          }
        } finally {
          document.removeEventListener('copy', onCopy);
          selection.removeAllRanges();
          document.body.removeChild(container);
        }
        return ok;
      }

      function fallbackCopyRawText(text) {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        area.style.top = '0';
        area.style.opacity = '0';
        document.body.appendChild(area);

        var ok = false;
        try {
          area.focus({ preventScroll: true });
          area.select();
          area.setSelectionRange(0, text.length);
          ok = document.execCommand('copy');
        } finally {
          document.body.removeChild(area);
        }
        return ok;
      }

      function openManualSource(id) {
        var details = document.querySelector('[data-source-details="' + id + '"]');
        var textarea = document.querySelector('[data-raw-source="' + id + '"]');
        if (details) details.open = true;
        if (textarea) {
          textarea.focus();
          textarea.select();
        }
      }

      async function copyRichHtml(id, btn) {
        var html = PAYLOADS[id];
        var plain = PLAIN[id];
        var copied = false;

        if (
          navigator.clipboard &&
          typeof navigator.clipboard.write === 'function' &&
          typeof ClipboardItem === 'function'
        ) {
          try {
            var item = new ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([plain], { type: 'text/plain' }),
            });
            await navigator.clipboard.write([item]);
            copied = true;
          } catch (_err) {
            copied = false;
          }
        }

        if (!copied) {
          try {
            copied = fallbackCopyRichHtml(html, plain);
          } catch (_err) {
            copied = false;
          }
        }

        if (copied) {
          setButtonFeedback(btn, 'Copied for Gmail!');
          showToast('Copied ' + id + ' signature as Rich HTML for Gmail.');
        } else {
          openManualSource(id);
          showToast('Clipboard blocked — raw source expanded for manual copy.');
        }
      }

      async function copyRawHtml(id, btn) {
        var html = PAYLOADS[id];
        var copied = false;

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(html);
            copied = true;
          } catch (_err) {
            copied = false;
          }
        }

        if (!copied) {
          try {
            copied = fallbackCopyRawText(html);
          } catch (_err) {
            copied = false;
          }
        }

        if (copied) {
          setButtonFeedback(btn, 'Copied Raw HTML!');
          showToast('Copied ' + id + ' raw minified HTML for OxMail.');
        } else {
          openManualSource(id);
          showToast('Clipboard blocked — raw source expanded for manual copy.');
        }
      }

      var canvasBtns = document.querySelectorAll('[data-canvas-option]');
      for (var c = 0; c < canvasBtns.length; c++) {
        canvasBtns[c].addEventListener('click', function () {
          var mode = this.getAttribute('data-canvas-option');
          document.body.setAttribute('data-canvas', mode);
          for (var k = 0; k < canvasBtns.length; k++) {
            canvasBtns[k].setAttribute('aria-pressed', canvasBtns[k] === this ? 'true' : 'false');
          }
        });
      }

      var viewportBtns = document.querySelectorAll('[data-viewport-option]');
      for (var v = 0; v < viewportBtns.length; v++) {
        viewportBtns[v].addEventListener('click', function () {
          var vp = this.getAttribute('data-viewport-option');
          document.body.setAttribute('data-viewport', vp);
          for (var k = 0; k < viewportBtns.length; k++) {
            viewportBtns[k].setAttribute('aria-pressed', viewportBtns[k] === this ? 'true' : 'false');
          }
          requestAnimationFrame(updateOverflowChecks);
        });
      }

      var invertToggle = document.querySelector('[data-toggle-invert]');
      if (invertToggle) {
        invertToggle.addEventListener('change', function () {
          document.body.setAttribute('data-invert', this.checked ? 'true' : 'false');
          if (this.checked && document.body.getAttribute('data-canvas') !== 'dark') {
            showToast('Auto-invert activates when Dark Inbox is selected.');
          }
        });
      }

      var gmailBtns = document.querySelectorAll('[data-copy-gmail]');
      for (var g = 0; g < gmailBtns.length; g++) {
        gmailBtns[g].addEventListener('click', function () {
          copyRichHtml(this.getAttribute('data-copy-gmail'), this);
        });
      }

      var rawBtns = document.querySelectorAll('[data-copy-raw]');
      for (var r = 0; r < rawBtns.length; r++) {
        rawBtns[r].addEventListener('click', function () {
          copyRawHtml(this.getAttribute('data-copy-raw'), this);
        });
      }

      window.addEventListener('resize', updateOverflowChecks);
      updateOverflowChecks();
    })();
  </script>
</body>
</html>
`;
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

function normalizeCliPath(targetPath, platform) {
  let resolved;
  try {
    resolved = fs.realpathSync(targetPath);
  } catch {
    resolved = path.resolve(targetPath);
  }
  return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isCliEntryPath(moduleUrl, argv1, platform = process.platform) {
  if (typeof argv1 !== 'string' || argv1.length === 0) return false;
  return (
    normalizeCliPath(fileURLToPath(moduleUrl), platform) ===
    normalizeCliPath(argv1, platform)
  );
}

const isCliEntry = isCliEntryPath(import.meta.url, process.argv[1]);

if (isCliEntry) {
  const { overworld, work, workbench } = buildAll({ write: true });
  console.log(`Generated email-signature/overworld.html (${overworld.length} chars)`);
  console.log(`Generated email-signature/work.html (${work.length} chars)`);
  if (workbench.length > 0) {
    console.log(`Generated email-signature/workbench.html (${workbench.length} chars)`);
  }
}
