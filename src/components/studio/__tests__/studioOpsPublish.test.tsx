import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import type { SiteConfig } from '../../../../shared/schema';
import type {
  AnalyticsSummary,
  RevisionSummary,
  ShortlinkRecord,
  SyncedAvatarRow,
} from '../../../lib/studioApiClient';
import { renderOgCardPngBase64 } from '../../../lib/ogCanvasRenderer';
import { ShortlinksAnalyticsTab } from '../ShortlinksAnalyticsTab';
import { SyncAndWidgetsTab } from '../SyncAndWidgetsTab';
import { PublishHistoryTab } from '../PublishHistoryTab';
import StudioApp from '../StudioApp';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_SHORTLINKS: ShortlinkRecord[] = [
  {
    slug: 'cv',
    targetUrl: 'https://ths04.id.vn/work',
    linkItemId: null,
    label: 'Recruiter CV Page',
    enabled: true,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
];

function makeAnalytics(days: 7 | 30 | 90): AnalyticsSummary {
  const scale = days === 7 ? 1 : days === 30 ? 3 : 6;
  return {
    rangeDays: days,
    totalViews: 100 * scale,
    totalClicks: 25 * scale,
    shortlinkHits: 12 * scale,
    vaultViews: 4 * scale,
    ctr: 0.25,
    bySurface: [
      { key: 'overworld', count: 70 * scale },
      { key: 'work', count: 22 * scale },
      { key: 'shortlink', count: 8 * scale },
    ],
    topLinks: [{ key: 'item-github', count: 14 * scale }],
    topReferrers: [{ key: 'github.com', count: 19 * scale }],
    byDevice: [
      { key: 'mobile', count: 60 * scale },
      { key: 'desktop', count: 40 * scale },
    ],
    byCountry: [{ key: 'VN', count: 80 * scale }],
    dailySeries: [
      {
        date: '2026-12-25',
        views: 45 * scale,
        clicks: 11 * scale,
        shortlinkHits: 5 * scale,
        vaultViews: 2 * scale,
      },
      {
        date: '2026-12-26',
        views: 55 * scale,
        clicks: 14 * scale,
        shortlinkHits: 7 * scale,
        vaultViews: 2 * scale,
      },
    ],
  };
}

const SAMPLE_SYNCED_AVATARS: SyncedAvatarRow[] = [
  {
    accountKey: 'instagram:ths04.mdat__',
    platform: 'instagram',
    handle: 'ths04.mdat__',
    r2Key: 'avatars/instagram-ths04.webp',
    contentType: 'image/webp',
    sourceHash: 'abc123',
    sourceProvider: 'og-meta',
    lastCheckedAt: '2026-12-26T10:00:00.000Z',
    lastChangedAt: '2026-12-25T08:00:00.000Z',
    status: 'ok',
  },
  {
    accountKey: 'facebook:mdatchuyenhoa',
    platform: 'facebook',
    handle: 'mdatchuyenhoa',
    r2Key: 'avatars/facebook-mdat.webp',
    contentType: 'image/webp',
    sourceHash: 'def456',
    sourceProvider: 'og-meta',
    lastCheckedAt: '2026-12-26T10:00:00.000Z',
    lastChangedAt: '2026-12-20T08:00:00.000Z',
    status: 'stale',
  },
];

const SAMPLE_REVISIONS: RevisionSummary[] = [
  { id: 'rev-2', summary: 'Added Jukebox biome', publishedAt: '2026-12-26T12:00:00.000Z' },
  { id: 'rev-1', summary: 'Initial launch', publishedAt: '2026-12-20T09:00:00.000Z' },
];

function renderShortlinksHarness(initialLinks: ShortlinkRecord[] = SAMPLE_SHORTLINKS) {
  let latestLinks = initialLinks;
  function Harness() {
    const [links, setLinks] = useState<ShortlinkRecord[]>(initialLinks);
    return (
      <ShortlinksAnalyticsTab
        shortlinks={links}
        onShortlinksChange={(updater) => {
          setLinks((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            latestLinks = next;
            return next;
          });
        }}
      />
    );
  }
  const utils = render(<Harness />);
  return { ...utils, getLinks: () => latestLinks };
}

function renderSyncHarness(
  initialConfig: SiteConfig = createSeedSiteConfig(),
  initialAvatars: SyncedAvatarRow[] = SAMPLE_SYNCED_AVATARS,
) {
  let latestConfig = initialConfig;
  let latestAvatars = initialAvatars;
  function Harness() {
    const [config, setConfig] = useState<SiteConfig>(initialConfig);
    const [avatars, setAvatars] = useState<SyncedAvatarRow[]>(initialAvatars);
    return (
      <SyncAndWidgetsTab
        config={config}
        syncedAvatars={avatars}
        onChangeConfig={(updater) => {
          setConfig((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            latestConfig = next;
            return next;
          });
        }}
        onSyncedAvatarsChange={(updater) => {
          setAvatars((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            latestAvatars = next;
            return next;
          });
        }}
      />
    );
  }
  const utils = render(<Harness />);
  return { ...utils, getConfig: () => latestConfig, getAvatars: () => latestAvatars };
}

function renderPublishHarness(options: {
  draftConfig?: SiteConfig;
  publishedConfig?: SiteConfig;
  hasUnpublishedChanges?: boolean;
  hasPendingLocalSave?: boolean;
  revisions?: RevisionSummary[];
  onFlushDraft?: () => Promise<boolean>;
  onRefreshStudioState?: () => Promise<void>;
  renderOgFn?: (config: SiteConfig, surface: 'overworld' | 'work') => Promise<string | undefined>;
} = {}) {
  const baseDraft = options.draftConfig ?? createSeedSiteConfig();
  const basePublished = options.publishedConfig ?? createSeedSiteConfig();
  let latestDraft = baseDraft;
  const onRefreshStudioState = options.onRefreshStudioState ?? vi.fn().mockResolvedValue(undefined);

  function Harness() {
    const [draft, setDraft] = useState<SiteConfig>(baseDraft);
    return (
      <PublishHistoryTab
        draftConfig={draft}
        publishedConfig={basePublished}
        hasUnpublishedChanges={options.hasUnpublishedChanges ?? true}
        hasPendingLocalSave={options.hasPendingLocalSave}
        revisions={options.revisions ?? SAMPLE_REVISIONS}
        onChangeDraftConfig={(updater) => {
          setDraft((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            latestDraft = next;
            return next;
          });
        }}
        onFlushDraft={options.onFlushDraft}
        onRefreshStudioState={onRefreshStudioState}
        renderOgFn={options.renderOgFn}
      />
    );
  }

  const utils = render(<Harness />);
  return { ...utils, getDraft: () => latestDraft, onRefreshStudioState };
}

describe('renderOgCardPngBase64', () => {
  it('renders 1200x630 PNG data URLs for overworld and work and returns undefined if 2d context is null', async () => {
    const config = createSeedSiteConfig();
    config.workOverrides.displayName = 'Recruiter Minh Đạt';
    config.workOverrides.roleLine = 'Systems Builder';

    const recorded: Array<{ fillStyles: string[]; texts: string[]; width: number; height: number }> = [];
    const canvasFactory = () => {
      const entry = { fillStyles: [] as string[], texts: [] as string[], width: 0, height: 0 };
      let fillStyle = '';
      const el = {
        get width() { return entry.width; },
        set width(v: number) { entry.width = v; },
        get height() { return entry.height; },
        set height(v: number) { entry.height = v; },
        getContext: () => ({
          get fillStyle() { return fillStyle; },
          set fillStyle(v: string) { fillStyle = v; entry.fillStyles.push(v); },
          strokeStyle: '',
          lineWidth: 1,
          globalAlpha: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic',
          fillRect: vi.fn(),
          strokeRect: vi.fn(),
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          closePath: vi.fn(),
          fill: vi.fn(),
          stroke: vi.fn(),
          save: vi.fn(),
          restore: vi.fn(),
          fillText: (text: string) => entry.texts.push(text),
          measureText: (text: string) => ({ width: text.length * 14 }),
        }),
        toDataURL: (type?: string) => (type === 'image/png' ? 'data:image/png;base64,iVBORw0KGgo=' : ''),
      } as unknown as HTMLCanvasElement;
      recorded.push(entry);
      return el;
    };

    const overworld = await renderOgCardPngBase64(config, 'overworld', canvasFactory);
    const work = await renderOgCardPngBase64(config, 'work', canvasFactory);

    expect(overworld).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(work).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(recorded[0].width).toBe(1200);
    expect(recorded[0].height).toBe(630);
    expect(recorded[0].fillStyles).toContain('#12151B');
    expect(recorded[0].fillStyles).toContain('#F5C97B');
    expect(recorded[0].texts).toContain('ths04.id.vn');
    expect(recorded[1].fillStyles).toContain('#101318');
    expect(recorded[1].fillStyles).toContain('#82DBA8');
    expect(recorded[1].texts).toContain('ths04.id.vn/work');
    expect(recorded[1].texts).toContain('Recruiter Minh Đạt');

    const nullCtxFactory = () =>
      ({ width: 0, height: 0, getContext: () => null } as unknown as HTMLCanvasElement);
    expect(await renderOgCardPngBase64(config, 'overworld', nullCtxFactory)).toBeUndefined();
  });

  it('truncates multi-word single-line display names with an ellipsis instead of dropping words', async () => {
    const config = createSeedSiteConfig();
    config.profile.displayName = 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa';
    config.workOverrides.displayName = 'Principal Distributed Systems Architect Extraordinaire Worldwide';
    config.workOverrides.roleLine = 'Senior Staff Engineer Building Edge Platforms Everywhere';

    const recordedTexts: string[][] = [];
    const canvasFactory = () => {
      const texts: string[] = [];
      recordedTexts.push(texts);
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          globalAlpha: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic',
          fillRect: vi.fn(),
          strokeRect: vi.fn(),
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          closePath: vi.fn(),
          fill: vi.fn(),
          stroke: vi.fn(),
          save: vi.fn(),
          restore: vi.fn(),
          fillText: (text: string) => texts.push(text),
          measureText: (text: string) => ({ width: text.length * 40 }),
        }),
        toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
      } as unknown as HTMLCanvasElement;
    };

    await renderOgCardPngBase64(config, 'overworld', canvasFactory);
    await renderOgCardPngBase64(config, 'work', canvasFactory);

    expect(recordedTexts[0].find((t) => t.startsWith('Alpha'))).toMatch(/…$/);
    expect(recordedTexts[1].find((t) => t.startsWith('Principal'))).toMatch(/…$/);
    expect(recordedTexts[1].find((t) => t.startsWith('Senior'))).toMatch(/…$/);
  });
});

describe('ShortlinksAnalyticsTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects reserved slugs (work, vi) and unsafe URLs client-side with role="alert" without calling PUT', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.startsWith('/api/studio/analytics')) {
        return jsonResponse(makeAnalytics(30));
      }
      return jsonResponse({ error: 'Unexpected request' }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderShortlinksHarness();
    const kpiGrid = await screen.findByTestId('analytics-kpi-grid');
    expect(within(kpiGrid).getByText('300')).toBeInTheDocument();

    const slugInput = screen.getByLabelText(/^slug$/i);
    const urlInput = screen.getByLabelText(/target url/i);
    const labelInput = screen.getByLabelText(/^label$/i);
    const saveBtn = screen.getByRole('button', { name: /save shortlink/i });

    for (const reserved of ['work', '  VI  ']) {
      fireEvent.change(slugInput, { target: { value: reserved } });
      fireEvent.change(urlInput, { target: { value: 'https://github.com/ths04mdat' } });
      fireEvent.change(labelInput, { target: { value: 'Test' } });
      fireEvent.click(saveBtn);

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/reserved/i);
    }

    fireEvent.change(slugInput, { target: { value: 'gh' } });
    fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(saveBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid.*url/i);

    const putCalls = fetchMock.mock.calls.filter(
      ([, init]) => (init as RequestInit | undefined)?.method === 'PUT',
    );
    expect(putCalls).toHaveLength(0);
  });

  it('saves valid shortlink gh, deletes a slug, switches 7d/30d/90d analytics and renders SVG charts with text labels', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/studio/analytics?days=30') return jsonResponse(makeAnalytics(30));
      if (url === '/api/studio/analytics?days=7') return jsonResponse(makeAnalytics(7));
      if (url === '/api/studio/analytics?days=90') return jsonResponse(makeAnalytics(90));
      if (url === '/api/studio/shortlinks/gh' && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as {
          targetUrl: string;
          label: string;
          enabled: boolean;
        };
        return jsonResponse({
          ok: true,
          shortlink: {
            slug: 'gh',
            targetUrl: body.targetUrl,
            linkItemId: null,
            label: body.label,
            enabled: body.enabled,
            createdAt: '2026-12-26T12:00:00.000Z',
            updatedAt: '2026-12-26T12:00:00.000Z',
          },
        });
      }
      if (url === '/api/studio/shortlinks/cv' && init?.method === 'DELETE') {
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ error: `Unexpected ${url}` }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { getLinks } = renderShortlinksHarness();
    const kpiGrid = await screen.findByTestId('analytics-kpi-grid');
    expect(within(kpiGrid).getByText('300')).toBeInTheDocument();

    // Create gh shortlink
    fireEvent.change(screen.getByLabelText(/^slug$/i), { target: { value: 'gh' } });
    fireEvent.change(screen.getByLabelText(/target url/i), {
      target: { value: 'https://github.com/ths04mdat' },
    });
    fireEvent.change(screen.getByLabelText(/^label$/i), { target: { value: 'GitHub' } });
    fireEvent.click(screen.getByRole('button', { name: /save shortlink/i }));

    await waitFor(() => {
      expect(getLinks().some((s) => s.slug === 'gh')).toBe(true);
    });
    expect(screen.getByText('https://ths04.id.vn/gh')).toBeInTheDocument();

    // Delete existing cv shortlink
    fireEvent.click(screen.getByRole('button', { name: /delete shortlink cv/i }));
    await waitFor(() => {
      expect(getLinks().some((s) => s.slug === 'cv')).toBe(false);
    });

    // Switch analytics range 30d -> 7d -> 90d
    const rangeGroup = screen.getByRole('group', { name: /analytics date range/i });
    const btn7 = within(rangeGroup).getByRole('button', { name: '7d' });
    const btn90 = within(rangeGroup).getByRole('button', { name: '90d' });
    fireEvent.click(btn7);
    await waitFor(() => expect(btn7).toHaveAttribute('aria-pressed', 'true'));
    const kpi7 = await screen.findByTestId('analytics-kpi-grid');
    expect(within(kpi7).getByText('100')).toBeInTheDocument();
    expect(within(kpi7).getByText('25.0%')).toBeInTheDocument();

    fireEvent.click(btn90);
    await waitFor(() => {
      const kpi90 = screen.getByTestId('analytics-kpi-grid');
      expect(within(kpi90).getByText('600')).toBeInTheDocument();
    });

    // SVG chart + visible text labels for breakdowns
    const chartSvg = screen.getByRole('img', { name: /daily traffic chart/i });
    expect(chartSvg.tagName.toLowerCase()).toBe('svg');
    expect(chartSvg.querySelectorAll('title').length).toBeGreaterThan(0);
    expect(screen.getByText('overworld')).toBeInTheDocument();
    expect(screen.getByText('item-github')).toBeInTheDocument();
    expect(screen.getByText('github.com')).toBeInTheDocument();
    expect(screen.getByText('mobile')).toBeInTheDocument();
    expect(screen.getByText('VN')).toBeInTheDocument();
  });

  it('expands DailyTrafficChart viewBox width for 90 points with zero overlapping bars', async () => {
    const daily90 = Array.from({ length: 90 }, (_, idx) => ({
      date: new Date(Date.UTC(2026, 8, 28 + idx)).toISOString().slice(0, 10),
      views: 10 + (idx % 5),
      clicks: 4 + (idx % 3),
      shortlinkHits: 2,
      vaultViews: 1,
    }));
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/studio/analytics?days=90') {
        return jsonResponse({ ...makeAnalytics(90), dailySeries: daily90 });
      }
      return jsonResponse(makeAnalytics(30));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderShortlinksHarness();
    const rangeGroup = await screen.findByRole('group', { name: /analytics date range/i });
    fireEvent.click(within(rangeGroup).getByRole('button', { name: '90d' }));
    const chartSvg = await screen.findByRole('img', { name: /daily traffic chart/i });
    const viewBoxParts = (chartSvg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
    expect(viewBoxParts[2]).toBeGreaterThanOrEqual(36 + 12 + 90 * 14);
    expect(chartSvg.getAttribute('style')).toContain(`min-width: ${viewBoxParts[2]}px`);

    const rects = Array.from(chartSvg.querySelectorAll('rect'));
    expect(rects).toHaveLength(90 * 4);
    for (let i = 1; i < rects.length; i += 1) {
      const prevRight = Number(rects[i - 1].getAttribute('x')) + Number(rects[i - 1].getAttribute('width'));
      const currLeft = Number(rects[i].getAttribute('x'));
      expect(currLeft).toBeGreaterThan(prevRight);
    }
  });

  it('does not render stale 30d analytics under 7d after a failed range switch', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/studio/analytics?days=30') return jsonResponse(makeAnalytics(30));
      if (url === '/api/studio/analytics?days=7') return jsonResponse({ error: 'Analytics temporarily offline' }, 500);
      return jsonResponse({ error: `Unexpected ${url}` }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderShortlinksHarness();
    const kpi30 = await screen.findByTestId('analytics-kpi-grid');
    expect(within(kpi30).getByText('300')).toBeInTheDocument();

    const rangeGroup = screen.getByRole('group', { name: /analytics date range/i });
    fireEvent.click(within(rangeGroup).getByRole('button', { name: '7d' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/temporarily offline/i);
    expect(screen.queryByTestId('analytics-kpi-grid')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /daily traffic chart/i })).not.toBeInTheDocument();
  });
});

