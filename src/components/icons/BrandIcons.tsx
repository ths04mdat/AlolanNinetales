import type { SVGProps } from 'react';
import {
  AlignLeft,
  Award,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Link as LinkIcon,
  Lock,
  Mail,
  MessageCircle,
  MoreVertical,
  Music,
  Phone,
  Play,
  QrCode,
  Share,
  ShoppingBag,
  Snowflake,
  Unlock,
  Users,
  Video,
  X as CloseX,
} from 'lucide-react';

export interface IconProps {
  className?: string;
}

export const SUPPORTED_PLATFORM_NAMES = [
  'instagram',
  'facebook',
  'tiktok',
  'youtube',
  'threads',
  'x',
  'github',
  'reddit',
  'telegram',
  'locket',
  'discord',
  'linkedin',
  'twitch',
  'pinterest',
  'spotify',
  'soundcloud',
  'apple-music',
  'notion',
  'figma',
  'behance',
  'dribbble',
  'zalo',
  'whatsapp',
  'messenger',
  'email',
  'globe',
  'award',
  'file',
] as const;

/**
 * Minimalist Alolan Ninetales nine-tail frost crest emblem.
 * Uses subtle radial tail plumes around a soft buttercream-frost core.
 */
export function AlolanCrestIcon({ className = 'w-5 h-5', ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      <g stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 4.5 C17.8 8.2, 17.6 11.4, 16 14.5" />
        <path d="M23.5 6.8 C22.1 10.4, 20.1 12.6, 17.1 14.8" />
        <path d="M27.4 13.2 C24.1 14.8, 21 15.6, 17.7 15.9" />
        <path d="M26.2 21.1 C22.5 20.3, 19.9 18.9, 17.5 16.9" />
        <path d="M20.8 26.6 C18.9 23.2, 17.7 20.5, 16.6 17.6" />
        <path d="M11.2 26.6 C13.1 23.2, 14.3 20.5, 15.4 17.6" />
        <path d="M5.8 21.1 C9.5 20.3, 12.1 18.9, 14.5 16.9" />
        <path d="M4.6 13.2 C7.9 14.8, 11 15.6, 14.3 15.9" />
        <path d="M8.5 6.8 C9.9 10.4, 11.9 12.6, 14.9 14.8" />
      </g>
      <circle cx="16" cy="16" r="2.6" fill="#F6E5AF" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" />
    </svg>
  );
}

function FacebookIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M14.4 20.5v-7.6h2.55l.38-2.96H14.4V8.05c0-.86.24-1.44 1.47-1.44h1.57V3.96c-.27-.04-1.2-.12-2.29-.12-2.27 0-3.82 1.38-3.82 3.92v2.18H8.76v2.96h2.57v7.6h3.07Z"
        fill="currentColor"
      />
    </svg>
  );
}

function TikTokIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M15.8 3.5c.38 2.2 1.82 3.72 3.95 4.02v2.7c-1.48-.05-2.83-.5-3.95-1.26v5.72a5.25 5.25 0 1 1-4.53-5.2v2.78a2.55 2.55 0 1 0 1.83 2.45V3.5h2.7Z"
        fill="currentColor"
      />
    </svg>
  );
}

function YouTubeIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20.6 6.7a2.62 2.62 0 0 0-1.84-1.85C17.13 4.4 12 4.4 12 4.4s-5.13 0-6.76.45A2.62 2.62 0 0 0 3.4 6.7C2.96 8.34 2.96 12 2.96 12s0 3.66.44 5.3a2.62 2.62 0 0 0 1.84 1.85c1.63.45 6.76.45 6.76.45s5.13 0 6.76-.45a2.62 2.62 0 0 0 1.84-1.85c.44-1.64.44-5.3.44-5.3s0-3.66-.44-5.3ZM10.15 15.2V8.8l5.6 3.2-5.6 3.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ThreadsIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M16.1 10.9c-.17-2.4-1.52-3.75-3.8-3.75-1.54 0-2.74.66-3.36 1.78M12.2 14.95c1.92 0 2.98-1.05 2.98-2.47 0-1.26-.96-2.12-2.44-2.12-1.36 0-2.32.78-2.32 1.85 0 1.01.82 1.72 2.13 1.72.83 0 1.54-.27 2.02-.75m1.33-2.28c1.92.86 2.86 2.31 2.86 4.02 0 3.12-2.6 5.2-6.56 5.2-4.48 0-7.45-3.04-7.45-8.11 0-5.08 2.98-8.12 7.52-8.12 4.1 0 6.72 2.31 7.06 6.13"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M17.9 4h2.8l-6.12 7 7.2 9h-5.64l-4.42-5.78L6.67 20H3.86l6.55-7.49L3.5 4h5.78l3.99 5.28L17.9 4Zm-.98 14.33h1.55L8.43 5.58H6.77l10.15 12.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function GitHubIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.75a9.25 9.25 0 0 0-2.92 18.03c.46.08.63-.2.63-.44v-1.7c-2.57.56-3.11-1.09-3.11-1.09-.42-1.06-1.02-1.35-1.02-1.35-.84-.57.06-.56.06-.56.92.07 1.41.95 1.41.95.82 1.41 2.16 1 2.69.77.08-.6.32-1 .58-1.23-2.05-.23-4.2-1.03-4.2-4.56 0-1.01.36-1.83.95-2.48-.1-.23-.41-1.17.09-2.44 0 0 .78-.25 2.55.95a8.8 8.8 0 0 1 4.64 0c1.77-1.2 2.54-.95 2.54-.95.5 1.27.19 2.21.1 2.44.59.65.94 1.47.94 2.48 0 3.54-2.16 4.33-4.22 4.55.33.29.63.86.63 1.73v2.56c0 .25.17.53.64.44A9.25 9.25 0 0 0 12 2.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function RedditIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="17.8" cy="5.2" r="1.4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8.2 13.5 4.4l2.9.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="5.2" cy="11.6" r="1.7" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="18.8" cy="11.6" r="1.7" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="12" cy="14" rx="7.2" ry="5.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9.4" cy="13.2" r="1.1" fill="currentColor" />
      <circle cx="14.6" cy="13.2" r="1.1" fill="currentColor" />
      <path d="M9.4 16.3c.75.7 1.63 1.02 2.6 1.02s1.85-.32 2.6-1.02" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TelegramIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M20.4 4.8 3.6 11.4c-.75.3-.73 1.02-.14 1.24l4.3 1.44 1.64 5.05c.2.55.37.76.76.76.39 0 .56-.18.78-.4l2.06-2 4.28 3.16c.79.44 1.36.21 1.56-.73l2.74-12.92c.28-1.15-.44-1.67-1.18-1.2Zm-3.18 3.62-7.35 6.64-.28 3.06-1.1-3.52 8.73-6.18Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SpotifyIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7.6 9.7c3-.85 6.42-.62 9.15.65" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.4 12.8c2.45-.68 5.2-.48 7.45.55" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M9.2 15.7c1.9-.48 4.02-.32 5.75.45" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function LocketIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 20.2s-7-4.55-7-10.2A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 7 3.2c0 5.65-7 10.2-7 10.2Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function DiscordIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M18.93 5.8A14.5 14.5 0 0 0 15.2 4.6l-.35.72a13.4 13.4 0 0 0-5.7 0L8.8 4.6a14.5 14.5 0 0 0-3.73 1.2C2.7 9.4 2.05 12.92 2.38 16.4a14.8 14.8 0 0 0 4.55 2.32l.73-1.2a9.4 9.4 0 0 1-1.45-.7l.35-.27c2.8 1.31 5.86 1.31 8.88 0l.35.27a9.4 9.4 0 0 1-1.45.7l.73 1.2a14.8 14.8 0 0 0 4.55-2.32c.39-4.03-.66-7.52-2.69-10.6ZM9.32 14.25c-.86 0-1.57-.8-1.57-1.78s.7-1.78 1.57-1.78c.88 0 1.59.8 1.57 1.78 0 .98-.7 1.78-1.57 1.78Zm5.36 0c-.86 0-1.57-.8-1.57-1.78s.7-1.78 1.57-1.78c.88 0 1.59.8 1.57 1.78 0 .98-.7 1.78-1.57 1.78Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LinkedInIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.4" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="8.1" cy="8.4" r="1.15" fill="currentColor" />
      <path d="M8.1 11.2v5.6M11.6 16.8v-5.6m0 2.1c0-1.2.88-2.1 2.05-2.1 1.18 0 1.95.88 1.95 2.18v3.42" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TwitchIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4.5 3.8h15.5v10.2l-3.9 3.9h-3.4l-2.5 2.5H8.4v-2.5H4.5V3.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M11 8.1v3.8M15 8.1v3.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function PinterestIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M10.4 18.6 11.7 13m-.8-1.4c-.5-.6-.5-1.9.3-2.9.9-1.1 2.8-1.3 4-.4 1.2.9 1.3 2.8.5 4.2-.8 1.3-2.4 1.7-3.4 1.1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SoundCloudIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M11.6 16.8h6.2a2.7 2.7 0 0 0 .3-5.38 4.4 4.4 0 0 0-8.46-1.26M3.5 13.5v3.3M6 12v4.8M8.6 10.6v6.2"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AppleMusicIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10 15.8V9.2l6-1.3v6.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8.6" cy="16" r="1.5" fill="currentColor" />
      <circle cx="14.6" cy="14.6" r="1.5" fill="currentColor" />
    </svg>
  );
}

function NotionIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.8 16.2V8.2l6.4 8V8.2" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FigmaIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M9.5 3.5h2.5v5H9.5a2.5 2.5 0 0 1 0-5Zm0 5H12v5H9.5a2.5 2.5 0 0 1 0-5Zm0 5H12v2.5a2.5 2.5 0 1 1-2.5-2.5ZM12 3.5h2.5a2.5 2.5 0 0 1 0 5H12v-5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="14.5" cy="11" r="2.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function BehanceIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3.8 16.4V7.6h4.1a2.1 2.1 0 0 1 0 4.2H3.8m0 0h4.5a2.3 2.3 0 0 1 0 4.6H3.8M15 8.5h4.2M14.2 13.8h6c0-1.9-1.2-3.1-3-3.1s-3 1.3-3 3.1c0 1.8 1.2 2.9 3.1 2.9 1.1 0 2-.4 2.6-1.1"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DribbbleIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.2 3.7c3.1 4.1 5.1 9.5 5.9 16.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M3.2 10.7c5.6.2 10.8-.8 15.7-3.4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M5.6 18.5c3-4.1 7.6-5.7 15.3-4.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

function ZaloIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 3.8c4.9 0 8.8 3.4 8.8 7.6 0 4.2-3.9 7.6-8.8 7.6-1.35 0-2.64-.26-3.79-.73L4.4 19.6l.96-3.04A7.2 7.2 0 0 1 3.2 11.4c0-4.2 3.9-7.6 8.8-7.6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.9 9h6.2l-6.2 5.4h6.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WhatsAppIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 3.5a8.5 8.5 0 0 0-7.35 12.76L3.6 20.4l4.26-1.02A8.5 8.5 0 1 0 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9.4 8.7c.25 0 .48.14.6.38l.7 1.4c.1.22.07.48-.08.66l-.48.55c.57.95 1.35 1.72 2.3 2.3l.55-.48c.18-.15.44-.18.66-.08l1.4.7c.24.12.38.35.38.6v.62c0 .58-.48 1.04-1.06.98-2.96-.28-5.58-2.9-5.86-5.86-.06-.58.4-1.07.99-1.07h.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function MessengerIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 3.6c-4.86 0-8.8 3.64-8.8 8.13 0 2.55 1.28 4.82 3.28 6.31v2.96l2.97-1.63c.8.22 1.66.34 2.55.34 4.86 0 8.8-3.64 8.8-8.13C20.8 7.24 16.86 3.6 12 3.6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m8.2 13.6 2.85-3.05 2.02 1.75 2.73-1.75-2.85 3.05-2.02-1.75L8.2 13.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Renders a crisp monochrome platform, content, or utility icon by normalized identifier.
 */
