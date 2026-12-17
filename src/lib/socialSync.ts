import type {
  ConnectedProfileRef,
  LiveSyncEntry,
  ProfileConfig,
} from '../types/config';
import {
  resolveAssetUrl,
  sanitizeImageUrl,
  sanitizeSyncEndpointUrl,
} from './configValidation';

export const CONNECTABLE_PLATFORMS = [
  'facebook',
  'instagram',
  'tiktok',
  'youtube',
  'threads',
  'github',
  'x',
  'reddit',
  'telegram',
] as const;

export type ConnectablePlatform = (typeof CONNECTABLE_PLATFORMS)[number];

export interface ConnectionVerificationResult {
  ok: boolean;
  avatarUrl?: string;
  followersCount?: number;
  displayBio?: string;
  source: 'github' | 'reddit' | 'unavatar' | 'static';
  note?: string;
}

const SUPPORTED_PLATFORM_SET = new Set<string>(CONNECTABLE_PLATFORMS);
const SAFE_HANDLE_RE = /^[A-Za-z0-9._-]+$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: string }).name === 'AbortError'
  );
}

/**
 * Normalizes platform aliases (`twitter` -> `x`, `ig` -> `instagram`, etc.) into lowercase identifiers.
 */
export function normalizeSocialPlatform(platform: string): string {
  const lower = platform.trim().toLowerCase();
  if (lower === 'twitter') return 'x';
  if (lower === 'ig') return 'instagram';
  if (lower === 'fb') return 'facebook';
  if (lower === 'gh') return 'github';
  if (lower === 'yt') return 'youtube';
  return lower;
}

/**
 * Normalizes and validates a social profile handle or YouTube channel ID.
 * Returns `null` for empty, path-traversal, query/scheme-injected, or invalid handles.
 */
export function normalizeSocialHandle(rawHandle: string): string | null {
  if (typeof rawHandle !== 'string') return null;
  let cleaned = rawHandle.trim().replace(/^@+/, '').replace(/\/+$/, '');
  if (!cleaned || cleaned.length > 120) return null;
  if (/^\.+$/.test(cleaned) || cleaned.includes('..') || !SAFE_HANDLE_RE.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Creates a deterministic case-insensitive lookup key (`<platform>:<handle>`).
 */
export function makeSyncAccountKey(platform: string, handle: string): string {
  const normPlatform = normalizeSocialPlatform(platform);
  const normHandle = normalizeSocialHandle(handle) ?? handle.trim().replace(/^@+/, '');
  return `${normPlatform}:${normHandle.toLowerCase()}`;
}

/**
 * Builds a sanitized public avatar URL for supported social platforms, or `null` if invalid/unsupported.
 */
export function buildPublicAvatarUrl(platform: string, handle: string): string | null {
  const normPlatform = normalizeSocialPlatform(platform);
  if (!SUPPORTED_PLATFORM_SET.has(normPlatform)) return null;

  const cleanHandle = normalizeSocialHandle(handle);
  if (!cleanHandle) return null;

  const rawUrl =
    normPlatform === 'github'
      ? `https://avatars.githubusercontent.com/${encodeURIComponent(cleanHandle)}`
      : `https://unavatar.io/${normPlatform}/${encodeURIComponent(cleanHandle)}`;

  return sanitizeImageUrl(rawUrl);
}

/**
 * Attempts to extract `{ platform, handle }` from a profile destination URL for Studio quick-fill.
 */
export function extractSocialFromUrl(
  rawUrl?: string,
): { platform: string; handle: string } | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  const safe = sanitizeSyncEndpointUrl(rawUrl);
  if (!safe) return null;

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return null;

    let platform: string | null = null;
    let rawHandle: string | null = null;

    if (host === 'github.com') {
      platform = 'github';
      rawHandle = segments[0];
    } else if (host === 'instagram.com') {
      platform = 'instagram';
      rawHandle = segments[0];
    } else if (host === 'facebook.com' || host === 'fb.com') {
      platform = 'facebook';
      rawHandle = segments[0] === 'profile.php' ? null : segments[0];
    } else if (host === 'tiktok.com') {
      platform = 'tiktok';
      rawHandle = segments[0];
    } else if (host === 'threads.com' || host === 'threads.net') {
      platform = 'threads';
      rawHandle = segments[0];
    } else if (host === 'x.com' || host === 'twitter.com') {
      platform = 'x';
      rawHandle = segments[0];
    } else if (host === 't.me' || host === 'telegram.me') {
      platform = 'telegram';
      rawHandle = segments[0];
    } else if (host === 'reddit.com' || host === 'old.reddit.com') {
      if ((segments[0] === 'user' || segments[0] === 'u') && segments[1]) {
        platform = 'reddit';
        rawHandle = segments[1];
      }
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (segments[0] === 'channel' && segments[1]) {
        platform = 'youtube';
        rawHandle = segments[1];
      } else if (segments[0]?.startsWith('@')) {
        platform = 'youtube';
        rawHandle = segments[0];
      }
    }

    if (!platform || !rawHandle) return null;
    const cleanHandle = normalizeSocialHandle(rawHandle);
    if (!cleanHandle) return null;
    return { platform, handle: cleanHandle };
  } catch {
    return null;
  }
}

