import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeImageUrl } from '../src/lib/configValidation';
import {
  makeSyncAccountKey,
  normalizeSocialHandle,
  normalizeSocialPlatform,
} from '../src/lib/socialSync';
import type {
  ConnectedProfileRef,
  LiveSyncEntry,
  LiveSyncPayload,
  ProfileConfig,
} from '../src/types/config';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(SCRIPT_DIR, '..');
const CONFIG_PATH = resolve(ROOT_DIR, 'src/data/profile.config.json');
const OUTPUT_PATH = resolve(ROOT_DIR, 'public/assets/live-sync.json');

interface SyncTarget {
  platform: string;
  handle: string;
}

function collectConfirmedTargets(config: ProfileConfig): SyncTarget[] {
  const seen = new Map<string, SyncTarget>();

  const register = (ref?: ConnectedProfileRef) => {
    if (!ref || ref.confirmed !== true) return;
    const platform = normalizeSocialPlatform(ref.platform);
    const handle = normalizeSocialHandle(ref.handle);
    if (!platform || !handle) return;

    const key = makeSyncAccountKey(platform, handle);
    if (!seen.has(key)) {
      seen.set(key, { platform, handle });
    }
  };

  register(config.profile?.connectedAvatar);
  for (const follower of config.followers ?? []) {
    register(follower.connectedAccount);
  }
  for (const section of config.sections ?? []) {
    for (const item of section.items ?? []) {
      register(item.connectedAccount);
    }
  }

  return Array.from(seen.values());
}

async function fetchJsonSafe(
  url: string,
  headers?: Record<string, string>,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'alolan-ninetales-sync/1.0',
        ...headers,
      },
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
    return json as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function syncGitHub(handle: string, now: string): Promise<LiveSyncEntry | null> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const data = await fetchJsonSafe(
    `https://api.github.com/users/${encodeURIComponent(handle)}`,
    token
      ? {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
        }
      : { Accept: 'application/vnd.github+json' },
  );
  if (!data) return null;

  const avatarUrl =
    typeof data.avatar_url === 'string'
      ? (sanitizeImageUrl(data.avatar_url) ?? undefined)
      : undefined;
  const followersCount =
    typeof data.followers === 'number' && Number.isFinite(data.followers) && data.followers >= 0
      ? Math.round(data.followers)
      : undefined;
  const displayBio =
    typeof data.bio === 'string' && data.bio.trim() ? data.bio.trim().slice(0, 280) : undefined;

  return {
    key: makeSyncAccountKey('github', handle),
    platform: 'github',
    handle,
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(followersCount !== undefined ? { followersCount } : {}),
    ...(displayBio ? { displayBio } : {}),
    updatedAt: now,
    source: 'github',
  };
}

async function syncReddit(handle: string, now: string): Promise<LiveSyncEntry | null> {
  const json = await fetchJsonSafe(
    `https://www.reddit.com/user/${encodeURIComponent(handle)}/about.json`,
  );
  const data =
    json && typeof json.data === 'object' && json.data !== null
      ? (json.data as Record<string, unknown>)
      : null;
  if (!data) return null;

  const rawIcon =
    typeof data.icon_img === 'string'
      ? data.icon_img.replaceAll('&amp;', '&')
      : typeof data.snoovatar_img === 'string'
        ? data.snoovatar_img.replaceAll('&amp;', '&')
        : '';
  const avatarUrl = rawIcon ? (sanitizeImageUrl(rawIcon) ?? undefined) : undefined;

  const sub =
    typeof data.subreddit === 'object' && data.subreddit !== null
      ? (data.subreddit as Record<string, unknown>)
      : null;
  const followersCount =
    sub && typeof sub.subscribers === 'number' && Number.isFinite(sub.subscribers) && sub.subscribers >= 0
      ? Math.round(sub.subscribers)
      : undefined;
  const displayBio =
    sub && typeof sub.public_description === 'string' && sub.public_description.trim()
      ? sub.public_description.trim().slice(0, 280)
      : undefined;

  return {
    key: makeSyncAccountKey('reddit', handle),
    platform: 'reddit',
    handle,
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(followersCount !== undefined ? { followersCount } : {}),
    ...(displayBio ? { displayBio } : {}),
    updatedAt: now,
    source: 'reddit',
  };
}

