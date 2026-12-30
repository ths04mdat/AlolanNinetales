import type { SiteConfig } from '../../shared/schema';

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

interface OgPalette {
  bg: string;
  card: string;
  tile: string;
  line: string;
  border: string;
  shadow: string;
  accent: string;
  onAccent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  badgeText: string;
  footerLabel: string;
}

const OVERWORLD_PALETTE: OgPalette = {
  bg: '#F4F0EC',
  card: '#FCF9F5',
  tile: '#EDE7E1',
  line: '#C6BEB7',
  border: '#776C66',
  shadow: '#D9D0C8',
  accent: '#7E4107',
  onAccent: '#FFFDF9',
  textPrimary: '#26222B',
  textSecondary: '#4E4754',
  textMuted: '#5B5461',
  badgeText: 'ths04.id.vn',
  footerLabel: 'Pale Garden Sunset · Pastel Chalk Hub',
};

const WORK_PALETTE: OgPalette = {
  bg: '#F7F4F0',
  card: '#FDFBF8',
  tile: '#EFEAE4',
  line: '#CCC5BE',
  border: '#756C66',
  shadow: '#DDD6CE',
  accent: '#155E3B',
  onAccent: '#FFFDF9',
  textPrimary: '#26222B',
  textSecondary: '#4E4754',
  textMuted: '#5B5461',
  badgeText: 'ths04.id.vn/work',
  footerLabel: 'Crafting Bench · Selected Work',
};

function drawChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function truncateWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text.trimEnd();
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return `${trimmed}…`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  if (maxLines <= 1) {
    return [truncateWithEllipsis(ctx, clean, maxWidth)];
  }

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = words.slice(i).join(' ');
        break;
      }
      current = words[i];
    }
  }

  lines.push(truncateWithEllipsis(ctx, current, maxWidth));
  return lines.slice(0, maxLines);
}

function formatHandle(raw: string): string {
  const clean = raw.trim().replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}

function countEnabledItems(config: SiteConfig, surface: 'overworld' | 'work'): number {
  let total = 0;
  for (const section of config.sections) {
    if (!section.enabled) continue;
    if (surface === 'work' && section.audience === 'personal') continue;
    if (surface === 'overworld' && section.audience === 'work') continue;
    for (const item of section.items) {
      if (!item.enabled) continue;
      if (surface === 'work' && item.audience === 'personal') continue;
      if (surface === 'overworld' && item.audience === 'work') continue;
      total += 1;
    }
  }
  return total;
}

export async function renderOgCardPngBase64(
  config: SiteConfig,
  surface: 'overworld' | 'work',
  canvasFactory?: () => HTMLCanvasElement,
): Promise<string | undefined> {
  if (!canvasFactory && typeof document === 'undefined') {
    return undefined;
  }

  const canvas = canvasFactory ? canvasFactory() : document.createElement('canvas');
  canvas.width = OG_WIDTH;
  canvas.height = OG_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return undefined;
  }

  const isWork = surface === 'work';
  const palette = isWork ? WORK_PALETTE : OVERWORLD_PALETTE;
  const displayName = (isWork ? config.workOverrides.displayName : undefined)?.trim() || config.profile.displayName;
  const handle = formatHandle((isWork ? config.workOverrides.handle : undefined) || config.profile.handle);
  const roleLine = isWork ? config.workOverrides.roleLine?.trim() : undefined;
  const bio = (isWork ? config.workOverrides.bio : undefined)?.trim() || config.profile.bio;
  const activeCount = countEnabledItems(config, surface);

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, OG_WIDTH, OG_HEIGHT);

  ctx.fillStyle = palette.line;
  ctx.globalAlpha = 0.28;
  for (let gx = 48; gx < OG_WIDTH; gx += 48) {
    for (let gy = 48; gy < OG_HEIGHT; gy += 48) {
      ctx.fillRect(gx, gy, 3, 3);
    }
  }
  ctx.globalAlpha = 1;

  const cardX = 68;
  const cardY = 64;
  const cardW = OG_WIDTH - 136;
  const cardH = OG_HEIGHT - 128;

  ctx.fillStyle = palette.shadow;
  drawChamferedRect(ctx, cardX + 10, cardY + 10, cardW, cardH, 14);
  ctx.fill();

  ctx.fillStyle = palette.card;
  drawChamferedRect(ctx, cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.fillRect(cardX + 48, cardY + 46, 12, 12);
  ctx.fillStyle = palette.tile;
  ctx.fillRect(cardX + 68, cardY + 46, 12, 12);

  ctx.font = '700 24px "JetBrains Mono", monospace';
  const badgeWidth = Math.max(200, Math.ceil(ctx.measureText(palette.badgeText).width) + 48);
  const badgeX = cardX + 98;
  const badgeY = cardY + 28;
  ctx.fillStyle = palette.shadow;
  ctx.fillRect(badgeX + 4, badgeY + 4, badgeWidth, 48);
  ctx.fillStyle = palette.accent;
  drawChamferedRect(ctx, badgeX, badgeY, badgeWidth, 48, 6);
  ctx.fill();
  ctx.fillStyle = palette.onAccent;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(palette.badgeText, badgeX + 24, badgeY + 25);

  const innerX = cardX + 56;
  const innerMaxW = cardW - 112;
  let cursorY = cardY + 150;

  ctx.fillStyle = palette.textPrimary;
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 72px "Patrick Hand", "Be Vietnam Pro", sans-serif';
  const nameLine = wrapTextLines(ctx, displayName, innerMaxW, 1)[0] ?? displayName;
  ctx.fillText(nameLine, innerX, cursorY);

  cursorY += 46;
  ctx.fillStyle = palette.accent;
  ctx.font = '600 26px "JetBrains Mono", monospace';
  if (handle) {
    ctx.fillText(handle, innerX, cursorY);
  }

  if (roleLine) {
    cursorY += 42;
    ctx.fillStyle = palette.textPrimary;
    ctx.font = '600 28px "Be Vietnam Pro", sans-serif';
    const roleText = wrapTextLines(ctx, roleLine, innerMaxW, 1)[0] ?? roleLine;
    ctx.fillText(roleText, innerX, cursorY);
  }

  cursorY += 54;
  ctx.fillStyle = palette.textSecondary;
  ctx.font = '400 28px "Be Vietnam Pro", sans-serif';
  const bioLines = wrapTextLines(ctx, bio, innerMaxW, roleLine ? 3 : 4);
  for (const line of bioLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 40;
  }

  const footerLineY = cardY + cardH - 72;
  ctx.fillStyle = palette.line;
  ctx.fillRect(innerX, footerLineY, innerMaxW, 2);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.footerLabel, innerX, footerLineY + 36);

  const countLabel = `${activeCount} curated ${activeCount === 1 ? 'block' : 'blocks'}`;
  ctx.textAlign = 'right';
  ctx.fillText(countLabel, innerX + innerMaxW, footerLineY + 36);
  ctx.textAlign = 'left';

  try {
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl.startsWith('data:image/png;base64,') ? dataUrl : undefined;
  } catch {
    return undefined;
  }
}
