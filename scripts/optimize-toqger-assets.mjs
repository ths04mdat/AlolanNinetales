import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
// Pass TOQGER_RAW_DIR=/path/to/raw-artworks when regenerating from master plates.
const DEFAULT_RAW_DIR =
  process.env.TOQGER_RAW_DIR || path.join(ROOT_DIR, 'scripts', 'raw-toqger-assets');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const TOQGER_DIR = path.join(PUBLIC_DIR, 'assets', 'toqger');
const RESSHA_DIR = path.join(TOQGER_DIR, 'ressha');

fs.mkdirSync(TOQGER_DIR, { recursive: true });
fs.mkdirSync(RESSHA_DIR, { recursive: true });

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function circularHueDistance(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Selectively recolors pixels within a target hue/saturation/lightness band while keeping
 * warm caramel-brown outlines (#5C4938), buttercream backgrounds (#FFF8E2), and wood tracks intact.
 */
async function selectiveHueRecolor(
  inputPathOrSharp,
  {
    sourceHue,
    hueSpread = 45,
    targetHue,
    satScale = 1,
    lightOffset = 0,
    minSat = 0.16,
    minLight = 0.28,
    maxLight = 0.96,
    flop = false,
  },
) {
  let pipeline =
    typeof inputPathOrSharp === 'string' ? sharp(inputPathOrSharp) : inputPathOrSharp;
  if (flop) pipeline = pipeline.flop();
  const { data, info } = await pipeline
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const buf = Buffer.from(data);
  const { width, height, channels } = info;
  const total = width * height;

  for (let p = 0; p < total; p++) {
    const o = p * channels;
    if (buf[o + 3] === 0) continue;
    const [h, s, l] = rgbToHsl(buf[o], buf[o + 1], buf[o + 2]);
    if (s < minSat || l < minLight || l > maxLight) continue;

    const dist = circularHueDistance(h, sourceHue);
    if (dist > hueSpread) continue;

    const weight = Math.pow(1 - dist / hueSpread, 0.7);
    const deltaHue = ((targetHue - sourceHue + 540) % 360) - 180;
    const nextH = (h + deltaHue * weight + 360) % 360;
    const nextS = Math.min(1, Math.max(0, s * (1 + (satScale - 1) * weight)));
    const nextL = Math.min(0.98, Math.max(0.12, l + lightOffset * weight));

    const [nr, ng, nb] = hslToRgb(nextH, nextS, nextL);
    buf[o] = nr;
    buf[o + 1] = ng;
    buf[o + 2] = nb;
  }

  return sharp(buf, { raw: { width, height, channels } });
}

/**
 * Flood-fills border-connected flat white/near-white background pixels to transparent RGBA
 * while preserving interior cream/white shapes enclosed by outlines.
 */
async function keyOutBorderBackground(inputPathOrSharp, { tolerance = 24, softBand = 24 } = {}) {
  const base =
    typeof inputPathOrSharp === 'string' ? sharp(inputPathOrSharp) : inputPathOrSharp;
  const { data, info } = await base
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const buf = Buffer.from(data);

  const corners = [
    0,
    (width - 1) * channels,
    (height - 1) * width * channels,
    ((height - 1) * width + (width - 1)) * channels,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of corners) {
    bgR += buf[idx];
    bgG += buf[idx + 1];
    bgB += buf[idx + 2];
  }
  bgR = Math.round(bgR / corners.length);
  bgG = Math.round(bgG / corners.length);
  bgB = Math.round(bgB / corners.length);

  const colorDist = (pixelIdx) => {
    const o = pixelIdx * channels;
    const dr = buf[o] - bgR;
    const dg = buf[o + 1] - bgG;
    const db = buf[o + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;
  const maxFloodDist = tolerance + softBand;

  const enqueueIfBg = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (colorDist(p) <= maxFloodDist) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    enqueueIfBg(x + 1, y);
    enqueueIfBg(x - 1, y);
    enqueueIfBg(x, y + 1);
    enqueueIfBg(x, y - 1);
  }

  for (let p = 0; p < totalPixels; p++) {
    if (!bgMask[p]) continue;
    const d = colorDist(p);
    const o = p * channels;
    if (d <= tolerance) {
      buf[o + 3] = 0;
    } else {
      const ratio = Math.min(1, Math.max(0, (d - tolerance) / softBand));
      buf[o + 3] = Math.round(buf[o + 3] * ratio * ratio);
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (bgMask[p]) continue;
      if (bgMask[p - 1] || bgMask[p + 1] || bgMask[p - width] || bgMask[p + width]) {
        const d = colorDist(p);
        if (d < tolerance + softBand * 1.35) {
          const o = p * channels;
          buf[o + 3] = Math.round(buf[o + 3] * 0.72);
        }
      }
    }
  }

  return sharp(buf, { raw: { width, height, channels } }).trim({ threshold: 12 });
}

function findRawByPrefix(prefixes) {
  const files = fs.readdirSync(DEFAULT_RAW_DIR);
  for (const prefix of prefixes) {
    const matches = files
      .filter(
        (f) =>
          f.toLowerCase().startsWith(prefix.toLowerCase()) &&
          /\.(png|jpe?g|webp)$/i.test(f),
      )
      .sort()
      .reverse();
    if (matches.length > 0) {
      return path.join(DEFAULT_RAW_DIR, matches[0]);
    }
  }
  throw new Error(`Missing raw asset matching [${prefixes.join(', ')}] in ${DEFAULT_RAW_DIR}`);
}

/**
 * Composites an extracted transparent train car onto a cohesive 512x512 buttercream
 * circular-halo badge matching the exact framing of the other Ressha badges.
 */
async function buildHaloBadgeFromCar(carBuffer, { haloHex, sparkleHex }, outPath) {
  const size = 512;
  const backdropBuf = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" fill="#FFF9E6"/>
      <circle cx="256" cy="256" r="176" fill="${haloHex}"/>
      <path d="M126 146 L130 158 L142 162 L130 166 L126 178 L122 166 L110 162 L122 158 Z" fill="${sparkleHex}"/>
      <path d="M388 132 L391 141 L400 144 L391 147 L388 156 L385 147 L376 144 L385 141 Z" fill="#FFFDF6"/>
      <circle cx="152" cy="126" r="5" fill="#FFFDF6"/>
      <circle cx="370" cy="182" r="4" fill="${sparkleHex}" opacity="0.85"/>
    </svg>`,
    ),
  )
    .resize(size, size)
    .png()
    .toBuffer();

  const carResized = await sharp(carBuffer)
    .resize(380, 280, { fit: 'inside', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const carMeta = await sharp(carResized).metadata();
  const w = carMeta.width ?? 360;
  const h = carMeta.height ?? 240;
  const left = Math.max(0, Math.min(size - w, Math.round((size - w) / 2)));
  const top = Math.max(0, Math.min(size - h, Math.round((size - h) / 2 + 8)));

  const composited = await sharp(backdropBuf)
    .composite([{ input: carResized, left, top }])
    .png()
    .toBuffer();

  await sharp(composited)
    .resize(256, 256)
    .webp({ quality: 88 })
    .toFile(outPath);
}

/**
 * Carves an isolated transparent Red Ressha locomotive from the square pastel badge
 * by flood-filling from image borders through both the outer buttercream canvas and
 * the soft circular blush halo, stopping cleanly at the caramel `#5C4938` outlines.
 */
async function extractRedResshaCrest(rawPath) {
  const { data, info } = await sharp(rawPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const buf = Buffer.from(data);

  // Sample outer cream canvas and inner blush halo tones
  const cream = [buf[0], buf[1], buf[2]];
  const blush = [247, 219, 214];

  const distTo = (p, target) => {
    const o = p * channels;
    const dr = buf[o] - target[0];
    const dg = buf[o + 1] - target[1];
    const db = buf[o + 2] - target[2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const bgDist = (p) => Math.min(distTo(p, cream), distTo(p, blush));
  const tolerance = 24;
  const softBand = 22;

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (bgDist(p) <= tolerance + softBand) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    enqueueIfBg(x + 1, y);
    enqueueIfBg(x - 1, y);
    enqueueIfBg(x, y + 1);
    enqueueIfBg(x, y - 1);
  }

  for (let p = 0; p < totalPixels; p++) {
    if (!bgMask[p]) continue;
    const d = bgDist(p);
    const o = p * channels;
    if (d <= tolerance) {
      buf[o + 3] = 0;
    } else {
      const ratio = Math.min(1, Math.max(0, (d - tolerance) / softBand));
      buf[o + 3] = Math.round(buf[o + 3] * ratio * ratio);
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (bgMask[p]) continue;
      if (bgMask[p - 1] || bgMask[p + 1] || bgMask[p - width] || bgMask[p + width]) {
        if (bgDist(p) < tolerance + softBand * 1.35) {
          const o = p * channels;
          buf[o + 3] = Math.round(buf[o + 3] * 0.72);
        }
      }
    }
  }

  return sharp(buf, { raw: { width, height, channels } }).trim({ threshold: 16 });
}

/**
 * Sculpts the Grand ToQGer Terminal Station backdrop for the profile header directly from
 * the bespoke terminal artwork: frames the ornate cream-gold station hall, domes, lamps,
 * and parked Red + Blue Ressha trains (excluding the lower rainbow tracks) with a dreamy
 * arched edge feather that dissolves seamlessly onto the cream card.
 */
async function buildGrandStationHeader(terminalRawPath, outPath) {
  const meta = await sharp(terminalRawPath).metadata();
  const rw = meta.width ?? 1376;
  const rh = meta.height ?? 768;

  // Frame the grand station hall, domes, clouds, and platforms (y: 5%..72%)
  const cropLeft = Math.round(rw * 0.14);
  const cropTop = Math.round(rh * 0.05);
  const cropWidth = Math.round(rw * 0.72);
  const cropHeight = Math.round(rh * 0.67);

  const { data, info } = await sharp(terminalRawPath)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(960, 460, { fit: 'cover', position: 'top' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const buf = Buffer.from(data);

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1); // 0 = top, 1 = bottom
    const topFade = smoothstep(0.0, 0.12, ny);
    const bottomFade = 1 - smoothstep(0.72, 1.0, ny);
    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1); // 0 = left, 1 = right
      const sideDist = Math.abs(nx - 0.5) * 2; // 0 center .. 1 edge
      const sideFade = 1 - smoothstep(0.68, 1.0, sideDist);
      // Soft elliptical crown dome envelope so corners melt completely into cream card
      const dx = (nx - 0.5) / 0.52;
      const dy = (ny - 0.46) / 0.54;
      const radialFade = 1 - smoothstep(0.76, 1.05, Math.sqrt(dx * dx + dy * dy));
      const alphaFactor = Math.max(0, Math.min(1, topFade * bottomFade * sideFade * radialFade));
      const o = (y * width + x) * channels;
      buf[o + 3] = Math.round(buf[o + 3] * alphaFactor);
    }
  }

  await sharp(buf, { raw: { width, height, channels } })
    .webp({ quality: 88, alphaQuality: 95 })
    .toFile(outPath);
}

async function buildFavicon(crestPngPath, size, outPath) {
  const radius = Math.round(size * 0.26);
  const stroke = Math.max(1.2, size * 0.036);
  const halfStroke = stroke / 2;
  const tileSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="${size}" y2="${size}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF8E2"/>
          <stop offset="55%" stop-color="#FFFDF6"/>
          <stop offset="100%" stop-color="#FAEDC8"/>
        </linearGradient>
      </defs>
      <rect x="${halfStroke}" y="${halfStroke}" width="${size - stroke}" height="${size - stroke}" rx="${radius}" fill="url(#bg)" stroke="#D9C596" stroke-width="${stroke}"/>
    </svg>`,
  );

  const innerSize = Math.round(size * 0.86);
  const offset = Math.round((size - innerSize) / 2);
  const resizedCrest = await sharp(crestPngPath)
    .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await sharp(tileSvg)
    .composite([{ input: resizedCrest, left: offset, top: offset }])
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function buildOgThumbnail(rawOgPath, outPath) {
  const width = 1200;
  const height = 630;
  const overlaySvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="ribbon" x1="88" y1="0" x2="468" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#E69288"/>
          <stop offset="17%" stop-color="#8ABAE3"/>
          <stop offset="34%" stop-color="#E7C466"/>
          <stop offset="51%" stop-color="#85C4A1"/>
          <stop offset="68%" stop-color="#E499B5"/>
          <stop offset="85%" stop-color="#E8A674"/>
          <stop offset="100%" stop-color="#B89CE3"/>
        </linearGradient>
      </defs>
      <rect x="88" y="146" width="224" height="40" rx="20" fill="#FFFDF6" stroke="#D9C596" stroke-width="2"/>
      <text x="200" y="172" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2" fill="#8C691C">LINE #36 · TOQGER</text>
      <text x="88" y="264" font-family="Segoe UI, Arial, sans-serif" font-size="72" font-weight="700" fill="#241C14">Minh Đạt</text>
      <text x="88" y="320" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="600" fill="#6B5D4D">@mdat.ths04</text>
      <rect x="88" y="352" width="380" height="8" rx="4" fill="url(#ribbon)"/>
      <text x="88" y="410" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="600" fill="#4A3D2F">Rainbow Line · Pastel Express</text>
      <text x="88" y="452" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="500" fill="#6B5D4D">Soziale Medien · Musik Express · Arbeitszimmer</text>
    </svg>`,
  );

  await sharp(rawOgPath)
    .resize(width, height, { fit: 'cover', position: 'center' })
    .composite([{ input: overlaySvg, left: 0, top: 0 }])
    .png({ compressionLevel: 9, palette: true, quality: 92 })
    .toFile(outPath);
}

async function main() {
  console.log(`Optimizing ToQGer assets from: ${DEFAULT_RAW_DIR}`);

  // 1. Left Desktop Flank (Red Steam + Golden Hyper Carriage on curved Rainbow Track)
  {
    const raw = findRawByPrefix(['flank_steam_express_v2']);
    const out = path.join(TOQGER_DIR, 'flank-steam-express.webp');
    const keyed = await keyOutBorderBackground(raw, { tolerance: 22, softBand: 24 });
    await keyed
      .resize(640, 820, { fit: 'inside', withoutEnlargement: true, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 86, alphaQuality: 95 })
      .toFile(out);
    console.log('  ✓ flank-steam-express.webp');
  }

  // 2. Right Desktop Flank (Mirrored second composition recolored into Blue/Mint Express on Rainbow Track)
  {
    const raw = findRawByPrefix(['flank_steam_express_179']);
    const out = path.join(TOQGER_DIR, 'flank-shinkansen-convoy.webp');
    const keyed = await keyOutBorderBackground(raw, { tolerance: 22, softBand: 24 });
    const keyedBuf = await keyed.png().toBuffer();
    const recolored = await selectiveHueRecolor(sharp(keyedBuf), {
      sourceHue: 6,
      hueSpread: 26,
      targetHue: 208,
      satScale: 0.92,
      lightOffset: 0.03,
      minSat: 0.25,
      minLight: 0.42,
      maxLight: 0.88,
      flop: true,
    });
    await recolored
      .resize(640, 820, { fit: 'inside', withoutEnlargement: true, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 86, alphaQuality: 95 })
      .toFile(out);
    console.log('  ✓ flank-shinkansen-convoy.webp');
  }

  // 3. Header Grand ToQGer Terminal Station Backdrop (replaces rainbow arch)
  {
    const raw = findRawByPrefix(['about_rainbow_terminal']);
    const out = path.join(TOQGER_DIR, 'header-rainbow-arch.webp');
    await buildGrandStationHeader(raw, out);
    console.log('  ✓ header-rainbow-arch.webp (Grand ToQGer Station)');
  }

  // 4. Footer Mini 3-Car Express Train
  const footerRaw = findRawByPrefix(['footer_mini_train']);
  {
    const out = path.join(TOQGER_DIR, 'footer-mini-train.webp');
    const keyed = await keyOutBorderBackground(footerRaw, { tolerance: 22, softBand: 24 });
    await keyed
      .resize(520, 140, { fit: 'inside', withoutEnlargement: true, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 86, alphaQuality: 95 })
      .toFile(out);
    console.log('  ✓ footer-mini-train.webp');
  }

  // 5. About Modal Grand Terminal Portrait
  {
    const raw = findRawByPrefix(['about_rainbow_terminal']);
    const out = path.join(TOQGER_DIR, 'about-rainbow-terminal.webp');
    await sharp(raw)
      .resize(840, 480, { fit: 'cover', position: 'center' })
      .webp({ quality: 86 })
      .toFile(out);
    console.log('  ✓ about-rainbow-terminal.webp');
  }

  // 6. Red Ressha Express Crest + Multi-size PNG Favicons
  {
    const redRaw = findRawByPrefix(['red_steam']);
    const crestOut = path.join(TOQGER_DIR, 'crest-express.png');
    const isolatedRed = await extractRedResshaCrest(redRaw);
    await isolatedRed
      .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(crestOut);
    await buildFavicon(crestOut, 32, path.join(PUBLIC_DIR, 'favicon-32x32.png'));
    await buildFavicon(crestOut, 64, path.join(PUBLIC_DIR, 'favicon-64x64.png'));
    await buildFavicon(crestOut, 180, path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
    console.log('  ✓ crest-express.png + 3 PNG favicons (Red Ressha)');
  }

  // 7. OG Social Card (1200x630 PNG)
  {
    const raw = findRawByPrefix(['og_thumbnail']);
    const out = path.join(TOQGER_DIR, 'og-thumbnail.png');
    await buildOgThumbnail(raw, out);
    console.log('  ✓ og-thumbnail.png');
  }

  // 8. Direct 5 AI-Generated Ressha Badges
  const directRessha = [
    ['red-steam', 'red_steam'],
    ['blue-shinkansen', 'blue_shinkansen'],
    ['hyper-gold', 'hyper_gold'],
    ['diesel-utility', 'diesel_utility'],
    ['fire-rescue', 'fire_rescue'],
  ];

  const rawPaths = {};
  for (const [id, prefix] of directRessha) {
    const raw = findRawByPrefix([prefix]);
    rawPaths[id] = raw;
    await sharp(raw)
      .resize(256, 256, { fit: 'cover', position: 'center' })
      .webp({ quality: 88 })
      .toFile(path.join(RESSHA_DIR, `${id}.webp`));
    console.log(`  ✓ ressha/${id}.webp`);
  }

  // 9. Derived Matched-Artist Ressha Badges (preserving caramel outlines & cream canvas)
  // 9a. Green Express (ToQ 4gou Mint Shinkansen from Blue Shinkansen, mirrored)
  {
    const recolored = await selectiveHueRecolor(rawPaths['blue-shinkansen'], {
      sourceHue: 207,
      hueSpread: 42,
      targetHue: 148,
      satScale: 0.72,
      lightOffset: 0.02,
      minSat: 0.14,
      minLight: 0.35,
      maxLight: 0.96,
      flop: true,
    });
    await recolored
      .resize(256, 256, { fit: 'cover', position: 'center' })
      .webp({ quality: 88 })
      .toFile(path.join(RESSHA_DIR, 'green-express.webp'));
    console.log('  ✓ ressha/green-express.webp');
  }

  // 9b. Shield & Police Ressha (Periwinkle Patrol Blue from Fire Rescue, mirrored)
  {
    const recolored = await selectiveHueRecolor(rawPaths['fire-rescue'], {
      sourceHue: 8,
      hueSpread: 34,
      targetHue: 218,
      satScale: 0.84,
      lightOffset: 0.02,
      minSat: 0.15,
      minLight: 0.35,
      maxLight: 0.96,
      flop: true,
    });
    await recolored
      .resize(256, 256, { fit: 'cover', position: 'center' })
      .webp({ quality: 88 })
      .toFile(path.join(RESSHA_DIR, 'shield-police.webp'));
    console.log('  ✓ ressha/shield-police.webp');
  }

  // 9c. Build Ressha (Apricot Orange Crane Train from Diesel Crane, mirrored)
  {
    const recolored = await selectiveHueRecolor(rawPaths['diesel-utility'], {
      sourceHue: 40,
      hueSpread: 28,
      targetHue: 24,
      satScale: 1.55,
      lightOffset: -0.02,
      minSat: 0.14,
      minLight: 0.38,
      maxLight: 0.88,
      flop: true,
    });
    await recolored
      .resize(256, 256, { fit: 'cover', position: 'center' })
      .webp({ quality: 88 })
      .toFile(path.join(RESSHA_DIR, 'build-orange.webp'));
    console.log('  ✓ ressha/build-orange.webp');
  }

  // 9d. Yellow Commuter & 9e. Pink Local (extracted from footer_mini_train's cute passenger & scenic cars!)
  {
    const footerMeta = await sharp(footerRaw).metadata();
    const fw = footerMeta.width ?? 1376;
    const fh = footerMeta.height ?? 768;

    // Extract middle butter-yellow commuter passenger coach + rail segment
    const yellowCrop = await sharp(footerRaw)
      .extract({
        left: Math.round(fw * 0.415),
        top: Math.round(fh * 0.42),
        width: Math.round(fw * 0.185),
        height: Math.round(fh * 0.25),
      })
      .png()
      .toBuffer();
    const yellowKeyed = await (
      await keyOutBorderBackground(sharp(yellowCrop), { tolerance: 22, softBand: 24 })
    )
      .png()
      .toBuffer();
    await buildHaloBadgeFromCar(
      yellowKeyed,
      { haloHex: '#FCECB9', sparkleHex: '#DFBE63' },
      path.join(RESSHA_DIR, 'yellow-commuter.webp'),
    );
    console.log('  ✓ ressha/yellow-commuter.webp');

    // Extract left scenic observation coach + recolor sky-blue to sakura pink
    const pinkCrop = await sharp(footerRaw)
      .extract({
        left: Math.round(fw * 0.22),
        top: Math.round(fh * 0.42),
        width: Math.round(fw * 0.195),
        height: Math.round(fh * 0.25),
      })
      .png()
      .toBuffer();
    const pinkKeyedBuf = await (
      await keyOutBorderBackground(sharp(pinkCrop), { tolerance: 22, softBand: 24 })
    )
      .png()
      .toBuffer();
    const pinkRecoloredBuf = await (
      await selectiveHueRecolor(sharp(pinkKeyedBuf), {
        sourceHue: 205,
        hueSpread: 45,
        targetHue: 338,
        satScale: 0.92,
        lightOffset: 0.05,
        minSat: 0.16,
        minLight: 0.35,
        maxLight: 0.92,
        flop: true,
      })
    )
      .png()
      .toBuffer();
    await buildHaloBadgeFromCar(
      pinkRecoloredBuf,
      { haloHex: '#FADCE7', sparkleHex: '#E499B5' },
      path.join(RESSHA_DIR, 'pink-local.webp'),
    );
    console.log('  ✓ ressha/pink-local.webp');
  }

  console.log('All 18 ToQGer visual assets + favicons built cleanly!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