function sanitizeFollowersCount(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    return undefined;
  }
  return Math.round(raw);
}

function sanitizeBio(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, 280) : undefined;
}

function sanitizeRedditAvatar(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const unescaped = raw.replaceAll('&amp;', '&');
  return sanitizeImageUrl(unescaped);
}

function sanitizeLiveSyncEntry(rawKey: string, raw: unknown): LiveSyncEntry | null {
  if (!isPlainRecord(raw)) return null;

  const fallbackParts = rawKey.includes(':')
    ? rawKey.split(':', 2)
    : rawKey.includes('/')
      ? rawKey.split('/', 2)
      : ['', ''];

  const rawPlatform =
    typeof raw.platform === 'string' && raw.platform.trim()
      ? raw.platform
      : fallbackParts[0];
  const rawHandle =
    typeof raw.handle === 'string' && raw.handle.trim()
      ? raw.handle
      : fallbackParts[1];

  const normPlatform = normalizeSocialPlatform(rawPlatform);
  const cleanHandle = normalizeSocialHandle(rawHandle);
  if (!normPlatform || !cleanHandle) return null;

  const avatarUrl =
    typeof raw.avatarUrl === 'string' ? (sanitizeImageUrl(raw.avatarUrl) ?? undefined) : undefined;
  const followersCount = sanitizeFollowersCount(raw.followersCount);
  const displayBio = sanitizeBio(raw.displayBio);
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt
      : new Date().toISOString();
  const source =
    typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : 'static';

  return {
    key: makeSyncAccountKey(normPlatform, cleanHandle),
    platform: normPlatform,
    handle: cleanHandle,
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(followersCount !== undefined ? { followersCount } : {}),
    ...(displayBio ? { displayBio } : {}),
    updatedAt,
    source,
  };
}

function mergeSnapshotEntry(
  target: Record<string, LiveSyncEntry>,
  incoming: LiveSyncEntry,
): void {
  const existing = target[incoming.key];
  if (!existing) {
    target[incoming.key] = incoming;
    return;
  }

  target[incoming.key] = {
    ...existing,
    ...incoming,
    avatarUrl: incoming.avatarUrl ?? existing.avatarUrl,
    followersCount:
      incoming.followersCount !== undefined ? incoming.followersCount : existing.followersCount,
    displayBio: incoming.displayBio ?? existing.displayBio,
  };
}

function appendCacheBuster(url: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}t=${Date.now()}`;
}

async function fetchJsonPayload(
  url: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<{ status: number; data: unknown } | null> {
  if (typeof fetch !== 'function' || signal?.aborted) return null;

  try {
    const response = await fetch(url, {
      ...(signal ? { signal } : {}),
      ...(headers ? { headers } : {}),
    });
    if (!response || !response.ok) {
      return response ? { status: response.status, data: null } : null;
    }
    const data: unknown = await response.json();
    return { status: response.status, data };
  } catch {
    return null;
  }
}

async function fetchGitHubProfile(
  handle: string,
  signal?: AbortSignal,
): Promise<{ status: number; entry?: LiveSyncEntry }> {
  if (typeof fetch !== 'function' || signal?.aborted) {
    return { status: 0 };
  }

  try {
    const response = await fetch(
      `https://api.github.com/users/${encodeURIComponent(handle)}`,
      {
        signal,
        headers: { Accept: 'application/vnd.github+json' },
      },
    );
    if (!response || !response.ok) {
      return { status: response?.status ?? 0 };
    }
    const json: unknown = await response.json();
    if (!isPlainRecord(json)) {
      return { status: response.status };
    }

    const avatarUrl =
      (typeof json.avatar_url === 'string' ? sanitizeImageUrl(json.avatar_url) : null) ??
      buildPublicAvatarUrl('github', handle) ??
      undefined;
    const followersCount = sanitizeFollowersCount(json.followers);
    const displayBio = sanitizeBio(json.bio);

    return {
      status: response.status,
      entry: {
        key: makeSyncAccountKey('github', handle),
        platform: 'github',
        handle,
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(followersCount !== undefined ? { followersCount } : {}),
        ...(displayBio ? { displayBio } : {}),
        updatedAt: new Date().toISOString(),
        source: 'github',
      },
    };
  } catch (err) {
    if (isAbortError(err, signal)) {
      return { status: 0 };
    }
    return { status: 0 };
  }
}

