export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'work',
  'studio',
  'api',
  'media',
  'assets',
  'og',
  'og.png',
  'robots.txt',
  'sitemap.xml',
  'favicon.ico',
  'en',
  'vi',
  'de',
]);

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-_]{0,63}$/;
const SAFE_RASTER_DATA_URL_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_RELATIVE_PREFIX_RE = /^(?:\/assets\/|\.\/assets\/|\/media\/)/;

function hasTraversalSegment(path: string): boolean {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return true;
  }
  if (decoded.includes('\\') || CONTROL_CHAR_RE.test(decoded)) {
    return true;
  }
  const cleanPath = decoded.split('?')[0]?.split('#')[0] ?? decoded;
  return cleanPath.split('/').some((segment) => segment === '..');
}

export function sanitizeExternalUrl(raw: string): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.startsWith('\\')) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol === 'mailto:') {
    const address = trimmed.slice('mailto:'.length);
    return address.length > 0 && !address.startsWith('//') ? trimmed : null;
  }
  if (protocol === 'tel:') {
    const number = trimmed.slice('tel:'.length).trim();
    return /^[+0-9().\s-]+$/.test(number) && number.length > 0 ? trimmed : null;
  }
  if (protocol === 'https:' || protocol === 'http:') {
    if (
      !parsed.hostname ||
      !trimmed.toLowerCase().startsWith(`${protocol}//`) ||
      trimmed.includes('\\')
    ) {
      return null;
    }
    return trimmed;
  }

  return null;
}

export function sanitizeImageUrl(raw: string): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
    return null;
  }
  if (trimmed.toLowerCase().startsWith('data:')) {
    return SAFE_RASTER_DATA_URL_RE.test(trimmed) ? trimmed : null;
  }
  if (SAFE_RELATIVE_PREFIX_RE.test(trimmed)) {
    return hasTraversalSegment(trimmed) ? null : trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if ((protocol === 'https:' || protocol === 'http:') && parsed.hostname) {
    return trimmed;
  }

  return null;
}

export function sanitizeSlug(
  raw: string,
): { ok: true; slug: string } | { ok: false; reason: string } {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'Slug must be a string' };
  }
  const slug = raw.trim().toLowerCase();
  if (!slug) {
    return { ok: false, reason: 'Slug cannot be empty' };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { ok: false, reason: `Slug "${slug}" is reserved for system routes` };
  }
  if (!SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      reason: 'Slug must start with a letter or digit and contain only a-z, 0-9, -, or _ (max 64 chars)',
    };
  }
  return { ok: true, slug };
}
