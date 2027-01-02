import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import type { SiteConfig } from '../../../../shared/schema';
import StudioApp from '../StudioApp';

function makeStudioState(overrides: {
  draft?: SiteConfig;
  published?: SiteConfig;
  draftEtag?: string;
  publishedEtag?: string;
  hasUnpublishedChanges?: boolean;
} = {}) {
  const baseDraft = overrides.draft ?? createSeedSiteConfig();
  const basePublished = overrides.published ?? createSeedSiteConfig();
  const draft = {
    ...baseDraft,
    profile: {
      ...baseDraft.profile,
      displayName: overrides.draft ? baseDraft.profile.displayName : 'Draft Builder',
      bio: overrides.draft ? baseDraft.profile.bio : 'Draft English bio',
      bioTranslations: overrides.draft
        ? baseDraft.profile.bioTranslations
        : {
            vi: 'Tiểu sử bản nháp tiếng Việt',
            de: 'Deutscher Entwurf Bio',
          },
    },
    workOverrides: {
      ...baseDraft.workOverrides,
      displayName: overrides.draft ? baseDraft.workOverrides.displayName : 'Draft Engineer',
    },
  };
  const published = {
    ...basePublished,
    profile: {
      ...basePublished.profile,
      displayName: overrides.published ? basePublished.profile.displayName : 'Published Builder',
      bio: overrides.published ? basePublished.profile.bio : 'Published English bio',
      bioTranslations: overrides.published
        ? basePublished.profile.bioTranslations
        : {
            vi: 'Tiểu sử đã xuất bản',
            de: 'Veröffentlichte Bio',
          },
    },
    workOverrides: {
      ...basePublished.workOverrides,
      displayName: overrides.published ? basePublished.workOverrides.displayName : 'Published Engineer',
    },
  };

  return {
    draft,
    published,
    draftEtag: overrides.draftEtag ?? 'etag-draft-1',
    publishedEtag: overrides.publishedEtag ?? 'etag-pub-1',
    draftUpdatedAt: '2026-12-26T12:00:00.000Z',
    publishedUpdatedAt: '2026-12-26T11:00:00.000Z',
    hasUnpublishedChanges: overrides.hasUnpublishedChanges ?? true,
    revisions: [
      {
        id: 'rev-1',
        summary: 'Initial launch',
        publishedAt: '2026-12-26T11:00:00.000Z',
      },
    ],
    shortlinks: [],
    syncedAvatars: [],
    vaultDocs: [],
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('StudioApp live split-screen shell', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('loads /api/studio/state and renders the 6-tab workspace alongside the draft preview', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /chalk studio/i })).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/studio/state',
      expect.objectContaining({ credentials: 'same-origin' }),
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    const previewPane = screen.getByTestId('studio-preview-pane');
    expect(within(previewPane).getByText('Draft Builder')).toBeInTheDocument();
    expect(within(previewPane).getByText('Draft English bio')).toBeInTheDocument();
  });

  it('toggles preview viewport, surface (/ vs /work), config source (Draft vs Published), and locale (EN/VI/DE)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByTestId('studio-preview-pane')).toBeInTheDocument();
    });

    const previewPane = screen.getByTestId('studio-preview-pane');
    const viewportFrame = screen.getByTestId('studio-preview-frame');

    // Viewport toggle: desktop <-> mobile
    const mobileBtn = within(previewPane).getByRole('button', { name: /mobile/i });
    const desktopBtn = within(previewPane).getByRole('button', { name: /desktop/i });
    expect(desktopBtn).toHaveAttribute('aria-pressed', 'true');
    expect(viewportFrame).toHaveAttribute('data-preview-viewport', 'desktop');

    fireEvent.click(mobileBtn);
    expect(mobileBtn).toHaveAttribute('aria-pressed', 'true');
    expect(desktopBtn).toHaveAttribute('aria-pressed', 'false');
    expect(viewportFrame).toHaveAttribute('data-preview-viewport', 'mobile');
    expect(viewportFrame.className).toContain('max-w-[390px]');

    // Locale toggle: EN -> VI -> DE
    const localeSelect = within(previewPane).getByLabelText(/preview locale/i);
    fireEvent.change(localeSelect, { target: { value: 'vi' } });
    await waitFor(() => {
      expect(within(previewPane).getByText('Tiểu sử bản nháp tiếng Việt')).toBeInTheDocument();
    });

    fireEvent.change(localeSelect, { target: { value: 'de' } });
    await waitFor(() => {
      expect(within(previewPane).getByText('Deutscher Entwurf Bio')).toBeInTheDocument();
    });

    // Surface toggle: Overworld / -> Recruiter /work
    const surfaceGroup = within(previewPane).getByRole('group', { name: /preview surface/i });
    const workBtn = within(surfaceGroup).getByRole('button', { name: /\/work|recruiter/i });
    fireEvent.click(workBtn);
    expect(workBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(previewPane).getByText('Draft Engineer')).toBeInTheDocument();

    // Source toggle: Draft -> Published
    const sourceGroup = within(previewPane).getByRole('group', { name: /preview config source/i });
    const publishedBtn = within(sourceGroup).getByRole('button', { name: /published/i });
    fireEvent.click(publishedBtn);
    expect(publishedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(previewPane).getByText('Published Engineer')).toBeInTheDocument();

    const overworldBtn = within(surfaceGroup).getByRole('button', { name: /overworld/i });
    fireEvent.click(overworldBtn);
    expect(within(previewPane).getByText('Published Builder')).toBeInTheDocument();
    expect(within(previewPane).getByText('Veröffentlichte Bio')).toBeInTheDocument();
  });

  it('debounces PUT /api/studio/draft by 600ms and updates save status and unpublished state', async () => {
    vi.useFakeTimers();

    const initialState = makeStudioState({
      draftEtag: 'etag-same',
      publishedEtag: 'etag-same',
      hasUnpublishedChanges: false,
    });

    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/studio/state') {
        return jsonResponse(initialState);
      }
      if (url === '/api/studio/draft' && init?.method === 'PUT') {
        return jsonResponse({
          ok: true,
          etag: 'etag-updated-2',
          updatedAt: '2026-12-26T12:05:00.000Z',
        });
      }
      return jsonResponse({ error: 'Unexpected call' }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const nameInput = screen.getByLabelText(/display name/i);
    fireEvent.change(nameInput, { target: { value: 'Edit One' } });
    fireEvent.change(nameInput, { target: { value: 'Edit Two' } });
    fireEvent.change(nameInput, { target: { value: 'Final Name' } });

    expect(screen.getByText(/saving…/i)).toBeInTheDocument();
    expect(within(screen.getByTestId('studio-preview-pane')).getByText('Final Name')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(599);
    });
    const draftCallsBefore = fetchMock.mock.calls.filter(([u]) => u === '/api/studio/draft');
    expect(draftCallsBefore).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      await Promise.resolve();
    });

    const draftCallsAfter = fetchMock.mock.calls.filter(([u]) => u === '/api/studio/draft');
    expect(draftCallsAfter).toHaveLength(1);
    const [, putInit] = draftCallsAfter[0] as [string, RequestInit];
    expect(putInit.method).toBe('PUT');
    const savedBody = JSON.parse(String(putInit.body)) as SiteConfig;
    expect(savedBody.profile.displayName).toBe('Final Name');

    expect(screen.getByText(/draft saved/i)).toBeInTheDocument();
    expect(screen.getByText(/unpublished changes/i)).toBeInTheDocument();
  });

  it('renders Cloudflare Access sign-in prompt on 401 and 403 without unhandled rejections', async () => {
    for (const status of [401, 403] as const) {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ error: 'Access denied' }, status));
      vi.stubGlobal('fetch', fetchMock);

      const { unmount } = render(<StudioApp />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: /cloudflare access|sign in/i })).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
      const homeLink = screen.getByRole('link', { name: /back to overworld/i });
      expect(homeLink).toHaveAttribute('href', '/');

      unmount();
    }
  });

  it('renders Cloudflare Access sign-in prompt when a 200 text/html login page is returned', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('<!doctype html><html><body>Cloudflare Access Sign In</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /cloudflare access|sign in/i })).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/studio/state',
      expect.objectContaining({ credentials: 'same-origin', redirect: 'manual' }),
    );
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to overworld/i })).toHaveAttribute('href', '/');
  });

  it('renders an error panel with Retry on non-auth fetch errors and recovers on retry', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'Database unavailable' }, 500))
      .mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByText(/database unavailable/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /chalk studio/i })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('switches mobile Editor / Preview toggle cleanly and supports keyboard tab navigation', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByTestId('studio-mobile-toggle')).toBeInTheDocument();
    });

    const toggleGroup = screen.getByTestId('studio-mobile-toggle');
    const previewToggle = within(toggleGroup).getByRole('button', { name: /preview/i });
    const editorToggle = within(toggleGroup).getByRole('button', { name: /editor/i });

    expect(editorToggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(previewToggle);
    expect(previewToggle).toHaveAttribute('aria-pressed', 'true');
    expect(editorToggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(editorToggle);
    const tabs = screen.getAllByRole('tab');
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  it('keeps a single main landmark, omits skip link inside preview, and preserves locale focus indicator', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByTestId('studio-preview-pane')).toBeInTheDocument();
    });

    const previewPane = screen.getByTestId('studio-preview-pane');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(within(previewPane).queryByRole('main')).not.toBeInTheDocument();
    expect(previewPane.querySelector('a[href="#main-content"]')).toBeNull();
    expect(previewPane.querySelector('#preview-main-content')).not.toBeNull();

    const localeSelect = within(previewPane).getByLabelText(/preview locale/i);
    const wrapperLabel = localeSelect.closest('label');
    expect(wrapperLabel).not.toBeNull();
    expect(wrapperLabel!.className).toContain('focus-within:border-[var(--mc-torch)]');
    expect(wrapperLabel!.className).toContain('focus-within:outline-2');
    expect(wrapperLabel!.className).toContain('focus-within:outline-[var(--mc-torch)]');
  });

  it('portals ItemEditorPanel dialog outside studio-panel-links so .mc-voxel-panel cannot trap fixed positioning', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(makeStudioState()));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /chalk studio/i })).toBeInTheDocument();
    });

    const linksPanel = document.getElementById('studio-panel-links')!;
    expect(linksPanel).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /edit instagram/i }));
    const dialog = screen.getByRole('dialog', { name: /edit: instagram/i });

    expect(linksPanel.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(dialog.parentElement).toHaveAttribute('data-surface', 'studio');
  });

  it('hydrates synced avatars into Live Preview immediately on load and after 1-click import', async () => {
    const initialState = {
      ...makeStudioState(),
      syncedAvatars: [
        {
          accountKey: 'instagram:ths04.mdat__',
          platform: 'instagram',
          handle: 'ths04.mdat__',
          r2Key: 'avatars/instagram-ths04-99887766.webp',
          contentType: 'image/webp',
          sourceHash: '99887766',
          sourceProvider: 'unavatar',
          lastCheckedAt: '2027-01-02T03:00:00.000Z',
          lastChangedAt: '2027-01-02T03:00:00.000Z',
          status: 'ok' as const,
        },
      ],
    };

    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(initialState));
    vi.stubGlobal('fetch', fetchMock);

    render(<StudioApp />);

    await waitFor(() => {
      expect(screen.getByTestId('studio-preview-pane')).toBeInTheDocument();
    });

    const previewPane = screen.getByTestId('studio-preview-pane');
    expect(
      previewPane.querySelector('img[src="/media/avatars/instagram-ths04-99887766.webp"]'),
    ).not.toBeNull();
  });
});