describe('SyncAndWidgetsTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('triggers POST /api/studio/sync-avatars (all and single), shows status badges, and toggles live widgets', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/studio/sync-avatars' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { platform?: string; handle?: string };
        if (body.platform === 'facebook' && body.handle === 'mdatchuyenhoa') {
          return jsonResponse({
            ok: true,
            mode: 'single',
            avatar: {
              ...SAMPLE_SYNCED_AVATARS[1],
              status: 'ok',
              lastCheckedAt: '2026-12-26T15:00:00.000Z',
            },
          });
        }
        return jsonResponse({
          ok: true,
          mode: 'all',
          report: {
            checkedAt: '2026-12-26T15:05:00.000Z',
            total: 2,
            updated: 1,
            unchanged: 1,
            stale: 0,
            failed: 0,
            results: [
              SAMPLE_SYNCED_AVATARS[0],
              { ...SAMPLE_SYNCED_AVATARS[1], status: 'ok' },
            ],
          },
        });
      }
      return jsonResponse({ error: 'Unexpected call' }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig, getAvatars } = renderSyncHarness();

    expect(screen.getByText(/^ok$/i)).toBeInTheDocument();
    expect(screen.getByText(/^stale$/i)).toBeInTheDocument();
    expect(screen.getByAltText(/instagram synced avatar/i)).toHaveAttribute(
      'src',
      '/media/avatars/instagram-ths04.webp',
    );

    // Single account sync
    fireEvent.click(screen.getByRole('button', { name: /sync facebook/i }));
    await waitFor(() => {
      expect(getAvatars().find((a) => a.accountKey === 'facebook:mdatchuyenhoa')?.status).toBe('ok');
    });

    // Global Sync All Now
    fireEvent.click(screen.getByRole('button', { name: /sync all now/i }));
    await waitFor(() => {
      expect(screen.getByText(/updated:\s*1/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const allCallBody = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body));
    expect(allCallBody).toEqual({});

    // Toggle connected account flags and live widgets config
    const spotifyToggle = screen.getByRole('button', { name: /spotify widget/i });
    fireEvent.click(spotifyToggle);
    expect(getConfig().liveWidgets.spotifyEnabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/spotify mode/i), { target: { value: 'both' } });
    expect(getConfig().liveWidgets.spotifyMode).toBe('both');

    const githubToggle = screen.getByRole('button', { name: /github widget/i });
    fireEvent.click(githubToggle);
    expect(getConfig().liveWidgets.githubEnabled).toBe(false);

    fireEvent.change(screen.getByLabelText(/github username/i), {
      target: { value: 'octocat' },
    });
    expect(getConfig().liveWidgets.githubUsername).toBe('octocat');
  });
});