async function fetchRedditProfile(
  handle: string,
  signal?: AbortSignal,
): Promise<{ status: number; entry?: LiveSyncEntry }> {
  if (typeof fetch !== 'function' || signal?.aborted) {
    return { status: 0 };
  }

  try {
    const response = await fetch(
      `https://www.reddit.com/user/${encodeURIComponent(handle)}/about.json`,
      { signal },
    );
    if (!response || !response.ok) {
      return { status: response?.status ?? 0 };
    }
    const json: unknown = await response.json();
    if (!isPlainRecord(json) || !isPlainRecord(json.data)) {
      return { status: response.status };
    }

    const userData = json.data;
    const subreddit = isPlainRecord(userData.subreddit) ? userData.subreddit : undefined;
    const avatarUrl =
      sanitizeRedditAvatar(userData.icon_img) ??
      sanitizeRedditAvatar(userData.snoovatar_img) ??
      buildPublicAvatarUrl('reddit', handle) ??
      undefined;
    const followersCount = sanitizeFollowersCount(subreddit?.subscribers);
    const displayBio = sanitizeBio(subreddit?.public_description);

    return {
      status: response.status,
      entry: {
        key: makeSyncAccountKey('reddit', handle),
        platform: 'reddit',
        handle,
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(followersCount !== undefined ? { followersCount } : {}),
        ...(displayBio ? { displayBio } : {}),
        updatedAt: new Date().toISOString(),
        source: 'reddit',
      },
    };
  } catch (err) {
    if (isAbortError(err, signal)) {
      return { status: 0 };
    }
    return { status: 0 };
  }
}

/**
 * Verifies a social profile handle and imports its avatar URL (plus live followers/bio where
 * open CORS endpoints support it), degrading gracefully to public avatar lookup on CORS/network blocks.
 */
export async function verifyAndFetchConnection(
  platform: string,
  handle: string,
  signal?: AbortSignal,
): Promise<ConnectionVerificationResult> {
  const normPlatform = normalizeSocialPlatform(platform);
  const cleanHandle = normalizeSocialHandle(handle);

  if (!SUPPORTED_PLATFORM_SET.has(normPlatform) || !cleanHandle) {
    return {
      ok: false,
      source: 'unavatar',
      note: 'Enter a supported platform and valid handle without spaces or special paths.',
    };
  }

  if (signal?.aborted) {
    return {
      ok: false,
      source: normPlatform === 'github' ? 'github' : normPlatform === 'reddit' ? 'reddit' : 'unavatar',
      note: 'Verification cancelled.',
    };
  }

  const publicAvatar = buildPublicAvatarUrl(normPlatform, cleanHandle);

  if (normPlatform === 'github') {
    const gh = await fetchGitHubProfile(cleanHandle, signal);
    if (signal?.aborted) {
      return { ok: false, source: 'github', note: 'Verification cancelled.' };
    }
    if (gh.status === 404) {
      return {
        ok: false,
        source: 'github',
        note: `GitHub user "${cleanHandle}" was not found (404).`,
      };
    }
    if (gh.entry) {
      return {
        ok: true,
        avatarUrl: gh.entry.avatarUrl ?? publicAvatar ?? undefined,
        followersCount: gh.entry.followersCount,
        displayBio: gh.entry.displayBio,
        source: 'github',
        note: 'Verified live via GitHub API.',
      };
    }
    if (publicAvatar) {
      return {
        ok: true,
        avatarUrl: publicAvatar,
        source: 'unavatar',
        note: 'GitHub API unavailable or rate-limited; imported public GitHub avatar.',
      };
    }
  }

  if (normPlatform === 'reddit') {
    const reddit = await fetchRedditProfile(cleanHandle, signal);
    if (signal?.aborted) {
      return { ok: false, source: 'reddit', note: 'Verification cancelled.' };
    }
    if (reddit.status === 404) {
      return {
        ok: false,
        source: 'reddit',
        note: `Reddit user "${cleanHandle}" was not found (404).`,
      };
    }
    if (reddit.entry) {
      return {
        ok: true,
        avatarUrl: reddit.entry.avatarUrl ?? publicAvatar ?? undefined,
        followersCount: reddit.entry.followersCount,
        displayBio: reddit.entry.displayBio,
        source: 'reddit',
        note: 'Verified live via Reddit profile JSON.',
      };
    }
    if (publicAvatar) {
      return {
        ok: true,
        avatarUrl: publicAvatar,
        source: 'unavatar',
        note: 'Reddit blocked browser fetch; imported public avatar lookup.',
      };
    }
  }

  if (!publicAvatar) {
    return { ok: false, source: 'unavatar', note: 'Unable to build safe avatar URL.' };
  }

  return {
    ok: true,
    avatarUrl: publicAvatar,
    source: 'unavatar',
    note: 'Connected using public avatar URL (stats refresh via GitHub Actions sync).',
  };
}

