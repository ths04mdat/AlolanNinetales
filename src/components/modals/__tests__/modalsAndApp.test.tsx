import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import { buildShareTargets, detectSmartEmbed } from '../../../../shared/contentUtils';
import type { PublicBootstrapPayload, VaultMetaResponse } from '../../../lib/apiClient';
import { ShareModal } from '../ShareModal';
import { MediaEmbedModal } from '../MediaEmbedModal';
import { VaultViewerModal, validateVaultPageUrl } from '../VaultViewerModal';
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
  const originalUserAgent = navigator.userAgent;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'userAgent', {
      value: originalUserAgent,
      configurable: true,
    });
  });

  it('copies the URL, lazily mounts QrCodeSvg on QR tab, renders 8 share links plus desktop Messenger', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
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
    expect(within(dialog).getAllByRole('link')).toHaveLength(9);
    for (const target of expectedTargets) {
      const anchor = within(dialog).getByRole('link', { name: target.label });
      expect(anchor).toHaveAttribute('href', target.href);
      expect(anchor).toHaveAttribute('target', '_blank');
      expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
    }

    const messenger = within(dialog).getByRole('link', { name: /messenger/i });
    expect(messenger).toHaveAttribute('href', 'https://www.messenger.com/');
    expect(messenger).toHaveAttribute('target', '_blank');
    expect(messenger).toHaveAttribute('rel', 'noopener noreferrer');

    await user.click(within(dialog).getByRole('tab', { name: /qr/i }));
    expect(onQrOpened).toHaveBeenCalledTimes(1);
    expect(dialog.querySelector('[data-qr-frame="item-frame"]')).not.toBeNull();
    expect(within(dialog).getByTestId('mock-qr-svg')).toBeInTheDocument();
  });

  it('uses fb-messenger:// deep link on mobile user agents', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile',
      configurable: true,
    });
    const url = 'https://ths04.id.vn/work';
    render(<ShareModal isOpen onClose={vi.fn()} url={url} title="Work" mode="profile" />);
    const messenger = screen.getByRole('link', { name: 'Messenger' });
    expect(messenger).toHaveAttribute(
      'href',
      `fb-messenger://share/?link=${encodeURIComponent(url)}`,
    );
  });

  it('supports per-link mode and blocks unsafe javascript URLs', () => {
    render(
      <ShareModal isOpen onClose={vi.fn()} url="javascript:alert(1)" title="Unsafe Link" mode="link" />,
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

  it('blocks javascript: URLs and supports safe image, audio, video, and plain text previews', () => {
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
      <MediaEmbedModal isOpen onClose={vi.fn()} title="Cover Art" url="/assets/media/biere-front.jpg" mediaKind="image" />,
    );
    expect(screen.getByRole('img', { name: 'Cover Art' })).toHaveAttribute('src', '/assets/media/biere-front.jpg');

    rerender(
      <MediaEmbedModal isOpen onClose={vi.fn()} title="Track Preview" url="https://example.org/sample.mp3" mediaKind="audio" />,
    );
    expect(document.querySelector('audio')).toHaveAttribute('src', 'https://example.org/sample.mp3');

    rerender(
      <MediaEmbedModal isOpen onClose={vi.fn()} title="Clip Preview" url="/media/clip.mp4" mediaKind="video" />,
    );
    expect(document.querySelector('video')).toHaveAttribute('src', '/media/clip.mp4');

    rerender(
      <MediaEmbedModal
        isOpen
        onClose={vi.fn()}
        title="Release Note"
        url=""
        mediaKind="text"
        textContent={'Line 1\n<script>alert(1)</script>'}
      />,
    );
    expect(document.querySelector('iframe')).toBeNull();
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
  });
});

