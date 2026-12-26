import { sanitizeExternalUrl } from './sanitize';

export type EmbedProvider =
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
  provider: EmbedProvider;
  providerLabel: string;
  embedUrl: string;
  aspectRatio: '16/9' | '4/3' | 'compact';
  sandbox: string;
  allow: string;
}

export type SharePlatform =
  | 'x'
  | 'facebook'
  | 'whatsapp'
  | 'telegram'
  | 'reddit'
  | 'linkedin'
  | 'threads'
  | 'email';

export interface ShareTarget {
  id: SharePlatform;
  label: string;
  href: string;
}

const TRUSTED_SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-presentation';
const GENERIC_WEB_SANDBOX = 'allow-scripts allow-popups';
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/g;

function matchesHost(hostname: string, domain: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === domain || lower.endsWith(`.${domain}`);
}

function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHAR_RE, '').trim();
}

function isHttpUrl(parsed: URL): boolean {
  const proto = parsed.protocol.toLowerCase();
  return proto === 'https:' || proto === 'http:';
}

function matchSpotify(parsed: URL): SmartEmbedResult | null {
  if (!matchesHost(parsed.hostname, 'open.spotify.com')) return null;
  const segments = parsed.pathname.split('/').filter(Boolean);
  const offset = segments[0]?.startsWith('intl-') ? 1 : 0;
  const isAlreadyEmbed = segments[offset] === 'embed';
  const kindIdx = isAlreadyEmbed ? offset + 1 : offset;
  const kind = segments[kindIdx];
  const id = segments[kindIdx + 1];
  const validKinds = new Set(['track', 'album', 'playlist', 'artist', 'episode', 'show']);
  if (!kind || !id || !validKinds.has(kind) || !/^[A-Za-z0-9]+$/.test(id)) return null;
  return {
    provider: 'spotify',
    providerLabel: 'Spotify',
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}`,
    aspectRatio: 'compact',
    sandbox: TRUSTED_SANDBOX,
    allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
  };
}

function matchYouTube(parsed: URL): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  const isShortHost = matchesHost(host, 'youtu.be');
  const isMainHost = matchesHost(host, 'youtube.com') || matchesHost(host, 'youtube-nocookie.com');
  if (!isShortHost && !isMainHost) return null;

  let embedUrl: string | null = null;
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (isShortHost) {
    const id = segments[0];
    if (id && /^[A-Za-z0-9_-]{6,32}$/.test(id)) {
      embedUrl = `https://www.youtube-nocookie.com/embed/${id}`;
    }
  } else if (parsed.pathname === '/watch') {
    const videoId = parsed.searchParams.get('v');
    const listId = parsed.searchParams.get('list');
    if (videoId && /^[A-Za-z0-9_-]{6,32}$/.test(videoId)) {
      embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
      if (listId && /^[A-Za-z0-9_-]{6,64}$/.test(listId)) {
        embedUrl += `?list=${encodeURIComponent(listId)}`;
      }
    }
  } else if (parsed.pathname === '/playlist') {
    const listId = parsed.searchParams.get('list');
    if (listId && /^[A-Za-z0-9_-]{6,64}$/.test(listId)) {
      embedUrl = `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}`;
    }
  } else if (
    segments.length >= 2 &&
    ['embed', 'shorts', 'live'].includes(segments[0] ?? '') &&
    /^[A-Za-z0-9_-]{6,32}$/.test(segments[1] ?? '')
  ) {
    embedUrl = `https://www.youtube-nocookie.com/embed/${segments[1]}`;
  }

  if (!embedUrl) return null;
  return {
    provider: 'youtube',
    providerLabel: 'YouTube',
    embedUrl,
    aspectRatio: '16/9',
    sandbox: TRUSTED_SANDBOX,
    allow: 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen',
  };
}

function matchSoundCloud(parsed: URL, safeUrl: string): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  if (!matchesHost(host, 'soundcloud.com')) return null;

  let embedUrl: string;
  if (host === 'w.soundcloud.com' && parsed.pathname.startsWith('/player')) {
    const innerUrl = sanitizeExternalUrl(parsed.searchParams.get('url') ?? '');
    if (!innerUrl) return null;
    embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(innerUrl)}&auto_play=false&hide_related=true&show_comments=false`;
  } else {
    if (parsed.pathname === '/' || parsed.pathname.length < 2) return null;
    embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(safeUrl)}&auto_play=false&hide_related=true&show_comments=false`;
  }

  return {
    provider: 'soundcloud',
    providerLabel: 'SoundCloud',
    embedUrl,
    aspectRatio: 'compact',
    sandbox: TRUSTED_SANDBOX,
    allow: 'autoplay; encrypted-media',
  };
}

function matchVimeo(parsed: URL): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  if (!matchesHost(host, 'vimeo.com')) return null;
  const segments = parsed.pathname.split('/').filter(Boolean);
  const candidate =
    host === 'player.vimeo.com' && segments[0] === 'video' ? segments[1] : segments[segments.length - 1];
  if (!candidate || !/^\d{3,15}$/.test(candidate)) return null;
  return {
    provider: 'vimeo',
    providerLabel: 'Vimeo',
    embedUrl: `https://player.vimeo.com/video/${candidate}`,
    aspectRatio: '16/9',
    sandbox: TRUSTED_SANDBOX,
    allow: 'autoplay; fullscreen; picture-in-picture',
  };
}

