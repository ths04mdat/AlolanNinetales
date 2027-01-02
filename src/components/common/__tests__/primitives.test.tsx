import { useState } from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalShell } from '../ModalShell';
import { SafeImage } from '../SafeImage';
import { QrCodeSvg } from '../QrCodeSvg';
import { LocaleSwitcher } from '../LocaleSwitcher';
import { ChalkPlatformIcon } from '../ChalkIcons';
import { copyToClipboard } from '../../../lib/clipboard';
import { playChalkTap } from '../../../lib/chalkAudio';
import {
  fetchPublicBootstrap,
  fetchVaultMeta,
  readInitialBootstrap,
  sendAnalyticsHit,
} from '../../../lib/apiClient';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';

describe('ModalShell', () => {
  beforeEach(() => {
    document.body.style.overflow = '';
  });

  it('traps Tab/Shift+Tab, closes on Escape, restores focus, and uses >= 44x44px close button', async () => {
    const user = userEvent.setup();

    function TestHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          <ModalShell isOpen={open} onClose={() => setOpen(false)} title="Chalk Modal">
            <button type="button">First action</button>
            <button type="button">Last action</button>
          </ModalShell>
        </div>
      );
    }

    render(<TestHarness />);
    const trigger = screen.getByRole('button', { name: 'Open dialog' });
    trigger.focus();
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    const closeButton = screen.getByRole('button', { name: /close/i });
    expect(closeButton.className).toContain('min-w-11');
    expect(closeButton.className).toContain('min-h-11');

    const firstAction = screen.getByRole('button', { name: 'First action' });
    const lastAction = screen.getByRole('button', { name: 'Last action' });

    lastAction.focus();
    await user.tab();
    expect(document.activeElement).toBe(closeButton);

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(lastAction);

    firstAction.focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });

  it('handles nested modals without unlocking body scroll early and closes only topmost on Escape', async () => {
    const user = userEvent.setup();

    function NestedHarness() {
      const [outerOpen, setOuterOpen] = useState(false);
      const [innerOpen, setInnerOpen] = useState(false);
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              setOuterOpen(true);
              setInnerOpen(true);
            }}
          >
            Open nested
          </button>
          <ModalShell isOpen={outerOpen} onClose={() => setOuterOpen(false)} title="Outer Modal">
            <p>Outer content</p>
            <ModalShell isOpen={innerOpen} onClose={() => setInnerOpen(false)} title="Inner Modal">
              <button type="button">Inner action</button>
            </ModalShell>
          </ModalShell>
        </div>
      );
    }

    render(<NestedHarness />);
    const trigger = screen.getByRole('button', { name: 'Open nested' });
    trigger.focus();
    await user.click(trigger);

    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(2);
    expect(document.body.style.overflow).toBe('hidden');
    expect(dialogs[1].contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByText('Outer content')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });

  it('portals top-level overlay to document.body outside .mc-voxel-panel, preserves data-surface, and separates fixed header from scrollable body', () => {
    const { container } = render(
      <div data-surface="studio">
        <section className="mc-voxel-panel" data-testid="containing-panel">
          <ModalShell isOpen onClose={vi.fn()} title="Edit: Instagram">
            <div data-testid="modal-body-content">Long form content</div>
          </ModalShell>
        </section>
      </div>,
    );

    const panel = container.querySelector('[data-testid="containing-panel"]')!;
    const dialog = screen.getByRole('dialog', { name: 'Edit: Instagram' });
    const backdrop = dialog.parentElement!;

    expect(panel.contains(dialog)).toBe(false);
    expect(backdrop.parentElement).toBe(document.body);
    expect(backdrop).toHaveAttribute('data-surface', 'studio');

    expect(dialog.className).toContain('flex-col');
    const bodyScrollContainer = screen.getByTestId('modal-body-content').parentElement!;
    expect(bodyScrollContainer.className).toContain('overflow-y-auto');
    expect(bodyScrollContainer.className).toContain('min-h-0');
  });
});

