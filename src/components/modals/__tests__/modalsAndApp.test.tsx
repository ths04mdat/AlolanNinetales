import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import { buildShareTargets, detectSmartEmbed } from '../../../../shared/contentUtils';
import type { PublicBootstrapPayload, VaultMetaResponse } from '../../../lib/apiClient';
import { ShareModal } from '../ShareModal';
import { MediaEmbedModal } from '../MediaEmbedModal';
import { VaultViewerModal } from '../VaultViewerModal';
import App, { PublicBioLinkApp } from '../../../App';

vi.mock('../../../components/common/QrCodeSvg', () => ({
  QrCodeSvg: ({ value, ariaLabel }: { value: string; ariaLabel?: string }) => (
    <div data-testid="mock-qr-svg" aria-label={ariaLabel ?? `QR code for ${value}`}>
      {value}
    </div>
  ),
}));

function makeBootstrap(overrides?: Partial<PublicBootstrapPayload>): PublicBootstrapPayload {
  const config = createSeedSiteConfig();
  return {
    config,
    etag: 'test-etag-1',
    updatedAt: '2026-12-26T00:00:00.000Z',
    surface: 'overworld',
    liveWidgets: { spotify: null, github: null },
    ...overrides,
  };
}

describe('ShareModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('copies the URL, lazily mounts QrCodeSvg only when QR tab opens, and renders 8 safe share links', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const onQrOpened = vi.fn();
    const url = 'https://ths04.id.vn';
    const title = 'Minh Đạt';

    render(
      <ShareModal
        isOpen
        onClose={vi.fn()}
        url={url}
        title={title}
        subtitle="Personal bio-link hub"
        mode="profile"
        onQrOpened={onQrOpened}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(url)).toBeInTheDocument();
    expect(within(dialog).queryByTestId('mock-qr-svg')).not.toBeInTheDocument();

    const copyBtn = within(dialog).getByRole('button', { name: /copy url/i });
    expect(copyBtn.className).toContain('min-h-11');
    await user.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith(url);
    expect(await within(dialog).findByText(/link copied/i)).toBeInTheDocument();

    const expectedTargets = buildShareTargets(url, title);
    expect(expectedTargets).toHaveLength(8);
    const links = within(dialog).getAllByRole('link');
    expect(links).toHaveLength(8);
    for (const target of expectedTargets) {
      const anchor = within(dialog).getByRole('link', { name: target.label });
      expect(anchor).toHaveAttribute('href', target.href);
      expect(anchor).toHaveAttribute('target', '_blank');
      expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
    }

    const qrTab = within(dialog).getByRole('tab', { name: /qr/i });
    await user.click(qrTab);
    expect(onQrOpened).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByTestId('mock-qr-svg')).toBeInTheDocument();
  });

  it('supports per-link mode and blocks unsafe javascript URLs', () => {
    render(
      <ShareModal
        isOpen
        onClose={vi.fn()}
        url="javascript:alert(1)"
        title="Unsafe Link"
        mode="link"
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /share unsafe link/i })).toBeInTheDocument();
    expect(within(dialog).queryAllByRole('link')).toHaveLength(0);
    expect(within(dialog).queryByText('javascript:alert(1)')).not.toBeInTheDocument();
  });
});

