import { getConfig } from './configRepo';
import type { SiteConfig } from '../../shared/schema';
import type { Env } from '../types';

export interface SyncedAvatarRow {
  accountKey: string;
  platform: string;
  handle: string;
  r2Key: string;
  contentType: string;
  sourceHash: string | null;
  sourceProvider: string;
  lastCheckedAt: string;
  lastChangedAt: string;
  status: 'ok' | 'stale' | 'error';
  errorReason?: string;
}

export interface AvatarSyncReport {
  checkedAt: string;
  total: number;
  updated: number;
  unchanged: number;
  stale: number;
  failed: number;
  results: SyncedAvatarRow[];
}

interface SyncedAvatarDbRow {
  account_key: string;
  platform: string;
  handle: string;
  r2_key: string;
  content_type: string;
  source_hash: string | null;
  source_provider: string;
  last_checked_at: string;
  last_changed_at: string;
  status: string;
}

type AllowedAvatarMime = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/gif';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_OG_HTML_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const PLATFORM_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const UNSAFE_HANDLE_RE = /[\/\\?#%\s]/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{20,}$/;
const META_TAG_RE = /<meta\b[^>]*>/gi;
const ATTR_RE = /\b(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const TELEGRAM_GENERIC_LOGO_RE = /telegram\.org\/img\/t_logo|telegram-logo/i;

const MIME_TO_EXT: Record<AllowedAvatarMime, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
};

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function mapDbRow(row: SyncedAvatarDbRow): SyncedAvatarRow {
  const status: SyncedAvatarRow['status'] =
    row.status === 'ok' || row.status === 'stale' ? row.status : 'error';
  return {
    accountKey: row.account_key,
    platform: row.platform,
    handle: row.handle,
    r2Key: row.r2_key,
    contentType: row.content_type,
    sourceHash: row.source_hash,
    sourceProvider: row.source_provider,
    lastCheckedAt: row.last_checked_at,
    lastChangedAt: row.last_changed_at,
    status,
  };
}

function normalizePlatformAndHandle(
  rawPlatform: string,
  rawHandle: string,
): {
  platform: string;
  cleanHandle: string;
  normalizedHandle: string;
  accountKey: string;
  safePlatform: string;
  safeHandle: string;
} | null {
  if (typeof rawPlatform !== 'string' || typeof rawHandle !== 'string') {
    return null;
  }
  const platform = rawPlatform.trim().toLowerCase();
  if (!PLATFORM_RE.test(platform)) {
    return null;
  }

  const cleanHandle = rawHandle.trim().replace(/^@+/, '');
  if (
    !cleanHandle ||
    cleanHandle.length > 120 ||
    CONTROL_CHAR_RE.test(cleanHandle) ||
    UNSAFE_HANDLE_RE.test(cleanHandle) ||
    cleanHandle.includes('..') ||
    cleanHandle === '.'
  ) {
    return null;
  }

  const normalizedHandle = cleanHandle.toLowerCase();
  const safePlatform = platform.replace(/[^a-z0-9_-]/g, '_');
  const safeHandle = normalizedHandle
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_');
  if (!safeHandle || safeHandle === '.' || safeHandle.includes('..')) {
    return null;
  }

  return {
    platform,
    cleanHandle,
    normalizedHandle,
    accountKey: `${platform}:${normalizedHandle}`,
    safePlatform,
    safeHandle,
  };
}

function buildAccountKey(platform: string, handle: string): string | null {
  const normalized = normalizePlatformAndHandle(platform, handle);
  return normalized?.accountKey ?? null;
}

function isBlockedIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) {
    return false;
  }
  const octets = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : Number.NaN));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = octets as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function parseIpv6Hextets(host: string): number[] | null {
  let addr = host.toLowerCase();
  const lastColon = addr.lastIndexOf(':');
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes('.')) {
    const v4Part = addr.slice(lastColon + 1);
    const octets = v4Part.split('.').map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : Number.NaN));
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null;
    }
    const high = (octets[0]! << 8) | octets[1]!;
    const low = (octets[2]! << 8) | octets[3]!;
    addr = `${addr.slice(0, lastColon + 1)}${high.toString(16)}:${low.toString(16)}`;
  }

  const doubleColonParts = addr.split('::');
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseGroups = (part: string): number[] | null => {
    if (!part) return [];
    const groups = part.split(':');
    const parsed: number[] = [];
    for (const group of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
      parsed.push(Number.parseInt(group, 16));
    }
    return parsed;
  };

  if (doubleColonParts.length === 2) {
    const left = parseGroups(doubleColonParts[0]!);
    const right = parseGroups(doubleColonParts[1]!);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    return [...left, ...new Array<number>(missing).fill(0), ...right];
  }

  const groups = parseGroups(addr);
  return groups && groups.length === 8 ? groups : null;
}