describe('QrCodeSvg', () => {
  it('lazy-loads qrcode and renders a pure React SVG path with a 4-module quiet zone', async () => {
    const { container } = render(
      <QrCodeSvg value="https://ths04.id.vn" size={180} ariaLabel="Board QR" />,
    );

    const svg = await waitFor(() => {
      const found = container.querySelector('svg');
      expect(found).not.toBeNull();
      return found!;
    });

    const path = svg.querySelector('path');
    expect(path).not.toBeNull();
    expect(path?.getAttribute('d')).toBeTruthy();
    expect(path?.getAttribute('fill')).toBe('currentColor');

    const viewBoxParts = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
    expect(viewBoxParts).toHaveLength(4);
    expect(viewBoxParts[0]).toBe(-4);
    expect(viewBoxParts[1]).toBe(-4);
    expect(viewBoxParts[2]).toBeGreaterThanOrEqual(29);
    expect(viewBoxParts[3]).toBe(viewBoxParts[2]);
    expect(screen.getByRole('img', { name: 'Board QR' })).toBeInTheDocument();
  });
});

describe('LocaleSwitcher', () => {
  it('stays hidden when only one locale is enabled', () => {
    const { container } = render(
      <LocaleSwitcher locale="en" availableLocales={['en']} onChange={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders accessible EN | VI | DE buttons and notifies onChange when multiple locales are enabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <LocaleSwitcher
        locale="en"
        availableLocales={['en', 'vi', 'de']}
        onChange={onChange}
      />,
    );

    const enBtn = screen.getByRole('button', { name: /en/i });
    const viBtn = screen.getByRole('button', { name: /vi/i });
    const deBtn = screen.getByRole('button', { name: /de/i });

    expect(enBtn).toHaveAttribute('aria-pressed', 'true');
    expect(viBtn).toHaveAttribute('aria-pressed', 'false');
    expect(viBtn.className).toContain('min-h-11');

    await user.click(viBtn);
    expect(onChange).toHaveBeenCalledWith('vi');

    await user.click(deBtn);
    expect(onChange).toHaveBeenCalledWith('de');
  });
});

describe('SafeImage', () => {
  it('rejects javascript: URLs and cascades primary -> fallbackSrc -> monogram', () => {
    const { rerender } = render(
      <SafeImage
        src="javascript:alert(1)"
        fallbackSrc="/assets/chalk/avatar.png"
        alt="Thinh Nguyen"
        fallbackLabel="Thinh Nguyen"
      />,
    );

    const img = screen.getByRole('img', { name: 'Thinh Nguyen' });
    expect(img).toHaveAttribute('src', '/assets/chalk/avatar.png');

    fireEvent.error(img);
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Thinh Nguyen' })).toHaveTextContent('TN');

    rerender(
      <SafeImage
        src="https://ths04.id.vn/avatar.webp"
        fallbackSrc="https://ths04.id.vn/fallback.webp"
        alt="Thinh Nguyen"
      />,
    );

    const primaryImg = screen.getByRole('img', { name: 'Thinh Nguyen' });
    expect(primaryImg).toHaveAttribute('src', 'https://ths04.id.vn/avatar.webp');

    fireEvent.error(primaryImg);
    expect(screen.getByRole('img', { name: 'Thinh Nguyen' })).toHaveAttribute(
      'src',
      'https://ths04.id.vn/fallback.webp',
    );
  });
});

describe('ChalkPlatformIcon', () => {
  it('renders chalk-line vector SVGs using currentColor and strokeWidth 1.75', () => {
    const { container } = render(<ChalkPlatformIcon name="github" className="w-5 h-5" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg).toHaveAttribute('stroke-width', '1.75');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    expect(svg).toHaveAttribute('stroke-linejoin', 'round');
  });
});

describe('client utilities (clipboard, chalkAudio, apiClient)', () => {
  afterEach(() => {
    document.getElementById('hwgh-bootstrap')?.remove();
    delete (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__;
    vi.restoreAllMocks();
  });

  it('readInitialBootstrap prefers #hwgh-bootstrap JSON script and falls back safely', () => {
    const config = createSeedSiteConfig();
    const script = document.createElement('script');
    script.id = 'hwgh-bootstrap';
    script.type = 'application/json';
    script.textContent = JSON.stringify({
      config,
      etag: 'etag-1',
      updatedAt: '2026-12-26T00:00:00Z',
      surface: 'overworld',
      liveWidgets: { spotify: null, github: null },
    });
    document.body.appendChild(script);

    const parsed = readInitialBootstrap();
    expect(parsed?.etag).toBe('etag-1');
    expect(parsed?.surface).toBe('overworld');

    script.textContent = '{invalid-json';
    (
      window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown }
    ).__HOWDIDWEGETHERE_BOOTSTRAP__ = {
      config,
      etag: 'etag-legacy',
      updatedAt: '2026-12-26T00:00:00Z',
      surface: 'work',
      liveWidgets: { spotify: null, github: null },
    };

    const legacy = readInitialBootstrap();
    expect(legacy?.etag).toBe('etag-legacy');
    expect(legacy?.surface).toBe('work');

    script.remove();
    delete (window as Window & { __HOWDIDWEGETHERE_BOOTSTRAP__?: unknown })
      .__HOWDIDWEGETHERE_BOOTSTRAP__;
    expect(readInitialBootstrap()).toBeNull();
  });

  it('sendAnalyticsHit uses navigator.sendBeacon when available and falls back to fetch', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      writable: true,
      value: sendBeaconMock,
    });

    sendAnalyticsHit({
      eventType: 'page_view',
      surface: 'overworld',
    });

    expect(sendBeaconMock).toHaveBeenCalledTimes(1);
    expect(sendBeaconMock.mock.calls[0]?.[0]).toBe('/api/analytics/hit');
    expect(sendBeaconMock.mock.calls[0]?.[1]).toBeInstanceOf(Blob);

    sendBeaconMock.mockReturnValue(false);
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);

    sendAnalyticsHit({
      eventType: 'link_click',
      surface: 'work',
      targetId: 'item-1',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analytics/hit',
      expect.objectContaining({
        method: 'POST',
        keepalive: true,
      }),
    );
  });

  it('fetchPublicBootstrap and fetchVaultMeta request expected endpoints', async () => {
    const bootstrapRes = {
      config: createSeedSiteConfig(),
      etag: 'e1',
      updatedAt: '2026-12-26T00:00:00Z',
      liveWidgets: { spotify: null, github: null },
    };
    const vaultRes = {
      id: 'cv-2026',
      title: 'CV',
      pageCount: 1,
      watermarkText: 'Viewed on ths04.id.vn',
      createdAt: '2026-12-26T00:00:00Z',
      pages: [{ page: 1, url: '/api/vault/cv-2026/page/1?sig=abc&exp=123', exp: 123 }],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(bootstrapRes), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(vaultRes), { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    const bootstrap = await fetchPublicBootstrap();
    expect(bootstrap.etag).toBe('e1');
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/public/bootstrap', expect.objectContaining({ headers: { Accept: 'application/json' } }));

    const vault = await fetchVaultMeta('cv-2026', 'work');
    expect(vault.pages).toHaveLength(1);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/vault/cv-2026/meta?surface=work', expect.objectContaining({ headers: { Accept: 'application/json' } }));
  });

  it('copyToClipboard uses navigator.clipboard and handles fallback safely', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await expect(copyToClipboard('https://ths04.id.vn')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://ths04.id.vn');
  });

  it('playChalkTap is a silent no-op when disabled or AudioContext is unavailable', () => {
    expect(() => playChalkTap('press', false)).not.toThrow();
    expect(() => playChalkTap('slot', true)).not.toThrow();
  });
});
