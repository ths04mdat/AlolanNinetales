import { AnalyticsEventInputSchema } from '../../shared/schema';

export type AnalyticsEventType = 'page_view' | 'link_click' | 'shortlink_hit' | 'vault_view';
export type AnalyticsRangeDays = 7 | 30 | 90;

export interface AnalyticsEventRecord {
  eventType: AnalyticsEventType;
  surface: string;
  targetId?: string | null;
  referrerHost?: string | null;
  country?: string | null;
  deviceType?: string | null;
  createdAt?: string;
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

export class AnalyticsValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalyticsValidationError';
  }
}

interface EventTypeCountRow {
  event_type: AnalyticsEventType;
  cnt: number;
}

interface BucketRow {
  key: string;
  cnt: number;
}

interface DailyRow {
  day: string;
  event_type: AnalyticsEventType;
  cnt: number;
}

function normalizeOptionalField(value: string | null | undefined, maxLen: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

function mapBuckets(rows: readonly BucketRow[]): AnalyticsBucket[] {
  return rows.map((row) => ({ key: row.key, count: Number(row.cnt) }));
}

export async function recordEvent(db: D1Database, event: AnalyticsEventRecord): Promise<void> {
  const eventTypeResult = AnalyticsEventInputSchema.shape.eventType.safeParse(event.eventType);
  if (!eventTypeResult.success) {
    throw new AnalyticsValidationError(`Invalid analytics eventType: "${String(event.eventType)}"`);
  }

  const surface = normalizeOptionalField(event.surface, 64);
  if (!surface) {
    throw new AnalyticsValidationError('Analytics event surface is required');
  }

  const targetId = normalizeOptionalField(event.targetId, 160);
  const referrerHost = normalizeOptionalField(event.referrerHost, 255);
  const country = normalizeOptionalField(event.country, 16);
  const deviceType = normalizeOptionalField(event.deviceType, 32);
  const createdAt =
    event.createdAt && !Number.isNaN(Date.parse(event.createdAt))
      ? new Date(event.createdAt).toISOString()
      : new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO analytics_events (event_type, surface, target_id, referrer_host, country, device_type, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
    )
    .bind(eventTypeResult.data, surface, targetId, referrerHost, country, deviceType, createdAt)
    .run();
}

export async function getAnalyticsSummary(
  db: D1Database,
  rangeDays: AnalyticsRangeDays,
): Promise<AnalyticsSummary> {
  const cutoffIso = new Date(Date.now() - rangeDays * 86_400_000).toISOString();

  const [
    totalsResult,
    surfaceResult,
    topLinksResult,
    referrersResult,
    deviceResult,
    countryResult,
    dailyResult,
  ] = await db.batch([
    db
      .prepare(
        `SELECT event_type, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1
         GROUP BY event_type`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT surface AS key, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1
         GROUP BY surface
         ORDER BY cnt DESC, key ASC`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT target_id AS key, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1 AND event_type = 'link_click' AND target_id IS NOT NULL
         GROUP BY target_id
         ORDER BY cnt DESC, key ASC
         LIMIT 10`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT referrer_host AS key, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1 AND referrer_host IS NOT NULL
         GROUP BY referrer_host
         ORDER BY cnt DESC, key ASC
         LIMIT 10`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT COALESCE(device_type, 'unknown') AS key, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1
         GROUP BY COALESCE(device_type, 'unknown')
         ORDER BY cnt DESC, key ASC`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT COALESCE(country, 'unknown') AS key, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1
         GROUP BY COALESCE(country, 'unknown')
         ORDER BY cnt DESC, key ASC
         LIMIT 10`,
      )
      .bind(cutoffIso),
    db
      .prepare(
        `SELECT substr(created_at, 1, 10) AS day, event_type, COUNT(*) AS cnt
         FROM analytics_events
         WHERE created_at >= ?1
         GROUP BY day, event_type
         ORDER BY day ASC`,
      )
      .bind(cutoffIso),
  ]);

  let totalViews = 0;
  let totalClicks = 0;
  let shortlinkHits = 0;
  let vaultViews = 0;

  for (const row of (totalsResult.results ?? []) as EventTypeCountRow[]) {
    const count = Number(row.cnt);
    if (row.event_type === 'page_view') totalViews = count;
    else if (row.event_type === 'link_click') totalClicks = count;
    else if (row.event_type === 'shortlink_hit') shortlinkHits = count;
    else if (row.event_type === 'vault_view') vaultViews = count;
  }

  const dailyMap = new Map<string, AnalyticsDailyPoint>();
  for (const row of (dailyResult.results ?? []) as DailyRow[]) {
    const existing = dailyMap.get(row.day) ?? {
      date: row.day,
      views: 0,
      clicks: 0,
      shortlinkHits: 0,
      vaultViews: 0,
    };
    const count = Number(row.cnt);
    if (row.event_type === 'page_view') existing.views = count;
    else if (row.event_type === 'link_click') existing.clicks = count;
    else if (row.event_type === 'shortlink_hit') existing.shortlinkHits = count;
    else if (row.event_type === 'vault_view') existing.vaultViews = count;
    dailyMap.set(row.day, existing);
  }

  return {
    rangeDays,
    totalViews,
    totalClicks,
    shortlinkHits,
    vaultViews,
    ctr: totalViews === 0 ? 0 : totalClicks / totalViews,
    bySurface: mapBuckets((surfaceResult.results ?? []) as BucketRow[]),
    topLinks: mapBuckets((topLinksResult.results ?? []) as BucketRow[]),
    topReferrers: mapBuckets((referrersResult.results ?? []) as BucketRow[]),
    byDevice: mapBuckets((deviceResult.results ?? []) as BucketRow[]),
    byCountry: mapBuckets((countryResult.results ?? []) as BucketRow[]),
    dailySeries: Array.from(dailyMap.values()),
  };
}
