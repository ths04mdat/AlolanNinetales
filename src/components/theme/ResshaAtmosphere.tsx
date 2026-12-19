import type { CSSProperties } from 'react';
import { ToqgerLeftFlankArt, ToqgerRightFlankArt } from '../icons/ToqgerArtwork';

export interface ResshaAtmosphereProps {
  atmosphereEnabled: boolean;
  atmosphereIntensity?: 'subtle' | 'gentle' | 'off';
}

interface SteamMoteSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  driftX: string;
  opacity: number;
  tone: 'steam' | 'butter' | 'coral' | 'sky' | 'mint' | 'sakura';
}

const STEAM_MOTES: readonly SteamMoteSpec[] = [
  { id: 1, left: '6%', size: 8, duration: '21s', delay: '-4s', driftX: '18px', opacity: 0.44, tone: 'steam' },
  { id: 2, left: '12%', size: 5, duration: '24s', delay: '-11s', driftX: '-16px', opacity: 0.40, tone: 'butter' },
  { id: 3, left: '18%', size: 6, duration: '18s', delay: '-2s', driftX: '20px', opacity: 0.42, tone: 'coral' },
  { id: 4, left: '25%', size: 9, duration: '26s', delay: '-15s', driftX: '-14px', opacity: 0.34, tone: 'steam' },
  { id: 5, left: '33%', size: 5, duration: '20s', delay: '-7s', driftX: '22px', opacity: 0.42, tone: 'sky' },
  { id: 6, left: '41%', size: 6, duration: '19s', delay: '-13s', driftX: '-16px', opacity: 0.38, tone: 'mint' },
  { id: 7, left: '49%', size: 7, duration: '23s', delay: '-3s', driftX: '14px', opacity: 0.38, tone: 'butter' },
  { id: 8, left: '57%', size: 8, duration: '22s', delay: '-9s', driftX: '-18px', opacity: 0.40, tone: 'steam' },
  { id: 9, left: '64%', size: 5, duration: '17s', delay: '-6s', driftX: '18px', opacity: 0.44, tone: 'sakura' },
  { id: 10, left: '71%', size: 9, duration: '25s', delay: '-18s', driftX: '-12px', opacity: 0.34, tone: 'steam' },
  { id: 11, left: '78%', size: 6, duration: '20s', delay: '-1s', driftX: '24px', opacity: 0.42, tone: 'butter' },
  { id: 12, left: '84%', size: 5, duration: '23s', delay: '-12s', driftX: '-20px', opacity: 0.40, tone: 'sky' },
  { id: 13, left: '89%', size: 7, duration: '18s', delay: '-8s', driftX: '14px', opacity: 0.44, tone: 'steam' },
  { id: 14, left: '94%', size: 6, duration: '22s', delay: '-14s', driftX: '-15px', opacity: 0.40, tone: 'coral' },
  { id: 15, left: '15%', size: 7, duration: '27s', delay: '-19s', driftX: '16px', opacity: 0.36, tone: 'mint' },
  { id: 16, left: '86%', size: 5, duration: '21s', delay: '-5s', driftX: '-14px', opacity: 0.40, tone: 'sakura' },
  { id: 17, left: '4%', size: 6, duration: '22s', delay: '-9s', driftX: '12px', opacity: 0.38, tone: 'butter' },
  { id: 18, left: '29%', size: 8, duration: '24s', delay: '-16s', driftX: '-14px', opacity: 0.34, tone: 'steam' },
  { id: 19, left: '53%', size: 5, duration: '19s', delay: '-10s', driftX: '16px', opacity: 0.40, tone: 'coral' },
  { id: 20, left: '74%', size: 7, duration: '25s', delay: '-20s', driftX: '-16px', opacity: 0.36, tone: 'butter' },
];

const MOTE_BACKGROUNDS: Record<SteamMoteSpec['tone'], { bg: string; glow: string }> = {
  steam: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.96) 0%, rgba(250,237,200,0.78) 68%, transparent 100%)',
    glow: '0 0 10px rgba(255, 248, 226, 0.75)',
  },
  butter: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.95) 0%, rgba(244,225,171,0.88) 70%, transparent 100%)',
    glow: '0 0 8px rgba(231, 196, 102, 0.55)',
  },
  coral: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.92) 0%, rgba(249,214,208,0.85) 70%, transparent 100%)',
    glow: '0 0 8px rgba(230, 146, 136, 0.45)',
  },
  sky: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.92) 0%, rgba(214,234,250,0.85) 70%, transparent 100%)',
    glow: '0 0 8px rgba(138, 186, 227, 0.45)',
  },
  mint: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.92) 0%, rgba(214,239,224,0.85) 70%, transparent 100%)',
    glow: '0 0 8px rgba(133, 196, 161, 0.45)',
  },
  sakura: {
    bg: 'radial-gradient(circle, rgba(255,253,246,0.92) 0%, rgba(250,220,231,0.85) 70%, transparent 100%)',
    glow: '0 0 8px rgba(228, 153, 181, 0.45)',
  },
};

/**
 * Ambient ToQGer Rainbow Line desktop flanking train illustrations & gentle rising
 * warm vanilla steam puffs + pastel Imagination sparkles.
 * Strictly decorative (`aria-hidden="true"`, `pointer-events-none`) so card legibility stays pristine.
 */
export function ResshaAtmosphere({
  atmosphereEnabled,
  atmosphereIntensity = 'subtle',
}: ResshaAtmosphereProps) {
  const moteCount =
    !atmosphereEnabled || atmosphereIntensity === 'off'
      ? 0
      : atmosphereIntensity === 'gentle'
        ? 20
        : 12;
  const activeMotes = moteCount > 0 ? STEAM_MOTES.slice(0, moteCount) : [];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Bespoke Canva-vector pastel ToQGer convoys flanking desktop outer margins (>= 960px) */}
      <div className="hidden min-[960px]:block">
        <ToqgerLeftFlankArt className="fixed bottom-4 left-2 min-[960px]:w-[210px] lg:w-[270px] xl:left-7 xl:w-[330px] h-auto opacity-[0.9] drop-shadow-[0_12px_28px_rgba(92,70,36,0.1)]" />
        <ToqgerRightFlankArt className="fixed top-6 right-2 min-[960px]:w-[205px] lg:w-[265px] xl:right-7 xl:w-[320px] h-auto opacity-[0.86] drop-shadow-[0_12px_28px_rgba(92,70,36,0.09)]" />
      </div>

      {/* Gentle rising warm vanilla steam puffs & pastel Rainbow Line sparkles */}
      {activeMotes.map((mote) => {
        const visual = MOTE_BACKGROUNDS[mote.tone];
        const moteStyle = {
          left: mote.left,
          top: '-12px',
          width: `${mote.size}px`,
          height: `${mote.size}px`,
          '--mote-duration': mote.duration,
          '--mote-delay': mote.delay,
          '--mote-drift-x': mote.driftX,
          '--mote-opacity': String(mote.opacity),
          background: visual.bg,
          boxShadow: visual.glow,
        } as CSSProperties;

        return (
          <span
            key={mote.id}
            data-steam-mote="true"
            style={moteStyle}
            className="tq-steam-mote absolute rounded-full"
          />
        );
      })}
    </div>
  );
}