function isBlockedIpv6(host: string): boolean {
  const hextets = parseIpv6Hextets(host);
  if (!hextets) {
    // Fail closed for unparseable IPv6 literals (e.g., zone IDs or malformed encodings).
    return true;
  }

  const [h0, h1, h2, h3, h4, h5] = hextets as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const leadingZeros = h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0;

  // ::/96 (includes unspecified ::, loopback ::1, and IPv4-compatible IPv6 ::a.b.c.d)
  if (leadingZeros && h5 === 0) return true;
  // ::ffff:0:0/96 (IPv4-mapped IPv6)
  if (leadingZeros && h5 === 0xffff) return true;
  // 64:ff9b::/96 (NAT64 well-known prefix)
  if (h0 === 0x0064 && h1 === 0xff9b && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) {
    return true;
  }
  // fc00::/7 (unique local addresses)
  if (h0 >= 0xfc00 && h0 <= 0xfdff) return true;
  // fe80::/10 (link-local) and fec0::/10 (deprecated site-local)
  if (h0 >= 0xfe80 && h0 <= 0xfeff) return true;
  // ff00::/8 (multicast)
  if (h0 >= 0xff00 && h0 <= 0xffff) return true;

  return false;
}

function assertSafeHttpsUrl(rawUrl: string): URL {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || CONTROL_CHAR_RE.test(rawUrl)) {
    throw new Error('Invalid upstream URL');
  }
  const url = new URL(rawUrl.trim());
  if (url.protocol !== 'https:') {
    throw new Error(`Disallowed upstream protocol: ${url.protocol}`);
  }
  if (url.username || url.password) {
    throw new Error('Credentials in upstream URL are not allowed');
  }

  const rawHost = url.hostname.toLowerCase().replace(/\.+$/, '');
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  if (!host || CONTROL_CHAR_RE.test(host)) {
    throw new Error('Invalid upstream hostname');
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`Disallowed private hostname: ${host}`);
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    throw new Error(`Disallowed numeric IP hostname: ${host}`);
  }
  if (isBlockedIpv4(host)) {
    throw new Error(`Disallowed private IPv4 address: ${host}`);
  }
  if (host.includes(':') && isBlockedIpv6(host)) {
    throw new Error(`Disallowed private IPv6 address: ${host}`);
  }

  return url;
}

async function safeFetchWithRedirects(
  rawUrl: string,
  init: RequestInit,
  fetcher: typeof fetch,
): Promise<Response> {
  let currentUrl = assertSafeHttpsUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetcher(currentUrl.toString(), {
      ...init,
      redirect: 'manual',
    });

    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get('Location');
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error('Too many or invalid redirects');
      }
      currentUrl = assertSafeHttpsUrl(new URL(location, currentUrl).toString());
      continue;
    }

    if (res.url) {
      assertSafeHttpsUrl(res.url);
    }
    return res;
  }

  throw new Error('Redirect limit exceeded');
}

function parseAllowedMime(headerValue: string | null): AllowedAvatarMime | null {
  if (!headerValue) {
    return null;
  }
  const mime = headerValue.split(';')[0]?.trim().toLowerCase() ?? '';
  if (
    mime === 'image/webp' ||
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/gif'
  ) {
    return mime;
  }
  return null;
}

