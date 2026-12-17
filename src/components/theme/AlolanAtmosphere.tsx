import { useId, type CSSProperties } from 'react';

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
  const moteCount =
    !snowEnabled || snowIntensity === 'off' ? 0 : snowIntensity === 'gentle' ? 22 : 12;
  const activeMotes = moteCount > 0 ? SNOW_MOTES.slice(0, moteCount) : [];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Delicate low-opacity nine-tail SVG filigree tucked into desktop outer corners */}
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

        <svg
          viewBox="0 0 320 420"
          fill="none"
          data-filigree="right"
          className="fixed top-0 right-0 w-64 lg:w-80 h-auto opacity-[0.18] text-[#5B7E96]"
        >
          <defs>
            <linearGradient id={rightGradId} x1="300" y1="16" x2="20" y2="380" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5B7E96" />
              <stop offset="55%" stopColor="#8A6D3B" />
              <stop offset="100%" stopColor="#7DAAC8" />
            </linearGradient>
          </defs>
          <g stroke={`url(#${rightGradId})`} strokeWidth="1.35" strokeLinecap="round">
            <path d="M332 14 C272 78, 288 168, 226 228 C192 260, 148 262, 114 288" />
            <path d="M328 6 C256 60, 250 144, 188 196 C154 224, 110 222, 76 248" />
            <path d="M316 0 C236 42, 214 118, 152 160 C120 182, 82 178, 50 202" />
            <path d="M300 -4 C220 26, 184 86, 124 118 C92 134, 58 130, 28 150" />
          </g>
          <g stroke="#5B7E96" strokeWidth="1.1" strokeLinecap="round" opacity="0.85">
            <path d="M214 304 v16 M207 308 l14 8 M207 316 l14-8" />
            <path d="M108 176 v12 M103 179 l10 6 M103 185 l10-6" />
            <circle cx="174" cy="242" r="2" fill="#F6E5AF" stroke="none" />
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
