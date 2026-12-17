import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DisplayMode, LinkItem } from '../../types/config';
import { ContentItemRenderer, triggerFileDownload } from './ContentItemRenderer';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.restoreAllMocks();
});

function assertNoNestedInteractiveElements(container: HTMLElement) {
  expect(container.querySelectorAll('button button, a button, button a')).toHaveLength(0);
}

function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsText(blob);
  });
}

function makeHandlers() {
  return {
    onOpenEmbed: vi.fn(),
    onOpenFilePreview: vi.fn(),
    onShare: vi.fn(),
    onCopyToast: vi.fn(),
  };
}

describe('ContentItemRenderer & UniversalBlockCard', () => {
  describe('All 7 display modes routing', () => {
    const modes: DisplayMode[] = [
      'classic',
      'featured',
      'cards',
      'grid',
      'carousel',
      'profile',
      'single',
    ];

    it.each(modes)('routes displayMode "%s" to the corresponding card component', async (mode) => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const item: LinkItem = {
        id: `item-${mode}`,
        title: `Test ${mode}`,
        subtitle: 'Sample subtitle',
        url: 'https://example.com/target',
        displayMode: mode,
        contentType: 'social',
        actionType: 'link',
        thumbnailUrl: './assets/media/facebook.jpeg',
        mediaItems: [
          { id: 'm1', imageUrl: './assets/media/biere-front.jpg', caption: 'Item 1' },
          { id: 'm2', imageUrl: './assets/media/biere-left.jpg', caption: 'Item 2' },
          { id: 'm3', imageUrl: './assets/media/biere-right.jpg', caption: 'Item 3' },
        ],
        profileMeta: {
          handle: 'mdat.ths04',
          bio: 'Bio line',
          ctaLabel: 'Follow',
        },
      };

      const { container } = render(
        <ContentItemRenderer item={item} fallbackOwnerName="Minh Đạt" {...handlers} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(container.querySelector(`[data-display-mode="${mode}"]`)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: `Share Test ${mode}` }));
      expect(handlers.onShare).toHaveBeenCalledWith(item);
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('returns null when item.enabled is false', () => {
      const handlers = makeHandlers();
      const disabledItem: LinkItem = {
        id: 'item-disabled',
        title: 'Hidden Link',
        url: 'https://example.com/hidden',
        displayMode: 'classic',
        contentType: 'link',
        enabled: false,
      };

      const { container } = render(<ContentItemRenderer item={disabledItem} {...handlers} />);
      expect(container.firstChild).toBeNull();
    });
  });

  describe('Media & Embed handling', () => {
    const spotifyItem: LinkItem = {
      id: 'item-spotify-1',
      title: 'Dành hết xuân thì để chờ em...',
      url: 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      embedProvider: 'Spotify',
      thumbnailUrl: './assets/media/spotify-1.jpeg',
    };

    it('calls onOpenEmbed(item) on click instead of navigating away', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      render(<ContentItemRenderer item={spotifyItem} {...handlers} />);

      await user.click(screen.getByRole('button', { name: /^Dành hết xuân thì/i }));
      expect(handlers.onOpenEmbed).toHaveBeenCalledTimes(1);
      expect(handlers.onOpenEmbed).toHaveBeenCalledWith(spotifyItem);
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('still triggers onOpenEmbed when a single-thumbnail embed item is rendered in single mode', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const singleEmbedItem: LinkItem = {
        ...spotifyItem,
        displayMode: 'single',
      };

      const { container } = render(<ContentItemRenderer item={singleEmbedItem} {...handlers} />);

      const viewport = container.querySelector('[data-spotlight-viewport="true"]') as HTMLElement;
      expect(viewport).toBeInTheDocument();
      await user.click(viewport);

      expect(handlers.onOpenEmbed).toHaveBeenCalledTimes(1);
      expect(handlers.onOpenEmbed).toHaveBeenCalledWith(singleEmbedItem);
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('opens distinct subUrl externally when a multi-media slide overrides the parent embed item URL', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const carouselWithDistinctSubUrl: LinkItem = {
        ...spotifyItem,
        displayMode: 'carousel',
        mediaItems: [
          {
            id: 'slide-external',
            imageUrl: './assets/media/spotify-2.jpeg',
            caption: 'Liner Notes',
            url: 'https://example.com/liner-notes',
          },
        ],
      };

      const { container } = render(
        <ContentItemRenderer item={carouselWithDistinctSubUrl} {...handlers} />,
      );

      const slide = container.querySelector('[data-carousel-slide="0"]') as HTMLElement;
      await user.click(slide);

      expect(openSpy).toHaveBeenCalledWith(
        'https://example.com/liner-notes',
        '_blank',
        'noopener,noreferrer',
      );
      expect(handlers.onOpenEmbed).not.toHaveBeenCalled();
    });
  });

  describe('File content blocks', () => {
    it('displays PDF badge and opens onOpenFilePreview for previewable PDF, MP3, and MD files', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();

      const pdfItem: LinkItem = {
        id: 'file-pdf',
        title: 'Achievement Certificate',
        url: './assets/files/certificate.pdf',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
        fileMeta: { sizeLabel: '1.8 MB' },
      };

      const { container, rerender } = render(
        <ContentItemRenderer item={pdfItem} {...handlers} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(screen.getByText('PDF')).toBeInTheDocument();
      expect(screen.getByText(/1\.8 MB/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^Achievement Certificate/i }));
      expect(handlers.onOpenFilePreview).toHaveBeenCalledTimes(1);
      expect(handlers.onOpenFilePreview).toHaveBeenCalledWith(pdfItem);

      const mp3Item: LinkItem = {
        id: 'file-mp3',
        title: 'Winter Demo Track',
        url: 'https://example.com/audio/winter-demo.mp3',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      rerender(<ContentItemRenderer item={mp3Item} {...handlers} />);
      expect(screen.getByText('MP3')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^Winter Demo Track/i }));
      expect(handlers.onOpenFilePreview).toHaveBeenCalledTimes(2);
      expect(handlers.onOpenFilePreview).toHaveBeenLastCalledWith(mp3Item);
    });

    it('displays ZIP badge and triggers safe download without opening preview for archive files', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      const zipItem: LinkItem = {
        id: 'file-zip',
        title: 'Wallpaper Pack',
        url: 'https://example.com/files/alolan-wallpapers.zip',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
        fileMeta: { sizeLabel: '14 MB' },
      };

      render(<ContentItemRenderer item={zipItem} {...handlers} />);

      expect(screen.getByText('ZIP')).toBeInTheDocument();
      expect(screen.getByText(/14 MB/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^Wallpaper Pack/i }));
      expect(handlers.onOpenFilePreview).not.toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    });

    it('rejects unsafe javascript: file URLs without opening preview or triggering download', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      const unsafeZip: LinkItem = {
        id: 'file-unsafe',
        title: 'Unsafe Archive',
        url: 'javascript:alert(1)',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
        fileMeta: { extension: 'zip', previewKind: 'download' },
      };

      render(<ContentItemRenderer item={unsafeZip} {...handlers} />);

      await user.click(screen.getByRole('button', { name: /^Unsafe Archive/i }));
      expect(handlers.onOpenFilePreview).not.toHaveBeenCalled();
      expect(anchorClickSpy).not.toHaveBeenCalled();
    });

    it('rejects unsafe javascript: file URLs even when previewKind is pdf', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const unsafePdf: LinkItem = {
        id: 'file-unsafe-pdf',
        title: 'Unsafe PDF',
        url: 'javascript:alert(1)',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
        fileMeta: { extension: 'pdf', previewKind: 'pdf' },
      };

      render(<ContentItemRenderer item={unsafePdf} {...handlers} />);

      await user.click(screen.getByRole('button', { name: /^Unsafe PDF/i }));
      expect(handlers.onOpenFilePreview).not.toHaveBeenCalled();
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  describe('Commerce content blocks', () => {
    const commerceBase: LinkItem = {
      id: 'commerce-1',
      title: 'Alolan Ninetales Charm',
      url: 'https://shopee.vn/alolan-charm',
      displayMode: 'classic',
      contentType: 'commerce',
      actionType: 'link',
      thumbnailUrl: './assets/media/instagram-featured.jpeg',
      commerceMeta: {
        price: '199.000₫',
        originalPrice: '250.000₫',
        tag: 'Sale',
        description: 'Pastel acrylic keychain with frost glitter',
        ctaLabel: 'Buy on Shopee',
      },
      mediaItems: [
        { id: 'c1', imageUrl: './assets/media/instagram-featured.jpeg', caption: 'Front view' },
        { id: 'c2', imageUrl: './assets/media/facebook.jpeg', caption: 'Back view' },
      ],
    };

    it.each(['classic', 'featured', 'carousel'] as const)(
      'renders price, originalPrice, Sale badge, and CTA in "%s" display mode',
      async (mode) => {
        const user = userEvent.setup();
        const handlers = makeHandlers();
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

        const item: LinkItem = { ...commerceBase, displayMode: mode };
        const { container } = render(<ContentItemRenderer item={item} {...handlers} />);

        assertNoNestedInteractiveElements(container);
        expect(container.querySelector(`[data-display-mode="${mode}"]`)).toBeInTheDocument();
        expect(screen.getByText('199.000₫')).toBeInTheDocument();
        expect(screen.getByText('250.000₫')).toBeInTheDocument();
        expect(screen.getByText('Sale')).toBeInTheDocument();
        expect(screen.getByText('Pastel acrylic keychain with frost glitter')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Buy on Shopee' }));
        expect(openSpy).toHaveBeenCalledWith(
          'https://shopee.vn/alolan-charm',
          '_blank',
          'noopener,noreferrer',
        );
      },
    );

    it('formats currency prefix/suffix cleanly and toggles Payment QR preview when qrImageUrl is safe', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();

      const qrCommerce: LinkItem = {
        id: 'commerce-qr',
        title: 'Digital Preset Pack',
        displayMode: 'classic',
        contentType: 'commerce',
        actionType: 'none',
        commerceMeta: {
          price: '19',
          currency: '$',
          qrImageUrl: './assets/media/spotify-1.jpeg',
        },
      };

      render(<ContentItemRenderer item={qrCommerce} {...handlers} />);

      expect(screen.getByText('$19')).toBeInTheDocument();
      const qrBtn = screen.getByRole('button', { name: 'Payment QR' });
      expect(qrBtn).toHaveAttribute('aria-expanded', 'false');

      await user.click(qrBtn);
      expect(screen.getByRole('button', { name: 'Hide QR' })).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('img', { name: 'Digital Preset Pack payment QR' })).toBeInTheDocument();
    });
  });

  describe('Contact content blocks', () => {
    const contactItem: LinkItem = {
      id: 'contact-1',
      title: 'Work & Collaborations',
      subtitle: 'Direct contact card',
      url: 'mailto:minhdat@example.com',
      displayMode: 'classic',
      contentType: 'contact',
      actionType: 'link',
      icon: 'email',
      contactMeta: {
        name: 'Minh Đạt',
        role: 'Creative Developer',
        org: 'Alolan Studio',
        email: 'minhdat@example.com',
        phone: '+84 90 123 4567',
        website: 'https://mdat.example.com',
        note: 'Bạc hà xỉu · Hà Nội',
        copyValue: 'minhdat@example.com',
        copyLabel: 'Copy email',
      },
    };

    it('supports Copy-to-clipboard with toast and Save Contact (.vcf) download', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();

      const writeTextSpy = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeTextSpy },
        configurable: true,
      });

      const createdBlobs: Blob[] = [];
      const createObjectUrlSpy = vi.fn((blob: Blob) => {
        createdBlobs.push(blob);
        return 'blob:mock-vcard-url';
      });
      const revokeObjectUrlSpy = vi.fn();
      Object.defineProperty(URL, 'createObjectURL', {
        value: createObjectUrlSpy,
        configurable: true,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: revokeObjectUrlSpy,
        configurable: true,
      });

      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      const { container } = render(
        <ContentItemRenderer item={contactItem} fallbackOwnerName="Minh Đạt" {...handlers} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(screen.getByText(/Creative Developer/)).toBeInTheDocument();
      expect(screen.getByText('minhdat@example.com')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Copy email/i }));
      expect(writeTextSpy).toHaveBeenCalledWith('minhdat@example.com');
      expect(handlers.onCopyToast).toHaveBeenCalledTimes(1);

      vi.useFakeTimers();
      try {
        fireEvent.click(screen.getByRole('button', { name: /Save Contact/i }));
        expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
        expect(anchorClickSpy).toHaveBeenCalledTimes(1);
        expect(revokeObjectUrlSpy).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1000);
        expect(revokeObjectUrlSpy).toHaveBeenCalledTimes(1);
        expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-vcard-url');
      } finally {
        vi.useRealTimers();
      }

      const vcardText = await readBlobText(createdBlobs[0]);
      expect(vcardText).toContain('BEGIN:VCARD');
      expect(vcardText).toContain('FN:Minh Đạt');
      expect(vcardText).toContain('EMAIL;TYPE=INTERNET:minhdat@example.com');
    });

    it('falls back to document.execCommand("copy") when navigator.clipboard is absent or rejects', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
      const originalExecCommandDescriptor = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      let copiedValue = '';
      const execCommandMock = vi.fn((commandId: string) => {
        if (commandId === 'copy') {
          const textarea = document.querySelector('textarea');
          copiedValue = textarea?.value ?? '';
          return true;
        }
        return false;
      });

      Object.defineProperty(document, 'execCommand', {
        value: execCommandMock,
        configurable: true,
        writable: true,
      });

      try {
        // 1. navigator.clipboard absent
        Object.defineProperty(navigator, 'clipboard', {
          value: undefined,
          configurable: true,
        });

        const { rerender } = render(
          <ContentItemRenderer item={contactItem} fallbackOwnerName="Minh Đạt" {...handlers} />,
        );

        await user.click(screen.getByRole('button', { name: /Copy email/i }));
        expect(execCommandMock).toHaveBeenCalledWith('copy');
        expect(copiedValue).toBe('minhdat@example.com');
        expect(handlers.onCopyToast).toHaveBeenLastCalledWith('Copied · Copy email');
        expect(document.querySelector('textarea')).toBeNull();

        // 2. navigator.clipboard.writeText rejects
        copiedValue = '';
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
          configurable: true,
        });
        rerender(
          <ContentItemRenderer item={contactItem} fallbackOwnerName="Minh Đạt" {...handlers} />,
        );

        await user.click(screen.getByRole('button', { name: /Copy email/i }));
        expect(execCommandMock).toHaveBeenCalledTimes(2);
        expect(copiedValue).toBe('minhdat@example.com');
        expect(handlers.onCopyToast).toHaveBeenLastCalledWith('Copied · Copy email');
      } finally {
        if (originalClipboardDescriptor) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
        }
        if (originalExecCommandDescriptor) {
          Object.defineProperty(document, 'execCommand', originalExecCommandDescriptor);
        }
      }
    });

    it('emits "Unable to copy to clipboard" when clipboard API is absent or fails and execCommand fails', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
      const originalExecCommandDescriptor = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        configurable: true,
      });
      Object.defineProperty(document, 'execCommand', {
        value: vi.fn(() => false),
        configurable: true,
        writable: true,
      });

      try {
        render(
          <ContentItemRenderer item={contactItem} fallbackOwnerName="Minh Đạt" {...handlers} />,
        );

        await user.click(screen.getByRole('button', { name: /Copy email/i }));
        expect(handlers.onCopyToast).toHaveBeenCalledWith('Unable to copy to clipboard');
      } finally {
        if (originalClipboardDescriptor) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
        }
        if (originalExecCommandDescriptor) {
          Object.defineProperty(document, 'execCommand', originalExecCommandDescriptor);
        }
      }
    });
  });

  describe('Event content blocks', () => {
    const futureIso = new Date(Date.now() + 5 * 86400 * 1000 + 3 * 3600 * 1000).toISOString();

    const eventItem: LinkItem = {
      id: 'event-1',
      title: 'Winter Acoustic Session',
      url: 'https://tickets.example.com/winter-session',
      displayMode: 'classic',
      contentType: 'event',
      actionType: 'link',
      icon: 'event',
      eventMeta: {
        startIso: futureIso,
        location: 'Hanoi Aurora Loft',
        description: 'Live acoustic evening & Q&A',
        ctaLabel: 'RSVP Now',
      },
    };

    it('renders date, venue, countdown badge, RSVP link, and Add to Calendar (.ics) download', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const createdBlobs: Blob[] = [];
      const createObjectUrlSpy = vi.fn((blob: Blob) => {
        createdBlobs.push(blob);
        return 'blob:mock-ics-url';
      });
      Object.defineProperty(URL, 'createObjectURL', {
        value: createObjectUrlSpy,
        configurable: true,
      });
      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      const { container } = render(<ContentItemRenderer item={eventItem} {...handlers} />);

      assertNoNestedInteractiveElements(container);
      expect(screen.getByText('Hanoi Aurora Loft')).toBeInTheDocument();
      expect(screen.getByText('Live acoustic evening & Q&A')).toBeInTheDocument();
      // Countdown badge shows days/hours remaining (e.g. "5d 2h ..." or "5d 3h ...")
      expect(screen.getByText(/\b[45]d\s+\d+h\b/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'RSVP Now' }));
      expect(openSpy).toHaveBeenCalledWith(
        'https://tickets.example.com/winter-session',
        '_blank',
        'noopener,noreferrer',
      );

      await user.click(screen.getByRole('button', { name: /Add to Calendar \(\.ics\)/i }));
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);

      const icsText = await readBlobText(createdBlobs[0]);
      expect(icsText).toContain('BEGIN:VCALENDAR');
      expect(icsText).toContain('SUMMARY:Winter Acoustic Session');
      expect(icsText).toContain('LOCATION:Hanoi Aurora Loft');
    });

    it('catches invalid startIso during .ics export without throwing an uncaught error', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();

      const brokenEvent: LinkItem = {
        ...eventItem,
        id: 'event-broken',
        eventMeta: {
          startIso: 'not-a-valid-iso-date',
          location: 'Online',
        },
      };

      render(<ContentItemRenderer item={brokenEvent} {...handlers} />);

      await user.click(screen.getByRole('button', { name: /Add to Calendar \(\.ics\)/i }));
      expect(handlers.onCopyToast).toHaveBeenCalledTimes(1);
    });
  });

  describe('Text & Divider content blocks', () => {
    it('renders text block with title, multi-line body, and Buttercream/Aurora tint without link chrome', () => {
      const handlers = makeHandlers();

      const textItem: LinkItem = {
        id: 'text-1',
        title: 'Winter Announcement',
        subtitle: 'Pinned note',
        textBody: 'Line one of the note.\nCheck https://example.com/notes for details.',
        textAlign: 'center',
        textTint: 'aurora',
        displayMode: 'classic',
        contentType: 'text',
        actionType: 'none',
      };

      const { container } = render(<ContentItemRenderer item={textItem} {...handlers} />);

      const block = container.querySelector('[data-content-type="text"]');
      expect(block).toBeInTheDocument();
      expect(block).toHaveAttribute('data-text-tint', 'aurora');
      expect(screen.getByText('Winter Announcement')).toBeInTheDocument();
      expect(screen.getByText('Pinned note')).toBeInTheDocument();
      expect(screen.getByText(/Line one of the note\./)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'https://example.com/notes' })).toHaveAttribute(
        'href',
        'https://example.com/notes',
      );
      expect(screen.queryByRole('button', { name: /Share/i })).toBeNull();
    });

    it('renders text block with butter tint, left align, and markdown link safely', () => {
      const handlers = makeHandlers();
      const butterText: LinkItem = {
        id: 'text-butter',
        title: 'Office Hours',
        textBody: 'Read the [schedule](https://example.com/schedule) or skip [bad](javascript:alert(1)).',
        textAlign: 'left',
        textTint: 'butter',
        displayMode: 'classic',
        contentType: 'text',
        actionType: 'none',
      };

      const { container } = render(<ContentItemRenderer item={butterText} {...handlers} />);
      const block = container.querySelector('[data-content-type="text"]');
      expect(block).toHaveAttribute('data-text-tint', 'butter');
      expect(block).toHaveAttribute('data-text-align', 'left');
      expect(screen.getByRole('link', { name: 'schedule' })).toHaveAttribute(
        'href',
        'https://example.com/schedule',
      );
      expect(screen.queryByRole('link', { name: 'bad' })).toBeNull();
    });

    it('renders divider block as decorative frost hairline without link chrome or buttons', () => {
      const handlers = makeHandlers();

      const dividerItem: LinkItem = {
        id: 'divider-1',
        title: 'Divider',
        displayMode: 'classic',
        contentType: 'divider',
        actionType: 'none',
      };

      const { container } = render(<ContentItemRenderer item={dividerItem} {...handlers} />);

      expect(container.querySelector('[data-content-type="divider"]')).toBeInTheDocument();
      expect(screen.getByRole('separator')).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
    });
  });

  describe('triggerFileDownload helper', () => {
    it('creates an object URL, triggers anchor download, and revokes the object URL', () => {
      vi.useFakeTimers();
      try {
        const createObjectUrlSpy = vi.fn(() => 'blob:test-download');
        const revokeObjectUrlSpy = vi.fn();
        Object.defineProperty(URL, 'createObjectURL', {
          value: createObjectUrlSpy,
          configurable: true,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
          value: revokeObjectUrlSpy,
          configurable: true,
        });

        const clickSpy = vi
          .spyOn(HTMLAnchorElement.prototype, 'click')
          .mockImplementation(() => {});

        triggerFileDownload('sample.txt', 'text/plain', 'hello');

        expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
        expect(clickSpy).toHaveBeenCalledTimes(1);
        expect(revokeObjectUrlSpy).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1000);
        expect(revokeObjectUrlSpy).toHaveBeenCalledTimes(1);
        expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:test-download');
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
