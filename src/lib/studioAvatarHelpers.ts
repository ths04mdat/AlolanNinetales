import type { LinkItem, SiteConfig } from '../../shared/schema';
import type { SyncedAvatarRow } from './studioApiClient';

export interface InferredSocialAccount {
  platform: string;
  handle: string;
}

export interface ResolvedAvatarTarget extends InferredSocialAccount {
  source: 'connected' | 'url';
}

export interface AvatarPlatformHint {
  supported: boolean;
  note?: string;
}

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const UNSAFE_HANDLE_RE = /[\/\\?#%\s]/;
const PLACEHOLDER_HANDLES = new Set(['handle', 'yourhandle', 'username']);

const RESERVED_PATHS: Record<string, ReadonlySet<string>> = {
  github: new Set([
    'orgs', 'topics', 'settings', 'explore', 'marketplace', 'sponsors',
    'features', 'pricing', 'login', 'signup', 'join', 'about', 'collections',
    'events', 'notifications', 'pulls', 'issues', 'new', 'search',
  ]),
  instagram: new Set([
    'p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'direct', 'tv', 'about', 'developer',
  ]),
  facebook: new Set([
    'profile.php', 'share', 'sharer', 'sharer.php', 'watch', 'groups', 'events',
    'pages', 'marketplace', 'photo', 'photo.php', 'reel', 'videos', 'login', 'help',
  ]),
  tiktok: new Set(['video', 'tag', 'music', 'discover', 'explore', 'live', 'upload', 'login']),
  threads: new Set(['t', 'post', 'search', 'activity', 'login']),
  telegram: new Set(['s', 'c', 'joinchat', 'addstickers', 'share', 'iv', 'proxy', 'setlanguage']),
  x: new Set([
    'home', 'explore', 'search', 'notifications', 'messages', 'i', 'intent',
    'share', 'hashtag', 'settings', 'compose', 'login', 'signup', 'tos', 'privacy',
  ]),
  locket: new Set(['invite', 'login', 'download', 'privacy', 'terms']),
};

function cleanHandle(raw: string): string | null {
  const trimmed = raw.trim().replace(/^@+/, '');
  if (
    !trimmed ||
    trimmed.length > 120 ||
    CONTROL_CHAR_RE.test(trimmed) ||
    UNSAFE_HANDLE_RE.test(trimmed) ||
    trimmed.includes('..') ||
    trimmed === '.'
  ) {
    return null;
  }
  return trimmed;
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, '');
}

export function inferSocialAccountFromUrl(rawUrl?: string): InferredSocialAccount | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = normalizeHost(parsed.hostname);
  const segments = parsed.pathname
    .split('/')
    .map((segment) => {
      try {
        return decodeURIComponent(segment).trim();
      } catch {
        return segment.trim();
      }
    })
    .filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  const first = segments[0]!;
  const second = segments[1];

  if (host === 'github.com') {
    if (segments.length !== 1 || RESERVED_PATHS.github.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'github', handle } : null;
  }

  if (host === 'instagram.com') {
    if (segments.length !== 1 || RESERVED_PATHS.instagram.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'instagram', handle } : null;
  }

  if (host === 'facebook.com' || host === 'fb.com') {
    if (segments.length !== 1 || RESERVED_PATHS.facebook.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'facebook', handle } : null;
  }

  if (host === 'tiktok.com') {
    if (segments.length !== 1 || RESERVED_PATHS.tiktok.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'tiktok', handle } : null;
  }

  if (host === 'threads.com' || host === 'threads.net') {
    if (segments.length !== 1 || RESERVED_PATHS.threads.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'threads', handle } : null;
  }

  if (host === 'youtube.com') {
    if (first.startsWith('@') && segments.length === 1) {
      const handle = cleanHandle(first);
      return handle ? { platform: 'youtube', handle } : null;
    }
    if (
      (first.toLowerCase() === 'channel' || first.toLowerCase() === 'c' || first.toLowerCase() === 'user') &&
      second &&
      segments.length === 2
    ) {
      const handle = cleanHandle(second);
      return handle ? { platform: 'youtube', handle } : null;
    }
    return null;
  }

  if (host === 't.me' || host === 'telegram.me' || host === 'telegram.dog') {
    if (segments.length !== 1 || first.startsWith('+') || RESERVED_PATHS.telegram.has(first.toLowerCase())) {
      return null;
    }
    const handle = cleanHandle(first);
    return handle ? { platform: 'telegram', handle } : null;
  }

  if (host === 'reddit.com' || host === 'old.reddit.com') {
    if ((first.toLowerCase() === 'user' || first.toLowerCase() === 'u') && second && segments.length === 2) {
      const handle = cleanHandle(second);
      return handle ? { platform: 'reddit', handle } : null;
    }
    return null;
  }

  if (host === 'x.com' || host === 'twitter.com') {
    if (segments.length !== 1 || RESERVED_PATHS.x.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'x', handle } : null;
  }

  if (host === 'locket.cam') {
    if (segments.length !== 1 || RESERVED_PATHS.locket.has(first.toLowerCase())) return null;
    const handle = cleanHandle(first);
    return handle ? { platform: 'locket', handle } : null;
  }

  return null;
}

