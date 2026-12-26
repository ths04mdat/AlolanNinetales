import type { SVGProps } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  Export,
  Globe,
  Link,
  Lock,
  QrCode,
  ShareNetwork,
  SpeakerHigh,
  SpeakerSlash,
  X,
} from '@phosphor-icons/react';

export interface ChalkPlatformIconProps {
  name: string;
  className?: string;
  'aria-hidden'?: boolean;
}

type PlatformKey =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'threads'
  | 'github'
  | 'email'
  | 'telegram'
  | 'reddit'
  | 'x'
  | 'locket'
  | 'spotify'
  | 'globe';

const PLATFORM_ALIASES: Record<string, PlatformKey> = {
  instagram: 'instagram',
  ig: 'instagram',
  facebook: 'facebook',
  fb: 'facebook',
  tiktok: 'tiktok',
  youtube: 'youtube',
  yt: 'youtube',
  threads: 'threads',
  github: 'github',
  gh: 'github',
  email: 'email',
  mail: 'email',
  mailto: 'email',
  telegram: 'telegram',
  tg: 'telegram',
  reddit: 'reddit',
  x: 'x',
  twitter: 'x',
  locket: 'locket',
  spotify: 'spotify',
  globe: 'globe',
  web: 'globe',
  website: 'globe',
  default: 'globe',
};

function normalizePlatform(raw: string): PlatformKey {
  const key = raw.trim().toLowerCase();
  return PLATFORM_ALIASES[key] ?? 'globe';
}

const BASE_SVG_PROPS: SVGProps<SVGSVGElement> = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.75',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

/**
 * Hand-drawn chalk-line vector platform glyphs rendered strictly with currentColor
 * and rounded stroke endpoints for Nocturne Chalk legibility.
 */
export function ChalkPlatformIcon({
  name,
  className = 'w-5 h-5',
  'aria-hidden': ariaHidden = true,
}: ChalkPlatformIconProps) {
  const platform = normalizePlatform(name);

  return (
    <svg {...BASE_SVG_PROPS} className={className} aria-hidden={ariaHidden}>
      {platform === 'instagram' && (
        <>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
          <circle cx="12" cy="12" r="3.8" />
          <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" stroke="none" />
        </>
      )}

      {platform === 'facebook' && (
        <>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
          <path d="M13.5 20.5v-7h2.4l.4-2.8h-2.8V9c0-.8.3-1.4 1.5-1.4h1.4V5.1c-.3 0-1.1-.1-2.1-.1-2.1 0-3.5 1.3-3.5 3.6v2.1H8.5v2.8h2.3v7" />
        </>
      )}

      {platform === 'tiktok' && (
        <path d="M14.5 4v10.2a3.7 3.7 0 1 1-2.8-3.6M14.5 4c.8 2.2 2.4 3.6 4.7 3.9" />
      )}

      {platform === 'youtube' && (
        <>
          <rect x="2.8" y="5.2" width="18.4" height="13.6" rx="3.8" />
          <polygon points="10.2,9.2 15.8,12 10.2,14.8" fill="currentColor" stroke="none" />
        </>
      )}

      {platform === 'threads' && (
        <path d="M15.8 11.4c-.2-2.7-1.7-4.2-4-4.2-2.1 0-3.7 1.3-4.1 3.3M15.8 11.4c.1 2.4-.9 4.7-3.6 4.7-1.6 0-2.8-.9-2.8-2.2 0-1.5 1.4-2.4 3.4-2.4 1.5 0 2.7.5 3.4 1.4M19.8 12a7.8 7.8 0 1 1-2.4-5.6" />
      )}

      {platform === 'github' && (
        <path d="M9.5 19.2c-3.8 1.2-3.8-2-5.3-2.4m10.6 4.4v-3.2a2.7 2.7 0 0 0-.8-2.1c2.6-.3 5.3-1.3 5.3-5.8a4.5 4.5 0 0 0-1.2-3.1 4.2 4.2 0 0 0-.1-3.1s-1-.3-3.2 1.2a11 11 0 0 0-5.8 0C6.9 3.6 5.9 3.9 5.9 3.9a4.2 4.2 0 0 0-.1 3.1 4.5 4.5 0 0 0-1.2 3.1c0 4.5 2.7 5.5 5.3 5.8a2.7 2.7 0 0 0-.8 2.1v3.2" />
      )}

      {platform === 'email' && (
        <>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path d="M4.2 7l7.8 5.8L19.8 7" />
        </>
      )}

      {platform === 'telegram' && (
        <path d="M20.4 4.6 3.6 11.1c-.9.3-.8 1.6.1 1.9l4.2 1.3 1.7 4.7c.3.8 1.4.9 1.9.2l2.3-3 4.2 3c.7.5 1.7.1 1.9-.8l2.1-12.6c.2-.9-.7-1.6-1.6-1.2ZM8.3 14.1l8.6-5.8" />
      )}

      {platform === 'reddit' && (
        <>
          <circle cx="12" cy="13.5" r="6.3" />
          <path d="M12 7.2 13.6 4l3.1.8" />
          <circle cx="17.8" cy="5.1" r="1.2" />
          <circle cx="6.2" cy="11.2" r="1.3" />
          <circle cx="17.8" cy="11.2" r="1.3" />
          <circle cx="9.8" cy="13" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="14.2" cy="13" r="0.8" fill="currentColor" stroke="none" />
          <path d="M9.7 16.2c.7.6 1.5.9 2.3.9s1.6-.3 2.3-.9" />
        </>
      )}

      {platform === 'x' && (
        <>
          <path d="M4.5 4.5 19.5 19.5" />
          <path d="M19.5 4.5 4.5 19.5" />
        </>
      )}

      {platform === 'locket' && (
        <>
          <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
          <path d="M12 15.8s-4.2-2.6-4.2-5.3a2.4 2.4 0 0 1 4.2-1.5 2.4 2.4 0 0 1 4.2 1.5c0 2.7-4.2 5.3-4.2 5.3Z" />
        </>
      )}

      {platform === 'spotify' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M7.6 9.7c2.9-.8 6.2-.6 8.9.7" />
          <path d="M8.3 12.6c2.4-.6 5-.4 7.2.6" />
          <path d="M9.1 15.3c1.8-.4 3.8-.3 5.4.5" />
        </>
      )}

      {platform === 'globe' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.8 12h16.4" />
          <path d="M12 3.5c2.5 2.4 3.8 5.3 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.3-3.8-8.5s1.3-6.1 3.8-8.5Z" />
        </>
      )}
    </svg>
  );
}

export {
  ArrowUp as ChalkArrowUpIcon,
  Check as ChalkCheckIcon,
  Copy as ChalkCopyIcon,
  Export as ChalkExternalIcon,
  Globe as ChalkGlobeIcon,
  Link as ChalkLinkIcon,
  Lock as ChalkLockIcon,
  QrCode as ChalkQrIcon,
  ShareNetwork as ChalkShareIcon,
  SpeakerHigh as ChalkSoundOnIcon,
  SpeakerSlash as ChalkSoundOffIcon,
  X as ChalkCloseIcon,
};
