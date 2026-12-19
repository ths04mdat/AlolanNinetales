import type { CSSProperties } from 'react';
import { resolveAssetUrl } from '../../lib/configValidation';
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

interface SunkenWatermarkSpec {
  id: string;
  src: string;
  className: string;
  maskedCircle?: boolean;
}

const SUNKEN_WATERMARKS: readonly SunkenWatermarkSpec[] = [
  {
    id: 'wm-terminal-top-left',
    src: './assets/toqger/header-rainbow-arch.webp',
    className:
      'hidden min-[960px]:block fixed top-5 left-2 xl:left-6 w-[250px] lg:w-[310px] xl:w-[370px] opacity-[0.34] -rotate-2 mix-blend-multiply',
  },
  {
    id: 'wm-hyper-mid-left',
    src: './assets/toqger/ressha/hyper-gold.webp',
    className:
      'hidden min-[960px]:block fixed top-[37%] left-[2%] xl:left-[6%] w-[104px] lg:w-[130px] xl:w-[154px] opacity-[0.30] -rotate-6 mix-blend-multiply',
    maskedCircle: true,
  },
  {
    id: 'wm-green-lower-left',
    src: './assets/toqger/ressha/green-express.webp',
    className:
      'hidden min-[1180px]:block fixed top-[55%] left-[12%] xl:left-[15%] w-[86px] xl:w-[112px] opacity-[0.26] rotate-6 mix-blend-multiply',
    maskedCircle: true,
  },
  {
    id: 'wm-diesel-mid-right',
    src: './assets/toqger/ressha/diesel-utility.webp',
    className:
      'hidden min-[960px]:block fixed top-[39%] right-[2%] xl:right-[6%] w-[108px] lg:w-[134px] xl:w-[156px] opacity-[0.30] rotate-6 mix-blend-multiply',
    maskedCircle: true,
  },
  {
    id: 'wm-build-lower-right',
    src: './assets/toqger/ressha/build-orange.webp',
    className:
      'hidden min-[1180px]:block fixed top-[57%] right-[12%] xl:right-[15%] w-[90px] xl:w-[116px] opacity-[0.26] -rotate-6 mix-blend-multiply',
    maskedCircle: true,
  },
  {
    id: 'wm-fire-bottom-right',
    src: './assets/toqger/ressha/fire-rescue.webp',
    className:
      'hidden min-[960px]:block fixed bottom-[21%] right-[2%] xl:right-[5%] w-[88px] lg:w-[106px] xl:w-[122px] opacity-[0.26] rotate-3 mix-blend-multiply',
    maskedCircle: true,
  },
  {
    id: 'wm-mini-convoy-bottom-right',
    src: './assets/toqger/footer-mini-train.webp',
    className:
      'hidden min-[960px]:block fixed bottom-8 right-3 xl:right-8 w-[195px] lg:w-[245px] xl:w-[300px] opacity-[0.36] -rotate-2 mix-blend-multiply',
  },
  {
    id: 'wm-mobile-bottom-left',
    src: './assets/toqger/flank-steam-express.webp',
    className:
      'block min-[960px]:hidden fixed bottom-2 -left-10 w-[170px] opacity-[0.14] mix-blend-multiply',
  },
  {
    id: 'wm-mobile-top-right',
    src: './assets/toqger/footer-mini-train.webp',
    className:
      'block min-[960px]:hidden fixed bottom-6 -right-8 w-[175px] opacity-[0.14] -rotate-3 mix-blend-multiply',
  },
];

const CIRCLE_WATERMARK_MASK: CSSProperties = {
  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 76%)',
  WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 76%)',
};

/**
 * Ambient ToQGer Rainbow Line sunken station/train watermarks, desktop flanking train
 * illustrations, and gentle rising warm vanilla steam puffs + pastel Imagination sparkles.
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
      {/* Multi-depth sunken ToQGer station & fleet watermarks giving the buttercream canvas rich depth */}
      {SUNKEN_WATERMARKS.map((wm) => (
        <img
          key={wm.id}
          src={resolveAssetUrl(wm.src)}
          alt=""
          draggable={false}
          loading="lazy"
          data-toqger-watermark={wm.id}
          style={wm.maskedCircle ? CIRCLE_WATERMARK_MASK : undefined}
          className={`pointer-events-none select-none object-contain ${wm.className}`}
        />
      ))}

      {/* Bespoke Canva-vector pastel ToQGer convoys flanking desktop outer margins (>= 960px) */}
      <div className="hidden min-[960px]:block">
        <ToqgerLeftFlankArt className="fixed bottom-4 left-2 min-[960px]:w-[210px] lg:w-[270px] xl:left-7 xl:w-[330px] h-auto opacity-[0.92] drop-shadow-[0_12px_28px_rgba(92,70,36,0.1)]" />
        <ToqgerRightFlankArt className="fixed top-6 right-2 min-[960px]:w-[205px] lg:w-[265px] xl:right-7 xl:w-[320px] h-auto opacity-[0.88] drop-shadow-[0_12px_28px_rgba(92,70,36,0.09)]" />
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
