import type { SiteConfig } from '../../shared/schema';

export type AnalyticsRangeDays = 7 | 30 | 90;

export interface RevisionSummary {
  id: string;
  summary: string | null;
  publishedAt: string;
}

export interface ShortlinkRecord {
  slug: string;
  targetUrl: string;
  linkItemId: string | null;
  label: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShortlinkUpsertPayload {
  targetUrl: string;
  label: string;
  linkItemId?: string | null;
  enabled: boolean;
}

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

export interface VaultDocumentMeta {
  id: string;
  title: string;
  pageCount: number;
  r2Prefix: string;
  watermarkText: string;
  createdAt: string;
}

export interface StudioStateResponse {
  draft: SiteConfig;
  published: SiteConfig;
  draftEtag: string;
  publishedEtag: string;
  draftUpdatedAt: string;
  publishedUpdatedAt: string;
  hasUnpublishedChanges: boolean;
  revisions: RevisionSummary[];
  shortlinks: ShortlinkRecord[];
  syncedAvatars: SyncedAvatarRow[];
  vaultDocs: VaultDocumentMeta[];
}

export interface SaveDraftResponse {
  ok: true;
  etag: string;
  updatedAt: string;
}

export interface PublishDraftPayload {
  summary?: string;
  ogOverworldPngBase64?: string;
  ogWorkPngBase64?: string;
}

export interface PublishDraftResponse {
  ok: true;
  revisionId: string;
  etag: string;
  publishedAt: string;
}

export interface DiscardDraftResponse {
  ok: true;
  config: SiteConfig;
}

export interface RollbackRevisionResponse {
  ok: true;
  config: SiteConfig;
}

export interface UploadMediaResponse {
  ok: true;
  key: string;
  url: string;
  contentType: string;
  size: number;
}

export interface SaveVaultJsonPayload {
  title: string;
  docId?: string;
  watermarkText?: string;
  pagesBase64: string[];
}

export interface SaveVaultFormPayload {
  title: string;
  docId?: string;
  watermarkText?: string;
  pages: Blob[];
}

export interface SaveVaultResponse {
  ok: true;
  document: VaultDocumentMeta;
}

export interface DeleteOkResponse {
  ok: true;
}

export interface UpsertShortlinkResponse {
  ok: true;
  shortlink: ShortlinkRecord;
}

export interface AnalyticsBucket {
  key: string;
  count: number;
}

export interface AnalyticsDailyPoint {
  date: string;
  views: number;
  clicks: number;
  shortlinkHits: number;
  vaultViews: number;
}

export interface AnalyticsSummary {
  rangeDays: AnalyticsRangeDays;
  totalViews: number;
  totalClicks: number;
  shortlinkHits: number;
  vaultViews: number;
  ctr: number;
  bySurface: AnalyticsBucket[];
  topLinks: AnalyticsBucket[];
  topReferrers: AnalyticsBucket[];
  byDevice: AnalyticsBucket[];
  byCountry: AnalyticsBucket[];
  dailySeries: AnalyticsDailyPoint[];
}

export type SyncAvatarsResponse =
  | { ok: true; mode: 'all'; report: AvatarSyncReport }
  | { ok: true; mode: 'single'; avatar: SyncedAvatarRow };

export class StudioAuthError extends Error {
  readonly status: 401 | 403;

  constructor(status: 401 | 403, message = 'Cloudflare Access authentication required') {
    super(message);
    this.name = 'StudioAuthError';
    this.status = status;
  }
}

export class StudioApiError extends Error {
  readonly status: number;
  readonly issues?: unknown[];

  constructor(status: number, message: string, issues?: unknown[]) {
    super(message);
    this.name = 'StudioApiError';
    this.status = status;
    this.issues = issues;
  }
}

interface ErrorBody {
  error?: unknown;
  issues?: unknown;
}

async function parseErrorResponse(response: Response): Promise<{ message: string; issues?: unknown[] }> {
  const fallback = `Studio request failed (${response.status})`;
  const contentType = response.headers.get('Content-Type') ?? '';

  if (contentType.includes('application/json')) {
    try {
      const data = (await response.json()) as ErrorBody;
      const message =
        typeof data?.error === 'string' && data.error.trim().length > 0
          ? data.error.trim()
          : fallback;
      const issues = Array.isArray(data?.issues) ? data.issues : undefined;
      return { message, issues };
    } catch {
      return { message: fallback };
    }
  }

  try {
    const text = (await response.text()).trim();
    if (text.length > 0 && text.length <= 240 && !text.startsWith('<')) {
      return { message: text };
    }
  } catch {
    // Ignore body read failures and fall back to status text.
  }

  return { message: fallback };
}

async function studioFetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
    redirect: init.redirect ?? 'manual',
  });

  if (response.type === 'opaqueredirect') {
    throw new StudioAuthError(401, 'Cloudflare Access session expired. Please sign in again.');
  }

  if (response.status === 401 || response.status === 403) {
    const { message } = await parseErrorResponse(response);
    throw new StudioAuthError(response.status, message);
  }

  if (!response.ok) {
    const { message, issues } = await parseErrorResponse(response);
    throw new StudioApiError(response.status, message, issues);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new StudioAuthError(401, 'Cloudflare Access session expired. Please sign in again.');
  }

  return (await response.json()) as T;
}

