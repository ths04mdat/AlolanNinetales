export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  CACHE: KVNamespace;
  ASSETS: Fetcher;
  ENVIRONMENT: 'development' | 'production';
  SITE_URL: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  VAULT_HMAC_SECRET: string;
  GITHUB_TOKEN?: string;
  YOUTUBE_API_KEY?: string;
  META_GRAPH_TOKEN?: string;
  UNAVATAR_API_KEY?: string;
  SPOTIFY_CLIENT_ID?: string;
  SPOTIFY_CLIENT_SECRET?: string;
  SPOTIFY_REFRESH_TOKEN?: string;
}