export function resolveAvatarTarget(
  item: Pick<LinkItem, 'connectedAccount' | 'url'>,
): ResolvedAvatarTarget | null {
  const inferred = inferSocialAccountFromUrl(item.url);
  const rawPlatform = item.connectedAccount?.platform.trim().toLowerCase() ?? '';
  const rawHandle = item.connectedAccount?.handle ? cleanHandle(item.connectedAccount.handle) : null;

  if (rawPlatform && rawHandle) {
    const isPlaceholder = PLACEHOLDER_HANDLES.has(rawHandle.toLowerCase());
    if (!isPlaceholder || !inferred) {
      return { platform: rawPlatform, handle: rawHandle, source: 'connected' };
    }
  }

  return inferred ? { ...inferred, source: 'url' } : null;
}

export function getAvatarPlatformHint(platform: string): AvatarPlatformHint {
  const normalized = platform.trim().toLowerCase();
  if (normalized === 'locket') {
    return {
      supported: false,
      note: 'Locket does not expose a public avatar API — upload a thumbnail image manually.',
    };
  }
  if (normalized === 'instagram' || normalized === 'facebook' || normalized === 'threads') {
    return {
      supported: true,
      note: 'Meta platforms frequently block public server fetches; upload manually if import fails.',
    };
  }
  return { supported: true };
}

export function isSafeAvatarR2Key(r2Key: string): boolean {
  return (
    r2Key.length > 0 &&
    !r2Key.startsWith('/') &&
    !r2Key.includes('..') &&
    !r2Key.includes('\\') &&
    !CONTROL_CHAR_RE.test(r2Key)
  );
}

export function buildAvatarAccountKey(platform: string, handle: string): string | null {
  const clean = cleanHandle(handle);
  const plat = platform.trim().toLowerCase();
  if (!plat || !clean) {
    return null;
  }
  return `${plat}:${clean.toLowerCase()}`;
}

export function mergeSyncedAvatarRow(
  prev: readonly SyncedAvatarRow[],
  next: SyncedAvatarRow,
): SyncedAvatarRow[] {
  const key = next.accountKey.toLowerCase();
  return [next, ...prev.filter((row) => row.accountKey.toLowerCase() !== key)];
}

export function hydrateConfigWithSyncedAvatars(
  config: SiteConfig,
  syncedAvatars: readonly SyncedAvatarRow[],
): SiteConfig {
  if (syncedAvatars.length === 0) {
    return config;
  }

  const byKey = new Map<string, SyncedAvatarRow>();
  for (const row of syncedAvatars) {
    byKey.set(row.accountKey.toLowerCase(), row);
  }

  let changed = false;
  const nextSections = config.sections.map((section) => {
    let sectionChanged = false;
    const nextItems = section.items.map((item) => {
      const account = item.connectedAccount;
      if (!account) return item;
      const key = buildAvatarAccountKey(account.platform, account.handle);
      if (!key) return item;
      const row = byKey.get(key);
      if (
        !row ||
        !isSafeAvatarR2Key(row.r2Key) ||
        (row.status !== 'ok' && row.status !== 'stale')
      ) {
        return item;
      }

      const nextThumbUrl = `/media/${row.r2Key}`;
      const nextSyncedAt = row.lastChangedAt || account.lastSyncedAt;
      if (item.thumbnailUrl === nextThumbUrl && account.lastSyncedAt === nextSyncedAt) {
        return item;
      }

      sectionChanged = true;
      changed = true;
      return {
        ...item,
        thumbnailUrl: nextThumbUrl,
        fallbackThumbnailUrl: item.fallbackThumbnailUrl ?? item.thumbnailUrl,
        connectedAccount: {
          ...account,
          lastSyncedAt: nextSyncedAt,
        },
      };
    });

    return sectionChanged ? { ...section, items: nextItems } : section;
  });

  return changed ? { ...config, sections: nextSections } : config;
}
