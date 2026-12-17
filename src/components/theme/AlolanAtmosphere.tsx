import { useId, type CSSProperties } from 'react';
import { AlolanNinetalesCompanionArt } from '../icons/AlolanNinetalesArt';

export interface AlolanAtmosphereProps {
  snowEnabled: boolean;
  snowIntensity?: 'subtle' | 'gentle' | 'off';
}

interface MoteSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  driftX: string;
  opacity: number;
  tone: 'frost' | 'butter';
}

const SNOW_MOTES: readonly MoteSpec[] = [
  { id: 1, left: '6%', size: 4, duration: '18s', delay: '-4s', driftX: '14px', opacity: 0.44, tone: 'frost' },
  { id: 2, left: '12%', size: 5, duration: '22s', delay: '-11s', driftX: '-16px', opacity: 0.36, tone: 'butter' },
  { id: 3, left: '19%', size: 3, duration: '16s', delay: '-2s', driftX: '18px', opacity: 0.48, tone: 'frost' },
  { id: 4, left: '25%', size: 6, duration: '24s', delay: '-15s', driftX: '-12px', opacity: 0.3, tone: 'frost' },
  { id: 5, left: '33%', size: 4, duration: '19s', delay: '-7s', driftX: '20px', opacity: 0.38, tone: 'butter' },
  { id: 6, left: '41%', size: 3, duration: '17s', delay: '-13s', driftX: '-14px', opacity: 0.4, tone: 'frost' },
  { id: 7, left: '49%', size: 5, duration: '21s', delay: '-3s', driftX: '10px', opacity: 0.34, tone: 'butter' },
  { id: 8, left: '56%', size: 4, duration: '20s', delay: '-9s', driftX: '-18px', opacity: 0.42, tone: 'frost' },
  { id: 9, left: '63%', size: 3, duration: '15s', delay: '-6s', driftX: '16px', opacity: 0.46, tone: 'frost' },
  { id: 10, left: '69%', size: 6, duration: '25s', delay: '-18s', driftX: '-10px', opacity: 0.28, tone: 'butter' },
  { id: 11, left: '76%', size: 4, duration: '18s', delay: '-1s', driftX: '22px', opacity: 0.42, tone: 'frost' },
  { id: 12, left: '82%', size: 5, duration: '23s', delay: '-12s', driftX: '-20px', opacity: 0.36, tone: 'frost' },
  { id: 13, left: '88%', size: 3, duration: '16s', delay: '-8s', driftX: '12px', opacity: 0.5, tone: 'butter' },
  { id: 14, left: '93%', size: 5, duration: '21s', delay: '-14s', driftX: '-15px', opacity: 0.38, tone: 'frost' },
  { id: 15, left: '15%', size: 4, duration: '26s', delay: '-19s', driftX: '14px', opacity: 0.32, tone: 'frost' },
  { id: 16, left: '85%', size: 4, duration: '19s', delay: '-5s', driftX: '-12px', opacity: 0.4, tone: 'butter' },
  { id: 17, left: '4%', size: 3, duration: '20s', delay: '-9s', driftX: '10px', opacity: 0.38, tone: 'butter' },
  { id: 18, left: '29%', size: 5, duration: '23s', delay: '-16s', driftX: '-14px', opacity: 0.34, tone: 'frost' },
  { id: 19, left: '45%', size: 4, duration: '17s', delay: '-10s', driftX: '16px', opacity: 0.4, tone: 'frost' },
  { id: 20, left: '60%', size: 5, duration: '24s', delay: '-20s', driftX: '-16px', opacity: 0.32, tone: 'butter' },
  { id: 21, left: '72%', size: 3, duration: '18s', delay: '-7s', driftX: '14px', opacity: 0.44, tone: 'frost' },
  { id: 22, left: '96%', size: 4, duration: '22s', delay: '-13s', driftX: '-12px', opacity: 0.36, tone: 'butter' },
];

/**
 * Subtle Alolan Ninetales outer desktop filigree & gentle toggleable snow/sunlight motes.
 * Decorative only (`aria-hidden="true"`, `pointer-events-none`) so card readability stays pristine.
 */
