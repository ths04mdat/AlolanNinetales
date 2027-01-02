import { Hono, type Context } from 'hono';
import { RESERVED_SLUGS, sanitizeSlug } from '../../shared/sanitize';
import { isItemScheduledVisible, type PublicSurface } from '../../shared/schedule';
import { AnalyticsEventInputSchema, type SiteConfig } from '../../shared/schema';
import type { AppBindings } from '../middleware/cfAccessAuth';
import { recordEvent } from '../services/analyticsRepo';
import { getConfig } from '../services/configRepo';
import {
  getGitHubSnapshot,
  getSpotifyWidget,
  type GitHubSnapshot,
  type SpotifyLiveState,
} from '../services/liveWidgetsService';
import { resolveShortlink } from '../services/shortlinkRepo';
import {
  PRIVATE_VAULT_HEADERS,
  getVaultDocumentMeta,
  isValidVaultDocId,
  signVaultPageToken,
  streamVaultPage,
  type SignedVaultPage,
} from '../services/vaultService';

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const VAULT_PAGE_NUM_RE = /^[1-9][0-9]*$/;
const VAULT_URL_TTL_SECONDS = 300;

const FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!--__EDGE_META__-->
  </head>
  <body>
    <div id="root"></div>
    <!--__EDGE_BOOTSTRAP__-->
  </body>