function matchesMagicBytes(bytes: Uint8Array, mime: AllowedAvatarMime): boolean {
  switch (mime) {
    case 'image/webp':
      return (
        bytes.byteLength >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case 'image/jpeg':
      return (
        bytes.byteLength >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff
      );
    case 'image/png':
      return (
        bytes.byteLength >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case 'image/gif':
      return (
        bytes.byteLength >= 6 &&
        bytes[0] === 0x47 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x38 &&
        (bytes[4] === 0x37 || bytes[4] === 0x39) &&
        bytes[5] === 0x61
      );
  }
}

async function readBytesWithLimit(res: Response, maxBytes: number): Promise<Uint8Array> {
  const contentLengthHeader = res.headers.get('Content-Length');
  if (contentLengthHeader && /^\d+$/.test(contentLengthHeader.trim())) {
    const declaredLength = Number(contentLengthHeader.trim());
    if (declaredLength > maxBytes) {
      throw new Error(`Avatar exceeds max size (${declaredLength} > ${maxBytes})`);
    }
  }

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.byteLength === 0) {
        continue;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Avatar exceeds max size (${maxBytes} bytes)`);
      }
      chunks.push(value);
    }

    if (total === 0) {
      throw new Error('Empty avatar response body');
    }

    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return combined;
  }

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('Empty avatar response body');
  }
  if (buffer.byteLength > maxBytes) {
    throw new Error(`Avatar exceeds max size (${buffer.byteLength} > ${maxBytes})`);
  }
  return new Uint8Array(buffer);
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function readUtf8SnippetWithLimit(res: Response, maxBytes: number): Promise<string> {
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }

    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(combined);
  }

  const buffer = await res.arrayBuffer();
  const slice = buffer.byteLength > maxBytes ? buffer.slice(0, maxBytes) : buffer;
  return new TextDecoder('utf-8', { fatal: false }).decode(slice);
}

function extractOgImageFromHtml(html: string): string | null {
  for (const match of html.matchAll(META_TAG_RE)) {
    const tag = match[0];
    let key = '';
    let content = '';
    for (const attr of tag.matchAll(ATTR_RE)) {
      const attrName = attr[1]?.toLowerCase() ?? '';
      const attrValue = (attr[2] ?? attr[3] ?? '').trim();
      if (attrName === 'property' || attrName === 'name') {
        key = attrValue.toLowerCase();
      } else if (attrName === 'content') {
        content = attrValue;
      }
    }
    if (key === 'og:image' && content) {
      return content.replace(/&amp;/g, '&');
    }
  }
  return null;
}

async function resolveUpstreamAvatar(
  env: Env,
  platform: string,
  cleanHandle: string,
  fetcher: typeof fetch,
): Promise<{ imageUrl: string; sourceProvider: string }> {
  if (platform === 'locket') {
    throw new Error('Locket does not expose a public avatar API; upload a thumbnail manually.');
  }

  if (platform === 'github') {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'HowDidWeGetHere/3.0',
    };
    const token = env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const apiRes = await safeFetchWithRedirects(
      `https://api.github.com/users/${encodeURIComponent(cleanHandle)}`,
      { headers },
      fetcher,
    );
    if (!apiRes.ok) {
      throw new Error(`GitHub avatar lookup failed (${apiRes.status})`);
    }
    const payload = (await apiRes.json()) as { avatar_url?: unknown };
    if (typeof payload.avatar_url !== 'string' || !payload.avatar_url.trim()) {
      throw new Error('GitHub user response missing avatar_url');
    }
    return { imageUrl: payload.avatar_url.trim(), sourceProvider: 'github-api' };
  }

  if (platform === 'youtube') {
    const apiKey = env.YOUTUBE_API_KEY?.trim();
    if (apiKey) {
      const param = YOUTUBE_CHANNEL_ID_RE.test(cleanHandle) ? 'id' : 'forHandle';
      const ytUrl =
        `https://www.googleapis.com/youtube/v3/channels?part=snippet&${param}=` +
        `${encodeURIComponent(cleanHandle)}&key=${encodeURIComponent(apiKey)}`;
      try {
        const apiRes = await safeFetchWithRedirects(
          ytUrl,
          { headers: { 'User-Agent': 'HowDidWeGetHere/3.0' } },
          fetcher,
        );
        if (apiRes.ok) {
          const payload = (await apiRes.json()) as {
            items?: Array<{
              snippet?: {
                thumbnails?: {
                  high?: { url?: string };
                  medium?: { url?: string };
                  default?: { url?: string };
                };
              };
            }>;
          };
          const thumbs = payload.items?.[0]?.snippet?.thumbnails;
          const url = thumbs?.high?.url ?? thumbs?.medium?.url ?? thumbs?.default?.url;
          if (typeof url === 'string' && url.trim()) {
            return { imageUrl: url.trim(), sourceProvider: 'youtube-api' };
          }
        }
      } catch {
        // Fall through to unavatar fallback when YouTube API lookup fails.
      }
    }

    return {
      imageUrl: `https://unavatar.io/youtube/${encodeURIComponent(cleanHandle)}`,
      sourceProvider: 'unavatar',
    };
  }

  if (platform === 'reddit') {
    const apiRes = await safeFetchWithRedirects(
      `https://www.reddit.com/user/${encodeURIComponent(cleanHandle)}/about.json`,
      { headers: { 'User-Agent': 'HowDidWeGetHere/3.0 (ths04.id.vn)' } },
      fetcher,
    );
    if (!apiRes.ok) {
      throw new Error(`Reddit avatar lookup failed (${apiRes.status})`);
    }
    const payload = (await apiRes.json()) as {
      data?: { icon_img?: unknown; snoovatar_img?: unknown };
    };
    const rawIcon =
      typeof payload.data?.icon_img === 'string' && payload.data.icon_img.trim()
        ? payload.data.icon_img.trim()
        : typeof payload.data?.snoovatar_img === 'string' && payload.data.snoovatar_img.trim()
          ? payload.data.snoovatar_img.trim()
          : '';
    if (!rawIcon) {
      throw new Error('Reddit user response missing icon_img');
    }
    return {
      imageUrl: rawIcon.replace(/&amp;/g, '&'),
      sourceProvider: 'reddit-api',
    };
  }

  if (platform === 'telegram') {
    try {
      const pageRes = await safeFetchWithRedirects(
        `https://t.me/${encodeURIComponent(cleanHandle)}`,
        {
          headers: {
            Accept: 'text/html,application/xhtml+xml',
            'User-Agent': 'HowDidWeGetHere/3.0',
          },
        },
        fetcher,
      );
      if (pageRes.ok) {
        const html = await readUtf8SnippetWithLimit(pageRes, MAX_OG_HTML_BYTES);
        const ogImage = extractOgImageFromHtml(html);
        if (ogImage && !TELEGRAM_GENERIC_LOGO_RE.test(ogImage)) {
          assertSafeHttpsUrl(ogImage);
          return {
            imageUrl: ogImage,
            sourceProvider: 'telegram-og',
          };
        }
      }
    } catch {
      // Fall through to unavatar fallback when Telegram page fetch fails.
    }

    return {
      imageUrl: `https://unavatar.io/telegram/${encodeURIComponent(cleanHandle)}`,
      sourceProvider: 'unavatar',
    };
  }

  return {
    imageUrl: `https://unavatar.io/${encodeURIComponent(platform)}/${encodeURIComponent(cleanHandle)}`,
    sourceProvider: 'unavatar',
  };
}