describe('MediaEmbedModal', () => {
  it('renders Spotify, YouTube, and generic iframes with strict sandbox and allow attributes', () => {
    const spotifyUrl = 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR';
    const spotifyEmbed = detectSmartEmbed(spotifyUrl)!;
    const { rerender } = render(
      <MediaEmbedModal isOpen onClose={vi.fn()} title="Spotify Mix" url={spotifyUrl} />,
    );

    let iframe = screen.getByTitle('Spotify Mix');
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe).toHaveAttribute('src', spotifyEmbed.embedUrl);
    expect(iframe).toHaveAttribute('sandbox', spotifyEmbed.sandbox);
    expect(iframe).toHaveAttribute('allow', spotifyEmbed.allow);
    expect(iframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(iframe).toHaveAttribute('loading', 'lazy');

    const ytUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const ytEmbed = detectSmartEmbed(ytUrl)!;
    rerender(<MediaEmbedModal isOpen onClose={vi.fn()} title="YouTube Video" url={ytUrl} />);
    iframe = screen.getByTitle('YouTube Video');
    expect(iframe).toHaveAttribute('src', ytEmbed.embedUrl);
    expect(iframe).toHaveAttribute('sandbox', ytEmbed.sandbox);
    expect(iframe).toHaveAttribute('allow', ytEmbed.allow);

    const genericUrl = 'https://example.org/demo';
    const genericEmbed = detectSmartEmbed(genericUrl)!;
    rerender(<MediaEmbedModal isOpen onClose={vi.fn()} title="Generic Demo" url={genericUrl} />);
    iframe = screen.getByTitle('Generic Demo');
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-popups');
    expect(iframe.getAttribute('sandbox')).not.toContain('allow-same-origin');
    expect(iframe).toHaveAttribute('allow', genericEmbed.allow);
  });

  it('blocks javascript: and data:text/html URLs safely with zero iframes or unsafe links', () => {
    const { rerender } = render(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Blocked JS"
        url="javascript:alert(1)"
        fallbackUrl="javascript:alert(2)"
      />,
    );

    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toHaveLength(0);

    rerender(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Blocked Audio"
        url="javascript:alert(3)"
        mediaKind="audio"
      />,
    );
    expect(document.querySelector('audio')).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('supports sanitized image, audio, and video modes', () => {
    const { rerender } = render(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Cover Art"
        url="/assets/media/biere-front.jpg"
        mediaKind="image"
      />,
    );
    expect(screen.getByRole('img', { name: 'Cover Art' })).toHaveAttribute(
      'src',
      '/assets/media/biere-front.jpg',
    );

    rerender(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Track Preview"
        url="https://example.org/sample.mp3"
        mediaKind="audio"
      />,
    );
    const audio = document.querySelector('audio');
    expect(audio).not.toBeNull();
    expect(audio).toHaveAttribute('controls');
    expect(audio).toHaveAttribute('src', 'https://example.org/sample.mp3');

    rerender(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Clip Preview"
        url="/media/clip.mp4"
        mediaKind="video"
      />,
    );
    const video = document.querySelector('video');
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('src', '/media/clip.mp4');
  });
});

describe('VaultViewerModal', () => {
  const originalImage = globalThis.Image;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.Image = originalImage;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('paints signed pages onto canvas, revokes object URLs, blocks contextmenu, steps pages, and omits download/print UI', async () => {
    const user = userEvent.setup();
    const meta: VaultMetaResponse = {
      id: 'achievement-w16',
      title: 'Achievement Certificate (W16)',
      pageCount: 2,
      watermarkText: 'Viewed on ths04.id.vn · Minh Đạt',
      createdAt: '2026-12-26T00:00:00.000Z',
      pages: [
        { page: 1, url: '/api/vault/achievement-w16/page/1?sig=aaa&exp=9999999999', exp: 9999999999 },
        { page: 2, url: '/api/vault/achievement-w16/page/2?sig=bbb&exp=9999999999', exp: 9999999999 },
      ],
    };

    const drawImage = vi.fn();
    const clearRect = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      clearRect,
      drawImage,
    } as unknown as CanvasRenderingContext2D);

    let urlCounter = 0;
    const createObjectURL = vi.fn(() => `blob:vault-page-${++urlCounter}`);
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    class MockImage {
      naturalWidth = 800;
      naturalHeight = 600;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const target = String(input);
      if (target.includes('/meta')) {
        return Promise.resolve(
          new Response(JSON.stringify(meta), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(
        new Response(new Blob(['RIFF0000WEBP'], { type: 'image/webp' }), {
          status: 200,
          headers: { 'Content-Type': 'image/webp' },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <VaultViewerModal
        isOpen
        onClose={vi.fn()}
        docId="achievement-w16"
        title="Achievement Certificate (W16)"
        surface="work"
      />,
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(drawImage).toHaveBeenCalledTimes(1);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/vault/achievement-w16/meta?surface=work',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:vault-page-1');

    const canvas = dialog.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute('draggable', 'false');
    const contextMenuEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    canvas!.dispatchEvent(contextMenuEvent);
    expect(contextMenuEvent.defaultPrevented).toBe(true);

    // Strictly zero raw <img> elements and zero Download/Print controls.
    expect(dialog.querySelectorAll('img')).toHaveLength(0);
    expect(within(dialog).queryByRole('link', { name: /download|print/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /download|print/i })).not.toBeInTheDocument();
    expect(within(dialog).getByText(/page 1 of 2/i)).toBeInTheDocument();

    const prevBtn = within(dialog).getByRole('button', { name: /previous page/i });
    const nextBtn = within(dialog).getByRole('button', { name: /next page/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();

    await user.click(nextBtn);
    await waitFor(() => {
      expect(drawImage).toHaveBeenCalledTimes(2);
    });
    expect(within(dialog).getByText(/page 2 of 2/i)).toBeInTheDocument();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:vault-page-2');
    expect(nextBtn).toBeDisabled();

    await user.click(prevBtn);
    expect(within(dialog).getByText(/page 1 of 2/i)).toBeInTheDocument();
  });

  it('shows an error notice if metadata fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Not found', { status: 404 })),
    );

    render(
      <VaultViewerModal
        isOpen
        onClose={vi.fn()}
        docId="missing-doc"
        title="Missing Doc"
        surface="overworld"
      />,
    );

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('PublicBioLinkApp & App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    document.documentElement.removeAttribute('data-surface');
    document.documentElement.removeAttribute('data-intensity');
    document.getElementById('hwgh-bootstrap')?.remove();
    delete (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__;
  });

  it('reads CSP-safe JSON bootstrap script, switches / <-> /work via PortalSwitch, updates title & data-surface, and fires sendBeacon', async () => {
    const user = userEvent.setup();
    const payload = makeBootstrap();
    payload.config.profile.displayName = 'Hydrated Script Builder';
    payload.config.seo.title = 'Script Overworld Title';
    payload.config.workOverrides.pageTitle = 'Script Work Title';

    const script = document.createElement('script');
    script.id = 'hwgh-bootstrap';
    script.type = 'application/json';
    script.textContent = JSON.stringify(payload);
    document.body.appendChild(script);

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const sendBeacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeacon,
      configurable: true,
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Hydrated Script Builder', level: 1 })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.documentElement.getAttribute('data-surface')).toBe('overworld');
    expect(document.title).toBe('Script Overworld Title');

    // Outbound link click sends analytics beacon.
    const instagramLink = screen.getByRole('link', { name: /open instagram/i });
    fireEvent.click(instagramLink);
    expect(sendBeacon).toHaveBeenCalledWith('/api/analytics/hit', expect.any(Blob));

    // Crossing from Overworld to Work updates surface, path, title, and unlocks Suit Up toast.
    const workBtn = screen.getByRole('button', { name: /crafting bench/i });
    await user.click(workBtn);
    expect(document.documentElement.getAttribute('data-surface')).toBe('work');
    expect(window.location.pathname).toBe('/work');
    expect(document.title).toBe('Script Work Title');
    expect(await screen.findByText(/suit up/i)).toBeInTheDocument();
  });

  it('falls back to window.__HOWDIDWEGETHERE_BOOTSTRAP__ when script tag is absent', () => {
    const payload = makeBootstrap();
    payload.config.profile.displayName = 'Legacy Window Builder';
    (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__ = payload;

    render(<App />);
    expect(screen.getByRole('heading', { name: 'Legacy Window Builder', level: 1 })).toBeInTheDocument();
  });

  it('strictly suppresses ALL Advancement toasts when landing directly on /work', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/work');
    const payload = makeBootstrap({ surface: 'work' });
    (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__ = payload;

    render(<App />);
    expect(document.documentElement.getAttribute('data-surface')).toBe('work');

    // Trigger hotbar hotkey and open QR card on direct /work entry.
    fireEvent.keyDown(window, { key: '1' });
    await user.click(screen.getByRole('button', { name: /show qr code/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /overworld/i }));
    await user.click(screen.getByRole('button', { name: /crafting bench/i }));

    expect(screen.queryByText(/quick draw/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/map unlocked/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/suit up/i)).not.toBeInTheDocument();
  });

  it('disables analytics beacons when rendered in Studio preview mode', () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeacon,
      configurable: true,
    });
    const config = createSeedSiteConfig();

    render(
      <PublicBioLinkApp
        previewConfig={config}
        previewSurface="overworld"
        previewLocale="en"
        isPreview
      />,
    );

    const instagramLink = screen.getByRole('link', { name: /open instagram/i });
    fireEvent.click(instagramLink);
    expect(sendBeacon).not.toHaveBeenCalled();
  });
});