describe('PublishHistoryTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('bakes overworld & work OG PNGs, submits both to POST /api/studio/publish, and rolls back revisions', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/studio/publish' && init?.method === 'POST') {
        return jsonResponse({
          ok: true,
          revisionId: 'rev-3',
          etag: 'etag-3',
          publishedAt: '2026-12-26T15:10:00.000Z',
        });
      }
      if (url === '/api/studio/rollback/rev-1' && init?.method === 'POST') {
        return jsonResponse({ ok: true, config: createSeedSiteConfig() });
      }
      return jsonResponse({ error: `Unexpected ${url}` }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const renderOgFn = vi.fn(async (_cfg: SiteConfig, surface: 'overworld' | 'work') =>
      surface === 'overworld'
        ? 'data:image/png;base64,T1ZFUldPUkxE'
        : 'data:image/png;base64,V09SSw==',
    );
    const onRefreshStudioState = vi.fn().mockResolvedValue(undefined);

    renderPublishHarness({ renderOgFn, onRefreshStudioState });

    fireEvent.change(screen.getByLabelText(/release summary/i), {
      target: { value: 'Winter polish release' },
    });
    fireEvent.click(screen.getByRole('button', { name: /publish live/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/studio/publish',
        expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
      );
    });

    expect(renderOgFn).toHaveBeenCalledWith(expect.any(Object), 'overworld');
    expect(renderOgFn).toHaveBeenCalledWith(expect.any(Object), 'work');

    const publishBody = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(publishBody).toEqual({
      summary: 'Winter polish release',
      ogOverworldPngBase64: 'data:image/png;base64,T1ZFUldPUkxE',
      ogWorkPngBase64: 'data:image/png;base64,V09SSw==',
    });
    expect(onRefreshStudioState).toHaveBeenCalledTimes(1);

    // 1-click Rollback
    fireEvent.click(screen.getByRole('button', { name: /rollback.*initial launch/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/studio/rollback/rev-1',
        expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
      );
    });
    expect(onRefreshStudioState).toHaveBeenCalledTimes(2);
  });

  it('rejects malformed JSON imports with a focusable role="alert" error summary without mutating draft', async () => {
    const initialDraft = createSeedSiteConfig();
    initialDraft.profile.displayName = 'Keep Me Safe';
    const { getDraft } = renderPublishHarness({ draftConfig: initialDraft });

    fireEvent.change(screen.getByLabelText(/paste backup json/i), {
      target: { value: JSON.stringify({ schemaVersion: 1, profile: { displayName: '' } }) },
    });
    fireEvent.click(screen.getByRole('button', { name: /validate & import json/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('tabindex', '-1');
    expect(alert).toHaveTextContent(/profile/i);
    expect(document.activeElement).toBe(alert);
    expect(getDraft().profile.displayName).toBe('Keep Me Safe');
  });

  it('wires all 6 real tab panels inside StudioApp without temporary placeholders', async () => {
    const seed = createSeedSiteConfig();
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/studio/state') {
        return jsonResponse({
          draft: seed,
          published: seed,
          draftEtag: 'etag-1',
          publishedEtag: 'etag-1',
          draftUpdatedAt: '2026-12-26T12:00:00.000Z',
          publishedUpdatedAt: '2026-12-26T12:00:00.000Z',
          hasUnpublishedChanges: false,
          revisions: SAMPLE_REVISIONS,
          shortlinks: SAMPLE_SHORTLINKS,
          syncedAvatars: SAMPLE_SYNCED_AVATARS,
          vaultDocs: [],
        });
      }
      if (url.startsWith('/api/studio/analytics')) {
        return jsonResponse(makeAnalytics(30));
      }
      return jsonResponse({ error: `Unexpected ${url}` }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /chalk studio/i })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /shortlinks & analytics/i }));
    expect(await screen.findByLabelText(/^slug$/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /sync & widgets/i }));
    expect(await screen.findByRole('button', { name: /sync all now/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /publish/i }));
    expect(await screen.findByRole('button', { name: /publish live/i })).toBeInTheDocument();
  });

  it('awaits onFlushDraft before publishing and aborts without calling publish if flush fails', async () => {
    const callOrder: string[] = [];
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/studio/publish') {
        callOrder.push('publish');
        return jsonResponse({
          ok: true,
          revisionId: 'rev-4',
          etag: 'etag-4',
          publishedAt: '2026-12-26T15:20:00.000Z',
        });
      }
      return jsonResponse({ error: `Unexpected ${url}` }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const renderOgFn = vi.fn(async () => {
      callOrder.push('og');
      return 'data:image/png;base64,iVBORw0KGgo=';
    });
    const onFlushOk = vi.fn(async () => {
      callOrder.push('flush');
      return true;
    });

    const first = renderPublishHarness({
      hasUnpublishedChanges: false,
      hasPendingLocalSave: true,
      onFlushDraft: onFlushOk,
      renderOgFn,
    });
    expect(screen.getByRole('button', { name: /discard draft/i })).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /publish live/i }));

    await waitFor(() => expect(callOrder).toEqual(['flush', 'og', 'og', 'publish']));
    first.unmount();

    fetchMock.mockClear();
    renderOgFn.mockClear();
    const onFlushFail = vi.fn(async () => false);
    renderPublishHarness({
      hasUnpublishedChanges: true,
      onFlushDraft: onFlushFail,
      renderOgFn,
    });

    fireEvent.click(screen.getByRole('button', { name: /publish live/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to save latest draft/i);
    expect(onFlushFail).toHaveBeenCalledTimes(1);
    expect(renderOgFn).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('flushes a pending debounced draft edit inside StudioApp before POST /api/studio/publish', async () => {
    vi.useFakeTimers();
    try {
      const seed = createSeedSiteConfig();
      const callOrder: string[] = [];
      let savedDisplayName = seed.profile.displayName;

      const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === '/api/studio/state') {
          return jsonResponse({
            draft: { ...seed, profile: { ...seed.profile, displayName: savedDisplayName } },
            published: seed,
            draftEtag: savedDisplayName === seed.profile.displayName ? 'etag-1' : 'etag-2',
            publishedEtag: 'etag-1',
            draftUpdatedAt: '2026-12-26T12:00:00.000Z',
            publishedUpdatedAt: '2026-12-26T12:00:00.000Z',
            hasUnpublishedChanges: savedDisplayName !== seed.profile.displayName,
            revisions: SAMPLE_REVISIONS,
            shortlinks: SAMPLE_SHORTLINKS,
            syncedAvatars: SAMPLE_SYNCED_AVATARS,
            vaultDocs: [],
          });
        }
        if (url === '/api/studio/draft' && init?.method === 'PUT') {
          const body = JSON.parse(String(init.body)) as SiteConfig;
          savedDisplayName = body.profile.displayName;
          callOrder.push(`draft:${savedDisplayName}`);
          return jsonResponse({ ok: true, etag: 'etag-2', updatedAt: '2026-12-26T12:05:00.000Z' });
        }
        if (url === '/api/studio/publish' && init?.method === 'POST') {
          callOrder.push('publish');
          return jsonResponse({ ok: true, revisionId: 'rev-5', etag: 'etag-2', publishedAt: '2026-12-26T12:05:01.000Z' });
        }
        return jsonResponse({ error: `Unexpected ${url}` }, 500);
      });
      vi.stubGlobal('fetch', fetchMock);

      render(<StudioApp />);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: 'Flushed Name' } });
      fireEvent.click(screen.getByRole('tab', { name: /publish/i }));
      expect(screen.getByRole('button', { name: /discard draft/i })).not.toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /publish live/i }));
      for (let i = 0; i < 10; i += 1) {
        await act(async () => {
          await Promise.resolve();
        });
      }
      expect(callOrder).toEqual(['draft:Flushed Name', 'publish']);
      expect(fetchMock.mock.calls.filter(([u]) => u === '/api/studio/draft')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
