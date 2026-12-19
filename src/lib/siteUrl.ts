export const DEFAULT_SITE_URL = 'https://ths04mdat.github.io/AlolanNinetales/';

/**
 * Normalizes a canonical deployment base URL so it always ends with a single trailing slash
 * and falls back cleanly to the repository's default GitHub Pages URL when empty or invalid.
 */
export function normalizeSiteUrl(raw?: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return DEFAULT_SITE_URL;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_SITE_URL;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}/`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}