export function PlatformIcon({
  name,
  className = 'w-5 h-5',
}: {
  name?: string;
  className?: string;
}) {
  const key = (name ?? 'globe').trim().toLowerCase().replace(/\s+/g, '-');

  switch (key) {
    case 'instagram':
      return <InstagramIcon className={className} />;
    case 'facebook':
      return <FacebookIcon className={className} />;
    case 'tiktok':
      return <TikTokIcon className={className} />;
    case 'youtube':
      return <YouTubeIcon className={className} />;
    case 'threads':
      return <ThreadsIcon className={className} />;
    case 'x':
    case 'twitter':
      return <XIcon className={className} />;
    case 'github':
      return <GitHubIcon className={className} />;
    case 'reddit':
      return <RedditIcon className={className} />;
    case 'telegram':
      return <TelegramIcon className={className} />;
    case 'spotify':
      return <SpotifyIcon className={className} />;
    case 'locket':
      return <LocketIcon className={className} />;
    case 'discord':
      return <DiscordIcon className={className} />;
    case 'linkedin':
      return <LinkedInIcon className={className} />;
    case 'twitch':
      return <TwitchIcon className={className} />;
    case 'pinterest':
      return <PinterestIcon className={className} />;
    case 'soundcloud':
      return <SoundCloudIcon className={className} />;
    case 'apple-music':
    case 'applemusic':
      return <AppleMusicIcon className={className} />;
    case 'notion':
      return <NotionIcon className={className} />;
    case 'figma':
      return <FigmaIcon className={className} />;
    case 'behance':
      return <BehanceIcon className={className} />;
    case 'dribbble':
      return <DribbbleIcon className={className} />;
    case 'zalo':
      return <ZaloIcon className={className} />;
    case 'whatsapp':
      return <WhatsAppIcon className={className} />;
    case 'messenger':
      return <MessengerIcon className={className} />;
    case 'email':
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    case 'award':
    case 'trophy':
      return <Award className={className} aria-hidden="true" />;
    case 'file':
    case 'document':
    case 'pdf':
      return <FileText className={className} aria-hidden="true" />;
    case 'phone':
    case 'tel':
    case 'contact':
      return <Phone className={className} aria-hidden="true" />;
    case 'sms':
    case 'message':
      return <MessageCircle className={className} aria-hidden="true" />;
    case 'calendar':
    case 'event':
      return <Calendar className={className} aria-hidden="true" />;
    case 'commerce':
    case 'shop':
    case 'shopping-bag':
    case 'store':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'music':
    case 'audio':
      return <Music className={className} aria-hidden="true" />;
    case 'video':
      return <Video className={className} aria-hidden="true" />;
    case 'image':
    case 'media':
      return <ImageIcon className={className} aria-hidden="true" />;
    case 'text':
    case 'note':
      return <AlignLeft className={className} aria-hidden="true" />;
    case 'link':
      return <LinkIcon className={className} aria-hidden="true" />;
    case 'alolan':
    case 'ninetales':
    case 'crest':
      return <AlolanCrestIcon className={className} />;
    case 'globe':
    case 'web':
    case 'website':
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}

export {
  Award as AwardIcon,
  Calendar as CalendarIcon,
  Check as CheckIcon,
  CloseX as CloseIcon,
  Copy as CopyIcon,
  Download as DownloadIcon,
  ExternalLink as ExternalLinkIcon,
  FileText as FileIcon,
  Globe as GlobeIcon,
  LinkIcon,
  Lock as LockIcon,
  Mail as MailIcon,
  MoreVertical as MoreDotsIcon,
  Phone as PhoneIcon,
  Play as PlayIcon,
  QrCode as QrCodeIcon,
  Share as ShareIcon,
  ShoppingBag as ShoppingBagIcon,
  Snowflake as SnowflakeIcon,
  Unlock as UnlockIcon,
  Users as UsersIcon,
};