function matchAppleMusic(parsed: URL): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  if (host !== 'music.apple.com' && host !== 'embed.music.apple.com') return null;
  if (parsed.pathname === '/' || parsed.pathname.length < 2) return null;
  return {
    provider: 'apple-music',
    providerLabel: 'Apple Music',
    embedUrl: `https://embed.music.apple.com${parsed.pathname}${parsed.search}`,
    aspectRatio: 'compact',
    sandbox: TRUSTED_SANDBOX,
    allow: 'autoplay; encrypted-media; fullscreen',
  };
}

function matchFigma(parsed: URL, safeUrl: string): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  if (!matchesHost(host, 'figma.com')) return null;
  let embedUrl: string | null = null;
  if (host === 'embed.figma.com') {
    embedUrl = `https://embed.figma.com${parsed.pathname}${parsed.search}`;
  } else if (/^\/(file|design|proto|board|slides|deck)\//.test(parsed.pathname)) {
    embedUrl = `https://www.figma.com/embed?embed_host=ths04&url=${encodeURIComponent(safeUrl)}`;
  }
  if (!embedUrl) return null;
  return {
    provider: 'figma',
    providerLabel: 'Figma',
    embedUrl,
    aspectRatio: '16/9',
    sandbox: TRUSTED_SANDBOX,
    allow: 'fullscreen',
  };
}

function matchGoogleMaps(parsed: URL, safeUrl: string): SmartEmbedResult | null {
  const host = parsed.hostname.toLowerCase();
  const isMapsHost =
    host === 'maps.google.com' || (matchesHost(host, 'google.com') && parsed.pathname.startsWith('/maps'));
  if (!isMapsHost) return null;

  let embedUrl: string;
  if (parsed.pathname.startsWith('/maps/embed') || parsed.searchParams.get('output') === 'embed') {
    embedUrl = safeUrl;
  } else {
    const queryParam = parsed.searchParams.get('q');
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/);
    let queryText = queryParam;
    if (!queryText && placeMatch?.[1]) {
      try {
        queryText = decodeURIComponent(placeMatch[1]).replace(/\+/g, ' ');
      } catch {
        queryText = placeMatch[1];
      }
    }
    embedUrl = queryText
      ? `https://maps.google.com/maps?q=${encodeURIComponent(queryText)}&output=embed`
      : `https://maps.google.com/maps?q=${encodeURIComponent(safeUrl)}&output=embed`;
  }

  return {
    provider: 'google-maps',
    providerLabel: 'Google Maps',
    embedUrl,
    aspectRatio: '4/3',
    sandbox: TRUSTED_SANDBOX,
    allow: 'fullscreen',
  };
}

function matchCodePen(parsed: URL): SmartEmbedResult | null {
  if (!matchesHost(parsed.hostname, 'codepen.io')) return null;
  const match = parsed.pathname.match(/^\/([A-Za-z0-9_-]+)\/(?:pen|full|details|embed)\/([A-Za-z0-9_-]+)\/?$/);
  if (!match) return null;
  return {
    provider: 'codepen',
    providerLabel: 'CodePen',
    embedUrl: `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result`,
    aspectRatio: '16/9',
    sandbox: TRUSTED_SANDBOX,
    allow: 'fullscreen',
  };
}

export function detectSmartEmbed(url: string): SmartEmbedResult | null {
  const safeUrl = sanitizeExternalUrl(url);
  if (!safeUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return null;
  }
  if (!isHttpUrl(parsed)) return null;

  return (
    matchSpotify(parsed) ??
    matchYouTube(parsed) ??
    matchSoundCloud(parsed, safeUrl) ??
    matchVimeo(parsed) ??
    matchAppleMusic(parsed) ??
    matchFigma(parsed, safeUrl) ??
    matchGoogleMaps(parsed, safeUrl) ??
    matchCodePen(parsed) ?? {
      provider: 'web',
      providerLabel: parsed.hostname.replace(/^www\./i, ''),
      embedUrl: safeUrl,
      aspectRatio: '16/9',
      sandbox: GENERIC_WEB_SANDBOX,
      allow: '',
    }
  );
}

export function buildShareTargets(url: string, title: string): ShareTarget[] {
  const safeUrl = sanitizeExternalUrl(url);
  if (!safeUrl) return [];
  let parsed: URL;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return [];
  }
  if (!isHttpUrl(parsed)) return [];

  const cleanTitle = stripControlChars(title);
  const encodedUrl = encodeURIComponent(safeUrl);
  const encodedTitle = encodeURIComponent(cleanTitle);
  const combinedText = cleanTitle ? `${cleanTitle} ${safeUrl}` : safeUrl;
  const encodedCombined = encodeURIComponent(combinedText);

  return [
    { id: 'x', label: 'X', href: `https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodedCombined}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}` },
    { id: 'reddit', label: 'Reddit', href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}` },
    { id: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { id: 'threads', label: 'Threads', href: `https://www.threads.net/intent/post?text=${encodedCombined}` },
    { id: 'email', label: 'Email', href: `mailto:?subject=${encodedTitle}&body=${encodedCombined}` },
  ];
}
