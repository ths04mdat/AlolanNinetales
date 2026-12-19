import type { ContactMeta, EventMeta, FileMeta } from '../types/config';
import { sanitizeExternalUrl } from './configValidation';

export type SmartEmbedProvider =
  | 'spotify'
  | 'youtube'
  | 'soundcloud'
  | 'vimeo'
  | 'apple-music'
  | 'figma'
  | 'google-maps'
  | 'codepen'
  | 'web';

export interface SmartEmbedResult {
  provider: SmartEmbedProvider;
  embedUrl: string;
  providerLabel: string;
}

export type FilePreviewKind = 'pdf' | 'audio' | 'video' | 'image' | 'text' | 'download';

export interface FileInspectionResult {
  extension: string;
  badge: string;
  previewKind: FilePreviewKind;
  fileName: string;
}

export interface ShareTarget {
  id: string;
  label: string;
  href: string | null;
  action: 'copy' | 'messenger' | 'link';
}

export interface CountdownResult {
  isPast: boolean;
  label: string;
}

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico', 'svg']);
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'yaml', 'yml', 'xml']);

/**
 * Escapes text values per RFC 2426 (vCard 3.0) and RFC 5545 (iCalendar) while preserving UTF-8.
 */
function escapeRfcText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

function inferPreviewKind(extension: string): FilePreviewKind {
  if (extension === 'pdf') return 'pdf';
  if (AUDIO_EXTENSIONS.has(extension)) return 'audio';
  if (VIDEO_EXTENSIONS.has(extension)) return 'video';
  if (IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (TEXT_EXTENSIONS.has(extension)) return 'text';
  return 'download';
}

/**
 * Detects known embed providers from an external HTTP(S) URL and converts it into a
 * normalized iframe-ready embed URL. Returns `null` for unsafe, non-HTTP(S), or invalid URLs.
 */
export function detectSmartEmbed(url: string): SmartEmbedResult | null {
  const safeUrl = sanitizeExternalUrl(url);
  if (!safeUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // Spotify
  if (host === 'open.spotify.com') {
    const cleanPath = path.replace(/^\/intl-[a-z0-9-]+(?=\/)/i, '');
    const match = cleanPath.match(/^\/(?:embed\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/i);
    if (match) {
      return {
        provider: 'spotify',
        embedUrl: `https://open.spotify.com/embed/${match[1].toLowerCase()}/${match[2]}`,
        providerLabel: 'Spotify',
      };
    }
  }

  // YouTube
  if (host === 'youtu.be') {
    const match = path.match(/^\/([A-Za-z0-9_-]+)/);
    if (match) {
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${match[1]}`,
        providerLabel: 'YouTube',
      };
    }
  }

  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    const listId = parsed.searchParams.get('list');
    const videoId = parsed.searchParams.get('v');

    if (path === '/playlist' && listId) {
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        providerLabel: 'YouTube',
      };
    }

    if (path === '/watch' && videoId) {
      const listQuery = listId ? `?list=${encodeURIComponent(listId)}` : '';
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}${listQuery}`,
        providerLabel: 'YouTube',
      };
    }

    if (path === '/embed/videoseries' && listId) {
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        providerLabel: 'YouTube',
      };
    }

    const pathMatch = path.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]+)/);
    if (pathMatch) {
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${pathMatch[1]}`,
        providerLabel: 'YouTube',
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match =
      host === 'player.vimeo.com'
        ? path.match(/^\/video\/(\d+)/)
        : path.match(/\/(\d+)(?:\/|$)/);
    if (match) {
      return {
        provider: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        providerLabel: 'Vimeo',
      };
    }
  }

  // SoundCloud
  if (
    host === 'soundcloud.com' ||
    host === 'www.soundcloud.com' ||
    host === 'm.soundcloud.com' ||
    host === 'w.soundcloud.com'
  ) {
    const embedUrl =
      host === 'w.soundcloud.com' && path.startsWith('/player')
        ? safeUrl
        : `https://w.soundcloud.com/player/?url=${encodeURIComponent(safeUrl)}&color=%23f5d061&auto_play=false&show_teaser=true`;
    return {
      provider: 'soundcloud',
      embedUrl,
      providerLabel: 'SoundCloud',
    };
  }

  // Apple Music
  if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
    return {
      provider: 'apple-music',
      embedUrl: `https://embed.music.apple.com${path}${parsed.search}`,
      providerLabel: 'Apple Music',
    };
  }

  // Figma
  if (host === 'figma.com' || host === 'www.figma.com' || host === 'embed.figma.com') {
    const embedUrl =
      host === 'embed.figma.com' || path.startsWith('/embed')
        ? safeUrl
        : `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(safeUrl)}`;
    return {
      provider: 'figma',
      embedUrl,
      providerLabel: 'Figma',
    };
  }

  // Google Maps
  if (
    host === 'maps.google.com' ||
    ((host === 'google.com' || host === 'www.google.com') && path.startsWith('/maps')) ||
    host === 'maps.app.goo.gl' ||
    (host === 'goo.gl' && path.startsWith('/maps'))
  ) {
    if (path.startsWith('/maps/embed') || parsed.searchParams.get('output') === 'embed') {
      return {
        provider: 'google-maps',
        embedUrl: safeUrl,
        providerLabel: 'Google Maps',
      };
    }

    const q = parsed.searchParams.get('q');
    const embedUrl = q
      ? `https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`
      : `https://maps.google.com/maps?q=${encodeURIComponent(safeUrl)}&output=embed`;
    return {
      provider: 'google-maps',
      embedUrl,
      providerLabel: 'Google Maps',
    };
  }

  // CodePen
  if (host === 'codepen.io' || host === 'www.codepen.io') {
    const match = path.match(/^\/([^/]+)\/(?:pen|full|details|embed)\/([^/]+)/);
    if (match) {
      return {
        provider: 'codepen',
        embedUrl: `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result`,
        providerLabel: 'CodePen',
      };
    }
  }

  return {
    provider: 'web',
    embedUrl: safeUrl,
    providerLabel: 'Web',
  };
}

