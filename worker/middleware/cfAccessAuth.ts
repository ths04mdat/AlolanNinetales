import type { MiddlewareHandler } from 'hono';
import type { Env } from '../types';

export interface StudioUser {
  email?: string;
  sub?: string;
  devBypass?: boolean;
}

export interface StudioVariables {
  studioUser?: StudioUser;
}

export type AppBindings = {
  Bindings: Env;
  Variables: StudioVariables;
};

export interface CfAccessAuthOptions {
  certsFetcher?: typeof fetch;
  nowSec?: () => number;
}

interface JwkWithMeta extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface JwksPayload {
  keys?: JwkWithMeta[];
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface JwtPayload {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  email?: unknown;
  sub?: unknown;
}

interface CachedJwks {
  keys: JwkWithMeta[];
  expiresAtMs: number;
}

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const jwksCache = new Map<string, CachedJwks>();

function decodeBase64Url(segment: string): Uint8Array<ArrayBuffer> | null {
  if (!segment || !/^[A-Za-z0-9\-_]+$/.test(segment)) {
    return null;
  }
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(paddingLength);

  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function parseJsonSegment<T>(segment: string): T | null {
  const bytes = decodeBase64Url(segment);
  if (!bytes) {
    return null;
  }
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

function normalizeTeamDomain(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!trimmed || trimmed.includes('/') || trimmed.includes('?') || trimmed.includes('#')) {
    return null;
  }
  if (!/^[a-z0-9.-]+$/i.test(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase();
}

async function fetchJwks(
  teamDomain: string,
  certsFetcher: typeof fetch | undefined,
  forceRefresh: boolean,
): Promise<{ keys: JwkWithMeta[]; fromCache: boolean }> {
  const useCache = certsFetcher === undefined;
  const nowMs = Date.now();

  if (useCache && !forceRefresh) {
    const cached = jwksCache.get(teamDomain);
    if (cached && cached.expiresAtMs > nowMs) {
      return { keys: cached.keys, fromCache: true };
    }
  }

  const fetcher = certsFetcher ?? fetch;
  const certsUrl = `https://${teamDomain}/cdn-cgi/access/certs`;
  const response = await fetcher(certsUrl, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Cloudflare Access JWKS: HTTP ${response.status}`);
  }

  const data = (await response.json()) as JwksPayload;
  const keys = Array.isArray(data.keys)
    ? data.keys.filter((key) => key && typeof key === 'object' && key.kty === 'RSA')
    : [];

  if (useCache && keys.length > 0) {
    jwksCache.set(teamDomain, {
      keys,
      expiresAtMs: nowMs + JWKS_CACHE_TTL_MS,
    });
  }

  return { keys, fromCache: false };
}

function selectCandidateKeys(keys: readonly JwkWithMeta[], kid: string | null): JwkWithMeta[] {
  if (kid) {
    return keys.filter((key) => key.kid === kid);
  }
  return [...keys];
}

async function verifyRs256Signature(
  signingInput: Uint8Array<ArrayBuffer>,
  signatureBytes: Uint8Array<ArrayBuffer>,
  candidates: readonly JwkWithMeta[],
): Promise<boolean> {
  for (const jwk of candidates) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        jwk,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const valid = await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        cryptoKey,
        signatureBytes,
        signingInput,
      );
      if (valid) {
        return true;
      }
    } catch {
      // Try next candidate key if this JWK cannot be imported or verified.
    }
  }
  return false;
}

function audienceMatches(claimAud: unknown, expectedAud: string): boolean {
  if (typeof claimAud === 'string') {
    return claimAud === expectedAud;
  }
  if (Array.isArray(claimAud)) {
    return claimAud.some((entry) => typeof entry === 'string' && entry === expectedAud);
  }
  return false;
}

export function createRequireStudioAuth(
  options: CfAccessAuthOptions = {},
): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    if (c.env.ENVIRONMENT === 'development') {
      c.set('studioUser', {
        email: 'dev@localhost',
        sub: 'dev-bypass',
        devBypass: true,
      });
      await next();
      return;
    }

    const teamDomain = normalizeTeamDomain(c.env.CF_ACCESS_TEAM_DOMAIN);
    const expectedAud = c.env.CF_ACCESS_AUD?.trim() ?? '';
    if (!teamDomain || !expectedAud) {
      return c.json({ error: 'Cloudflare Access is not configured' }, 401);
    }

    const token = c.req.header('Cf-Access-Jwt-Assertion')?.trim();
    if (!token) {
      return c.json({ error: 'Missing Cf-Access-Jwt-Assertion header' }, 401);
    }

    const segments = token.split('.');
    if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
      return c.json({ error: 'Malformed JWT token' }, 401);
    }

    const [headerB64, payloadB64, signatureB64] = segments;
    const header = parseJsonSegment<JwtHeader>(headerB64);
    const payload = parseJsonSegment<JwtPayload>(payloadB64);
    const signatureBytes = decodeBase64Url(signatureB64);

    if (!header || !payload || !signatureBytes) {
      return c.json({ error: 'Invalid JWT encoding' }, 401);
    }

    if (header.alg !== 'RS256') {
      return c.json({ error: 'Unsupported JWT algorithm' }, 401);
    }

    const kid = typeof header.kid === 'string' && header.kid.length > 0 ? header.kid : null;

    let keysResult: { keys: JwkWithMeta[]; fromCache: boolean };
    try {
      keysResult = await fetchJwks(teamDomain, options.certsFetcher, false);
    } catch {
      return c.json({ error: 'Unable to verify Access signing keys' }, 401);
    }

    let candidates = selectCandidateKeys(keysResult.keys, kid);
    if (candidates.length === 0 && kid && keysResult.fromCache) {
      try {
        const refreshed = await fetchJwks(teamDomain, options.certsFetcher, true);
        candidates = selectCandidateKeys(refreshed.keys, kid);
      } catch {
        return c.json({ error: 'Unable to refresh Access signing keys' }, 401);
      }
    }

    if (candidates.length === 0) {
      return c.json({ error: 'Signing key not found' }, 401);
    }

    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`) as Uint8Array<ArrayBuffer>;
    const signatureValid = await verifyRs256Signature(signingInput, signatureBytes, candidates);
    if (!signatureValid) {
      return c.json({ error: 'Invalid JWT signature' }, 401);
    }

    const nowSec = options.nowSec ? options.nowSec() : Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || nowSec >= payload.exp) {
      return c.json({ error: 'JWT token has expired' }, 401);
    }

    if (payload.nbf !== undefined) {
      if (
        typeof payload.nbf !== 'number' ||
        !Number.isFinite(payload.nbf) ||
        nowSec < payload.nbf
      ) {
        return c.json({ error: 'JWT token is not yet valid' }, 401);
      }
    }

    const expectedIssuer = `https://${teamDomain}`;
    if (typeof payload.iss !== 'string' || payload.iss !== expectedIssuer) {
      return c.json({ error: 'Invalid JWT issuer' }, 403);
    }

    if (!audienceMatches(payload.aud, expectedAud)) {
      return c.json({ error: 'Invalid JWT audience' }, 403);
    }

    c.set('studioUser', {
      email: typeof payload.email === 'string' ? payload.email : undefined,
      sub: typeof payload.sub === 'string' ? payload.sub : undefined,
    });

    await next();
  };
}

export const requireStudioAuth = createRequireStudioAuth();