async function syncYouTube(handle: string, now: string): Promise<LiveSyncEntry | null> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) return null;

  const queryParam = /^UC[A-Za-z0-9_-]+$/.test(handle)
    ? `id=${encodeURIComponent(handle)}`
    : `forHandle=${encodeURIComponent(handle)}`;
  const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${queryParam}&key=${encodeURIComponent(apiKey)}`;

  const json = await fetchJsonSafe(url);
  const items = Array.isArray(json?.items) ? json.items : [];
  const first = items[0] as Record<string, unknown> | undefined;
  if (!first) return null;

  const snippet =
    typeof first.snippet === 'object' && first.snippet !== null
      ? (first.snippet as Record<string, unknown>)
      : null;
  const statistics =
    typeof first.statistics === 'object' && first.statistics !== null
      ? (first.statistics as Record<string, unknown>)
      : null;

  const thumbs =
    snippet && typeof snippet.thumbnails === 'object' && snippet.thumbnails !== null
      ? (snippet.thumbnails as Record<string, Record<string, unknown>>)
      : null;
  const rawThumb =
    (typeof thumbs?.high?.url === 'string' && thumbs.high.url) ||
    (typeof thumbs?.medium?.url === 'string' && thumbs.medium.url) ||
    (typeof thumbs?.default?.url === 'string' && thumbs.default.url) ||
    '';
  const avatarUrl = rawThumb ? (sanitizeImageUrl(rawThumb) ?? undefined) : undefined;

  const parsedSubs =
    statistics && typeof statistics.subscriberCount === 'string'
      ? Number(statistics.subscriberCount)
      : NaN;
  const followersCount =
    Number.isFinite(parsedSubs) && parsedSubs >= 0 ? Math.round(parsedSubs) : undefined;
  const displayBio =
    snippet && typeof snippet.description === 'string' && snippet.description.trim()
      ? snippet.description.trim().slice(0, 280)
      : undefined;

  return {
    key: makeSyncAccountKey('youtube', handle),
    platform: 'youtube',
    handle,
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(followersCount !== undefined ? { followersCount } : {}),
    ...(displayBio ? { displayBio } : {}),
    updatedAt: now,
    source: 'youtube-api',
  };
}

async function syncMetaGraph(
  platform: 'instagram' | 'facebook',
  handle: string,
  now: string,
): Promise<LiveSyncEntry | null> {
  const token = process.env.META_GRAPH_TOKEN?.trim();
  if (!token) return null;

  const explicitId =
    platform === 'instagram'
      ? process.env.META_IG_USER_ID?.trim()
      : process.env.META_FB_PAGE_ID?.trim();
  const targetNode = explicitId || handle;

  const fields =
    platform === 'instagram'
      ? 'followers_count,profile_picture_url,biography'
      : 'followers_count,fan_count,picture.type(large){url}';
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(targetNode)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;

  const data = await fetchJsonSafe(url);
  if (!data) return null;

  const rawPicture =
    typeof data.profile_picture_url === 'string'
      ? data.profile_picture_url
      : typeof (data.picture as { data?: { url?: unknown } } | undefined)?.data?.url === 'string'
        ? ((data.picture as { data: { url: string } }).data.url)
        : '';
  const avatarUrl = rawPicture ? (sanitizeImageUrl(rawPicture) ?? undefined) : undefined;

  const rawCount =
    typeof data.followers_count === 'number'
      ? data.followers_count
      : typeof data.fan_count === 'number'
        ? data.fan_count
        : NaN;
  const followersCount =
    Number.isFinite(rawCount) && rawCount >= 0 ? Math.round(rawCount) : undefined;
  const displayBio =
    typeof data.biography === 'string' && data.biography.trim()
      ? data.biography.trim().slice(0, 280)
      : undefined;

  return {
    key: makeSyncAccountKey(platform, handle),
    platform,
    handle,
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(followersCount !== undefined ? { followersCount } : {}),
    ...(displayBio ? { displayBio } : {}),
    updatedAt: now,
    source: 'meta-graph',
  };
}

function areAccountMapsEqual(
  a: Record<string, LiveSyncEntry>,
  b: Record<string, LiveSyncEntry>,
): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;

  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (key !== keysB[i]) return false;
    const entryA = a[key];
    const entryB = b[key];
    if (
      entryA.platform !== entryB.platform ||
      entryA.handle !== entryB.handle ||
      entryA.avatarUrl !== entryB.avatarUrl ||
      entryA.followersCount !== entryB.followersCount ||
      entryA.displayBio !== entryB.displayBio ||
      entryA.source !== entryB.source
    ) {
      return false;
    }
  }
  return true;
}

async function readPreviousPayload(): Promise<LiveSyncPayload> {
  try {
    const raw = await readFile(OUTPUT_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LiveSyncPayload>;
    if (
      parsed &&
      typeof parsed.updatedAt === 'string' &&
      typeof parsed.accounts === 'object' &&
      parsed.accounts !== null
    ) {
      return {
        updatedAt: parsed.updatedAt,
        accounts: parsed.accounts,
      };
    }
  } catch {
    // Missing or unreadable previous snapshot; start fresh.
  }
  return {
    updatedAt: new Date().toISOString(),
    accounts: {},
  };
}

async function main(): Promise<void> {
  const configRaw = await readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw) as ProfileConfig;
  const previous = await readPreviousPayload();
  const now = new Date().toISOString();
  const targets = collectConfirmedTargets(config);

  const nextAccounts: Record<string, LiveSyncEntry> = { ...previous.accounts };

  for (const target of targets) {
    let synced: LiveSyncEntry | null = null;

    if (target.platform === 'github') {
      synced = await syncGitHub(target.handle, now);
    } else if (target.platform === 'reddit') {
      synced = await syncReddit(target.handle, now);
    } else if (target.platform === 'youtube') {
      synced = await syncYouTube(target.handle, now);
    } else if (target.platform === 'instagram' || target.platform === 'facebook') {
      synced = await syncMetaGraph(target.platform, target.handle, now);
    }

    if (synced) {
      nextAccounts[synced.key] = synced;
    }
  }

  const sortedAccounts: Record<string, LiveSyncEntry> = {};
  for (const key of Object.keys(nextAccounts).sort()) {
    sortedAccounts[key] = nextAccounts[key];
  }

  const unchanged = areAccountMapsEqual(previous.accounts, sortedAccounts);
  const payload: LiveSyncPayload = {
    updatedAt: unchanged ? previous.updatedAt : now,
    accounts: sortedAccounts,
  };

  await writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(
    `Synced ${Object.keys(sortedAccounts).length} account(s) to public/assets/live-sync.json (${
      unchanged ? 'unchanged' : 'updated'
    }).`,
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Failed to sync profiles: ${message}`);
  process.exit(1);
});