/**
 * Inspects a file URL or relative path (with optional `FileMeta` overrides) to determine
 * its filename, uppercase badge, extension, and in-app preview mode.
 */
export function inspectFileUrl(url: string, explicitMeta?: FileMeta): FileInspectionResult {
  const trimmed = (url || '').trim();
  let pathOnly: string;

  if (/^https?:/i.test(trimmed)) {
    try {
      pathOnly = new URL(trimmed).pathname;
    } catch {
      pathOnly = '';
    }
  } else {
    pathOnly = trimmed.split('#')[0].split('?')[0];
  }

  const segments = pathOnly.split('/').filter(Boolean);
  const rawLastSegment = segments[segments.length - 1] ?? '';

  let decodedName = rawLastSegment;
  try {
    decodedName = decodeURIComponent(rawLastSegment);
  } catch {
    decodedName = rawLastSegment;
  }

  const fileName = explicitMeta?.fileName?.trim() || decodedName || 'file';

  const explicitExt = explicitMeta?.extension?.trim().replace(/^\./, '').toLowerCase();
  const extractExt = (name: string): string => {
    const dotIdx = name.lastIndexOf('.');
    if (dotIdx > 0 && dotIdx < name.length - 1) {
      return name.slice(dotIdx + 1).toLowerCase();
    }
    return '';
  };

  const extension = explicitExt || extractExt(fileName) || extractExt(decodedName);
  const badge = extension ? extension.toUpperCase() : 'FILE';
  const previewKind = explicitMeta?.previewKind ?? inferPreviewKind(extension);

  return {
    extension,
    badge,
    previewKind,
    fileName,
  };
}

/**
 * Generates an RFC 2426 vCard 3.0 payload preserving Vietnamese UTF-8 and escaping special characters.
 */
