import { sanitizeExternalUrl, sanitizeImageUrl } from '../../shared/sanitize';
import type { Env } from '../types';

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

const SPOTIFY_KV_KEY = 'widget:spotify:v1';
const SPOTIFY_CACHE_TTL_SECONDS = 60;
const SPOTIFY_NEGATIVE_TTL_SECONDS = 60;
const GITHUB_CACHE_TTL_SECONDS = 21600;
const GITHUB_NEGATIVE_TTL_SECONDS = 120;
const WIDGET_FETCH_TIMEOUT_MS = 2500;
const NEGATIVE_SENTINEL = { empty: true } as const;
const GITHUB_USERNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/;

function isNegativeSentinel(value: unknown): boolean {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as Record<string, unknown>).empty === true
  );
}

async function writeNegativeCache(env: Env, key: string, ttlSeconds: number): Promise<void> {
  if (env.CACHE) {
    await env.CACHE.put(key, JSON.stringify(NEGATIVE_SENTINEL), {
      expirationTtl: ttlSeconds,
    });
  }
}

function createTimeoutContext(timeoutMs = WIDGET_FETCH_TIMEOUT_MS): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`Widget fetch timed out after ${timeoutMs}ms`));
  }, timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}

interface SpotifyApiTrack {
  name?: unknown;
  artists?: Array<{ name?: unknown }>;
  album?: {
    name?: unknown;
    images?: Array<{ url?: unknown }>;
  };
  external_urls?: {
    spotify?: unknown;
  };
}

function isSpotifyLiveState(value: unknown): value is SpotifyLiveState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.isPlaying === 'boolean' &&
    typeof obj.trackName === 'string' &&
    typeof obj.artistName === 'string' &&
    typeof obj.trackUrl === 'string'
  );
}

function isGitHubSnapshot(value: unknown): value is GitHubSnapshot {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.username === 'string' &&
    typeof obj.profileUrl === 'string' &&
    typeof obj.publicRepos === 'number' &&
    typeof obj.followers === 'number' &&
    Array.isArray(obj.topLanguages) &&
    Array.isArray(obj.repos)
  );
}

function mapSpotifyTrack(
  track: SpotifyApiTrack | undefined,
  isPlaying: boolean,
  playedAt?: string,
): SpotifyLiveState | null {
  if (!track || typeof track.name !== 'string' || !track.name.trim()) {
    return null;
  }
  const rawTrackUrl =
    typeof track.external_urls?.spotify === 'string' ? track.external_urls.spotify : '';
  const trackUrl = sanitizeExternalUrl(rawTrackUrl);
  if (!trackUrl) {
    return null;
  }

  const artistName = Array.isArray(track.artists)
    ? track.artists
        .map((artist) => (typeof artist?.name === 'string' ? artist.name.trim() : ''))
        .filter(Boolean)
        .join(', ')
    : '';
  const albumName =
    typeof track.album?.name === 'string' && track.album.name.trim()
      ? track.album.name.trim()
      : undefined;
  const rawArt =
    Array.isArray(track.album?.images) && typeof track.album.images[0]?.url === 'string'
      ? track.album.images[0].url
      : '';
  const albumArtUrl = rawArt ? (sanitizeImageUrl(rawArt) ?? undefined) : undefined;

  const state: SpotifyLiveState = {
    isPlaying,
    trackName: track.name.trim(),
    artistName: artistName || 'Unknown Artist',
    trackUrl,
  };
  if (albumName) {
    state.albumName = albumName;
  }
  if (albumArtUrl) {
    state.albumArtUrl = albumArtUrl;
  }
  if (playedAt && playedAt.trim()) {
    state.playedAt = playedAt.trim();
  }
  return state;
}

export async function getSpotifyWidget(
  env: Env,
  fetcher?: typeof fetch,
): Promise<SpotifyLiveState | null> {
  const clientId = env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = env.SPOTIFY_CLIENT_SECRET?.trim();
  const refreshToken = env.SPOTIFY_REFRESH_TOKEN?.trim();
  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

  const timeout = createTimeoutContext();
  try {
    if (env.CACHE) {
      const cached = await env.CACHE.get(SPOTIFY_KV_KEY, 'json');
      if (isNegativeSentinel(cached)) {
        return null;
      }
      if (isSpotifyLiveState(cached)) {
        return cached;
      }
    }

    const activeFetcher = fetcher ?? fetch;
    const basicAuth = btoa(`${clientId}:${clientSecret}`);
    const tokenRes = await activeFetcher('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
      signal: timeout.signal,
    });

    if (!tokenRes.ok) {
      await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS);
      return null;
    }
    const tokenPayload = (await tokenRes.json()) as { access_token?: unknown };
    const accessToken =
      typeof tokenPayload.access_token === 'string' ? tokenPayload.access_token.trim() : '';
    if (!accessToken) {
      await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS);
      return null;
    }

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    };

    let state: SpotifyLiveState | null = null;
    const currentRes = await activeFetcher(
      'https://api.spotify.com/v1/me/player/currently-playing',
      { headers: authHeaders, signal: timeout.signal },
    );

    if (currentRes.status === 200) {
      const currentData = (await currentRes.json()) as {
        is_playing?: unknown;
        item?: SpotifyApiTrack;
      };
      state = mapSpotifyTrack(currentData.item, Boolean(currentData.is_playing));
    } else if (currentRes.status !== 204 && currentRes.status !== 202) {
      await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS);
      return null;
    }

    if (!state) {
      const recentRes = await activeFetcher(
        'https://api.spotify.com/v1/me/player/recently-played?limit=1',
        { headers: authHeaders, signal: timeout.signal },
      );
      if (!recentRes.ok) {
        await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS);
        return null;
      }
      const recentData = (await recentRes.json()) as {
        items?: Array<{ played_at?: unknown; track?: SpotifyApiTrack }>;
      };
      const latest = recentData.items?.[0];
      state = mapSpotifyTrack(
        latest?.track,
        false,
        typeof latest?.played_at === 'string' ? latest.played_at : undefined,
      );
    }

    if (!state) {
      await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS);
      return null;
    }

    if (env.CACHE) {
      await env.CACHE.put(SPOTIFY_KV_KEY, JSON.stringify(state), {
        expirationTtl: SPOTIFY_CACHE_TTL_SECONDS,
      });
    }
    return state;
  } catch {
    await writeNegativeCache(env, SPOTIFY_KV_KEY, SPOTIFY_NEGATIVE_TTL_SECONDS).catch(() => {});
    return null;
  } finally {
    timeout.cleanup();
  }
}

