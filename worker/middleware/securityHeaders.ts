import type { MiddlewareHandler } from 'hono';
import type { AppBindings } from './cfAccessAuth';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isLocalViteDevRequest(
  reqUrl: string,
  env: AppBindings['Bindings'] | undefined,
): boolean {
  if (env?.ENVIRONMENT !== 'development') {
    return false;
  }
  try {
    const parsed = new URL(reqUrl);
    return parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function buildContentSecurityPolicy(allowViteDev: boolean): string {
  return [
    "default-src 'self'",
    allowViteDev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    'frame-src https://open.spotify.com https://www.youtube.com https://www.youtube-nocookie.com https://w.soundcloud.com https://player.vimeo.com https://embed.music.apple.com https://www.figma.com https://www.google.com https://maps.google.com https://codepen.io',
    allowViteDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload'],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'],
];

export const securityHeadersMiddleware: MiddlewareHandler<AppBindings> = async (c, next) => {
  await next();

  const csp = buildContentSecurityPolicy(isLocalViteDevRequest(c.req.url, c.env));
  const applyHeaders = (headers: Headers) => {
    headers.set('Content-Security-Policy', csp);
    for (const [name, value] of SECURITY_HEADERS) {
      headers.set(name, value);
    }
  };

  try {
    applyHeaders(c.res.headers);
  } catch {
    const cloned = new Response(c.res.body, {
      status: c.res.status,
      statusText: c.res.statusText,
      headers: new Headers(c.res.headers),
    });
    applyHeaders(cloned.headers);
    c.res = cloned;
  }
};
