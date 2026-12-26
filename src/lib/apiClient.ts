import type { AnalyticsEventInput, SiteConfig } from '../../shared/schema';

export type PublicSurface = 'overworld' | 'work';

export interface SpotifyLiveState {
  isPlaying: boolean;
  trackName: string;
  artistName: string;
  albumName?: string;
  albumArtUrl?: string;
  trackUrl: string;
  playedAt?: string;
}

export interface GitHubSnapshot {
  username: string;
  profileUrl: string;
  publicRepos: number;
  followers: number;
  topLanguages: string[];
  repos: Array<{
    name: string;
    description: string | null;
    url: string;
    stars: number;
    language: string | null;
  }>;
}

export interface LiveWidgetsData {
  spotify: SpotifyLiveState | null;
  github: GitHubSnapshot | null;
}

export interface PublicBootstrapPayload {
  config: SiteConfig;
  etag: string;
  updatedAt: string;
  surface?: PublicSurface;
  liveWidgets: LiveWidgetsData;
}

export interface VaultSignedPage {
  page: number;
  url: string;
  exp: number;
}

export interface VaultMetaResponse {
  id: string;
  title: string;
  pageCount: number;
  watermarkText: string;
  createdAt: string;
  pages: VaultSignedPage[];
}

function isBootstrapPayload(value: unknown): value is PublicBootstrapPayload {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    Boolean(obj.config && typeof obj.config === 'object') &&
    typeof obj.etag === 'string' &&
    typeof obj.updatedAt === 'string' &&
    Boolean(obj.liveWidgets && typeof obj.liveWidgets === 'object')
  );
}

/**
 * Reads the edge-injected CSP-safe JSON bootstrap from `<script id="hwgh-bootstrap" type="application/json">`,
 * falling back to `window.__HOWDIDWEGETHERE_BOOTSTRAP__` when present.
 */
export function readInitialBootstrap(): PublicBootstrapPayload | null {
  if (typeof document !== 'undefined') {
    const el = document.getElementById('hwgh-bootstrap');
    if (el && typeof el.textContent === 'string') {
      const raw = el.textContent.trim();
      if (raw.length > 0) {
        try {
          const parsed: unknown = JSON.parse(raw);
          if (isBootstrapPayload(parsed)) {
            return parsed;
          }
        } catch {
          // Malformed script JSON: fall back safely.
        }
      }
    }
  }

  if (typeof window !== 'undefined') {
    const legacy = (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__;
    if (isBootstrapPayload(legacy)) {
      return legacy;
    }
  }

  return null;
}

export async function fetchPublicBootstrap(signal?: AbortSignal): Promise<PublicBootstrapPayload> {
  const response = await fetch('/api/public/bootstrap', {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch public bootstrap (${response.status})`);
  }
  const data: unknown = await response.json();
  if (!isBootstrapPayload(data)) {
    throw new Error('Invalid public bootstrap payload');
  }
  return data;
}

export function sendAnalyticsHit(event: AnalyticsEventInput): void {
  const payload = JSON.stringify(event);

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/analytics/hit', blob)) {
        return;
      }
    } catch {
      // Fall through to fetch keepalive fallback.
    }
  }

  if (typeof fetch === 'function') {
    void fetch('/api/analytics/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }
}

export async function fetchVaultMeta(
  docId: string,
  surface: PublicSurface = 'overworld',
  signal?: AbortSignal,
): Promise<VaultMetaResponse> {
  const url = `/api/vault/${encodeURIComponent(docId)}/meta?surface=${encodeURIComponent(surface)}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Failed to load vault metadata (${response.status})`);
  }
  return (await response.json()) as VaultMetaResponse;
}