export function fetchStudioState(signal?: AbortSignal): Promise<StudioStateResponse> {
  return studioFetchJson<StudioStateResponse>('/api/studio/state', {
    method: 'GET',
    signal,
  });
}

export function saveStudioDraft(
  config: SiteConfig,
  signal?: AbortSignal,
): Promise<SaveDraftResponse> {
  return studioFetchJson<SaveDraftResponse>('/api/studio/draft', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
    signal,
  });
}

export function publishStudioDraft(
  payload: PublishDraftPayload = {},
  signal?: AbortSignal,
): Promise<PublishDraftResponse> {
  return studioFetchJson<PublishDraftResponse>('/api/studio/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
}

export function discardStudioDraft(signal?: AbortSignal): Promise<DiscardDraftResponse> {
  return studioFetchJson<DiscardDraftResponse>('/api/studio/discard', {
    method: 'POST',
    signal,
  });
}

export function rollbackStudioRevision(
  revisionId: string,
  signal?: AbortSignal,
): Promise<RollbackRevisionResponse> {
  return studioFetchJson<RollbackRevisionResponse>(
    `/api/studio/rollback/${encodeURIComponent(revisionId)}`,
    {
      method: 'POST',
      signal,
    },
  );
}

export function uploadStudioMedia(
  kind: 'thumbnail' | 'file' | 'audio',
  file: Blob,
  signal?: AbortSignal,
): Promise<UploadMediaResponse> {
  const formData = new FormData();
  formData.set('kind', kind);
  formData.set('file', file);

  return studioFetchJson<UploadMediaResponse>('/api/studio/media', {
    method: 'POST',
    body: formData,
    signal,
  });
}

export function saveStudioVaultDocument(
  payload: FormData | SaveVaultJsonPayload | SaveVaultFormPayload,
  signal?: AbortSignal,
): Promise<SaveVaultResponse> {
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    return studioFetchJson<SaveVaultResponse>('/api/studio/vault', {
      method: 'POST',
      body: payload,
      signal,
    });
  }

  if ('pages' in payload) {
    const formData = new FormData();
    formData.set('title', payload.title);
    if (payload.docId) {
      formData.set('docId', payload.docId);
    }
    if (payload.watermarkText !== undefined) {
      formData.set('watermarkText', payload.watermarkText);
    }
    for (const page of payload.pages) {
      formData.append('pages', page);
    }
    return studioFetchJson<SaveVaultResponse>('/api/studio/vault', {
      method: 'POST',
      body: formData,
      signal,
    });
  }

  return studioFetchJson<SaveVaultResponse>('/api/studio/vault', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
}

export function deleteStudioVaultDocument(
  docId: string,
  signal?: AbortSignal,
): Promise<DeleteOkResponse> {
  return studioFetchJson<DeleteOkResponse>(
    `/api/studio/vault/${encodeURIComponent(docId)}`,
    {
      method: 'DELETE',
      signal,
    },
  );
}

export function upsertStudioShortlink(
  slug: string,
  payload: ShortlinkUpsertPayload,
  signal?: AbortSignal,
): Promise<UpsertShortlinkResponse> {
  return studioFetchJson<UpsertShortlinkResponse>(
    `/api/studio/shortlinks/${encodeURIComponent(slug)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    },
  );
}

export function deleteStudioShortlink(
  slug: string,
  signal?: AbortSignal,
): Promise<DeleteOkResponse> {
  return studioFetchJson<DeleteOkResponse>(
    `/api/studio/shortlinks/${encodeURIComponent(slug)}`,
    {
      method: 'DELETE',
      signal,
    },
  );
}

export function fetchStudioAnalytics(
  days: AnalyticsRangeDays = 30,
  signal?: AbortSignal,
): Promise<AnalyticsSummary> {
  return studioFetchJson<AnalyticsSummary>(
    `/api/studio/analytics?days=${encodeURIComponent(String(days))}`,
    {
      method: 'GET',
      signal,
    },
  );
}

export function syncStudioAvatars(
  target?: { platform: string; handle: string },
  signal?: AbortSignal,
): Promise<SyncAvatarsResponse> {
  return studioFetchJson<SyncAvatarsResponse>('/api/studio/sync-avatars', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(target ? { platform: target.platform, handle: target.handle } : {}),
    signal,
  });
}