export async function getGitHubSnapshot(
  env: Env,
  handle: string,
  fetcher?: typeof fetch,
): Promise<GitHubSnapshot | null> {
  if (typeof handle !== 'string') {
    return null;
  }
  const normalizedHandle = handle.trim().replace(/^@+/, '').toLowerCase();
  if (!GITHUB_USERNAME_RE.test(normalizedHandle)) {
    return null;
  }

  const kvKey = `widget:github:v1:${normalizedHandle}`;
  const timeout = createTimeoutContext();
  try {
    if (env.CACHE) {
      const cached = await env.CACHE.get(kvKey, 'json');
      if (isNegativeSentinel(cached)) {
        return null;
      }
      if (isGitHubSnapshot(cached)) {
        return cached;
      }
    }

    const activeFetcher = fetcher ?? fetch;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'HowDidWeGetHere/3.0',
    };
    const token = env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const encodedHandle = encodeURIComponent(normalizedHandle);
    const [userRes, reposRes] = await Promise.all([
      activeFetcher(`https://api.github.com/users/${encodedHandle}`, {
        headers,
        signal: timeout.signal,
      }),
      activeFetcher(
        `https://api.github.com/users/${encodedHandle}/repos?sort=updated&per_page=10&type=owner`,
        { headers, signal: timeout.signal },
      ),
    ]);

    if (!userRes.ok || !reposRes.ok) {
      await writeNegativeCache(env, kvKey, GITHUB_NEGATIVE_TTL_SECONDS);
      return null;
    }

    const userData = (await userRes.json()) as {
      login?: unknown;
      html_url?: unknown;
      public_repos?: unknown;
      followers?: unknown;
    };
    const reposData = (await reposRes.json()) as Array<{
      name?: unknown;
      description?: unknown;
      html_url?: unknown;
      stargazers_count?: unknown;
      language?: unknown;
    }>;

    if (!Array.isArray(reposData)) {
      await writeNegativeCache(env, kvKey, GITHUB_NEGATIVE_TTL_SECONDS);
      return null;
    }

    const profileUrl =
      sanitizeExternalUrl(typeof userData.html_url === 'string' ? userData.html_url : '') ??
      `https://github.com/${encodedHandle}`;

    const langCounts = new Map<string, number>();
    const mappedRepos: GitHubSnapshot['repos'] = [];

    for (const repo of reposData) {
      if (!repo || typeof repo.name !== 'string' || !repo.name.trim()) {
        continue;
      }
      const repoUrl = sanitizeExternalUrl(
        typeof repo.html_url === 'string' ? repo.html_url : '',
      );
      if (!repoUrl) {
        continue;
      }
      const language =
        typeof repo.language === 'string' && repo.language.trim()
          ? repo.language.trim()
          : null;
      if (language) {
        langCounts.set(language, (langCounts.get(language) ?? 0) + 1);
      }
      mappedRepos.push({
        name: repo.name.trim(),
        description:
          typeof repo.description === 'string' && repo.description.trim()
            ? repo.description.trim()
            : null,
        url: repoUrl,
        stars:
          typeof repo.stargazers_count === 'number' && Number.isFinite(repo.stargazers_count)
            ? repo.stargazers_count
            : 0,
        language,
      });
    }

    const topLanguages = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([lang]) => lang);

    mappedRepos.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));

    const snapshot: GitHubSnapshot = {
      username:
        typeof userData.login === 'string' && userData.login.trim()
          ? userData.login.trim()
          : normalizedHandle,
      profileUrl,
      publicRepos:
        typeof userData.public_repos === 'number' && Number.isFinite(userData.public_repos)
          ? userData.public_repos
          : 0,
      followers:
        typeof userData.followers === 'number' && Number.isFinite(userData.followers)
          ? userData.followers
          : 0,
      topLanguages,
      repos: mappedRepos.slice(0, 6),
    };

    if (env.CACHE) {
      await env.CACHE.put(kvKey, JSON.stringify(snapshot), {
        expirationTtl: GITHUB_CACHE_TTL_SECONDS,
      });
    }
    return snapshot;
  } catch {
    await writeNegativeCache(env, kvKey, GITHUB_NEGATIVE_TTL_SECONDS).catch(() => {});
    return null;
  } finally {
    timeout.cleanup();
  }
}
