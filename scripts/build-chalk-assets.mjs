#!/usr/bin/env node
/**
 * Generates 100% original warm dry-pastel chalk x Minecraft Pale Garden raster assets from clean SVG art.
 * Outputs:
 *   - public/assets/chalk/motifs/<id>.webp  (16 transparent WebPs, <= 35 KB each)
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
  canvas: '#F4F0EC',
  workCanvas: '#F7F4F0',
  card: '#FCF9F5',
  slot: '#EDE7E1',
  ink: '#3C343A',
  inkDeep: '#26222B',
  muted: '#5B5461',
  cream: '#FFFDF8',
  shadow: '#D9D0C8',
  creaking: '#F7B963',
  creakingDeep: '#D98532',
  creakingInk: '#7E4107',
  soul: '#6CE4F2',
  soulDeep: '#2CA5BA',
  soulInk: '#116273',
  xp: '#A3DE7E',
  xpInk: '#265D28',
  emerald: '#82D8AA',
  emeraldDeep: '#48A878',
  emeraldInk: '#155E3B',
  heart: '#F598AC',
  heartDeep: '#D66D85',
  enchant: '#C8A2F5',
  enchantDeep: '#8E68C4',
  enchantInk: '#5D3792',
  woodTop: '#E5C6A4',
  woodLeft: '#C49F7A',
  woodRight: '#9E7B5B',
  paleBark: '#B9B2AB',
  paleBarkDark: '#87807B',
  paleLeaf: '#A5A9AB',
  stoneTop: '#B4B0AC',
  stoneLeft: '#8E8A87',
  stoneRight: '#6E6B6B',
  obsidian: '#524766',
  obsidianDeep: '#3A324A',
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

function chalkDustDots(cx, cy, spreadX, spreadY, count, color, seed, minR = 1.2, maxR = 3.0) {
  const rng = mulberry32(seed);
  const items = [];
  for (let i = 0; i < count; i++) {
    const x = cx + (rng() - 0.5) * 2 * spreadX;
    const y = cy + (rng() - 0.5) * 2 * spreadY;
    const r = minR + rng() * (maxR - minR);
    const op = (0.28 + rng() * 0.45).toFixed(2);
    items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" opacity="${op}" />`);
  }
  return items.join('');
}

function sparkleStar(cx, cy, size, color, opacity = 0.92) {
  const s = size;
  const k = s * 0.28;
  return `<path d="M${cx} ${cy - s} L${cx + k} ${cy - k} L${cx + s} ${cy} L${cx + k} ${cy + k} L${cx} ${cy + s} L${cx - k} ${cy + k} L${cx - s} ${cy} L${cx - k} ${cy - k} Z" fill="${color}" opacity="${opacity}" stroke="${PALETTE.ink}" stroke-width="1.3" stroke-linejoin="round" />`;
}

function pts(arr) {
  return arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function chalkPoly(points, fill, stroke = PALETTE.ink, strokeWidth = 4.6, extra = '') {
  const p = pts(points);
  return `
    <polygon points="${p}" fill="${fill}" stroke="${PALETTE.cream}" stroke-width="${strokeWidth + 4.4}" stroke-linejoin="round" opacity="0.72" />
    <polygon points="${p}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" ${extra} />
  `;
}

function chalkDefs(extra = '') {
  return `
    <defs>
      <filter id="chalk-grain" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="0.068" numOctaves="3" seed="11" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="chalk-soft-glow" x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="7" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <radialGradient id="creaking-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.creaking}" stop-opacity="0.52" />
        <stop offset="60%" stop-color="${PALETTE.creaking}" stop-opacity="0.18" />
        <stop offset="100%" stop-color="${PALETTE.creaking}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="soul-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.soul}" stop-opacity="0.50" />
        <stop offset="60%" stop-color="${PALETTE.soul}" stop-opacity="0.16" />
        <stop offset="100%" stop-color="${PALETTE.soul}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="emerald-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.emerald}" stop-opacity="0.46" />
        <stop offset="100%" stop-color="${PALETTE.emerald}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="enchant-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.enchant}" stop-opacity="0.52" />
        <stop offset="60%" stop-color="${PALETTE.enchant}" stop-opacity="0.18" />
        <stop offset="100%" stop-color="${PALETTE.enchant}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="heart-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.heart}" stop-opacity="0.48" />
        <stop offset="100%" stop-color="${PALETTE.heart}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="xp-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PALETTE.xp}" stop-opacity="0.42" />
        <stop offset="100%" stop-color="${PALETTE.xp}" stop-opacity="0" />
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
    <circle cx="128" cy="144" r="88" fill="url(#soul-halo)" />
    <circle cx="128" cy="36" r="12" fill="none" stroke="${PALETTE.ink}" stroke-width="6" />
    <line x1="128" y1="48" x2="128" y2="66" stroke="${PALETTE.ink}" stroke-width="6" />
    ${chalkPoly([[88, 72], [128, 56], [168, 72], [128, 86]], PALETTE.stoneLeft, PALETTE.ink, 4.5)}
    ${chalkPoly([[74, 82], [128, 66], [182, 82], [182, 98], [74, 98]], PALETTE.stoneRight, PALETTE.ink, 4.5)}
    <rect x="84" y="98" width="88" height="96" rx="6" fill="#2A4A56" stroke="${PALETTE.ink}" stroke-width="5" />
    <rect x="94" y="108" width="68" height="76" rx="4" fill="${PALETTE.soul}" fill-opacity="0.52" stroke="${PALETTE.cream}" stroke-width="3" stroke-dasharray="10 6" />
    <path d="M128 112 C146 128 150 154 128 176 C106 154 110 128 128 112 Z" fill="${PALETTE.soul}" stroke="${PALETTE.cream}" stroke-width="3" filter="url(#chalk-soft-glow)" />
    <path d="M128 130 C138 140 138 156 128 166 C118 156 118 140 128 130 Z" fill="${PALETTE.cream}" />
    <line x1="112" y1="98" x2="112" y2="194" stroke="${PALETTE.ink}" stroke-width="4.5" />
    <line x1="144" y1="98" x2="144" y2="194" stroke="${PALETTE.ink}" stroke-width="4.5" />
    ${chalkPoly([[74, 194], [182, 194], [174, 214], [82, 214]], PALETTE.stoneRight, PALETTE.ink, 4.5)}
    ${sparkleStar(60, 118, 9, PALETTE.soul, 0.92)}
    ${sparkleStar(198, 134, 7, PALETTE.creaking, 0.9)}
    ${chalkDustDots(128, 140, 82, 74, 18, PALETTE.soul, 101)}
  `),

  'crafting-bench': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="88" fill="url(#creaking-halo)" opacity="0.7" />
    ${chalkPoly([[128, 44], [212, 86], [128, 128], [44, 86]], PALETTE.woodTop, PALETTE.ink, 4.6)}
    <line x1="100" y1="58" x2="184" y2="100" stroke="${PALETTE.ink}" stroke-width="3.2" opacity="0.72" />
    <line x1="72" y1="72" x2="156" y2="114" stroke="${PALETTE.ink}" stroke-width="3.2" opacity="0.72" />
    <line x1="156" y1="58" x2="72" y2="100" stroke="${PALETTE.ink}" stroke-width="3.2" opacity="0.72" />
    <line x1="184" y1="72" x2="100" y2="114" stroke="${PALETTE.ink}" stroke-width="3.2" opacity="0.72" />
    <polygon points="128,60 154,73 128,86 102,73" fill="${PALETTE.creaking}" opacity="0.62" />
    ${chalkPoly([[44, 86], [128, 128], [128, 214], [44, 172]], PALETTE.woodLeft, PALETTE.ink, 4.6)}
    <line x1="66" y1="120" x2="104" y2="178" stroke="${PALETTE.cream}" stroke-width="5.5" />
    <path d="M58 134 L78 122 L84 134 L64 146 Z" fill="${PALETTE.stoneTop}" stroke="${PALETTE.ink}" stroke-width="2.6" />
    ${chalkPoly([[128, 128], [212, 86], [212, 172], [128, 214]], PALETTE.woodRight, PALETTE.ink, 4.6)}
    <polygon points="146,138 194,114 194,162 146,186" fill="none" stroke="${PALETTE.creaking}" stroke-width="3.2" stroke-dasharray="9 6" />
    <line x1="160" y1="152" x2="180" y2="142" stroke="${PALETTE.cream}" stroke-width="4" />
    <line x1="160" y1="168" x2="180" y2="158" stroke="${PALETTE.cream}" stroke-width="4" />
    ${sparkleStar(202, 54, 8, PALETTE.creaking, 0.9)}
    ${chalkDustDots(128, 130, 84, 76, 16, PALETTE.creaking, 102)}
  `),

  'nether-portal': () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="96" fill="url(#enchant-halo)" />
    ${chalkPoly([[54, 34], [202, 34], [202, 224], [54, 224]], PALETTE.obsidian, PALETTE.ink, 4.8)}
    <line x1="54" y1="74" x2="88" y2="74" stroke="${PALETTE.ink}" stroke-width="3.6" />
    <line x1="168" y1="74" x2="202" y2="74" stroke="${PALETTE.ink}" stroke-width="3.6" />
    <line x1="54" y1="140" x2="88" y2="140" stroke="${PALETTE.ink}" stroke-width="3.6" />
    <line x1="168" y1="140" x2="202" y2="140" stroke="${PALETTE.ink}" stroke-width="3.6" />
    <rect x="86" y="62" width="84" height="134" rx="4" fill="#6F519E" stroke="${PALETTE.enchant}" stroke-width="4" />
    <path d="M98 184 C96 146 156 150 156 116 C156 88 106 82 108 118 C110 144 146 138 140 168" fill="none" stroke="${PALETTE.enchant}" stroke-width="7" />
    <path d="M114 176 C114 152 146 148 146 126 C146 108 122 108 124 128" fill="none" stroke="${PALETTE.cream}" stroke-width="3.6" />
    ${sparkleStar(42, 84, 8, PALETTE.enchant, 0.94)}
    ${sparkleStar(216, 152, 9, PALETTE.soul, 0.88)}
    ${chalkDustDots(128, 128, 86, 88, 22, PALETTE.enchant, 103)}
  `),

  'diamond-ore': () => wrapMotifSvg(`
    <circle cx="128" cy="132" r="90" fill="url(#soul-halo)" />
    ${chalkPoly([[128, 42], [212, 84], [128, 126], [44, 84]], PALETTE.stoneTop, PALETTE.ink, 4.4)}
    ${chalkPoly([[44, 84], [128, 126], [128, 214], [44, 172]], PALETTE.stoneLeft, PALETTE.ink, 4.4)}
    ${chalkPoly([[128, 126], [212, 84], [212, 172], [128, 214]], PALETTE.stoneRight, PALETTE.ink, 4.4)}
    ${chalkPoly([[108, 76], [126, 66], [142, 78], [124, 90]], PALETTE.soul, PALETTE.ink, 3)}
    ${chalkPoly([[152, 88], [166, 80], [178, 90], [164, 98]], PALETTE.soul, PALETTE.ink, 2.6)}
    ${chalkPoly([[62, 118], [84, 128], [80, 152], [58, 140]], PALETTE.soul, PALETTE.ink, 3)}
    ${chalkPoly([[94, 158], [114, 168], [110, 188], [90, 178]], PALETTE.soul, PALETTE.ink, 3)}
    ${chalkPoly([[146, 134], [168, 122], [174, 142], [152, 154]], PALETTE.soul, PALETTE.ink, 3)}
    ${sparkleStar(124, 76, 8, PALETTE.cream, 0.94)}
    ${sparkleStar(202, 56, 8, PALETTE.soul, 0.9)}
    ${chalkDustDots(128, 130, 84, 80, 18, PALETTE.soul, 104)}
  `),

  'emerald-gem': () => wrapMotifSvg(`
    <circle cx="128" cy="126" r="92" fill="url(#emerald-halo)" />
    ${chalkPoly([[96, 40], [160, 40], [192, 84], [192, 168], [160, 214], [96, 214], [64, 168], [64, 84]], PALETTE.emeraldDeep, PALETTE.ink, 4.8)}
    <polygon points="96,40 160,40 150,74 106,74" fill="${PALETTE.emerald}" />
    <polygon points="64,84 96,40 106,74 88,96" fill="#C4F4D8" />
    <polygon points="160,40 192,84 168,96 150,74" fill="#6AC496" />
    ${chalkPoly([[106, 74], [150, 74], [168, 98], [168, 156], [150, 178], [106, 178], [88, 156], [88, 98]], PALETTE.emerald, PALETTE.ink, 3.2)}
    <line x1="100" y1="112" x2="132" y2="82" stroke="${PALETTE.cream}" stroke-width="5.5" />
    <line x1="102" y1="132" x2="118" y2="116" stroke="${PALETTE.cream}" stroke-width="3.5" />
    ${sparkleStar(50, 62, 9, PALETTE.emerald, 0.92)}
    ${sparkleStar(204, 186, 8, PALETTE.creaking, 0.88)}
    ${chalkDustDots(128, 126, 84, 84, 18, PALETTE.emerald, 105)}
  `),

  'jukebox-disc': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="92" fill="url(#soul-halo)" opacity="0.88" />
    <g transform="translate(154, 96) rotate(-14)">
      <ellipse cx="0" cy="0" rx="54" ry="50" fill="#4C4456" stroke="${PALETTE.ink}" stroke-width="4.6" />
      <ellipse cx="0" cy="0" rx="40" ry="37" fill="none" stroke="${PALETTE.soul}" stroke-width="2.6" stroke-dasharray="14 8" />
      <ellipse cx="0" cy="0" rx="18" ry="16" fill="${PALETTE.soul}" stroke="${PALETTE.ink}" stroke-width="2.6" />
      <ellipse cx="0" cy="0" rx="6" ry="5.5" fill="${PALETTE.cream}" />
    </g>
    ${chalkPoly([[106, 84], [174, 118], [106, 152], [38, 118]], PALETTE.woodTop, PALETTE.ink, 4.2)}
    <line x1="76" y1="108" x2="136" y2="128" stroke="${PALETTE.inkDeep}" stroke-width="6.5" />
    ${chalkPoly([[38, 118], [106, 152], [106, 218], [38, 184]], PALETTE.woodLeft, PALETTE.ink, 4.2)}
    ${chalkPoly([[106, 152], [174, 118], [174, 184], [106, 218]], PALETTE.woodRight, PALETTE.ink, 4.2)}
    <polygon points="122,164 158,146 158,178 122,196" fill="${PALETTE.obsidianDeep}" stroke="${PALETTE.creaking}" stroke-width="2.8" />
    <path d="M198 158 L198 118 L224 110 L224 148" fill="none" stroke="${PALETTE.ink}" stroke-width="5.2" />
    <ellipse cx="190" cy="160" rx="10" ry="7" fill="${PALETTE.creaking}" stroke="${PALETTE.ink}" stroke-width="2.6" />
    <ellipse cx="216" cy="150" rx="10" ry="7" fill="${PALETTE.soul}" stroke="${PALETTE.ink}" stroke-width="2.6" />
    ${sparkleStar(54, 62, 8, PALETTE.soul, 0.9)}
    ${chalkDustDots(134, 128, 84, 78, 16, PALETTE.soul, 106)}
  `),

  'enchanted-book': () => wrapMotifSvg(`
    <circle cx="128" cy="130" r="92" fill="url(#enchant-halo)" opacity="0.9" />
    ${chalkPoly([[58, 166], [148, 212], [204, 174], [204, 134], [116, 88], [58, 126]], PALETTE.cream, PALETTE.ink, 4.4)}
    <line x1="68" y1="146" x2="146" y2="186" stroke="${PALETTE.paleBarkDark}" stroke-width="2.6" />
    <line x1="68" y1="158" x2="146" y2="198" stroke="${PALETTE.paleBarkDark}" stroke-width="2.4" />
    ${chalkPoly([[52, 124], [118, 72], [208, 118], [142, 172]], PALETTE.enchantDeep, PALETTE.ink, 4.6)}
    <polygon points="74,122 118,88 186,122 142,156" fill="none" stroke="${PALETTE.enchant}" stroke-width="3.2" stroke-dasharray="8 6" />
    ${sparkleStar(130, 122, 15, PALETTE.creaking, 0.96)}
    ${chalkPoly([[166, 154], [182, 142], [182, 218], [174, 208], [166, 218]], PALETTE.creaking, PALETTE.ink, 3.2)}
    ${sparkleStar(66, 62, 8, PALETTE.enchant, 0.92)}
    ${sparkleStar(202, 74, 7, PALETTE.soul, 0.88)}
    ${chalkDustDots(128, 126, 84, 76, 20, PALETTE.enchant, 107)}
  `),

  'redstone-spark': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="90" fill="url(#heart-halo)" />
    <circle cx="128" cy="134" r="76" fill="none" stroke="${PALETTE.heartDeep}" stroke-width="2.8" stroke-dasharray="14 10" opacity="0.65" />
    ${chalkPoly([[128, 42], [154, 118], [128, 198], [102, 118]], PALETTE.heart, PALETTE.ink, 4.6)}
    ${chalkPoly([[70, 96], [104, 124], [108, 194], [62, 154]], PALETTE.heartDeep, PALETTE.ink, 4.2)}
    ${chalkPoly([[186, 92], [196, 152], [148, 196], [150, 124]], '#E58098', PALETTE.ink, 4.2)}
    <polygon points="128,58 144,118 128,158 118,118" fill="${PALETTE.cream}" opacity="0.48" />
    ${chalkPoly([[76, 186], [180, 186], [192, 206], [64, 206]], PALETTE.stoneLeft, PALETTE.ink, 4.2)}
    <path d="M52 72 L72 64 L64 84 L82 78" fill="none" stroke="${PALETTE.creaking}" stroke-width="4.5" />
    ${sparkleStar(128, 102, 9, PALETTE.cream, 0.95)}
    ${chalkDustDots(128, 128, 84, 78, 20, PALETTE.heart, 108)}
  `),

  compass: () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="90" fill="url(#xp-halo)" />
    ${chalkPoly([[88, 38], [168, 38], [218, 88], [218, 168], [168, 218], [88, 218], [38, 168], [38, 88]], PALETTE.paleBark, PALETTE.ink, 4.8)}
    <circle cx="128" cy="128" r="68" fill="${PALETTE.cream}" stroke="${PALETTE.xpInk}" stroke-width="3.8" />
    <line x1="128" y1="68" x2="128" y2="82" stroke="${PALETTE.ink}" stroke-width="4.5" />
    <line x1="128" y1="174" x2="128" y2="188" stroke="${PALETTE.muted}" stroke-width="4" />
    <line x1="68" y1="128" x2="82" y2="128" stroke="${PALETTE.muted}" stroke-width="4" />
    <line x1="174" y1="128" x2="188" y2="128" stroke="${PALETTE.muted}" stroke-width="4" />
    <g transform="rotate(34 128 128)">
      ${chalkPoly([[128, 72], [142, 128], [114, 128]], PALETTE.heartDeep, PALETTE.ink, 3.2)}
      ${chalkPoly([[128, 184], [142, 128], [114, 128]], PALETTE.stoneTop, PALETTE.ink, 3)}
    </g>
    <circle cx="128" cy="128" r="10" fill="${PALETTE.creaking}" stroke="${PALETTE.ink}" stroke-width="3" />
    ${sparkleStar(202, 54, 7, PALETTE.xp, 0.92)}
    ${chalkDustDots(128, 128, 84, 84, 16, PALETTE.xp, 109)}
  `),

  'brewing-vial': () => wrapMotifSvg(`
    <circle cx="128" cy="142" r="90" fill="url(#emerald-halo)" />
    ${chalkPoly([[106, 36], [150, 36], [146, 62], [110, 62]], PALETTE.woodTop, PALETTE.ink, 4.2)}
    <rect x="102" y="58" width="52" height="32" rx="6" fill="${PALETTE.cream}" fill-opacity="0.86" stroke="${PALETTE.ink}" stroke-width="4.4" />
    <path d="M104 90 L152 90 L204 176 Q208 214 166 218 L90 218 Q48 214 52 176 Z" fill="${PALETTE.cream}" fill-opacity="0.82" stroke="${PALETTE.ink}" stroke-width="4.8" />
    <path d="M74 146 Q128 134 182 146 L194 178 Q196 206 162 208 L94 208 Q60 206 62 178 Z" fill="${PALETTE.emerald}" stroke="${PALETTE.soulDeep}" stroke-width="3" />
    <path d="M74 146 Q128 134 182 146 Q128 160 74 146 Z" fill="${PALETTE.soul}" fill-opacity="0.72" />
    <path d="M84 128 L72 162" stroke="${PALETTE.cream}" stroke-width="4.5" />
    <circle cx="114" cy="176" r="7" fill="${PALETTE.cream}" />
    <circle cx="148" cy="164" r="5" fill="${PALETTE.cream}" />
    ${sparkleStar(188, 92, 8, PALETTE.soul, 0.92)}
    ${chalkDustDots(128, 132, 80, 82, 18, PALETTE.emerald, 110)}
  `),

  'treasure-chest': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="92" fill="url(#creaking-halo)" />
    ${chalkPoly([[44, 114], [116, 60], [202, 102], [130, 152]], '#7A5842', PALETTE.ink, 4.4)}
    <polygon points="56,120 130,154 202,112 194,100 128,136 62,108" fill="${PALETTE.creaking}" filter="url(#chalk-soft-glow)" />
    ${chalkPoly([[38, 100], [112, 48], [200, 88], [126, 138]], PALETTE.woodTop, PALETTE.ink, 4.6)}
    ${chalkPoly([[44, 122], [130, 162], [130, 214], [44, 174]], PALETTE.woodLeft, PALETTE.ink, 4.6)}
    ${chalkPoly([[130, 162], [206, 120], [206, 172], [130, 214]], PALETTE.woodRight, PALETTE.ink, 4.6)}
    <rect x="118" y="146" width="22" height="32" rx="3" fill="${PALETTE.cream}" stroke="${PALETTE.ink}" stroke-width="3.2" />
    <circle cx="129" cy="160" r="3.5" fill="${PALETTE.ink}" />
    ${sparkleStar(136, 104, 10, PALETTE.cream, 0.95)}
    ${chalkDustDots(128, 126, 84, 76, 18, PALETTE.creaking, 111)}
  `),

  'wolf-companion': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="90" fill="url(#soul-halo)" opacity="0.45" />
    ${chalkPoly([[170, 186], [206, 146], [216, 162], [182, 206]], PALETTE.paleBark, PALETTE.ink, 4.2)}
    ${chalkPoly([[88, 128], [166, 128], [178, 210], [82, 210]], PALETTE.cream, PALETTE.ink, 4.6)}
    ${chalkPoly([[82, 120], [164, 120], [168, 138], [80, 138]], PALETTE.heartDeep, PALETTE.ink, 3.8)}
    <circle cx="114" cy="144" r="6" fill="${PALETTE.creaking}" stroke="${PALETTE.ink}" stroke-width="2.5" />
    ${chalkPoly([[76, 74], [86, 38], [108, 66]], PALETTE.paleBark, PALETTE.ink, 4.2)}
    ${chalkPoly([[138, 66], [160, 38], [170, 74]], PALETTE.paleBark, PALETTE.ink, 4.2)}
    ${chalkPoly([[72, 68], [174, 68], [174, 124], [72, 124]], PALETTE.cream, PALETTE.ink, 4.8)}
    ${chalkPoly([[94, 96], [140, 96], [140, 122], [94, 122]], PALETTE.paleBark, PALETTE.ink, 3.4)}
    <rect x="108" y="98" width="18" height="10" rx="3" fill="${PALETTE.inkDeep}" />
    <rect x="88" y="82" width="11" height="13" rx="2" fill="${PALETTE.inkDeep}" />
    <rect x="144" y="82" width="11" height="13" rx="2" fill="${PALETTE.inkDeep}" />
    <circle cx="91" cy="86" r="2.2" fill="${PALETTE.cream}" />
    <circle cx="147" cy="86" r="2.2" fill="${PALETTE.cream}" />
    ${sparkleStar(54, 92, 8, PALETTE.creaking, 0.9)}
    ${chalkDustDots(128, 130, 84, 80, 16, PALETTE.paleLeaf, 112)}
  `),

  // === 4 NEW PALE GARDEN & HUD MOTIFS ===
  'ender-chest': () => wrapMotifSvg(`
    <circle cx="128" cy="134" r="92" fill="url(#enchant-halo)" />
    ${chalkPoly([[128, 46], [210, 86], [128, 126], [46, 86]], '#5F5475', PALETTE.ink, 4.6)}
    ${chalkPoly([[46, 86], [128, 126], [128, 212], [46, 172]], PALETTE.obsidian, PALETTE.ink, 4.6)}
    ${chalkPoly([[128, 126], [210, 86], [210, 172], [128, 212]], PALETTE.obsidianDeep, PALETTE.ink, 4.6)}
    <!-- Mystical teal-lavender eye latch -->
    <polygon points="108,132 148,132 148,168 108,168" fill="${PALETTE.soul}" stroke="${PALETTE.ink}" stroke-width="3.4" />
    <ellipse cx="128" cy="150" rx="8" ry="12" fill="${PALETTE.enchantDeep}" />
    <circle cx="126" cy="146" r="3" fill="${PALETTE.cream}" />
    ${sparkleStar(54, 60, 8, PALETTE.enchant, 0.92)}
    ${sparkleStar(202, 134, 8, PALETTE.soul, 0.9)}
    ${chalkDustDots(128, 128, 86, 80, 22, PALETTE.enchant, 113)}
  `),

  'creaking-heart': () => wrapMotifSvg(`
    <circle cx="128" cy="130" r="92" fill="url(#creaking-halo)" />
    <!-- Pale Oak cubic bark block with recessed glowing orange Creaking Heart core -->
    ${chalkPoly([[128, 42], [208, 82], [128, 122], [48, 82]], PALETTE.paleLeaf, PALETTE.ink, 4.6)}
    ${chalkPoly([[48, 82], [128, 122], [128, 212], [48, 172]], PALETTE.paleBark, PALETTE.ink, 4.6)}
    ${chalkPoly([[128, 122], [208, 82], [208, 172], [128, 212]], PALETTE.paleBarkDark, PALETTE.ink, 4.6)}
    <!-- Recessed glowing amber fissures on front-left & front-right faces -->
    <path d="M88 112 C100 132 102 156 88 178 C74 156 76 132 88 112 Z" fill="${PALETTE.creakingDeep}" stroke="${PALETTE.ink}" stroke-width="3.2" />
    <path d="M88 124 C95 136 95 154 88 166 C81 154 81 136 88 124 Z" fill="${PALETTE.creaking}" filter="url(#chalk-soft-glow)" />
    <circle cx="88" cy="145" r="5" fill="${PALETTE.cream}" />
    <path d="M168 112 C178 130 180 154 168 174 C156 154 158 130 168 112 Z" fill="${PALETTE.creaking}" stroke="${PALETTE.ink}" stroke-width="3" />
    <circle cx="168" cy="143" r="4.5" fill="${PALETTE.cream}" />
    ${sparkleStar(54, 62, 8, PALETTE.creaking, 0.94)}
    ${sparkleStar(202, 60, 7, PALETTE.soul, 0.85)}
    ${chalkDustDots(128, 132, 84, 78, 22, PALETTE.creaking, 114)}
  `),

  'name-tag': () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="88" fill="url(#creaking-halo)" opacity="0.65" />
    <!-- Angled parchment Name Tag with twine loop -->
    <path d="M174 52 C198 32 222 50 204 76" fill="none" stroke="${PALETTE.woodRight}" stroke-width="5" />
    ${chalkPoly([[42, 148], [140, 50], [202, 50], [202, 112], [104, 210]], '#EFE5D6', PALETTE.ink, 4.8)}
    <circle cx="172" cy="80" r="11" fill="${PALETTE.creaking}" stroke="${PALETTE.ink}" stroke-width="3.4" />
    <line x1="82" y1="146" x2="146" y2="82" stroke="${PALETTE.ink}" stroke-width="4.5" opacity="0.7" />
    <line x1="100" y1="164" x2="152" y2="112" stroke="${PALETTE.creakingInk}" stroke-width="4" opacity="0.75" />
    ${sparkleStar(62, 76, 8, PALETTE.creaking, 0.9)}
    ${chalkDustDots(128, 130, 82, 76, 16, PALETTE.creaking, 115)}
  `),

  'feather-wind': () => wrapMotifSvg(`
    <circle cx="128" cy="128" r="88" fill="url(#soul-halo)" opacity="0.6" />
    <!-- Soft chalk feather quill + breeze swirls -->
    <path d="M58 206 C74 140 124 62 200 44 C194 114 142 164 84 182 Z" fill="${PALETTE.cream}" stroke="${PALETTE.ink}" stroke-width="4.8" />
    <path d="M52 212 L182 64" stroke="${PALETTE.creakingDeep}" stroke-width="5.2" />
    <path d="M126 112 L162 118 M104 138 L142 142" stroke="${PALETTE.paleBarkDark}" stroke-width="3" />
    <path d="M46 104 C72 88 94 104 110 86" fill="none" stroke="${PALETTE.soul}" stroke-width="4" stroke-dasharray="10 6" />
    ${sparkleStar(188, 148, 8, PALETTE.soul, 0.92)}
    ${chalkDustDots(128, 128, 84, 80, 16, PALETTE.soul, 116)}
  `),
};

function buildDioramaSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="390" viewBox="0 0 760 260">
    ${chalkDefs()}
    <g filter="url(#chalk-grain)" stroke-linecap="round" stroke-linejoin="round">
      <path d="M90 120 Q230 26 380 28 Q530 26 670 120" fill="none" stroke="${PALETTE.paleBarkDark}" stroke-width="2" stroke-dasharray="7 10" opacity="0.48" />
      <circle cx="182" cy="126" r="96" fill="url(#creaking-halo)" opacity="0.55" />
      <circle cx="590" cy="116" r="96" fill="url(#soul-halo)" opacity="0.55" />
      ${chalkPoly([[92, 186], [190, 152], [292, 184], [194, 218]], PALETTE.paleLeaf, PALETTE.ink, 3.4)}
      ${chalkPoly([[92, 186], [194, 218], [186, 246], [116, 226]], PALETTE.paleBark, PALETTE.ink, 3.2)}
      ${chalkPoly([[194, 218], [292, 184], [268, 224], [186, 246]], PALETTE.stoneRight, PALETTE.ink, 3.2)}
      ${chalkPoly([[468, 184], [566, 150], [668, 186], [566, 218]], PALETTE.paleLeaf, PALETTE.ink, 3.4)}
      ${chalkPoly([[468, 184], [566, 218], [574, 246], [492, 224]], PALETTE.stoneLeft, PALETTE.ink, 3.2)}
      ${chalkPoly([[566, 218], [668, 186], [642, 226], [574, 246]], PALETTE.paleBarkDark, PALETTE.ink, 3.2)}
      <path d="M294 202 Q380 220 466 202" fill="none" stroke="${PALETTE.paleBarkDark}" stroke-width="2.6" stroke-dasharray="10 8" opacity="0.6" />
      ${sparkleStar(112, 74, 8, PALETTE.creaking, 0.9)}
      ${sparkleStar(662, 82, 8, PALETTE.soul, 0.9)}
      ${chalkDustDots(184, 150, 120, 74, 18, PALETTE.creaking, 201, 1.1, 2.5)}
      ${chalkDustDots(576, 144, 120, 74, 18, PALETTE.soul, 202, 1.1, 2.5)}
    </g>
  </svg>`;
}

function buildFaviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
    ${chalkDefs()}
    <rect x="10" y="10" width="236" height="236" rx="44" fill="${PALETTE.canvas}" stroke="${PALETTE.ink}" stroke-width="10" />
    <rect x="26" y="26" width="204" height="204" rx="34" fill="none" stroke="${PALETTE.soulDeep}" stroke-width="5" stroke-dasharray="18 12" opacity="0.88" />
    <g filter="url(#chalk-grain)" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="128" cy="144" r="82" fill="url(#soul-halo)" />
      <!-- Hanging iron ring & link -->
      <circle cx="128" cy="48" r="13" fill="none" stroke="${PALETTE.ink}" stroke-width="8.5" />
      <line x1="128" y1="61" x2="128" y2="74" stroke="${PALETTE.ink}" stroke-width="8" />
      <!-- Stepped lantern iron roof -->
      ${chalkPoly([[86, 78], [128, 64], [170, 78], [128, 90]], PALETTE.stoneLeft, PALETTE.ink, 6.5)}
      ${chalkPoly([[68, 86], [128, 72], [188, 86], [188, 102], [68, 102]], PALETTE.stoneRight, PALETTE.ink, 6.5)}
      <!-- Lantern glass body with luminous Soul Fire cyan core -->
      <rect x="78" y="102" width="100" height="94" rx="8" fill="#21424E" stroke="${PALETTE.ink}" stroke-width="7.5" />
      <rect x="88" y="112" width="80" height="74" rx="5" fill="${PALETTE.soul}" fill-opacity="0.62" stroke="${PALETTE.cream}" stroke-width="3.5" stroke-dasharray="12 7" />
      <path d="M128 114 C150 132 154 160 128 184 C102 160 106 132 128 114 Z" fill="${PALETTE.soul}" stroke="${PALETTE.cream}" stroke-width="3.8" filter="url(#chalk-soft-glow)" />
      <path d="M128 133 C140 145 141 162 128 173 C115 162 116 145 128 133 Z" fill="${PALETTE.cream}" />
      <!-- Side iron cage bars framing the soul flame -->
      <line x1="104" y1="102" x2="104" y2="196" stroke="${PALETTE.ink}" stroke-width="5.5" />
      <line x1="152" y1="102" x2="152" y2="196" stroke="${PALETTE.ink}" stroke-width="5.5" />
      <!-- Tapered lantern iron base -->
      ${chalkPoly([[68, 196], [188, 196], [178, 218], [78, 218]], PALETTE.stoneRight, PALETTE.ink, 6.5)}
      ${sparkleStar(54, 108, 10, PALETTE.soul, 0.95)}
      ${sparkleStar(202, 126, 8, PALETTE.creaking, 0.92)}
    </g>
  </svg>`;
}

function buildOgBaseSvg(mode) {
  const isWork = mode === 'work';
  const bg = isWork ? PALETTE.workCanvas : PALETTE.canvas;
  const card = PALETTE.card;
  const primaryAccent = isWork ? PALETTE.emeraldInk : PALETTE.creakingInk;
  const primaryFill = isWork ? PALETTE.emerald : PALETTE.creaking;
  const secondaryFill = isWork ? PALETTE.creaking : PALETTE.soul;
  const eyebrow = isWork ? 'CRAFTING BENCH  ·  RECRUITER VIEW' : 'ADVANCEMENT  ·  HOW DID WE GET HERE?';
  const headline = 'Minh Đạt';
  const subtitle = isWork
    ? 'Work &amp; Selected Projects'
    : '@mdat.ths04  ·  Computer Science Student &amp; Builder';
  const detailLine1 = isWork
    ? 'Computer Science Student · Android &amp; Full-Stack Builder'
    : 'Pale Garden Sunset hub for socials, Jukebox playlists &amp; projects.';
  const detailLine2 = isWork
    ? 'Catalyst Chronicles · DynamicIsland · CoralWave · TapAI'
    : '';
  const footerLeft = isWork ? 'ths04.id.vn/work' : 'ths04.id.vn';
  const footerRight = isWork ? 'contact@ths04.id.vn' : 'Pale Garden  ·  9-Slot HUD';

  const chips = isWork
    ? [
        { label: 'Kotlin / Android', color: PALETTE.emeraldInk, bg: '#E6F7EE', x: 84, w: 196 },
        { label: 'Cloudflare Edge', color: PALETTE.creakingInk, bg: '#FCEFD9', x: 296, w: 196 },
        { label: 'View-Only Vault', color: PALETTE.soulInk, bg: '#E4F6FA', x: 508, w: 190 },
      ]
    : [
        { label: 'Builder · Code', color: PALETTE.creakingInk, bg: '#FCEFD9', x: 84, w: 168 },
        { label: 'CS Student', color: PALETTE.emeraldInk, bg: '#E6F7EE', x: 268, w: 148 },
        { label: 'Jukebox', color: PALETTE.soulInk, bg: '#E4F6FA', x: 432, w: 120 },
        { label: 'Pale Garden', color: PALETTE.enchantInk, bg: '#F2EAFC', x: 568, w: 152 },
      ];

  const chipsSvg = chips
    .map(
      (c) => `
      <rect x="${c.x}" y="418" width="${c.w}" height="44" rx="5" fill="${c.bg}" stroke="${c.color}" stroke-width="2" />
      <text x="${c.x + c.w / 2}" y="446" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="${c.color}">${c.label}</text>
    `,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="og-glow-1" cx="16%" cy="14%" r="60%">
        <stop offset="0%" stop-color="${primaryFill}" stop-opacity="0.32" />
        <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="og-glow-2" cx="88%" cy="82%" r="55%">
        <stop offset="0%" stop-color="${secondaryFill}" stop-opacity="0.28" />
        <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
      </radialGradient>
    </defs>

    <rect width="1200" height="630" fill="${bg}" />
    <rect width="1200" height="630" fill="url(#og-glow-1)" />
    <rect width="1200" height="630" fill="url(#og-glow-2)" />

    <rect x="44" y="44" width="1120" height="550" rx="10" fill="${PALETTE.shadow}" />
    <rect x="36" y="36" width="1120" height="550" rx="10" fill="${card}" stroke="${PALETTE.ink}" stroke-width="2.5" stroke-opacity="0.72" />
    <rect x="48" y="48" width="1096" height="526" rx="8" fill="none" stroke="${primaryFill}" stroke-width="2" stroke-dasharray="14 10" />

    <rect x="30" y="30" width="16" height="16" fill="${primaryFill}" stroke="${PALETTE.ink}" stroke-width="1.5" rx="2" />
    <rect x="1146" y="30" width="16" height="16" fill="${secondaryFill}" stroke="${PALETTE.ink}" stroke-width="1.5" rx="2" />
    <rect x="30" y="576" width="16" height="16" fill="${secondaryFill}" stroke="${PALETTE.ink}" stroke-width="1.5" rx="2" />
    <rect x="1146" y="576" width="16" height="16" fill="${primaryFill}" stroke="${PALETTE.ink}" stroke-width="1.5" rx="2" />

    <rect x="84" y="96" width="${isWork ? 378 : 408}" height="38" rx="5" fill="${PALETTE.slot}" stroke="${primaryAccent}" stroke-width="2" />
    <text x="104" y="121" font-family="Consolas, Liberation Mono, monospace" font-size="16" font-weight="700" fill="${primaryAccent}">${eyebrow}</text>

    <text x="84" y="218" font-family="Segoe UI, Arial, sans-serif" font-size="72" font-weight="700" fill="${PALETTE.inkDeep}">${headline}</text>
    <text x="84" y="274" font-family="Segoe UI, Arial, sans-serif" font-size="${isWork ? 34 : 26}" font-weight="600" fill="${primaryAccent}">${subtitle}</text>
    <text x="84" y="${isWork ? 326 : 332}" font-family="Segoe UI, Arial, sans-serif" font-size="${isWork ? 24 : 22}" font-weight="400" fill="${PALETTE.muted}">${detailLine1}</text>
    ${detailLine2 ? `<text x="84" y="366" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="400" fill="${PALETTE.muted}">${detailLine2}</text>` : ''}

    ${chipsSvg}

    <line x1="84" y1="498" x2="1108" y2="498" stroke="${PALETTE.paleBarkDark}" stroke-width="1.5" stroke-dasharray="10 8" />
    <text x="84" y="542" font-family="Consolas, Liberation Mono, monospace" font-size="24" font-weight="700" fill="${primaryAccent}">${footerLeft}</text>
    <text x="1108" y="542" text-anchor="end" font-family="Consolas, Liberation Mono, monospace" font-size="20" font-weight="500" fill="${PALETTE.muted}">${footerRight}</text>

    <rect x="812" y="126" width="292" height="292" rx="10" fill="${PALETTE.slot}" stroke="${PALETTE.ink}" stroke-width="2.2" stroke-dasharray="10 8" stroke-opacity="0.65" />
    ${sparkleStar(836, 150, 9, primaryFill, 0.92)}
    ${sparkleStar(1080, 394, 9, secondaryFill, 0.92)}
  </svg>`;
}

async function main() {
  const motifsDir = path.join(ROOT, 'public/assets/chalk/motifs');
  const chalkDir = path.join(ROOT, 'public/assets/chalk');
  const ogDir = path.join(ROOT, 'public/assets/og');

  fs.mkdirSync(motifsDir, { recursive: true });
  fs.mkdirSync(ogDir, { recursive: true });

  const report = [];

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

  const dioramaSvg = buildDioramaSvg();
  const dioramaPath = path.join(chalkDir, 'diorama-overworld.webp');
  const dioramaBuf = await sharp(Buffer.from(dioramaSvg), { density: 144 })
    .resize(680, 232, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 72, alphaQuality: 78, effort: 6 })
    .toBuffer();
  fs.writeFileSync(dioramaPath, dioramaBuf);
  report.push(['diorama-overworld.webp', dioramaBuf.length]);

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

  const ogOverworldBase = Buffer.from(buildOgBaseSvg('overworld'));
  const ogOverworldBuf = await sharp(ogOverworldBase)
    .composite([
      {
        input: await sharp(motifBuffers['creaking-heart']).resize(228, 228).toBuffer(),
        left: 844,
        top: 158,
      },
      {
        input: await sharp(motifBuffers['torch-lantern']).resize(92, 92).toBuffer(),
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