export function generateVCard(contact: ContactMeta, fallbackName: string): string {
  const fullName = contact.name?.trim() || fallbackName.trim() || 'Contact';
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeRfcText(fullName)}`,
    `N:;${escapeRfcText(fullName)};;;`,
  ];

  if (contact.org?.trim()) {
    lines.push(`ORG:${escapeRfcText(contact.org.trim())}`);
  }
  if (contact.role?.trim()) {
    lines.push(`TITLE:${escapeRfcText(contact.role.trim())}`);
  }
  if (contact.phone?.trim()) {
    lines.push(`TEL;TYPE=CELL:${escapeRfcText(contact.phone.trim())}`);
  }
  if (contact.email?.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeRfcText(contact.email.trim())}`);
  }
  if (contact.website?.trim()) {
    const safeWebsite = sanitizeExternalUrl(contact.website.trim());
    if (safeWebsite) {
      lines.push(`URL:${safeWebsite}`);
    }
  }
  if (contact.note?.trim()) {
    lines.push(`NOTE:${escapeRfcText(contact.note.trim())}`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * Generates an RFC 5545 `.ics` calendar event preserving Vietnamese UTF-8 and escaping special characters.
 */
export function generateIcsCalendar(event: EventMeta, title: string): string {
  const start = new Date(event.startIso);
  if (Number.isNaN(start.getTime())) {
    throw new RangeError('Invalid event startIso date');
  }

  const parsedEnd = event.endIso ? new Date(event.endIso) : null;
  const end =
    parsedEnd && !Number.isNaN(parsedEnd.getTime())
      ? parsedEnd
      : new Date(start.getTime() + 60 * 60 * 1000);

  const dtStart = formatIcsUtc(start);
  const dtEnd = formatIcsUtc(end);
  const dtStamp = formatIcsUtc(new Date());
  const summary = title.trim() || 'Event';
  const uidSlug = summary
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'event';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ToQGer Rainbow Line//BioLink//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${dtStart}-${uidSlug}@toqger-rainbow-line.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeRfcText(summary)}`,
  ];

  if (event.location?.trim()) {
    lines.push(`LOCATION:${escapeRfcText(event.location.trim())}`);
  }
  if (event.description?.trim()) {
    lines.push(`DESCRIPTION:${escapeRfcText(event.description.trim())}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Builds the 8 share targets for the Share Modal with properly URL-encoded parameters.
 * Messenger uses `action: 'messenger'` with `href: null` so desktop never opens broken Facebook dialogs.
 */
export function buildShareTargets(url: string, title: string): ShareTarget[] {
  const safeUrl = sanitizeExternalUrl(url) ?? '';
  const cleanTitle = title.trim();
  const encodedUrl = encodeURIComponent(safeUrl);
  const encodedTitle = encodeURIComponent(cleanTitle);
  const encodedCombined = encodeURIComponent(
    [cleanTitle, safeUrl].filter(Boolean).join(' '),
  );
  const encodedEmailBody = encodeURIComponent(
    [cleanTitle, safeUrl].filter(Boolean).join('\n'),
  );

  return [
    {
      id: 'copy',
      label: 'Copy link',
      href: null,
      action: 'copy',
    },
    {
      id: 'x',
      label: 'X',
      href: safeUrl
        ? `https://x.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`
        : null,
      action: 'link',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: safeUrl
        ? `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`
        : null,
      action: 'link',
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: safeUrl ? `https://wa.me/?text=${encodedCombined}` : null,
      action: 'link',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: safeUrl
        ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`
        : null,
      action: 'link',
    },
    {
      id: 'messenger',
      label: 'Messenger',
      href: null,
      action: 'messenger',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: safeUrl
        ? `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`
        : null,
      action: 'link',
    },
    {
      id: 'email',
      label: 'Email',
      href: safeUrl
        ? `mailto:?subject=${encodedTitle}&body=${encodedEmailBody}`
        : null,
      action: 'link',
    },
  ];
}

/**
 * Formats a countdown label relative to `now` (defaults to current time).
 */
export function formatCountdown(isoDate: string, now: Date = new Date()): CountdownResult {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) {
    return { isPast: false, label: 'Invalid date' };
  }

  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { isPast: true, label: 'Event started' };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  if (totalSeconds === 0) {
    return { isPast: false, label: 'Starting soon' };
  }

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return { isPast: false, label: `${days}d ${hours}h ${minutes}m` };
  }
  if (hours > 0) {
    return { isPast: false, label: `${hours}h ${minutes}m` };
  }
  if (minutes > 0) {
    return { isPast: false, label: `${minutes}m ${seconds}s` };
  }
  return { isPast: false, label: `${seconds}s` };
}