function defaultProviderForPlatform(platform: string): string {
  if (platform === 'github') return 'github-api';
  if (platform === 'reddit') return 'reddit-api';
  if (platform === 'telegram') return 'telegram-og';
  return 'unavatar';
}

export async function listSyncedAvatars(db: D1Database): Promise<SyncedAvatarRow[]> {
  const result = await db
    .prepare(
      `SELECT account_key, platform, handle, r2_key, content_type, source_hash,
              source_provider, last_checked_at, last_changed_at, status
       FROM synced_avatars
       ORDER BY account_key ASC`,
    )
    .all<SyncedAvatarDbRow>();

  return result.results.map(mapDbRow);
}

async function getSyncedAvatarRow(
  db: D1Database,
  accountKey: string,
): Promise<SyncedAvatarRow | null> {
  const row = await db
    .prepare(
      `SELECT account_key, platform, handle, r2_key, content_type, source_hash,
              source_provider, last_checked_at, last_changed_at, status
       FROM synced_avatars
       WHERE account_key = ?1`,
    )
    .bind(accountKey)
    .first<SyncedAvatarDbRow>();

  return row ? mapDbRow(row) : null;
}

async function syncSingleHandleInternal(
  env: Env,
  rawPlatform: string,
  rawHandle: string,
  fetcher: typeof fetch = fetch,
): Promise<{ row: SyncedAvatarRow; outcome: 'updated' | 'unchanged' | 'stale' | 'failed' }> {
  const nowIso = new Date().toISOString();
  const normalized = normalizePlatformAndHandle(rawPlatform, rawHandle);

  if (!normalized) {
    const safePlat = typeof rawPlatform === 'string' ? rawPlatform.trim().toLowerCase() : '';
    const safeHand = typeof rawHandle === 'string' ? rawHandle.trim().toLowerCase() : '';
    return {
      outcome: 'failed',
      row: {
        accountKey: `${safePlat}:${safeHand}`,
        platform: safePlat,
        handle: safeHand,
        r2Key: '',
        contentType: '',
        sourceHash: null,
        sourceProvider: defaultProviderForPlatform(safePlat),
        lastCheckedAt: nowIso,
        lastChangedAt: '',
        status: 'error',
      },
    };
  }

  const { platform, cleanHandle, normalizedHandle, accountKey, safePlatform, safeHandle } =
    normalized;
  const existing = await getSyncedAvatarRow(env.DB, accountKey);
  let sourceProvider = defaultProviderForPlatform(platform);

  try {
    const resolved = await resolveUpstreamAvatar(env, platform, cleanHandle, fetcher);
    sourceProvider = resolved.sourceProvider;

    const imageHeaders: Record<string, string> = {
      Accept: 'image/webp,image/png,image/jpeg,image/gif',
      'User-Agent': 'HowDidWeGetHere/3.0',
    };
    const unavatarApiKey = env.UNAVATAR_API_KEY?.trim();
    if (resolved.sourceProvider === 'unavatar' && unavatarApiKey) {
      imageHeaders['x-api-key'] = unavatarApiKey;
    }

    const imageRes = await safeFetchWithRedirects(
      resolved.imageUrl,
      { headers: imageHeaders },
      fetcher,
    );
    if (!imageRes.ok) {
      throw new Error(`Avatar image fetch failed (${imageRes.status})`);
    }

    const contentType = parseAllowedMime(imageRes.headers.get('Content-Type'));
    if (!contentType) {
      throw new Error('Disallowed or missing avatar Content-Type');
    }

    const bytes = await readBytesWithLimit(imageRes, MAX_AVATAR_BYTES);
    if (!matchesMagicBytes(bytes, contentType)) {
      throw new Error(`Avatar binary magic bytes do not match ${contentType}`);
    }

    const sourceHash = await computeSha256Hex(bytes);

    if (existing && existing.r2Key && existing.sourceHash === sourceHash) {
      await env.DB.prepare(
        `UPDATE synced_avatars
         SET last_checked_at = ?1, source_provider = ?2, status = 'ok'
         WHERE account_key = ?3`,
      )
        .bind(nowIso, sourceProvider, accountKey)
        .run();

      return {
        outcome: 'unchanged',
        row: {
          ...existing,
          sourceProvider,
          lastCheckedAt: nowIso,
          status: 'ok',
        },
      };
    }

    const ext = MIME_TO_EXT[contentType];
    const hash8 = sourceHash.slice(0, 8);
    const r2Key = `avatars/${safePlatform}-${safeHandle}-${hash8}.${ext}`;

    await env.MEDIA.put(r2Key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    await env.DB.prepare(
      `INSERT INTO synced_avatars (
         account_key, platform, handle, r2_key, content_type, source_hash,
         source_provider, last_checked_at, last_changed_at, status
       )
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'ok')
       ON CONFLICT(account_key) DO UPDATE SET
         platform = excluded.platform,
         handle = excluded.handle,
         r2_key = excluded.r2_key,
         content_type = excluded.content_type,
         source_hash = excluded.source_hash,
         source_provider = excluded.source_provider,
         last_checked_at = excluded.last_checked_at,
         last_changed_at = excluded.last_changed_at,
         status = 'ok'`,
    )
      .bind(
        accountKey,
        platform,
        normalizedHandle,
        r2Key,
        contentType,
        sourceHash,
        sourceProvider,
        nowIso,
        nowIso,
      )
      .run();

    return {
      outcome: 'updated',
      row: {
        accountKey,
        platform,
        handle: normalizedHandle,
        r2Key,
        contentType,
        sourceHash,
        sourceProvider,
        lastCheckedAt: nowIso,
        lastChangedAt: nowIso,
        status: 'ok',
      },
    };
  } catch (error: unknown) {
    const errorReason =
      error instanceof Error && error.message.trim().length > 0
        ? error.message.trim().slice(0, 200)
        : 'Upstream avatar lookup failed';

    if (existing && existing.r2Key) {
      await env.DB.prepare(
        `UPDATE synced_avatars
         SET last_checked_at = ?1, status = 'stale'
         WHERE account_key = ?2`,
      )
        .bind(nowIso, accountKey)
        .run();

      return {
        outcome: 'stale',
        row: {
          ...existing,
          lastCheckedAt: nowIso,
          status: 'stale',
          errorReason,
        },
      };
    }

    await env.DB.prepare(
      `INSERT INTO synced_avatars (
         account_key, platform, handle, r2_key, content_type, source_hash,
         source_provider, last_checked_at, last_changed_at, status
       )
       VALUES (?1, ?2, ?3, '', '', NULL, ?4, ?5, '', 'error')
       ON CONFLICT(account_key) DO UPDATE SET
         source_provider = excluded.source_provider,
         last_checked_at = excluded.last_checked_at,
         status = 'error'
       WHERE synced_avatars.r2_key = ''`,
    )
      .bind(accountKey, platform, normalizedHandle, sourceProvider, nowIso)
      .run();

    return {
      outcome: 'failed',
      row: {
        accountKey,
        platform,
        handle: normalizedHandle,
        r2Key: '',
        contentType: '',
        sourceHash: null,
        sourceProvider,
        lastCheckedAt: nowIso,
        lastChangedAt: '',
        status: 'error',
        errorReason,
      },
    };
  }
}

export async function syncSingleHandle(
  env: Env,
  platform: string,
  handle: string,
  fetcher?: typeof fetch,
): Promise<SyncedAvatarRow> {
  const { row } = await syncSingleHandleInternal(env, platform, handle, fetcher ?? fetch);
  return row;
}

export async function runAvatarSyncJob(
  env: Env,
  fetcher?: typeof fetch,
): Promise<AvatarSyncReport> {
  const checkedAt = new Date().toISOString();
  const { config } = await getConfig(env.DB, 'published');
  const seen = new Set<string>();
  const targets: Array<{ platform: string; handle: string }> = [];

  for (const section of config.sections) {
    for (const item of section.items) {
      const account = item.connectedAccount;
      if (!account || !account.confirmed || !account.autoSyncAvatar) {
        continue;
      }
      const dedupeKey =
        buildAccountKey(account.platform, account.handle) ??
        `${account.platform.trim().toLowerCase()}:${account.handle.trim().toLowerCase()}`;
      if (seen.has(dedupeKey)) {
        continue;
      }
      seen.add(dedupeKey);
      targets.push({ platform: account.platform, handle: account.handle });
    }
  }

  let updated = 0;
  let unchanged = 0;
  let stale = 0;
  let failed = 0;
  const results: SyncedAvatarRow[] = [];
  const activeFetcher = fetcher ?? fetch;

  for (const target of targets) {
    const { row, outcome } = await syncSingleHandleInternal(
      env,
      target.platform,
      target.handle,
      activeFetcher,
    );
    results.push(row);
    if (outcome === 'updated') updated++;
    else if (outcome === 'unchanged') unchanged++;
    else if (outcome === 'stale') stale++;
    else failed++;
  }

  return {
    checkedAt,
    total: targets.length,
    updated,
    unchanged,
    stale,
    failed,
    results,
  };
}

export async function applySyncedAvatarsToConfig(
  db: D1Database,
  config: SiteConfig,
): Promise<SiteConfig> {
  const hasConnectedAccounts = config.sections.some((section) =>
    section.items.some((item) => Boolean(item.connectedAccount)),
  );
  if (!hasConnectedAccounts) {
    return config;
  }

  const rows = await listSyncedAvatars(db);
  if (rows.length === 0) {
    return config;
  }

  const byKey = new Map<string, SyncedAvatarRow>();
  for (const row of rows) {
    byKey.set(row.accountKey, row);
  }

  return {
    ...config,
    sections: config.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => {
        const account = item.connectedAccount;
        if (!account) {
          return item;
        }
        const key = buildAccountKey(account.platform, account.handle);
        if (!key) {
          return item;
        }
        const row = byKey.get(key);
        if (!row || !row.r2Key || (row.status !== 'ok' && row.status !== 'stale')) {
          return item;
        }

        return {
          ...item,
          thumbnailUrl: `/media/${row.r2Key}`,
          fallbackThumbnailUrl: item.fallbackThumbnailUrl ?? item.thumbnailUrl,
          connectedAccount: {
            ...account,
            lastSyncedAt: row.lastChangedAt || account.lastSyncedAt,
          },
        };
      }),
    })),
  };
}