</html>`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function filterBootstrapConfig(config: SiteConfig, now: Date = new Date()): SiteConfig {
  const sections = config.sections
    .filter((section) => section.enabled)
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => isItemScheduledVisible(item, now)),
    }))
    .filter((section) => section.items.length > 0);

  return {
    ...config,
    sections,
  };
}

function extractReferrerHost(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname ? parsed.hostname.toLowerCase().slice(0, 255) : null;
  } catch {
    const bareHost = trimmed.replace(/^https?:\/\//i, '').split('/')[0]?.trim().toLowerCase();
    if (!bareHost || !/^[a-z0-9.-]+$/.test(bareHost)) {
      return null;
    }
    return bareHost.slice(0, 255);
  }
}

function inferDeviceType(userAgent: string | undefined): 'mobile' | 'tablet' | 'desktop' {
  if (!userAgent) {
    return 'desktop';
  }
  const ua = userAgent.toLowerCase();
  if (ua.includes('ipad') || ua.includes('tablet')) {
    return 'tablet';
  }
  if (
    ua.includes('mobi') ||
    ua.includes('android') ||
    ua.includes('iphone') ||
    ua.includes('ipod')
  ) {
    return 'mobile';
  }
  return 'desktop';
}

function extractCountry(req: Request): string | null {
  const cf = (req as Request & { cf?: { country?: unknown } }).cf;
  return typeof cf?.country === 'string' && cf.country.trim().length > 0
    ? cf.country.trim().toUpperCase().slice(0, 16)
    : null;
}

function buildEdgeMetaHtml(config: SiteConfig, siteUrl: string, surface: PublicSurface): string {
  const baseUrl = siteUrl.replace(/\/+$/, '');
  const isWork = surface === 'work';

  const title = isWork
    ? config.workOverrides.pageTitle ?? config.seo.workTitle ?? `${config.profile.displayName} — Work`
    : config.seo.title || config.profile.pageTitle;
  const description = isWork
    ? config.seo.workDescription ?? config.workOverrides.bio ?? config.seo.description
    : config.seo.description || config.profile.bio;
  const ogUrl = isWork ? `${baseUrl}/work` : `${baseUrl}/`;
  const ogImage = isWork ? `${baseUrl}/og/work.png` : `${baseUrl}/og.png`;

  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(ogUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(ogUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
  ].join('\n    ');
}

async function loadIndexHtml(c: Context<AppBindings>): Promise<string> {
  if (!c.env.ASSETS) {
    return FALLBACK_HTML;
  }
  try {
    const assetRes = await c.env.ASSETS.fetch(new Request(new URL('/index.html', c.req.url)));
    if (assetRes.ok) {
      return await assetRes.text();
    }
  } catch {
    // Fall back to minimal HTML shell when ASSETS binding is unavailable.
  }
  return FALLBACK_HTML;
}

export interface PublicRoutesOptions {
  externalFetcher?: typeof fetch;
}

interface HydratedLiveWidgets {
  spotify: SpotifyLiveState | null;
  github: GitHubSnapshot | null;
}

async function hydratePublicBootstrap(
  c: Context<AppBindings>,
  config: SiteConfig,
  externalFetcher?: typeof fetch,
): Promise<{ filteredConfig: SiteConfig; liveWidgets: HydratedLiveWidgets }> {
  const filteredConfig = filterBootstrapConfig(config);
  const [spotify, github] = await Promise.all([
    filteredConfig.liveWidgets.spotifyEnabled
      ? getSpotifyWidget(c.env, externalFetcher)
      : Promise.resolve(null),
    filteredConfig.liveWidgets.githubEnabled && filteredConfig.liveWidgets.githubUsername
      ? getGitHubSnapshot(c.env, filteredConfig.liveWidgets.githubUsername, externalFetcher)
      : Promise.resolve(null),
  ]);
  return {
    filteredConfig,
    liveWidgets: { spotify, github },
  };
}

async function renderPublicPage(
  c: Context<AppBindings>,
  surface: PublicSurface,
  externalFetcher?: typeof fetch,
): Promise<Response> {
  const [template, record] = await Promise.all([
    loadIndexHtml(c),
    getConfig(c.env.DB, 'published'),
  ]);

  const { filteredConfig, liveWidgets } = await hydratePublicBootstrap(
    c,
    record.config,
    externalFetcher,
  );
  const siteUrl = c.env.SITE_URL || new URL(c.req.url).origin;
  const metaHtml = buildEdgeMetaHtml(filteredConfig, siteUrl, surface);
  const bootstrapPayload = {
    config: filteredConfig,
    etag: record.etag,
    updatedAt: record.updatedAt,
    surface,
    liveWidgets,
  };
  const bootstrapScript = `<script id="hwgh-bootstrap" type="application/json">${escapeJsonForScript(bootstrapPayload)}</script>`;

  const html = template
    .replace('<!--__EDGE_META__-->', () => metaHtml)
    .replace('<!--__EDGE_BOOTSTRAP__-->', () => bootstrapScript);

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    },
  });
}

async function serveOgImage(
  c: Context<AppBindings>,
  r2Key: string,
  fallbackAssetPath: string,
): Promise<Response> {
  const object = await c.env.MEDIA.get(r2Key);
  if (object) {
    const headers = new Headers();
    headers.set('Content-Type', object.httpMetadata?.contentType || 'image/png');
    headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
    if (object.httpEtag) {
      headers.set('ETag', object.httpEtag);
    }
    return new Response(object.body, { status: 200, headers });
  }

  if (c.env.ASSETS) {
    const fallbackRes = await c.env.ASSETS.fetch(
      new Request(new URL(fallbackAssetPath, c.req.url)),
    );
    if (fallbackRes.ok) {
      const headers = new Headers(fallbackRes.headers);
      if (!headers.get('Content-Type')) {
        headers.set('Content-Type', 'image/png');
      }
      headers.set('Cache-Control', 'public, max-age=3600');
      return new Response(fallbackRes.body, { status: 200, headers });
    }
  }

  return c.text('OG image not found', 404);
}

function extractRawMediaKey(requestUrl: string): string | null {
  const match = requestUrl.match(/^[a-z][a-z0-9+.-]*:\/\/[^/]+(\/[^?#]*)/i);
  const rawPath = match?.[1] ?? new URL(requestUrl).pathname;
  const prefix = '/media/';
  if (!rawPath.startsWith(prefix)) {
    return null;
  }
  return rawPath.slice(prefix.length);
}

async function scheduleBackground(c: Context<AppBindings>, work: Promise<unknown>): Promise<void> {
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    await work;
  }
}

function isUnsafeMediaKey(rawKey: string, decodedKey: string): boolean {
  let twiceDecoded = decodedKey;
  try {
    twiceDecoded = decodeURIComponent(decodedKey);
  } catch {
    // Keep once-decoded value if second pass is not a valid percent sequence.
  }

  for (const candidate of [rawKey, decodedKey, twiceDecoded]) {
    const lower = candidate.toLowerCase();
    const segments = candidate.split('/');
    if (
      !candidate ||
      candidate.startsWith('/') ||
      candidate.includes('\\') ||
      CONTROL_CHAR_RE.test(candidate) ||
      segments.some((seg) => seg === '..') ||
      lower === 'vault' ||
      lower.startsWith('vault/')
    ) {
      return true;
    }
  }
  return false;
}

export function createPublicRoutes(options: PublicRoutesOptions = {}) {
  const routes = new Hono<AppBindings>();
  const { externalFetcher } = options;

  routes.get('/api/public/bootstrap', async (c) => {
    const record = await getConfig(c.env.DB, 'published');
    const { filteredConfig, liveWidgets } = await hydratePublicBootstrap(
      c,
      record.config,
      externalFetcher,
    );

    return c.json(
      {
        config: filteredConfig,
        etag: record.etag,
        updatedAt: record.updatedAt,
        liveWidgets,
      },
      200,
      {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        ETag: `"${record.etag}"`,
      },
    );
  });

  routes.post('/api/analytics/hit', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = AnalyticsEventInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid analytics event payload' }, 400);
    }

    const referrerHost =
      extractReferrerHost(c.req.header('Referer')) ??
      extractReferrerHost(parsed.data.referrerHost);
    const country = extractCountry(c.req.raw);
    const deviceType = inferDeviceType(c.req.header('User-Agent'));

    await recordEvent(c.env.DB, {
      eventType: parsed.data.eventType,
      surface: parsed.data.surface,
      targetId: parsed.data.targetId ?? null,
      referrerHost,
      country,
      deviceType,
    });

    return c.json({ ok: true }, 202);
  });

  routes.get('/api/vault/:docId/meta', async (c) => {
    const docId = c.req.param('docId');
    if (!isValidVaultDocId(docId)) {
      return c.json({ error: 'Invalid document id' }, 400, PRIVATE_VAULT_HEADERS);
    }

    if (!c.env.VAULT_HMAC_SECRET || c.env.VAULT_HMAC_SECRET.trim().length === 0) {
      return c.json({ error: 'Vault unavailable' }, 503, PRIVATE_VAULT_HEADERS);
    }

    const meta = await getVaultDocumentMeta(c.env.DB, docId);
    if (!meta) {
      return c.json({ error: 'Document not found' }, 404, PRIVATE_VAULT_HEADERS);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const pages: SignedVaultPage[] = await Promise.all(
      Array.from({ length: meta.pageCount }, async (_, idx) => {
        const page = idx + 1;
        const { sig, exp } = await signVaultPageToken(
          c.env.VAULT_HMAC_SECRET,
          meta.id,
          page,
          VAULT_URL_TTL_SECONDS,
          nowSec,
        );
        return {
          page,
          url: `/api/vault/${encodeURIComponent(meta.id)}/page/${page}?sig=${sig}&exp=${exp}`,
          exp,
        };
      }),
    );

    const surface = c.req.query('surface') === 'work' ? 'work' : 'overworld';
    const logPromise = recordEvent(c.env.DB, {
      eventType: 'vault_view',
      surface,
      targetId: meta.id,
      referrerHost: extractReferrerHost(c.req.header('Referer')),
      country: extractCountry(c.req.raw),
      deviceType: inferDeviceType(c.req.header('User-Agent')),
    }).catch(() => {});

    await scheduleBackground(c, logPromise);

    return c.json(
      {
        id: meta.id,
        title: meta.title,
        pageCount: meta.pageCount,
        watermarkText: meta.watermarkText,
        createdAt: meta.createdAt,
        pages,
      },
      200,
      PRIVATE_VAULT_HEADERS,
    );
  });

  routes.get('/api/vault/:docId/page/:pageNum', async (c) => {
    const docId = c.req.param('docId');
    const rawPageNum = c.req.param('pageNum');

    if (!isValidVaultDocId(docId) || !VAULT_PAGE_NUM_RE.test(rawPageNum)) {
      return c.text('Bad Request', 400, PRIVATE_VAULT_HEADERS);
    }

    const pageNum = Number(rawPageNum);
    if (!Number.isSafeInteger(pageNum) || pageNum < 1) {
      return c.text('Bad Request', 400, PRIVATE_VAULT_HEADERS);
    }

    const sig = c.req.query('sig') ?? '';
    const rawExp = c.req.query('exp') ?? '';
    const exp = VAULT_PAGE_NUM_RE.test(rawExp) ? Number(rawExp) : Number.NaN;

    return streamVaultPage(c.env, docId, pageNum, sig, exp);
  });

  routes.get('/media/*', async (c) => {
    const rawKey = extractRawMediaKey(c.req.url);
    if (!rawKey) {
      return c.text('Forbidden', 403);
    }

    let decodedKey: string;
    try {
      decodedKey = decodeURIComponent(rawKey);
    } catch {
      return c.text('Invalid media path encoding', 400);
    }

    if (isUnsafeMediaKey(rawKey, decodedKey)) {
      return c.text('Forbidden', 403);
    }

    const rangeHeader = c.req.header('Range');
    const object = rangeHeader
      ? await c.env.MEDIA.get(decodedKey, { range: c.req.raw.headers })
      : await c.env.MEDIA.get(decodedKey);
    if (!object) {
      return c.text('Not Found', 404);
    }

    const headers = new Headers();
    headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Accept-Ranges', 'bytes');
    if (object.httpEtag) {
      headers.set('ETag', object.httpEtag);
    }

    const r2Range = object.range;
    const totalSize = typeof object.size === 'number' ? object.size : undefined;
    if (rangeHeader && r2Range && totalSize && totalSize > 0) {
      let start = 0;
      let end = totalSize - 1;
      if ('offset' in r2Range && typeof r2Range.offset === 'number') {
        start = r2Range.offset;
        const length = typeof r2Range.length === 'number' ? r2Range.length : totalSize - start;
        end = Math.min(totalSize - 1, start + Math.max(1, length) - 1);
      } else if ('suffix' in r2Range && typeof r2Range.suffix === 'number') {
        const length = Math.min(totalSize, Math.max(1, r2Range.suffix));
        start = totalSize - length;
        end = totalSize - 1;
      }
      if (start < 0 || start >= totalSize || end < start) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalSize}` },
        });
      }
      headers.set('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      headers.set('Content-Length', String(end - start + 1));
      return new Response(object.body, { status: 206, headers });
    }

    if (totalSize !== undefined) {
      headers.set('Content-Length', String(totalSize));
    }
    return new Response(object.body, { status: 200, headers });
  });

  routes.get('/og.png', (c) => serveOgImage(c, 'og/overworld.png', '/assets/og/og-overworld.png'));
  routes.get('/og/work.png', (c) => serveOgImage(c, 'og/work.png', '/assets/og/og-work.png'));

  routes.get('/robots.txt', (c) => {
    const siteBase = (c.env.SITE_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
    const body = [
      'User-agent: *',
      'Allow: /',
      'Allow: /work',
      'Disallow: /studio',
      'Disallow: /api/vault/',
      'Disallow: /api/studio/',
      '',
      `Sitemap: ${siteBase}/sitemap.xml`,
      '',
    ].join('\n');
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  });

  routes.get('/sitemap.xml', async (c) => {
    const siteBase = (c.env.SITE_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
    let lastmod = '2027-01-01';
    try {
      const record = await getConfig(c.env.DB, 'published');
      if (record.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(record.updatedAt)) {
        lastmod = record.updatedAt.slice(0, 10);
      }
    } catch {
      // Fall back to default launch date if D1 lookup fails
    }

    const escapedBase = escapeHtml(siteBase);
    const escapedLastmod = escapeHtml(lastmod);
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url>',
      `    <loc>${escapedBase}/</loc>`,
      `    <lastmod>${escapedLastmod}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>1.0</priority>',
      '  </url>',
      '  <url>',
      `    <loc>${escapedBase}/work</loc>`,
      `    <lastmod>${escapedLastmod}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>0.9</priority>',
      '  </url>',
      '</urlset>',
      '',
    ].join('\n');

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  });

  routes.get('/.well-known/security.txt', (c) => {
    const siteBase = (c.env.SITE_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
    const body = [
      'Contact: mailto:contact@ths04.id.vn',
      'Expires: 2028-01-01T00:00:00.000Z',
      'Preferred-Languages: en, vi',
      `Canonical: ${siteBase}/.well-known/security.txt`,
      '',
    ].join('\n');
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  });

  routes.get('/', (c) => renderPublicPage(c, 'overworld', externalFetcher));
  routes.get('/work', (c) => renderPublicPage(c, 'work', externalFetcher));

  const serveStudioShell = async (c: Context<AppBindings>) => {
    const html = await loadIndexHtml(c);
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  };

  routes.get('/studio', serveStudioShell);
  routes.get('/studio/*', serveStudioShell);

  routes.get('/:slug', async (c) => {
    const rawSlug = c.req.param('slug');
    if (!rawSlug || RESERVED_SLUGS.has(rawSlug.trim().toLowerCase())) {
      return c.text('Not Found', 404);
    }

    const slugCheck = sanitizeSlug(rawSlug);
    if (!slugCheck.ok) {
      return c.text('Not Found', 404);
    }

    const resolved = await resolveShortlink(c.env.DB, slugCheck.slug);
    if (!resolved) {
      return c.text('Not Found', 404);
    }

    const logPromise = recordEvent(c.env.DB, {
      eventType: 'shortlink_hit',
      surface: 'shortlink',
      targetId: resolved.slug,
      referrerHost: extractReferrerHost(c.req.header('Referer')),
      country: extractCountry(c.req.raw),
      deviceType: inferDeviceType(c.req.header('User-Agent')),
    }).catch(() => {});

    await scheduleBackground(c, logPromise);

    return new Response(null, {
      status: 302,
      headers: {
        Location: resolved.targetUrl,
        'Cache-Control': 'no-store',
      },
    });
  });

  return routes;
}

export const publicRoutes = createPublicRoutes();