export function AlolanAtmosphere({
  snowEnabled,
  snowIntensity = 'subtle',
}: AlolanAtmosphereProps) {
  const uid = useId();
  const leftGradId = `an-filigree-left-${uid}`;
  const rightGradId = `an-filigree-right-${uid}`;
  const rightWispFillId = `an-wisp-fill-${uid}`;
  const moteCount =
    !snowEnabled || snowIntensity === 'off' ? 0 : snowIntensity === 'gentle' ? 22 : 12;
  const activeMotes = moteCount > 0 ? SNOW_MOTES.slice(0, moteCount) : [];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Delicate low-opacity nine-tail SVG filigree + pastel nine-tail wisps on desktop outer margins */}
      <div className="hidden sm:block">
        <svg
          viewBox="0 0 320 420"
          fill="none"
          data-filigree="left"
          className="fixed bottom-0 left-0 w-64 lg:w-80 h-auto opacity-[0.18] text-[#5B7E96]"
        >
          <defs>
            <linearGradient id={leftGradId} x1="10" y1="400" x2="290" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8A6D3B" />
              <stop offset="55%" stopColor="#5B7E96" />
              <stop offset="100%" stopColor="#7DAAC8" />
            </linearGradient>
          </defs>
          <g stroke={`url(#${leftGradId})`} strokeWidth="1.35" strokeLinecap="round">
            <path d="M-12 405 C42 340, 26 245, 88 182 C122 148, 166 146, 198 118" />
            <path d="M-8 412 C62 356, 66 268, 128 214 C162 184, 206 184, 240 156" />
            <path d="M4 418 C82 374, 102 296, 164 252 C196 228, 236 232, 268 206" />
            <path d="M18 422 C98 390, 134 330, 196 296 C228 278, 264 282, 294 260" />
            <path d="M36 424 C118 402, 164 366, 224 342 C252 332, 282 336, 308 320" />
          </g>
          {/* Subtle 6-point frost crystals */}
          <g stroke="#5B7E96" strokeWidth="1.1" strokeLinecap="round" opacity="0.85">
            <path d="M96 98 v16 M89 102 l14 8 M89 110 l14-8" />
            <path d="M222 192 v12 M217 195 l10 6 M217 201 l10-6" />
            <circle cx="152" cy="144" r="2" fill="#F6E5AF" stroke="none" />
          </g>
        </svg>

        {/* Full-body seated Alolan Ninetales (Cửu Vĩ Hồ) flanking left outer desktop space */}
        <AlolanNinetalesCompanionArt className="hidden min-[960px]:block fixed bottom-2 left-2 min-[960px]:w-[200px] lg:w-[244px] xl:left-7 xl:w-[276px] h-auto opacity-[0.88] pointer-events-none select-none" />

        {/* Sweeping mirrored pastel nine-tail wisps on upper-right desktop margin */}
        <svg
          viewBox="0 0 340 430"
          fill="none"
          data-filigree="right"
          className="fixed top-0 right-0 w-64 lg:w-80 xl:w-[340px] h-auto opacity-[0.34] text-[#5B7E96]"
        >
          <defs>
            <linearGradient id={rightGradId} x1="320" y1="16" x2="20" y2="390" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5B7E96" />
              <stop offset="55%" stopColor="#8A6D3B" />
              <stop offset="100%" stopColor="#7DAAC8" />
            </linearGradient>
            <linearGradient id={rightWispFillId} x1="330" y1="12" x2="70" y2="280" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF8E0" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#D6EEFC" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#9CCCE3" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <g fill={`url(#${rightWispFillId})`} stroke={`url(#${rightGradId})`} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M348 8 C294 64, 296 146, 240 202 C206 236, 166 242, 134 268 C164 268, 208 256, 248 220 C300 172, 314 96, 354 32 Z" />
            <path d="M344 -2 C274 44, 256 122, 198 172 C164 202, 124 204, 92 228 C126 226, 174 214, 214 180 C268 134, 286 64, 348 14 Z" />
            <path d="M332 -8 C252 28, 222 98, 162 140 C128 164, 88 166, 56 188 C92 184, 142 172, 182 144 C238 104, 266 42, 336 2 Z" />
            <path d="M312 -12 C232 14, 190 68, 130 100 C98 118, 62 118, 32 138 C68 134, 114 122, 152 100 C208 66, 246 18, 318 -4 Z" />
            <path d="M352 46 C312 106, 324 186, 274 246 C244 282, 204 294, 174 322 C206 314, 250 296, 284 256 C332 200, 328 128, 358 68 Z" />
          </g>
          <g stroke="#5B7E96" strokeWidth="1.15" strokeLinecap="round" opacity="0.88">
            <path d="M234 316 v16 M227 320 l14 8 M227 328 l14-8" />
            <path d="M114 184 v12 M109 187 l10 6 M109 193 l10-6" />
            <circle cx="182" cy="248" r="2.4" fill="#F6E5AF" stroke="none" />
            <path d="M266 260 L268 265 L273 267 L268 269 L266 274 L264 269 L259 267 L264 265 Z" fill="#F6E5AF" stroke="none" />
          </g>
        </svg>
      </div>

      {/* Lightweight CSS-drifting pastel frost & buttercream sunlight motes (12 subtle / 22 gentle) */}
      {activeMotes.map((mote) => {
          const moteStyle = {
            left: mote.left,
            top: '-12px',
            width: `${mote.size}px`,
            height: `${mote.size}px`,
            '--mote-duration': mote.duration,
            '--mote-delay': mote.delay,
            '--mote-drift-x': mote.driftX,
            '--mote-opacity': String(mote.opacity),
            background:
              mote.tone === 'frost'
                ? 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(214,238,252,0.8) 70%, transparent 100%)'
                : 'radial-gradient(circle, rgba(255,253,240,0.95) 0%, rgba(246,229,175,0.85) 70%, transparent 100%)',
            boxShadow:
              mote.tone === 'frost'
                ? '0 0 8px rgba(214, 238, 252, 0.7)'
                : '0 0 8px rgba(246, 229, 175, 0.65)',
          } as CSSProperties;

          return (
            <span
              key={mote.id}
              data-snow-mote="true"
              style={moteStyle}
              className="an-snow-mote absolute rounded-full"
            />
          );
        })}
    </div>
  );
}