function collectLiveRefreshTargets(config: ProfileConfig): Array<{ platform: string; handle: string }> {
  const seen = new Map<string, { platform: string; handle: string }>();

  const registerRef = (ref?: ConnectedProfileRef) => {
    if (!ref || ref.confirmed !== true) return;
    if (ref.autoSyncAvatar === false && ref.autoSyncFollowers === false) return;
    const normPlatform = normalizeSocialPlatform(ref.platform);
    const cleanHandle = normalizeSocialHandle(ref.handle);
    if (!normPlatform || !cleanHandle) return;
    if (normPlatform !== 'github' && normPlatform !== 'reddit') return;

    const key = makeSyncAccountKey(normPlatform, cleanHandle);
    if (!seen.has(key)) {
      seen.set(key, { platform: normPlatform, handle: cleanHandle });
    }
  };

  registerRef(config.profile?.connectedAvatar);
  for (const follower of config.followers ?? []) {
    registerRef(follower.connectedAccount);
  }
  for (const section of config.sections ?? []) {
    for (const item of section.items ?? []) {
      registerRef(item.connectedAccount);
    }
  }

  return Array.from(seen.values());
}

async function fetchSyncFeedIntoSnapshot(
  rawUrl: string | undefined,
  resolveRelative: boolean,
  signal: AbortSignal | undefined,
): Promise<LiveSyncEntry[]> {
  if (!rawUrl || !rawUrl.trim()) return [];
  const safe = sanitizeSyncEndpointUrl(rawUrl);
  if (!safe) return [];

  const targetUrl = resolveRelative ? resolveAssetUrl(safe) : safe;
  const result = await fetchJsonPayload(appendCacheBuster(targetUrl), signal);
  if (!result || !isPlainRecord(result.data) || !isPlainRecord(result.data.accounts)) {
    return [];
  }

  const entries: LiveSyncEntry[] = [];
  for (const [key, rawEntry] of Object.entries(result.data.accounts)) {
    const clean = sanitizeLiveSyncEntry(key, rawEntry);
    if (clean) {
      entries.push(clean);
    }
  }
  return entries;
}

/**
 * Fetches live profile snapshots concurrently from `./assets/live-sync.json`, optional sanitized
 * `customSyncEndpoint`, and open browser CORS endpoints (`github`, `reddit`), silencing all
 * network/CORS/parse errors and respecting `AbortSignal`.
 */
export async function fetchLiveSyncSnapshot(
  config: ProfileConfig,
  signal?: AbortSignal,
): Promise<Record<string, LiveSyncEntry>> {
  if (typeof fetch !== 'function' || signal?.aborted) {
    return {};
  }

  const snapshot: Record<string, LiveSyncEntry> = {};
  const staticPath = config.syncSettings?.staticSyncPath ?? './assets/live-sync.json';
  const customEndpoint = config.syncSettings?.customSyncEndpoint;
  const liveTargets = collectLiveRefreshTargets(config);

  const [staticEntries, customEntries, liveResults] = await Promise.all([
    fetchSyncFeedIntoSnapshot(staticPath, true, signal),
    fetchSyncFeedIntoSnapshot(customEndpoint, false, signal),
    Promise.all(
      liveTargets.map(async ({ platform, handle }) => {
        if (platform === 'github') {
          return (await fetchGitHubProfile(handle, signal)).entry ?? null;
        }
        if (platform === 'reddit') {
          return (await fetchRedditProfile(handle, signal)).entry ?? null;
        }
        return null;
      }),
    ),
  ]);

  if (signal?.aborted) {
    return {};
  }

  for (const entry of staticEntries) {
    mergeSnapshotEntry(snapshot, entry);
  }
  for (const entry of customEntries) {
    mergeSnapshotEntry(snapshot, entry);
  }
  for (const entry of liveResults) {
    if (entry) {
      mergeSnapshotEntry(snapshot, entry);
    }
  }

  return snapshot;
}

