#!/usr/bin/env node
/**
 * Generates 100% original powdery-chalk x Minecraft raster assets from clean SVG art.
 * Outputs:
 *   - public/assets/chalk/motifs/<id>.webp  (12 transparent WebPs, <= 35 KB each)
 *   - public/assets/chalk/diorama-overworld.webp (transparent WebP, <= 35 KB)
 *   - public/assets/og/og-overworld.png (1200x630 seed OG image)
 *   - public/assets/og/og-work.png (1200x630 seed OG image)
 *   - public/favicon-32x32.png, public/favicon-64x64.png, public/apple-touch-icon.png
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PALETTE = {
  board: '#12151B',
  workBoard: '#101318',
  card: '#181C24',
  workCard: '#161A21',
  tile: '#242A37',
  tileDark: '#1C222D',
  shadow: '#080A0E',
  white: '#F3EFE6',
  dust: '#BCB7AE',
  faint: '#928E86',
  torch: '#F5C97B',
  diamond: '#8BE3E8',
  grass: '#A3DE94',
  emerald: '#82DBA8',
  redstone: '#F29A9A',
  portal: '#CFAEF7',
  woodTop: '#D9A773',
  woodLeft: '#9E734E',
  woodRight: '#7A563B',
  stoneTop: '#7D8697',
  stoneLeft: '#586070',
  stoneRight: '#3E4554',
  obsidian: '#342A4C',
  obsidianDeep: '#241D36',
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chalkDustDots(cx, cy, spreadX, spreadY, count, color, seed, minR = 1.2, maxR = 3.2) {
  const rng = mulberry32(seed);
  const items = [];
  for (let i = 0; i < count; i++) {
    const x = cx + (rng() - 0.5) * 2 * spreadX;
    const y = cy + (rng() - 0.5) * 2 * spreadY;
    const r = minR + rng() * (maxR - minR);
    const op = (0.18 + rng() * 0.45).toFixed(2);
    items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" opacity="${op}" />`);
  }
  return items.join('');
}

function sparkleStar(cx, cy, size, color, opacity = 0.9) {
  const s = size;
  const k = s * 0.28;
  return `<path d="M${cx} ${cy - s} L${cx + k} ${cy - k} L${cx + s} ${cy} L${cx + k} ${cy + k} L${cx} ${cy + s} L${cx - k} ${cy + k} L${cx - s} ${cy} L${cx - k} ${cy - k} Z" fill="${color}" opacity="${opacity}" stroke="${color}" stroke-width="1.2" stroke-linejoin="round" />`;
}

function pts(arr) {
  return arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function chalkPoly(points, fill, stroke, strokeWidth = 4.2, extra = '') {
  const p = pts(points);
  return `
    <polygon points="${p}" fill="${fill}" opacity="0.26" stroke="${stroke}" stroke-width="${strokeWidth + 4}" stroke-linejoin="round" />
    <polygon points="${p}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" ${extra} />
  `;
}

function chalkDefs(extra = '') {
  return `
    <defs>
      <filter id="chalk-grain" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="chalk-soft-glow" x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="8" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <radialGradient id="torch-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.torch}" stop-opacity="0.48" />
        <stop offset="55%" stop-color="${PALETTE.torch}" stop-opacity="0.16" />
        <stop offset="100%" stop-color="${PALETTE.torch}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="diamond-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.diamond}" stop-opacity="0.42" />
        <stop offset="100%" stop-color="${PALETTE.diamond}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="emerald-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.emerald}" stop-opacity="0.42" />
        <stop offset="100%" stop-color="${PALETTE.emerald}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="portal-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.portal}" stop-opacity="0.50" />
        <stop offset="60%" stop-color="${PALETTE.portal}" stop-opacity="0.18" />
        <stop offset="100%" stop-color="${PALETTE.portal}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="redstone-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.redstone}" stop-opacity="0.46" />
        <stop offset="100%" stop-color="${PALETTE.redstone}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="grass-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.grass}" stop-opacity="0.34" />
        <stop offset="100%" stop-color="${PALETTE.grass}" stop-opacity="0" />
      </radialGradient>
      ${extra}
    </defs>
  `;
}

function wrapMotifSvg(body, defsExtra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
    ${chalkDefs(defsExtra)}
    <g filter="url(#chalk-grain)" stroke-linecap="round" stroke-linejoin="round">
      ${body}
    </g>
  </svg>`;
}

const MOTIF_BUILDERS = {
  'torch-lantern': () => wrapMotifSvg(`
    <circle cx="128" cy="144" r="88" fill="url(#torch-halo)" />
    <!-- Top ring & chain -->
    <circle cx="128" cy="36" r="12" fill="none" stroke="${PALETTE.dust}" stroke-width="6" />
    <line x1="128" y1="48" x2="128" y2="66" stroke="${PALETTE.white}" stroke-width="6" />
    <!-- Lantern cap -->
    ${chalkPoly([[88, 72], [128, 56], [168, 72], [128, 86]], '#5E6677', PALETTE.white, 4)}
    ${chalkPoly([[74, 82], [128, 66], [182, 82], [182, 98], [74, 98]], '#464E5E', PALETTE.white, 4)}
    <!-- Glowing amber glass chamber -->
    <rect x="84" y="98" width="88" height="96" rx="6" fill="#42331E" fill-opacity="0.72" stroke="${PALETTE.white}" stroke-width="4.5" />
    <rect x="94" y="108" width="68" height="76" rx="4" fill="${PALETTE.torch}" fill-opacity="0.34" stroke="${PALETTE.torch}" stroke-width="3" stroke-dasharray="10 6" />
    <!-- Warm flame core -->
    <path d="M128 112 C145 128 150 154 128 176 C106 154 111 128 128 112 Z" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="3.2" filter="url(#chalk-soft-glow)" />
    <path d="M128 130 C138 140 138 156 128 168 C118 156 118 140 128 130 Z" fill="${PALETTE.white}" opacity="0.92" />
    <!-- Cage ribs -->
    <line x1="112" y1="98" x2="112" y2="194" stroke="${PALETTE.dust}" stroke-width="4.5" />
    <line x1="144" y1="98" x2="144" y2="194" stroke="${PALETTE.dust}" stroke-width="4.5" />
    <!-- Base pedestal -->
    ${chalkPoly([[74, 194], [182, 194], [174, 214], [82, 214]], '#464E5E', PALETTE.white, 4.5)}
    ${sparkleStar(62, 118, 9, PALETTE.torch, 0.85)}
    ${sparkleStar(198, 134, 7, PALETTE.white, 0.8)}
    ${chalkDustDots(128, 140, 82, 74, 22, PALETTE.torch, 101)}
  `),

  'crafting-bench': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="88" fill="url(#torch-halo)" opacity="0.65" />
    <!-- Isometric top face (3x3 crafting grid) -->
    ${chalkPoly([[128, 44], [212, 86], [128, 128], [44, 86]], PALETTE.woodTop, PALETTE.white, 4.5)}
    <!-- 3x3 grid lines on top -->
    <line x1="100" y1="58" x2="184" y2="100" stroke="${PALETTE.board}" stroke-width="3.2" opacity="0.72" />
    <line x1="72" y1="72" x2="156" y2="114" stroke="${PALETTE.board}" stroke-width="3.2" opacity="0.72" />
    <line x1="156" y1="58" x2="72" y2="100" stroke="${PALETTE.board}" stroke-width="3.2" opacity="0.72" />
    <line x1="184" y1="72" x2="100" y2="114" stroke="${PALETTE.board}" stroke-width="3.2" opacity="0.72" />
    <!-- Chalk pastel highlight on two grid cells -->
    <polygon points="128,60 154,73 128,86 102,73" fill="${PALETTE.torch}" opacity="0.45" />
    <!-- Left face -->
    ${chalkPoly([[44, 86], [128, 128], [128, 214], [44, 172]], PALETTE.woodLeft, PALETTE.white, 4.5)}
    <!-- Stylized hand-drawn saw/hammer silhouette -->
    <line x1="66" y1="120" x2="104" y2="178" stroke="${PALETTE.white}" stroke-width="5" opacity="0.88" />
    <path d="M58 134 L78 122 L84 134 L64 146 Z" fill="${PALETTE.dust}" stroke="${PALETTE.white}" stroke-width="2.5" />
    <!-- Right face -->
    ${chalkPoly([[128, 128], [212, 86], [212, 172], [128, 214]], PALETTE.woodRight, PALETTE.white, 4.5)}
    <!-- Panel frame & sketched wrench/square -->
    <polygon points="146,138 194,114 194,162 146,186" fill="none" stroke="${PALETTE.torch}" stroke-width="3" stroke-dasharray="9 6" />
    <line x1="160" y1="152" x2="180" y2="142" stroke="${PALETTE.white}" stroke-width="4" opacity="0.8" />
    <line x1="160" y1="168" x2="180" y2="158" stroke="${PALETTE.white}" stroke-width="4" opacity="0.8" />
    ${sparkleStar(202, 54, 7, PALETTE.torch, 0.8)}
    ${chalkDustDots(128, 130, 86, 76, 18, PALETTE.torch, 102)}
  `),

  'nether-portal': () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="96" fill="url(#portal-halo)" />
    <!-- Obsidian chalk outer arch -->
    ${chalkPoly([[54, 34], [202, 34], [202, 224], [54, 224]], PALETTE.obsidian, PALETTE.dust, 4.5)}
    <!-- Stepped bevel segments -->
    <line x1="54" y1="74" x2="88" y2="74" stroke="${PALETTE.obsidianDeep}" stroke-width="4" />
    <line x1="168" y1="74" x2="202" y2="74" stroke="${PALETTE.obsidianDeep}" stroke-width="4" />
    <line x1="54" y1="140" x2="88" y2="140" stroke="${PALETTE.obsidianDeep}" stroke-width="4" />
    <line x1="168" y1="140" x2="202" y2="140" stroke="${PALETTE.obsidianDeep}" stroke-width="4" />
    <!-- Inner swirling lavender chalk vortex -->
    <rect x="86" y="62" width="84" height="134" rx="4" fill="#2A1F47" stroke="${PALETTE.portal}" stroke-width="4" />
    <path d="M98 184 C96 146 156 150 156 116 C156 88 106 82 108 118 C110 144 146 138 140 168" fill="none" stroke="${PALETTE.portal}" stroke-width="6.5" opacity="0.88" />
    <path d="M114 176 C114 152 146 148 146 126 C146 108 122 108 124 128" fill="none" stroke="${PALETTE.white}" stroke-width="3.5" opacity="0.82" />
    <!-- Outer notch highlight -->
    <path d="M58 38 L198 38" stroke="${PALETTE.portal}" stroke-width="3" opacity="0.65" />
    ${sparkleStar(42, 84, 8, PALETTE.portal, 0.9)}
    ${sparkleStar(216, 152, 9, PALETTE.white, 0.82)}
    ${sparkleStar(128, 128, 6, PALETTE.white, 0.85)}
    ${chalkDustDots(128, 128, 88, 90, 26, PALETTE.portal, 103)}
  `),

  'diamond-ore': () => wrapMotifSvg(`
    <circle cx="128" cy="132" r="90" fill="url(#diamond-halo)" />
    <!-- Isometric chalk stone cube -->
    ${chalkPoly([[128, 42], [212, 84], [128, 126], [44, 84]], PALETTE.stoneTop, PALETTE.white, 4.2)}
    ${chalkPoly([[44, 84], [128, 126], [128, 214], [44, 172]], PALETTE.stoneLeft, PALETTE.white, 4.2)}
    ${chalkPoly([[128, 126], [212, 84], [212, 172], [128, 214]], PALETTE.stoneRight, PALETTE.white, 4.2)}
    <!-- Embedded faceted diamond veins -->
    ${chalkPoly([[108, 76], [126, 66], [142, 78], [124, 90]], PALETTE.diamond, PALETTE.white, 3)}
    ${chalkPoly([[152, 88], [166, 80], [178, 90], [164, 98]], PALETTE.diamond, PALETTE.white, 2.5)}
    ${chalkPoly([[62, 118], [84, 128], [80, 152], [58, 140]], PALETTE.diamond, PALETTE.white, 3)}
    ${chalkPoly([[94, 158], [114, 168], [110, 188], [90, 178]], PALETTE.diamond, PALETTE.white, 3)}
    ${chalkPoly([[146, 134], [168, 122], [174, 142], [152, 154]], PALETTE.diamond, PALETTE.white, 3)}
    ${chalkPoly([[174, 158], [194, 148], [196, 166], [176, 176]], PALETTE.diamond, PALETTE.white, 2.6)}
    ${sparkleStar(124, 76, 8, PALETTE.white, 0.92)}
    ${sparkleStar(72, 134, 7, PALETTE.white, 0.85)}
    ${sparkleStar(202, 56, 8, PALETTE.diamond, 0.85)}
    ${chalkDustDots(128, 130, 86, 82, 22, PALETTE.diamond, 104)}
  `),

  'emerald-gem': () => wrapMotifSvg(`
    <circle cx="128" cy="126" r="92" fill="url(#emerald-halo)" />
    <!-- Faceted tall octagon emerald -->
    ${chalkPoly([[96, 40], [160, 40], [192, 84], [192, 168], [160, 214], [96, 214], [64, 168], [64, 84]], '#388E68', PALETTE.white, 4.8)}
    <!-- Outer facet planes -->
    <polygon points="96,40 160,40 150,74 106,74" fill="${PALETTE.emerald}" opacity="0.92" />
    <polygon points="64,84 96,40 106,74 88,96" fill="#B2F0C8" opacity="0.88" />
    <polygon points="160,40 192,84 168,96 150,74" fill="#5CB88B" opacity="0.88" />
    <polygon points="64,168 96,214 106,178 88,156" fill="#2F7858" opacity="0.85" />
    <polygon points="160,214 192,168 168,156 150,178" fill="#266449" opacity="0.9" />
    <!-- Center table facet -->
    ${chalkPoly([[106, 74], [150, 74], [168, 98], [168, 156], [150, 178], [106, 178], [88, 156], [88, 98]], PALETTE.emerald, PALETTE.white, 3.2)}
    <!-- Chalk glint slash -->
    <line x1="100" y1="112" x2="132" y2="82" stroke="${PALETTE.white}" stroke-width="5.5" opacity="0.85" />
    <line x1="102" y1="132" x2="118" y2="116" stroke="${PALETTE.white}" stroke-width="3.5" opacity="0.72" />
    ${sparkleStar(50, 62, 9, PALETTE.emerald, 0.9)}
    ${sparkleStar(204, 186, 8, PALETTE.white, 0.85)}
    ${chalkDustDots(128, 126, 86, 88, 22, PALETTE.emerald, 105)}
  `),

  'jukebox-disc': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="92" fill="url(#diamond-halo)" opacity="0.85" />
    <!-- Tilted pastel chalk music disc peeking from behind -->
    <g transform="translate(154, 96) rotate(-14)">
      <ellipse cx="0" cy="0" rx="54" ry="50" fill="#2B3242" stroke="${PALETTE.white}" stroke-width="4.2" />
      <ellipse cx="0" cy="0" rx="40" ry="37" fill="none" stroke="${PALETTE.diamond}" stroke-width="2.4" stroke-dasharray="14 8" opacity="0.75" />
      <ellipse cx="0" cy="0" rx="28" ry="26" fill="none" stroke="${PALETTE.dust}" stroke-width="1.8" opacity="0.6" />
      <ellipse cx="0" cy="0" rx="18" ry="16" fill="${PALETTE.diamond}" stroke="${PALETTE.white}" stroke-width="2.6" />
      <ellipse cx="0" cy="0" rx="6" ry="5.5" fill="${PALETTE.board}" />
    </g>
    <!-- Foreground isometric jukebox block -->
    ${chalkPoly([[106, 84], [174, 118], [106, 152], [38, 118]], PALETTE.woodTop, PALETTE.white, 4)}
    <!-- Disc slot -->
    <line x1="76" y1="108" x2="136" y2="128" stroke="${PALETTE.board}" stroke-width="6.5" />
    ${chalkPoly([[38, 118], [106, 152], [106, 218], [38, 184]], PALETTE.woodLeft, PALETTE.white, 4)}
    ${chalkPoly([[106, 152], [174, 118], [174, 184], [106, 218]], PALETTE.woodRight, PALETTE.white, 4)}
    <!-- Warm grille diamond -->
    <polygon points="122,164 158,146 158,178 122,196" fill="${PALETTE.tileDark}" stroke="${PALETTE.torch}" stroke-width="2.8" />
    <!-- Floating chalk eighth note -->
    <path d="M198 158 L198 118 L224 110 L224 148" fill="none" stroke="${PALETTE.white}" stroke-width="5" />
    <ellipse cx="190" cy="160" rx="10" ry="7" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="2.5" />
    <ellipse cx="216" cy="150" rx="10" ry="7" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="2.5" />
    ${sparkleStar(54, 62, 8, PALETTE.diamond, 0.88)}
    ${chalkDustDots(134, 128, 86, 80, 20, PALETTE.diamond, 106)}
  `),

  'enchanted-book': () => wrapMotifSvg(`
    <circle cx="128" cy="130" r="92" fill="url(#portal-halo)" opacity="0.88" />
    <!-- Book thickness / page edge -->
    ${chalkPoly([[58, 166], [148, 212], [204, 174], [204, 134], [116, 88], [58, 126]], PALETTE.white, PALETTE.white, 4)}
    <!-- Cream page lines -->
    <line x1="68" y1="146" x2="146" y2="186" stroke="${PALETTE.dust}" stroke-width="2.6" />
    <line x1="68" y1="158" x2="146" y2="198" stroke="${PALETTE.dust}" stroke-width="2.4" />
    <!-- Top bound lavender cover -->
    ${chalkPoly([[52, 124], [118, 72], [208, 118], [142, 172]], '#7F5FA8', PALETTE.white, 4.5)}
    <!-- Inner enchanted dashed border -->
    <polygon points="74,122 118,88 186,122 142,156" fill="none" stroke="${PALETTE.portal}" stroke-width="3" stroke-dasharray="8 6" />
    <!-- Chalk emblem star on cover -->
    ${sparkleStar(130, 122, 15, PALETTE.torch, 0.94)}
    <!-- Golden clasp / ribbon bookmark -->
    ${chalkPoly([[166, 154], [182, 142], [182, 218], [174, 208], [166, 218]], PALETTE.torch, PALETTE.white, 3)}
    <rect x="82" y="156" width="18" height="24" rx="3" transform="rotate(26 91 168)" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="3" />
    ${sparkleStar(66, 62, 8, PALETTE.portal, 0.9)}
    ${sparkleStar(202, 74, 7, PALETTE.diamond, 0.85)}
    ${chalkDustDots(128, 126, 86, 78, 26, PALETTE.portal, 107)}
  `),

  'redstone-spark': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="90" fill="url(#redstone-halo)" />
    <!-- Energy crackle rings -->
    <circle cx="128" cy="134" r="76" fill="none" stroke="${PALETTE.redstone}" stroke-width="2.6" stroke-dasharray="14 10" opacity="0.62" />
    <!-- Base cluster of chalk redstone crystals -->
    ${chalkPoly([[128, 42], [154, 118], [128, 198], [102, 118]], PALETTE.redstone, PALETTE.white, 4.4)}
    ${chalkPoly([[70, 96], [104, 124], [108, 194], [62, 154]], '#DE7878', PALETTE.white, 4)}
    ${chalkPoly([[186, 92], [196, 152], [148, 196], [150, 124]], '#E58585', PALETTE.white, 4)}
    <!-- Crisp internal facet highlight -->
    <polygon points="128,58 144,118 128,158 118,118" fill="${PALETTE.white}" opacity="0.34" />
    <!-- Lower horizontal pedestal bar -->
    ${chalkPoly([[76, 186], [180, 186], [192, 206], [64, 206]], PALETTE.stoneLeft, PALETTE.white, 4)}
    <!-- Crisp lightning sparks -->
    <path d="M52 72 L72 64 L64 84 L82 78" fill="none" stroke="${PALETTE.torch}" stroke-width="4" />
    <path d="M204 68 L186 74 L194 90 L176 96" fill="none" stroke="${PALETTE.white}" stroke-width="3.6" />
    ${sparkleStar(128, 102, 9, PALETTE.white, 0.92)}
    ${chalkDustDots(128, 128, 86, 80, 26, PALETTE.redstone, 108)}
  `),

  compass: () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="90" fill="url(#grass-halo)" />
    <!-- Subtle voxel-oct outer bezel -->
    ${chalkPoly([[88, 38], [168, 38], [218, 88], [218, 168], [168, 218], [88, 218], [38, 168], [38, 88]], '#4A5466', PALETTE.white, 4.8)}
    <!-- Inner chalk dial -->
    <circle cx="128" cy="128" r="68" fill="${PALETTE.tileDark}" stroke="${PALETTE.grass}" stroke-width="3.8" />
    <!-- Cardinal ticks -->
    <line x1="128" y1="68" x2="128" y2="82" stroke="${PALETTE.white}" stroke-width="4.5" />
    <line x1="128" y1="174" x2="128" y2="188" stroke="${PALETTE.dust}" stroke-width="4" />
    <line x1="68" y1="128" x2="82" y2="128" stroke="${PALETTE.dust}" stroke-width="4" />
    <line x1="174" y1="128" x2="188" y2="128" stroke="${PALETTE.dust}" stroke-width="4" />
    <!-- Diagonal ticks -->
    <circle cx="88" cy="88" r="3.5" fill="${PALETTE.grass}" />
    <circle cx="168" cy="88" r="3.5" fill="${PALETTE.grass}" />
    <circle cx="88" cy="168" r="3.5" fill="${PALETTE.grass}" />
    <circle cx="168" cy="168" r="3.5" fill="${PALETTE.grass}" />
    <!-- Tilted redstone / chalk needle -->
    <g transform="rotate(34 128 128)">
      ${chalkPoly([[128, 72], [142, 128], [114, 128]], PALETTE.redstone, PALETTE.white, 3.2)}
      ${chalkPoly([[128, 184], [142, 128], [114, 128]], PALETTE.white, PALETTE.white, 3)}
    </g>
    <circle cx="128" cy="128" r="10" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="3" />
    ${sparkleStar(202, 54, 7, PALETTE.grass, 0.9)}
    ${chalkDustDots(128, 128, 86, 86, 20, PALETTE.grass, 109)}
  `),

  'brewing-vial': () => wrapMotifSvg(`
    <circle cx="128" cy="142" r="90" fill="url(#emerald-halo)" />
    <!-- Cork stopper -->
    ${chalkPoly([[106, 36], [150, 36], [146, 62], [110, 62]], PALETTE.woodTop, PALETTE.white, 4)}
    <!-- Glass bottle neck -->
    <rect x="102" y="58" width="52" height="32" rx="6" fill="#2A3446" fill-opacity="0.72" stroke="${PALETTE.white}" stroke-width="4.2" />
    <!-- Rounded voxel flask body -->
    <path d="M104 90 L152 90 L204 176 Q208 214 166 218 L90 218 Q48 214 52 176 Z" fill="#263042" fill-opacity="0.7" stroke="${PALETTE.white}" stroke-width="4.8" />
    <!-- Dual pastel emerald & diamond liquid -->
    <path d="M74 146 Q128 134 182 146 L194 178 Q196 206 162 208 L94 208 Q60 206 62 178 Z" fill="${PALETTE.emerald}" fill-opacity="0.82" stroke="${PALETTE.diamond}" stroke-width="3" />
    <path d="M74 146 Q128 134 182 146 Q128 160 74 146 Z" fill="${PALETTE.diamond}" fill-opacity="0.65" />
    <!-- Chalk highlight reflection -->
    <path d="M84 128 L72 162" stroke="${PALETTE.white}" stroke-width="4.5" opacity="0.78" />
    <!-- Rising bubbles -->
    <circle cx="114" cy="176" r="7" fill="${PALETTE.white}" opacity="0.85" />
    <circle cx="148" cy="164" r="5" fill="${PALETTE.white}" opacity="0.82" />
    <circle cx="132" cy="116" r="5.5" fill="${PALETTE.diamond}" opacity="0.85" />
    <circle cx="118" cy="24" r="4" fill="${PALETTE.emerald}" opacity="0.75" />
    ${sparkleStar(188, 92, 8, PALETTE.diamond, 0.9)}
    ${sparkleStar(66, 108, 6, PALETTE.emerald, 0.85)}
    ${chalkDustDots(128, 132, 82, 84, 22, PALETTE.emerald, 110)}
  `),

  'treasure-chest': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="92" fill="url(#torch-halo)" />
    <!-- Open lid tilted back slightly with warm glow peeking -->
    ${chalkPoly([[44, 114], [116, 60], [202, 102], [130, 152]], '#4A3628', PALETTE.white, 4.2)}
    <polygon points="56,120 130,154 202,112 194,100 128,136 62,108" fill="${PALETTE.torch}" opacity="0.92" filter="url(#chalk-soft-glow)" />
    <!-- Lid top shell -->
    ${chalkPoly([[38, 100], [112, 48], [200, 88], [126, 138]], PALETTE.woodTop, PALETTE.white, 4.5)}
    <!-- Chest base front/left -->
    ${chalkPoly([[44, 122], [130, 162], [130, 214], [44, 174]], PALETTE.woodLeft, PALETTE.white, 4.5)}
    <!-- Chest base right -->
    ${chalkPoly([[130, 162], [206, 120], [206, 172], [130, 214]], PALETTE.woodRight, PALETTE.white, 4.5)}
    <!-- Decorative metal chalk bands -->
    <line x1="68" y1="133" x2="68" y2="185" stroke="${PALETTE.dust}" stroke-width="5" opacity="0.7" />
    <line x1="184" y1="132" x2="184" y2="184" stroke="${PALETTE.dust}" stroke-width="5" opacity="0.7" />
    <!-- Center latch clasp -->
    <rect x="118" y="146" width="22" height="32" rx="3" fill="${PALETTE.white}" stroke="${PALETTE.board}" stroke-width="3" />
    <circle cx="129" cy="160" r="3.5" fill="${PALETTE.board}" />
    ${sparkleStar(136, 104, 10, PALETTE.white, 0.92)}
    ${sparkleStar(86, 98, 7, PALETTE.torch, 0.9)}
    ${chalkDustDots(128, 126, 86, 78, 22, PALETTE.torch, 111)}
  `),

  'wolf-companion': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="90" fill="url(#diamond-halo)" opacity="0.45" />
    <!-- Fluffy tail curving up -->
    ${chalkPoly([[170, 186], [206, 146], [216, 162], [182, 206]], PALETTE.dust, PALETTE.white, 4)}
    <!-- Seated wolf body -->
    ${chalkPoly([[88, 128], [166, 128], [178, 210], [82, 210]], PALETTE.white, PALETTE.white, 4.4)}
    <!-- Shaded chest fluff -->
    <polygon points="94,132 142,132 138,180 96,174" fill="${PALETTE.dust}" opacity="0.38" />
    <!-- Redstone pastel collar scarf -->
    ${chalkPoly([[82, 120], [164, 120], [168, 138], [80, 138]], PALETTE.redstone, PALETTE.white, 3.8)}
    <circle cx="114" cy="144" r="6" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="2.5" />
    <!-- Ears -->
    ${chalkPoly([[76, 74], [86, 38], [108, 66]], PALETTE.dust, PALETTE.white, 4)}
    ${chalkPoly([[138, 66], [160, 38], [170, 74]], PALETTE.dust, PALETTE.white, 4)}
    <!-- Head voxel -->
    ${chalkPoly([[72, 68], [174, 68], [174, 124], [72, 124]], PALETTE.white, PALETTE.white, 4.6)}
    <!-- Snout -->
    ${chalkPoly([[94, 96], [140, 96], [140, 122], [94, 122]], PALETTE.dust, PALETTE.white, 3.4)}
    <rect x="108" y="98" width="18" height="10" rx="3" fill="${PALETTE.board}" />
    <!-- Curious friendly eyes -->
    <rect x="88" y="82" width="11" height="13" rx="2" fill="${PALETTE.board}" />
    <rect x="144" y="82" width="11" height="13" rx="2" fill="${PALETTE.board}" />
    <circle cx="91" cy="86" r="2.2" fill="${PALETTE.white}" />
    <circle cx="147" cy="86" r="2.2" fill="${PALETTE.white}" />
    <!-- Front paws -->
    ${chalkPoly([[86, 198], [108, 198], [108, 214], [84, 214]], PALETTE.dust, PALETTE.white, 3.2)}
    ${chalkPoly([[124, 198], [146, 198], [148, 214], [124, 214]], PALETTE.dust, PALETTE.white, 3.2)}
    ${sparkleStar(54, 92, 8, PALETTE.torch, 0.85)}
    ${sparkleStar(202, 76, 7, PALETTE.white, 0.82)}
    ${chalkDustDots(128, 130, 86, 82, 20, PALETTE.white, 112)}
  `),
};

function buildDioramaSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="390" viewBox="0 0 760 260">
    ${chalkDefs()}
    <g filter="url(#chalk-grain)" stroke-linecap="round" stroke-linejoin="round">
      <!-- Subtle pastel sky arcs & stars framing open center for avatar -->
      <path d="M90 120 Q230 22 380 24 Q530 22 670 120" fill="none" stroke="${PALETTE.dust}" stroke-width="2" stroke-dasharray="6 10" opacity="0.34" />
      <path d="M148 92 Q264 38 380 38 Q496 38 612 92" fill="none" stroke="${PALETTE.portal}" stroke-width="1.6" stroke-dasharray="3 9" opacity="0.28" />
      <circle cx="182" cy="126" r="96" fill="url(#torch-halo)" opacity="0.6" />
      <circle cx="590" cy="116" r="96" fill="url(#portal-halo)" opacity="0.62" />

      <!-- Floating tiny asteroid pebble chunks -->
      ${chalkPoly([[34, 152], [50, 144], [66, 152], [50, 162]], PALETTE.stoneTop, PALETTE.dust, 2.5)}
      ${chalkPoly([[34, 152], [50, 162], [50, 176], [34, 166]], PALETTE.stoneLeft, PALETTE.dust, 2.5)}
      ${chalkPoly([[50, 162], [66, 152], [66, 166], [50, 176]], PALETTE.stoneRight, PALETTE.dust, 2.5)}
      ${chalkPoly([[694, 148], [710, 140], [726, 148], [710, 158]], PALETTE.stoneTop, PALETTE.dust, 2.5)}
      ${chalkPoly([[694, 148], [710, 158], [710, 172], [694, 162]], PALETTE.stoneLeft, PALETTE.dust, 2.5)}
      ${chalkPoly([[710, 158], [726, 148], [726, 162], [710, 172]], PALETTE.stoneRight, PALETTE.dust, 2.5)}

      <!-- Left floating moss island shelf -->
      ${chalkPoly([[92, 186], [190, 152], [292, 184], [194, 218]], PALETTE.grass, PALETTE.white, 3.4)}
      ${chalkPoly([[92, 186], [194, 218], [186, 246], [116, 226]], PALETTE.woodLeft, PALETTE.white, 3.2)}
      ${chalkPoly([[194, 218], [292, 184], [268, 224], [186, 246]], PALETTE.stoneRight, PALETTE.white, 3.2)}
      <!-- Turf hang drips -->
      <path d="M104 190 L108 202 L124 196 L132 208 L152 202" fill="none" stroke="${PALETTE.grass}" stroke-width="4" />

      <!-- Left cozy chalk lantern post -->
      <line x1="138" y1="120" x2="138" y2="178" stroke="${PALETTE.white}" stroke-width="4.5" />
      <line x1="138" y1="122" x2="164" y2="122" stroke="${PALETTE.white}" stroke-width="4" />
      <rect x="150" y="126" width="30" height="8" rx="2" fill="#464E5E" stroke="${PALETTE.white}" stroke-width="2" />
      <rect x="153" y="132" width="24" height="28" rx="3" fill="#4A381F" stroke="${PALETTE.white}" stroke-width="2.6" />
      <rect x="157" y="136" width="16" height="20" rx="2" fill="${PALETTE.torch}" filter="url(#chalk-soft-glow)" />
      <circle cx="165" cy="146" r="4.5" fill="${PALETTE.white}" />
      <rect x="150" y="159" width="30" height="7" rx="2" fill="#464E5E" stroke="${PALETTE.white}" stroke-width="2" />

      <!-- Left mini crafting bench -->
      ${chalkPoly([[214, 146], [244, 134], [270, 148], [240, 160]], PALETTE.woodTop, PALETTE.white, 2.8)}
      ${chalkPoly([[214, 146], [240, 160], [240, 188], [214, 174]], PALETTE.woodLeft, PALETTE.white, 2.8)}
      ${chalkPoly([[240, 160], [270, 148], [270, 176], [240, 188]], PALETTE.woodRight, PALETTE.white, 2.8)}
      <!-- Sprout tuft -->
      <path d="M180 176 L176 164 M182 176 L186 160" stroke="${PALETTE.emerald}" stroke-width="3.2" />

      <!-- Low connecting chalk bridge ridge beneath open avatar zone -->
      <path d="M294 202 Q380 220 466 202" fill="none" stroke="${PALETTE.dust}" stroke-width="2.4" stroke-dasharray="10 8" opacity="0.52" />
      <path d="M312 214 Q380 230 448 214" fill="none" stroke="${PALETTE.grass}" stroke-width="2" stroke-dasharray="5 9" opacity="0.4" />

      <!-- Right floating moss island shelf -->
      ${chalkPoly([[468, 184], [566, 150], [668, 186], [566, 218]], PALETTE.grass, PALETTE.white, 3.4)}
      ${chalkPoly([[468, 184], [566, 218], [574, 246], [492, 224]], PALETTE.stoneLeft, PALETTE.white, 3.2)}
      ${chalkPoly([[566, 218], [668, 186], [642, 226], [574, 246]], PALETTE.woodRight, PALETTE.white, 3.2)}

      <!-- Right swirling chalk Nether Portal arch -->
      ${chalkPoly([[562, 86], [630, 86], [630, 182], [562, 182]], PALETTE.obsidian, PALETTE.dust, 3.2)}
      <rect x="576" y="100" width="40" height="68" rx="3" fill="#2A1F47" stroke="${PALETTE.portal}" stroke-width="2.8" />
      <path d="M584 158 C584 134 610 136 608 118 C606 106 588 108 590 124" fill="none" stroke="${PALETTE.portal}" stroke-width="4" />

      <!-- Right mini jukebox + diamond crystal -->
      ${chalkPoly([[498, 148], [526, 136], [550, 150], [522, 162]], PALETTE.woodTop, PALETTE.white, 2.6)}
      ${chalkPoly([[498, 148], [522, 162], [522, 188], [498, 174]], PALETTE.woodLeft, PALETTE.white, 2.6)}
      ${chalkPoly([[522, 162], [550, 150], [550, 176], [522, 188]], PALETTE.woodRight, PALETTE.white, 2.6)}
      <line x1="510" y1="146" x2="536" y2="154" stroke="${PALETTE.board}" stroke-width="3.2" />
      <!-- Tiny diamond crystal & floating note -->
      ${chalkPoly([[538, 128], [548, 114], [558, 128], [548, 140]], PALETTE.diamond, PALETTE.white, 2.4)}
      <path d="M510 122 L510 100 L524 96 L524 118" fill="none" stroke="${PALETTE.diamond}" stroke-width="2.6" />
      <circle cx="506" cy="122" r="4" fill="${PALETTE.diamond}" />
      <circle cx="520" cy="118" r="4" fill="${PALETTE.diamond}" />

      <!-- Constellation stars & dust -->
      ${sparkleStar(112, 74, 8, PALETTE.torch, 0.9)}
      ${sparkleStar(228, 56, 6, PALETTE.white, 0.78)}
      ${sparkleStar(540, 56, 7, PALETTE.portal, 0.85)}
      ${sparkleStar(662, 82, 8, PALETTE.diamond, 0.88)}
      ${sparkleStar(300, 38, 5, PALETTE.emerald, 0.75)}
      ${sparkleStar(464, 40, 5, PALETTE.torch, 0.75)}
      ${chalkDustDots(184, 150, 120, 74, 24, PALETTE.torch, 201, 1.1, 2.6)}
      ${chalkDustDots(576, 144, 120, 74, 24, PALETTE.portal, 202, 1.1, 2.6)}
    </g>
  </svg>`;
}

function buildFaviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
    ${chalkDefs()}
    <rect x="8" y="8" width="240" height="240" rx="44" fill="${PALETTE.board}" stroke="${PALETTE.torch}" stroke-width="10" />
    <rect x="24" y="24" width="208" height="208" rx="34" fill="none" stroke="${PALETTE.white}" stroke-width="3" stroke-dasharray="18 12" opacity="0.45" />
    <g filter="url(#chalk-grain)" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="128" cy="136" r="80" fill="url(#torch-halo)" />
      <!-- Mini glowing chalk lantern -->
      <line x1="128" y1="42" x2="128" y2="62" stroke="${PALETTE.white}" stroke-width="9" />
      <rect x="78" y="64" width="100" height="22" rx="6" fill="#464E5E" stroke="${PALETTE.white}" stroke-width="7" />
      <rect x="86" y="86" width="84" height="92" rx="8" fill="#42331E" stroke="${PALETTE.white}" stroke-width="7" />
      <path d="M128 96 C148 116 154 142 128 166 C102 142 108 116 128 96 Z" fill="${PALETTE.torch}" stroke="${PALETTE.white}" stroke-width="4" />
      <path d="M128 118 C138 128 138 142 128 154 C118 142 118 128 128 118 Z" fill="${PALETTE.white}" />
      <rect x="76" y="178" width="104" height="24" rx="6" fill="#464E5E" stroke="${PALETTE.white}" stroke-width="7" />
      ${sparkleStar(192, 68, 12, PALETTE.portal, 0.95)}
    </g>
  </svg>`;
}

function buildOgBaseSvg(mode) {
  const isWork = mode === 'work';
  const bg = isWork ? PALETTE.workBoard : PALETTE.board;
  const card = isWork ? PALETTE.workCard : PALETTE.card;
  const primaryAccent = isWork ? PALETTE.emerald : PALETTE.torch;
  const secondaryAccent = isWork ? PALETTE.torch : PALETTE.portal;
  const eyebrow = isWork ? 'CRAFTING BENCH  ·  RECRUITER VIEW' : 'ADVANCEMENT  ·  HOW DID WE GET HERE?';
  const headline = isWork ? 'Minh Đạt' : 'Minh Đạt';
  const subtitle = isWork
    ? 'Work &amp; Selected Projects'
    : '@mdat.ths04  ·  Builder, Chemist &amp; Playlist Curator';
  const detailLine1 = isWork
    ? 'Chemistry Student · Android &amp; Full-Stack Builder'
    : 'One pastel-chalk hub for socials, Jukebox playlists &amp; projects.';
  const detailLine2 = isWork
    ? 'Catalyst Chronicles · DynamicIsland · CoralWave · TapAI'
    : '';
  const footerLeft = isWork ? 'ths04.id.vn/work' : 'ths04.id.vn';
  const footerRight = isWork ? 'contact@ths04.id.vn' : 'Overworld  ·  9-Slot Hotbar';

  const chips = isWork
    ? [
        { label: 'Kotlin / Android', color: PALETTE.emerald, x: 84, w: 190 },
        { label: 'Cloudflare Edge', color: PALETTE.torch, x: 290, w: 190 },
        { label: 'View-Only Vault', color: PALETTE.diamond, x: 496, w: 185 },
      ]
    : [
        { label: 'Builder · Code', color: PALETTE.torch, x: 84, w: 168 },
        { label: 'Chemist · Lab', color: PALETTE.emerald, x: 268, w: 164 },
        { label: 'Jukebox', color: PALETTE.diamond, x: 448, w: 120 },
        { label: 'Explorer', color: PALETTE.grass, x: 584, w: 126 },
      ];

  const chipsSvg = chips
    .map(
      (c) => `
      <rect x="${c.x}" y="418" width="${c.w}" height="44" rx="4" fill="${card}" stroke="${c.color}" stroke-width="2.5" />
      <text x="${c.x + c.w / 2}" y="446" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="${c.color}">${c.label}</text>
    `,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="og-glow-1" cx="18%" cy="12%" r="60%">
        <stop offset="0%" stop-color="${primaryAccent}" stop-opacity="0.16" />
        <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="og-glow-2" cx="88%" cy="84%" r="55%">
        <stop offset="0%" stop-color="${secondaryAccent}" stop-opacity="0.14" />
        <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Matte chalkboard canvas -->
    <rect width="1200" height="630" fill="${bg}" />
    <rect width="1200" height="630" fill="url(#og-glow-1)" />
    <rect width="1200" height="630" fill="url(#og-glow-2)" />

    <!-- Subtle chalk dust dots -->
    ${chalkDustDots(600, 315, 580, 300, 120, PALETTE.white, isWork ? 402 : 401, 0.8, 1.9)}

    <!-- Hard drop shadow + main chalk-voxel frame -->
    <rect x="44" y="44" width="1120" height="550" rx="8" fill="${PALETTE.shadow}" />
    <rect x="36" y="36" width="1120" height="550" rx="8" fill="${card}" stroke="${PALETTE.dust}" stroke-width="2.5" stroke-opacity="0.6" />
    <rect x="48" y="48" width="1096" height="526" rx="6" fill="none" stroke="${primaryAccent}" stroke-width="1.8" stroke-dasharray="14 10" stroke-opacity="0.55" />

    <!-- Corner voxel chalk ticks -->
    <rect x="30" y="30" width="16" height="16" fill="${primaryAccent}" rx="2" />
    <rect x="1146" y="30" width="16" height="16" fill="${secondaryAccent}" rx="2" />
    <rect x="30" y="576" width="16" height="16" fill="${secondaryAccent}" rx="2" />
    <rect x="1146" y="576" width="16" height="16" fill="${primaryAccent}" rx="2" />

    <!-- Eyebrow tag -->
    <rect x="84" y="96" width="${isWork ? 378 : 408}" height="38" rx="4" fill="${bg}" stroke="${primaryAccent}" stroke-width="2" />
    <text x="104" y="121" font-family="Consolas, Liberation Mono, monospace" font-size="16" font-weight="700" fill="${primaryAccent}">${eyebrow}</text>

    <!-- Primary title -->
    <text x="84" y="218" font-family="Segoe UI, Arial, sans-serif" font-size="72" font-weight="700" fill="${PALETTE.white}">${headline}</text>
    <text x="84" y="274" font-family="Segoe UI, Arial, sans-serif" font-size="${isWork ? 34 : 26}" font-weight="600" fill="${isWork ? primaryAccent : PALETTE.dust}">${subtitle}</text>
    <text x="84" y="${isWork ? 326 : 332}" font-family="Segoe UI, Arial, sans-serif" font-size="${isWork ? 24 : 22}" font-weight="400" fill="${isWork ? PALETTE.dust : PALETTE.faint}">${detailLine1}</text>
    ${detailLine2 ? `<text x="84" y="366" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="400" fill="${PALETTE.faint}">${detailLine2}</text>` : ''}

    <!-- Pastel chalk status chips -->
    ${chipsSvg}

    <!-- Bottom divider & URL footer -->
    <line x1="84" y1="498" x2="1108" y2="498" stroke="${PALETTE.dust}" stroke-width="1.5" stroke-dasharray="10 8" stroke-opacity="0.45" />
    <text x="84" y="542" font-family="Consolas, Liberation Mono, monospace" font-size="24" font-weight="700" fill="${primaryAccent}">${footerLeft}</text>
    <text x="1108" y="542" text-anchor="end" font-family="Consolas, Liberation Mono, monospace" font-size="20" font-weight="500" fill="${PALETTE.dust}">${footerRight}</text>

    <!-- Decorative right pedestal framing composited chalk motif -->
    <rect x="812" y="126" width="292" height="292" rx="10" fill="${bg}" stroke="${secondaryAccent}" stroke-width="2.5" stroke-dasharray="10 8" stroke-opacity="0.65" />
    ${sparkleStar(836, 150, 9, primaryAccent, 0.85)}
    ${sparkleStar(1080, 394, 9, secondaryAccent, 0.85)}
  </svg>`;
}

async function main() {
  const motifsDir = path.join(ROOT, 'public/assets/chalk/motifs');
  const chalkDir = path.join(ROOT, 'public/assets/chalk');
  const ogDir = path.join(ROOT, 'public/assets/og');

  fs.mkdirSync(motifsDir, { recursive: true });
  fs.mkdirSync(ogDir, { recursive: true });

  const report = [];

  // 1. Render 12 transparent chalk motifs (256x256 WebP)
  const motifBuffers = {};
  for (const [id, builder] of Object.entries(MOTIF_BUILDERS)) {
    const svg = builder();
    const outPath = path.join(motifsDir, `${id}.webp`);
    const buf = await sharp(Buffer.from(svg), { density: 144 })
      .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 84, alphaQuality: 90, effort: 5 })
      .toBuffer();
    fs.writeFileSync(outPath, buf);
    motifBuffers[id] = buf;
    report.push([`motifs/${id}.webp`, buf.length]);
  }

  // 2. Render Overworld floating island diorama (680x232 transparent WebP, <= 28 KB)
  const dioramaSvg = buildDioramaSvg();
  const dioramaPath = path.join(chalkDir, 'diorama-overworld.webp');
  const dioramaBuf = await sharp(Buffer.from(dioramaSvg), { density: 144 })
    .resize(680, 232, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 72, alphaQuality: 78, effort: 6 })
    .toBuffer();
  fs.writeFileSync(dioramaPath, dioramaBuf);
  report.push(['diorama-overworld.webp', dioramaBuf.length]);

  // 3. Render favicons (32, 64, 180)
  const faviconSvg = buildFaviconSvg();
  for (const [name, size] of [
    ['favicon-32x32.png', 32],
    ['favicon-64x64.png', 64],
    ['apple-touch-icon.png', 180],
  ]) {
    const buf = await sharp(Buffer.from(faviconSvg), { density: 144 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toBuffer();
    fs.writeFileSync(path.join(ROOT, 'public', name), buf);
    report.push([`public/${name}`, buf.length]);
  }

  // 4. Render 1200x630 seed OG PNGs composited with original chalk motifs
  const ogOverworldBase = Buffer.from(buildOgBaseSvg('overworld'));
  const ogOverworldBuf = await sharp(ogOverworldBase)
    .composite([
      {
        input: await sharp(motifBuffers['torch-lantern']).resize(228, 228).toBuffer(),
        left: 844,
        top: 158,
      },
      {
        input: await sharp(motifBuffers['nether-portal']).resize(92, 92).toBuffer(),
        left: 998,
        top: 138,
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(path.join(ogDir, 'og-overworld.png'), ogOverworldBuf);
  report.push(['og/og-overworld.png', ogOverworldBuf.length]);

  const ogWorkBase = Buffer.from(buildOgBaseSvg('work'));
  const ogWorkBuf = await sharp(ogWorkBase)
    .composite([
      {
        input: await sharp(motifBuffers['crafting-bench']).resize(220, 220).toBuffer(),
        left: 848,
        top: 162,
      },
      {
        input: await sharp(motifBuffers['emerald-gem']).resize(92, 92).toBuffer(),
        left: 1002,
        top: 304,
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(path.join(ogDir, 'og-work.png'), ogWorkBuf);
  report.push(['og/og-work.png', ogWorkBuf.length]);

  for (const [name, bytes] of report) {
    console.log(`${name.padEnd(32)} ${(bytes / 1024).toFixed(2)} KB (${bytes} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