describe('VaultViewerModal & validateVaultPageUrl', () => {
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

  it('rejects raw and percent-encoded traversal, backslashes, and control chars in vault URLs', () => {
    expect(validateVaultPageUrl('/api/vault/doc-1/page/1?sig=abc&exp=123')).toBe(
      '/api/vault/doc-1/page/1?sig=abc&exp=123',
    );
    expect(validateVaultPageUrl('/api/vault/doc-1/page/%2e%2e/secret')).toBeNull();
    expect(validateVaultPageUrl('/api/vault/doc-1/page/%252e%252e/secret')).toBeNull();
    expect(validateVaultPageUrl('/api/vault/doc-1/page/1%5csecret')).toBeNull();
    expect(validateVaultPageUrl('/api/vault/doc-1/page/1%00')).toBeNull();
    expect(validateVaultPageUrl('/api/vault/doc-1/page/%E0%A4%A')).toBeNull();
  });

  it('paints signed pages onto canvas, keeps nav and Retry visible on page-2 error, and blocks download/print UI', async () => {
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
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      clearRect: vi.fn(),
      drawImage,
    } as unknown as CanvasRenderingContext2D);

    let urlCounter = 0;
    URL.createObjectURL = vi.fn(() => `blob:vault-page-${++urlCounter}`);
    const revokeObjectURL = vi.fn();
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

    let failPage2Once = true;
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const target = String(input);
      if (target.includes('/meta')) {
        return Promise.resolve(
          new Response(JSON.stringify(meta), { status: 200, headers: { 'Content-Type': 'application/json' } }),
        );
      }
      if (target.includes('/page/2') && failPage2Once) {
        failPage2Once = false;
        return Promise.resolve(new Response('Temporary error', { status: 500 }));
      }
      return Promise.resolve(
        new Response('RIFF0000WEBP', {
          status: 200,
          headers: { 'Content-Type': 'image/webp' },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <VaultViewerModal isOpen onClose={vi.fn()} docId="achievement-w16" title="Achievement Certificate (W16)" surface="work" />,
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(drawImage).toHaveBeenCalledTimes(1));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:vault-page-1');

    const canvas = dialog.querySelector('canvas')!;
    expect(canvas).toHaveAttribute('draggable', 'false');
    const contextMenuEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    canvas.dispatchEvent(contextMenuEvent);
    expect(contextMenuEvent.defaultPrevented).toBe(true);
    expect(dialog.querySelectorAll('img')).toHaveLength(0);
    expect(within(dialog).queryByRole('link', { name: /download|print/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /download|print/i })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /next page/i }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /previous page/i })).toBeEnabled();
    expect(within(dialog).getByText(/page 2 of 2/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(drawImage).toHaveBeenCalledTimes(2));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:vault-page-2');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error alert with Retry if metadata fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Not found', { status: 404 })));
    render(<VaultViewerModal isOpen onClose={vi.fn()} docId="missing-doc" title="Missing Doc" surface="overworld" />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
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

  it('reads JSON bootstrap, switches / <-> /work, shows only Suit Up on transition, and avoids double-counting vCard clicks', async () => {
    const user = userEvent.setup();
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:vcard-test');
    URL.revokeObjectURL = vi.fn();
    try {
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
      Object.defineProperty(navigator, 'sendBeacon', { value: sendBeacon, configurable: true });

      render(<App />);

      expect(await screen.findByRole('heading', { name: 'Hydrated Script Builder', level: 1 })).toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(document.documentElement.getAttribute('data-surface')).toBe('overworld');
      expect(document.title).toBe('Script Overworld Title');

      const initialHits = sendBeacon.mock.calls.length;
      fireEvent.click(screen.getByRole('link', { name: /open instagram/i }));
      expect(sendBeacon.mock.calls.length).toBe(initialHits + 1);

      await user.click(screen.getByRole('button', { name: /sovereign of the pale horizon/i }));
      expect(document.documentElement.getAttribute('data-surface')).toBe('work');
      expect(window.location.pathname).toBe('/work');
      expect(document.title).toBe('Script Work Title');
      expect(await screen.findByText(/suit up/i)).toBeInTheDocument();

      // Non-portal advancement must NOT appear on /work even after transitioning from /.
      fireEvent.keyDown(window, { key: '1' });
      expect(screen.queryByText(/quick draw/i)).not.toBeInTheDocument();

      // vCard click fires sendBeacon strictly ONCE.
      const beforeVcardHits = sendBeacon.mock.calls.length;
      const saveContactBtn = await screen.findByRole('button', { name: /save contact/i });
      fireEvent.click(saveContactBtn);
      expect(sendBeacon.mock.calls.length).toBe(beforeVcardHits + 1);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });

  it('falls back to window.__HOWDIDWEGETHERE_BOOTSTRAP__ and lazy seedConfig when fetch fails', async () => {
    const payload = makeBootstrap();
    payload.config.profile.displayName = 'Legacy Window Builder';
    (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__ = payload;
    const { unmount } = render(<App />);
    expect(screen.getByRole('heading', { name: 'Legacy Window Builder', level: 1 })).toBeInTheDocument();
    unmount();

    delete (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Minh Đạt', level: 1 })).toBeInTheDocument();
  });

  it('strictly suppresses ALL Advancement toasts when landing directly on /work', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/work');
    (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__ = makeBootstrap({ surface: 'work' });

    render(<App />);
    expect(document.documentElement.getAttribute('data-surface')).toBe('work');

    fireEvent.keyDown(window, { key: '1' });
    await user.click(screen.getByRole('button', { name: /open qr card/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /grand artificer of the runes/i }));
    await user.click(screen.getByRole('button', { name: /sovereign of the pale horizon/i }));

    expect(screen.queryByText(/quick draw/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/map unlocked/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/suit up/i)).not.toBeInTheDocument();
  });

  it('disables analytics beacons when rendered in Studio preview mode', () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', { value: sendBeacon, configurable: true });
    render(
      <PublicBioLinkApp
        previewConfig={createSeedSiteConfig()}
        previewSurface="overworld"
        previewLocale="en"
        isPreview
      />,
    );
    fireEvent.click(screen.getByRole('link', { name: /open instagram/i }));
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it('unlocks secret "How Did We Get Here?" advancement after completing all 4 core advancements on /', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const payload = makeBootstrap();
      (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
        .__HOWDIDWEGETHERE_BOOTSTRAP__ = payload;

      // Pre-seed 3 of 4 core advancements, then trigger the 4th ('hotbar') on /.
      window.sessionStorage.setItem(
        'hwgh_advancements_seen',
        JSON.stringify(['music', 'portal', 'qr']),
      );

      render(<App />);
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

      fireEvent.keyDown(window, { key: '1' });
      expect(await screen.findByText(/quick draw/i)).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(1900);
      expect(await screen.findByText(/how did we get here\?/i)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('auto-starts ambient music on / and displays the Minecraft Totem chat line until muted', async () => {
    const startSpy = vi.fn().mockResolvedValue('playing');
    const toggleSpy = vi.fn().mockResolvedValue({ playing: false, enableSfx: false });
    const engineMock = {
      syncFromThemeAndPrefs: vi.fn().mockReturnValue({
        playing: false,
        preset: 'pale-garden-dusk',
        volumes: { music: 0.5, nature: 0.35, sfx: 0.55 },
        duckLevel: 1,
      }),
      setDuckState: vi.fn(),
      tryAutoStartSoundscape: startSpy,
      stopSoundscape: vi.fn(),
      saveStoredAudioPrefs: vi.fn(),
      runToggleMusic: toggleSpy,
      playProceduralSfx: vi.fn(),
    };
    const chalkAudioMod = await import('../../../lib/chalkAudio');
    vi.spyOn(chalkAudioMod, 'loadAudioEngine').mockResolvedValue(
      engineMock as unknown as Awaited<ReturnType<typeof chalkAudioMod.loadAudioEngine>>,
    );

    const payload = makeBootstrap();
    (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__ = payload;

    render(<App />);

    await waitFor(() => {
      const chatBar = document.querySelector('[data-minecraft-chat="playing"]');
      expect(chatBar).not.toBeNull();
      expect(chatBar?.textContent).toMatch(/totem of undying/i);
    });
    expect(startSpy).toHaveBeenCalledTimes(1);

    // Clicking the Totem of Undying slot pauses music and clears the chat line
    const totemBtn = document.querySelector<HTMLButtonElement>('[data-slot-key="F"]')!;
    expect(totemBtn).not.toBeNull();
    fireEvent.click(totemBtn);

    await waitFor(() => {
      expect(toggleSpy).toHaveBeenCalledWith(expect.objectContaining({ currentlyPlaying: true }));
    });
    await waitFor(() => {
      expect(document.querySelector('[data-minecraft-chat]')).toBeNull();
    });
  });
});