function buildNormalizedSnapshotLookup(
  snapshot: Record<string, LiveSyncEntry>,
): Map<string, LiveSyncEntry> {
  const map = new Map<string, LiveSyncEntry>();
  if (!isPlainRecord(snapshot)) return map;

  for (const [rawKey, rawEntry] of Object.entries(snapshot)) {
    const clean = sanitizeLiveSyncEntry(rawKey, rawEntry);
    if (!clean) continue;
    map.set(clean.key, clean);
  }
  return map;
}

/**
 * Merges a sanitized live-sync snapshot onto `ProfileConfig`, updating only `confirmed: true`
 * profile avatars, follower accounts, and link thumbnails according to their auto-sync flags
 * while preserving original local fallback assets.
 */
export function applyLiveSyncToConfig(
  config: ProfileConfig,
  snapshot: Record<string, LiveSyncEntry>,
): ProfileConfig {
  const lookup = buildNormalizedSnapshotLookup(snapshot);
  if (lookup.size === 0) {
    return config;
  }

  const findMatch = (ref?: ConnectedProfileRef): LiveSyncEntry | undefined => {
    if (!ref || ref.confirmed !== true) return undefined;
    return lookup.get(makeSyncAccountKey(ref.platform, ref.handle));
  };

  let nextProfile = config.profile;
  const profileMatch = findMatch(config.profile.connectedAvatar);
  if (profileMatch && config.profile.connectedAvatar) {
    const allowAvatar = config.profile.connectedAvatar.autoSyncAvatar !== false;
    const nextAvatar =
      allowAvatar && profileMatch.avatarUrl ? profileMatch.avatarUrl : config.profile.avatarUrl;
    const nextFallback =
      allowAvatar && profileMatch.avatarUrl && profileMatch.avatarUrl !== config.profile.avatarUrl
        ? config.profile.fallbackAvatarUrl ?? config.profile.avatarUrl
        : config.profile.fallbackAvatarUrl;

    nextProfile = {
      ...config.profile,
      avatarUrl: nextAvatar,
      ...(nextFallback ? { fallbackAvatarUrl: nextFallback } : {}),
      connectedAvatar: {
        ...config.profile.connectedAvatar,
        lastSyncedAt: profileMatch.updatedAt,
      },
    };
  }

  const nextFollowers = config.followers.map((account) => {
    const match = findMatch(account.connectedAccount);
    if (!match || !account.connectedAccount) return account;

    const allowFollowers = account.connectedAccount.autoSyncFollowers !== false;
    const allowAvatar = account.connectedAccount.autoSyncAvatar !== false;
    const nextCount =
      allowFollowers && match.followersCount !== undefined
        ? match.followersCount
        : account.count;
    const nextAvatar =
      allowAvatar && match.avatarUrl ? match.avatarUrl : account.avatarUrl;
    const nextFallback =
      allowAvatar && match.avatarUrl && account.avatarUrl && match.avatarUrl !== account.avatarUrl
        ? account.fallbackAvatarUrl ?? account.avatarUrl
        : account.fallbackAvatarUrl;

    return {
      ...account,
      count: nextCount,
      ...(nextAvatar ? { avatarUrl: nextAvatar } : {}),
      ...(nextFallback ? { fallbackAvatarUrl: nextFallback } : {}),
      connectedAccount: {
        ...account.connectedAccount,
        lastSyncedAt: match.updatedAt,
      },
    };
  });

  const nextSections = config.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      const match = findMatch(item.connectedAccount);
      if (!match || !item.connectedAccount) return item;

      const allowAvatar = item.connectedAccount.autoSyncAvatar !== false;
      const nextThumb =
        allowAvatar && match.avatarUrl ? match.avatarUrl : item.thumbnailUrl;
      const nextFallback =
        allowAvatar &&
        match.avatarUrl &&
        item.thumbnailUrl &&
        match.avatarUrl !== item.thumbnailUrl
          ? item.fallbackThumbnailUrl ?? item.thumbnailUrl
          : item.fallbackThumbnailUrl;

      return {
        ...item,
        ...(nextThumb ? { thumbnailUrl: nextThumb } : {}),
        ...(nextFallback ? { fallbackThumbnailUrl: nextFallback } : {}),
        connectedAccount: {
          ...item.connectedAccount,
          lastSyncedAt: match.updatedAt,
        },
      };
    }),
  }));

  return {
    ...config,
    profile: nextProfile,
    followers: nextFollowers,
    sections: nextSections,
  };
}
