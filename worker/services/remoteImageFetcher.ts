export type AllowedRasterMime = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/gif';

export interface FetchedRemoteImage {
  bytes: Uint8Array;
  contentType: AllowedRasterMime;
  ext: string;
}

export class RemoteImageError extends Error {
  readonly status: 400 | 502;

  constructor(message: string, status: 400 | 502 = 400) {
    super(message);
    this.name = 'RemoteImageError';
    this.status = status;
  }
}

const MAX_REMOTE_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const MIME_TO_EXT: Record<AllowedRasterMime, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
};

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

  if (leadingZeros && h5 === 0) return true;
  if (leadingZeros && h5 === 0xffff) return true;
  if (h0 === 0x0064 && h1 === 0xff9b && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) {
    return true;
  }
  if (h0 >= 0xfc00 && h0 <= 0xfdff) return true;
  if (h0 >= 0xfe80 && h0 <= 0xfeff) return true;
  if (h0 >= 0xff00 && h0 <= 0xffff) return true;

  return false;
}

export function assertSafeHttpsImageUrl(rawUrl: string): URL {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || CONTROL_CHAR_RE.test(rawUrl)) {
    throw new RemoteImageError('Please enter a valid HTTPS image URL.', 400);
  }
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new RemoteImageError('Please enter a valid HTTPS image URL.', 400);
  }
  if (url.protocol !== 'https:') {
    throw new RemoteImageError('Only HTTPS image URLs are allowed.', 400);
  }
  if (url.username || url.password) {
    throw new RemoteImageError('Credentials in image URLs are not allowed.', 400);
  }

  const rawHost = url.hostname.toLowerCase().replace(/\.+$/, '');
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  if (!host || CONTROL_CHAR_RE.test(host)) {
    throw new RemoteImageError('Invalid image hostname.', 400);
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new RemoteImageError('Private or local hostnames are not allowed.', 400);
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    throw new RemoteImageError('Numeric IP hostnames are not allowed.', 400);
  }
  if (isBlockedIpv4(host) || (host.includes(':') && isBlockedIpv6(host))) {
    throw new RemoteImageError('Private network IP addresses are not allowed.', 400);
  }

  return url;
}

function parseAllowedMime(headerValue: string | null): AllowedRasterMime | null {
  if (!headerValue) return null;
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

function matchesMagicBytes(bytes: Uint8Array, mime: AllowedRasterMime): boolean {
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
      return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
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
  const declared = res.headers.get('Content-Length');
  if (declared && /^\d+$/.test(declared.trim()) && Number(declared.trim()) > maxBytes) {
    throw new RemoteImageError(`Image exceeds maximum allowed size (${maxBytes / (1024 * 1024)} MB).`, 400);
  }

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new RemoteImageError(`Image exceeds maximum allowed size (${maxBytes / (1024 * 1024)} MB).`, 400);
      }
      chunks.push(value);
    }

    if (total === 0) {
      throw new RemoteImageError('Remote image response was empty.', 400);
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
    throw new RemoteImageError('Remote image response was empty.', 400);
  }
  if (buffer.byteLength > maxBytes) {
    throw new RemoteImageError(`Image exceeds maximum allowed size (${maxBytes / (1024 * 1024)} MB).`, 400);
  }
  return new Uint8Array(buffer);
}

export async function fetchSafeRemoteImage(
  rawUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<FetchedRemoteImage> {
  let currentUrl = assertSafeHttpsImageUrl(rawUrl);

  let response: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Response;
    try {
      res = await fetcher(currentUrl.toString(), {
        headers: {
          Accept: 'image/webp,image/png,image/jpeg,image/gif',
          'User-Agent': 'HowDidWeGetHere/3.0',
        },
        redirect: 'manual',
      });
    } catch {
      throw new RemoteImageError('Unable to reach the remote image URL.', 502);
    }

    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get('Location');
      if (!location || hop === MAX_REDIRECTS) {
        throw new RemoteImageError('Too many or invalid redirects while fetching image.', 400);
      }
      currentUrl = assertSafeHttpsImageUrl(new URL(location, currentUrl).toString());
      continue;
    }

    if (res.url) {
      assertSafeHttpsImageUrl(res.url);
    }
    response = res;
    break;
  }

  if (!response) {
    throw new RemoteImageError('Redirect limit exceeded while fetching image.', 400);
  }

  if (!response.ok) {
    throw new RemoteImageError(`Remote server returned HTTP ${response.status}.`, 502);
  }

  const contentType = parseAllowedMime(response.headers.get('Content-Type'));
  if (!contentType) {
    throw new RemoteImageError('URL must return a direct WebP, PNG, JPEG, or GIF image.', 400);
  }

  const bytes = await readBytesWithLimit(response, MAX_REMOTE_IMAGE_BYTES);
  if (!matchesMagicBytes(bytes, contentType)) {
    throw new RemoteImageError('Image binary signature does not match its Content-Type.', 400);
  }

  return {
    bytes,
    contentType,
    ext: MIME_TO_EXT[contentType],
  };
}
