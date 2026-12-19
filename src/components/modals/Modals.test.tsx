import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import seedConfigJson from '../../test/fixtures/seed.profile.config.json';
import { computeTotalFollowers, resolveAssetUrl } from '../../lib/configValidation';
import { hashStudioPassword } from '../../lib/studioCrypto';
import type { LinkItem, ProfileConfig } from '../../types/config';
import { DesktopQrWidget } from '../layout/DesktopQrWidget';
import { ProfileFooter } from '../layout/ProfileFooter';
import { StationPassModal } from './StationPassModal';
import { FollowersModal } from './FollowersModal';
import { MediaEmbedModal } from './MediaEmbedModal';
import { ShareModal } from './ShareModal';

const seedConfig = seedConfigJson as ProfileConfig;
const PAGE_URL = 'https://ths04mdat.github.io/AlolanNinetales/';

const spotifySeedItem = seedConfig.sections[1].items[1]; // Dành hết xuân thì để chờ em...
const instagramSeedItem = seedConfig.sections[0].items[0];

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  document.body.style.overflow = '';
  vi.restoreAllMocks();
});

function assertZeroLinktreeBranding(container: HTMLElement) {
  expect(container.textContent ?? '').not.toMatch(/linktree/i);
  expect(document.body.textContent ?? '').not.toMatch(/linktree/i);
}

describe('Task 8: Interactive Modals, ProfileFooter & DesktopQrWidget', () => {
  describe('ShareModal', () => {
    it('renders profile mode warm obsidian preview card without Linktree branding', () => {
      const { container } = render(
        <ShareModal
          isOpen={true}
          mode="profile"
          profile={seedConfig.profile}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={vi.fn()}
        />,
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Minh Đạt')).toBeInTheDocument();
      expect(screen.getByText('@mdat.ths04')).toBeInTheDocument();
      const previewCard = container.ownerDocument.querySelector('[data-share-preview="profile"]');
      expect(previewCard).toBeInTheDocument();
      assertZeroLinktreeBranding(container);
    });

    it('copies pageUrl to clipboard and triggers toast when Copy link is clicked', async () => {
      const user = userEvent.setup();
      const writeTextSpy = vi
        .spyOn(navigator.clipboard, 'writeText')
        .mockResolvedValue(undefined);
      const onToast = vi.fn();

      render(
        <ShareModal
          isOpen={true}
          mode="profile"
          profile={seedConfig.profile}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={onToast}
        />,
      );

      await user.click(screen.getByRole('button', { name: /copy link/i }));

      expect(writeTextSpy).toHaveBeenCalledWith(PAGE_URL);
      expect(onToast).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/copied/i)).toBeInTheDocument();
    });

    it('falls back to document.execCommand("copy") when navigator.clipboard.writeText rejects', async () => {
      const user = userEvent.setup();
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
        new Error('Clipboard unavailable'),
      );
      const originalExecCommand = (
        document as Document & { execCommand?: (commandId: string) => boolean }
      ).execCommand;
      let copiedValue = '';
      const execCommandMock = vi.fn((commandId: string) => {
        if (commandId === 'copy') {
          const activeTextarea = document.querySelector('textarea');
          copiedValue = activeTextarea?.value ?? '';
          return true;
        }
        return false;
      });
      Object.defineProperty(document, 'execCommand', {
        value: execCommandMock,
        configurable: true,
        writable: true,
      });
      const onToast = vi.fn();

      try {
        render(
          <ShareModal
            isOpen={true}
            mode="profile"
            profile={seedConfig.profile}
            pageUrl={PAGE_URL}
            onClose={vi.fn()}
            onToast={onToast}
          />,
        );

        await user.click(screen.getByRole('button', { name: /copy link/i }));

        expect(execCommandMock).toHaveBeenCalledWith('copy');
        expect(copiedValue).toBe(PAGE_URL);
        expect(onToast).toHaveBeenCalledWith('Link copied!');
        expect(screen.getByText(/copied!/i)).toBeInTheDocument();
        expect(document.querySelector('textarea')).toBeNull();
      } finally {
        Object.defineProperty(document, 'execCommand', {
          value: originalExecCommand,
          configurable: true,
          writable: true,
        });
      }
    });

    it('handles Messenger click on desktop by copying URL, showing Messenger toast, and opening messenger.com', async () => {
      const user = userEvent.setup();
      const writeTextSpy = vi
        .spyOn(navigator.clipboard, 'writeText')
        .mockResolvedValue(undefined);
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const onToast = vi.fn();

      render(
        <ShareModal
          isOpen={true}
          mode="profile"
          profile={seedConfig.profile}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={onToast}
        />,
      );

      await user.click(screen.getByRole('button', { name: /messenger/i }));

      expect(writeTextSpy).toHaveBeenCalledWith(PAGE_URL);
      expect(onToast).toHaveBeenCalledWith('Link copied — paste in Messenger');
      expect(openSpy).toHaveBeenCalledWith(
        'https://www.messenger.com/',
        '_blank',
        'noopener,noreferrer',
      );
    });

    it('reports failed copy accurately when Messenger desktop fallback cannot copy link', async () => {
      const user = userEvent.setup();
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
        new Error('Permission denied'),
      );
      const originalExecCommand = (
        document as Document & { execCommand?: (commandId: string) => boolean }
      ).execCommand;
      Object.defineProperty(document, 'execCommand', {
        value: vi.fn(() => false),
        configurable: true,
        writable: true,
      });
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const onToast = vi.fn();

      try {
        render(
          <ShareModal
            isOpen={true}
            mode="profile"
            profile={seedConfig.profile}
            pageUrl={PAGE_URL}
            onClose={vi.fn()}
            onToast={onToast}
          />,
        );

        await user.click(screen.getByRole('button', { name: /messenger/i }));

        expect(onToast).toHaveBeenCalledWith('Unable to copy link — opening Messenger');
        expect(openSpy).toHaveBeenCalledWith(
          'https://www.messenger.com/',
          '_blank',
          'noopener,noreferrer',
        );
      } finally {
        Object.defineProperty(document, 'execCommand', {
          value: originalExecCommand,
          configurable: true,
          writable: true,
        });
      }
    });

    it('handles Messenger click on mobile via fb-messenger:// deep link when window.open succeeds', async () => {
      const user = userEvent.setup();
      const originalUa = navigator.userAgent;
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        configurable: true,
      });
      const openSpy = vi
        .spyOn(window, 'open')
        .mockImplementation(() => ({} as Window));

      try {
        render(
          <ShareModal
            isOpen={true}
            mode="profile"
            profile={seedConfig.profile}
            pageUrl={PAGE_URL}
            onClose={vi.fn()}
            onToast={vi.fn()}
          />,
        );

        await user.click(screen.getByRole('button', { name: /messenger/i }));

        expect(openSpy).toHaveBeenCalledWith(
          `fb-messenger://share/?link=${encodeURIComponent(PAGE_URL)}`,
          '_blank',
          'noopener,noreferrer',
        );
      } finally {
        Object.defineProperty(navigator, 'userAgent', {
          value: originalUa,
          configurable: true,
        });
      }
    });

    it('falls back to navigator.share and then clipboard copy when mobile window.open returns null', async () => {
      const user = userEvent.setup();
      const originalUa = navigator.userAgent;
      const originalShare = navigator.share;
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        configurable: true,
      });
      const shareMock = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'share', {
        value: shareMock,
        configurable: true,
        writable: true,
      });
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const writeTextSpy = vi
        .spyOn(navigator.clipboard, 'writeText')
        .mockResolvedValue(undefined);
      const onToast = vi.fn();

      try {
        render(
          <ShareModal
            isOpen={true}
            mode="profile"
            profile={seedConfig.profile}
            pageUrl={PAGE_URL}
            onClose={vi.fn()}
            onToast={onToast}
          />,
        );

        await user.click(screen.getByRole('button', { name: /messenger/i }));

        expect(openSpy).toHaveBeenCalledWith(
          `fb-messenger://share/?link=${encodeURIComponent(PAGE_URL)}`,
          '_blank',
          'noopener,noreferrer',
        );
        expect(shareMock).toHaveBeenCalledWith({
          title: `${seedConfig.profile.displayName} (@${seedConfig.profile.handle})`,
          url: PAGE_URL,
        });
        expect(writeTextSpy).not.toHaveBeenCalled();

        // If navigator.share rejects with non-AbortError, fall back to copying + toast
        shareMock.mockRejectedValueOnce(new Error('Share failed'));
        await user.click(screen.getByRole('button', { name: /messenger/i }));

        expect(writeTextSpy).toHaveBeenCalledWith(PAGE_URL);
        expect(onToast).toHaveBeenCalledWith('Link copied — paste in Messenger');
      } finally {
        Object.defineProperty(navigator, 'userAgent', {
          value: originalUa,
          configurable: true,
        });
        Object.defineProperty(navigator, 'share', {
          value: originalShare,
          configurable: true,
          writable: true,
        });
      }
    });

    it('switches to QR Code tab and renders an inline SVG QR code', async () => {
      const user = userEvent.setup();

      render(
        <ShareModal
          isOpen={true}
          mode="profile"
          profile={seedConfig.profile}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={vi.fn()}
        />,
      );

      await user.click(screen.getByRole('tab', { name: /qr code/i }));

      await waitFor(() => {
        const qrContainer = screen.getByRole('img', { name: /qr code/i });
        expect(qrContainer.querySelector('svg')).not.toBeNull();
      });
    });

    it('opens directly on QR Code tab when initialTab is "qr"', async () => {
      render(
        <ShareModal
          isOpen={true}
          mode="profile"
          profile={seedConfig.profile}
          pageUrl={PAGE_URL}
          initialTab="qr"
          onClose={vi.fn()}
          onToast={vi.fn()}
        />,
      );

      expect(screen.getByRole('tab', { name: /qr code/i })).toHaveAttribute('aria-selected', 'true');
      await waitFor(() => {
        const qrContainer = screen.getByRole('img', { name: /qr code/i });
        expect(qrContainer.querySelector('svg')).not.toBeNull();
      });
    });

    it('renders link mode ("Share link") with item thumbnail, title, URL, Copy link, and Open link anchor', async () => {
      const user = userEvent.setup();
      const writeTextSpy = vi
        .spyOn(navigator.clipboard, 'writeText')
        .mockResolvedValue(undefined);
      const onToast = vi.fn();

      const { container } = render(
        <ShareModal
          isOpen={true}
          mode="link"
          profile={seedConfig.profile}
          item={instagramSeedItem}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={onToast}
        />,
      );

      expect(screen.getByRole('dialog', { name: 'Share link' })).toBeInTheDocument();
      expect(screen.getByText('Instagram')).toBeInTheDocument();
      expect(screen.getByText(/instagram\.com\/ths04\.mdat__/i)).toBeInTheDocument();
      expect(screen.getByAltText('Instagram')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/media/instagram-featured.jpeg'),
      );

      const openLink = screen.getByRole('link', { name: /open link/i });
      expect(openLink).toHaveAttribute('href', instagramSeedItem.url);
      expect(openLink).toHaveAttribute('target', '_blank');
      expect(openLink).toHaveAttribute('rel', expect.stringContaining('noopener'));

      await user.click(screen.getByRole('button', { name: /copy link/i }));
      expect(writeTextSpy).toHaveBeenCalledWith(instagramSeedItem.url);
      expect(onToast).toHaveBeenCalled();

      assertZeroLinktreeBranding(container);
    });

    it('omits unsafe javascript: URLs from Open link and social share targets in link mode', () => {
      const unsafeItem: LinkItem = {
        id: 'unsafe-share-item',
        title: 'Unsafe Share',
        url: 'javascript:alert(1)',
        displayMode: 'classic',
        contentType: 'link',
      };

      render(
        <ShareModal
          isOpen={true}
          mode="link"
          profile={seedConfig.profile}
          item={unsafeItem}
          pageUrl={PAGE_URL}
          onClose={vi.fn()}
          onToast={vi.fn()}
        />,
      );

      expect(screen.queryByRole('link', { name: /open link/i })).toBeNull();
      const anchors = Array.from(document.querySelectorAll('a'));
      for (const anchor of anchors) {
        expect(anchor.getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
      }
    });
  });

  describe('FollowersModal', () => {
    it('lists all 3 seeded follower accounts, total 283 followers, and Follow/Subscribe links', () => {
      const totalFollowers = computeTotalFollowers(seedConfig);
      const { container } = render(
        <FollowersModal
          isOpen={true}
          profile={seedConfig.profile}
          followers={seedConfig.followers}
          totalFollowers={totalFollowers}
          onClose={vi.fn()}
        />,
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Minh Đạt')).toBeInTheDocument();
      expect(screen.getByText('283 followers')).toBeInTheDocument();

      expect(screen.getByText('việt kiều rau má trà đá không em 🍺')).toBeInTheDocument();
      expect(screen.getByText(/168 followers/i)).toBeInTheDocument();
      expect(screen.getByText('em đã tìm quen người mới chưa?')).toBeInTheDocument();
      expect(screen.getByText(/113 followers/i)).toBeInTheDocument();
      expect(screen.getByText('mdat 🦦')).toBeInTheDocument();
      expect(screen.getByText(/2 subscribers/i)).toBeInTheDocument();

      const followLinks = screen.getAllByRole('link', { name: 'Follow' });
      expect(followLinks).toHaveLength(2);
      expect(followLinks[0]).toHaveAttribute('href', seedConfig.followers[0].url);
      expect(followLinks[1]).toHaveAttribute('href', seedConfig.followers[1].url);

      const subscribeLink = screen.getByRole('link', { name: 'Subscribe' });
      expect(subscribeLink).toHaveAttribute('href', seedConfig.followers[2].url);
      expect(subscribeLink).toHaveAttribute('target', '_blank');

      assertZeroLinktreeBranding(container);
    });

    it('rejects unsafe javascript: URLs in follower accounts without rendering unsafe links', () => {
      render(
        <FollowersModal
          isOpen={true}
          profile={seedConfig.profile}
          followers={[
            {
              id: 'bad-follower',
              platform: 'instagram',
              displayName: 'Unsafe Account',
              count: 42,
              unit: 'followers',
              ctaLabel: 'Follow',
              url: 'javascript:alert(1)',
            },
          ]}
          totalFollowers={42}
          onClose={vi.fn()}
        />,
      );

      expect(screen.getByText('Unsafe Account')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Follow' })).toBeNull();
    });

    it('renders Confirmed badge and synced avatar thumbnail with fallback for connected follower accounts', () => {
      render(
        <FollowersModal
          isOpen={true}
          profile={seedConfig.profile}
          followers={[
            {
              id: 'followers-github',
              platform: 'github',
              displayName: 'Minh Đạt GH',
              count: 42,
              unit: 'followers',
              ctaLabel: 'Follow',
              url: 'https://github.com/ths04mdat',
              avatarUrl: 'https://avatars.githubusercontent.com/u/12345?v=4',
              fallbackAvatarUrl: './assets/media/avatar.gif',
              connectedAccount: {
                platform: 'github',
                handle: 'ths04mdat',
                confirmed: true,
                verifiedLabel: 'Confirmed Connected',
              },
            },
          ]}
          totalFollowers={42}
          onClose={vi.fn()}
        />,
      );

      expect(screen.getByText('Confirmed')).toBeInTheDocument();
      const syncedAvatar = screen.getByRole('img', { name: /Minh Đạt GH avatar/i });
      expect(syncedAvatar).toHaveAttribute(
        'src',
        'https://avatars.githubusercontent.com/u/12345?v=4',
      );
    });
  });

  describe('MediaEmbedModal', () => {
    it('renders Spotify iframe with loading spinner until onLoad, Open in Spotify CTA, Share and Close buttons', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const onShare = vi.fn();

      render(
        <MediaEmbedModal
          isOpen={true}
          item={spotifySeedItem}
          onClose={onClose}
          onShare={onShare}
        />,
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(spotifySeedItem.title)).toBeInTheDocument();

      const iframe = document.querySelector('iframe');
      expect(iframe).not.toBeNull();
      expect(iframe).toHaveAttribute('src', spotifySeedItem.embedUrl);

      // Loading indicator visible until iframe loads
      expect(screen.getByRole('status')).toBeInTheDocument();
      fireEvent.load(iframe!);
      expect(screen.queryByRole('status')).toBeNull();

      const openSpotify = screen.getByRole('link', { name: /open in spotify/i });
      expect(openSpotify).toHaveAttribute('href', spotifySeedItem.url);
      expect(openSpotify).toHaveAttribute('target', '_blank');

      await user.click(screen.getByRole('button', { name: /share/i }));
      expect(onShare).toHaveBeenCalledWith(spotifySeedItem);

      await user.click(screen.getByRole('button', { name: /close/i }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('renders native audio controls for .mp3 files', () => {
      const audioItem: LinkItem = {
        id: 'audio-item',
        title: 'Winter Song',
        url: './assets/files/winter.mp3',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={audioItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const audio = document.querySelector('audio');
      expect(audio).not.toBeNull();
      expect(audio).toHaveAttribute('controls');
      expect(audio).toHaveAttribute('src', resolveAssetUrl('./assets/files/winter.mp3'));
      expect(document.querySelector('iframe')).toBeNull();
    });

    it('renders native video controls for .mp4 files', () => {
      const videoItem: LinkItem = {
        id: 'video-item',
        title: 'Aurora Clip',
        url: 'https://example.com/aurora.mp4',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={videoItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const video = document.querySelector('video');
      expect(video).not.toBeNull();
      expect(video).toHaveAttribute('controls');
      expect(video).toHaveAttribute('src', 'https://example.com/aurora.mp4');
    });

    it('renders image lightbox for image files', () => {
      const imgItem: LinkItem = {
        id: 'img-item',
        title: 'Aurora Photo',
        url: './assets/media/biere-front.jpg',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={imgItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const img = screen.getByRole('img', { name: 'Aurora Photo' });
      expect(img).toHaveAttribute('src', resolveAssetUrl('./assets/media/biere-front.jpg'));
    });

    it('renders PDF embed and Download button for .pdf files', () => {
      const pdfItem: LinkItem = {
        id: 'pdf-item',
        title: 'Achievement Certificate',
        url: 'https://iigvietnam.com/wp-content/uploads/2023/05/DSTS-dat-giai-W16.pdf',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={pdfItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const iframe = document.querySelector('iframe');
      expect(iframe).not.toBeNull();
      expect(iframe).toHaveAttribute('src', pdfItem.url);

      const downloadLink = screen.getByRole('link', { name: /download/i });
      expect(downloadLink).toHaveAttribute('href', pdfItem.url);
      expect(downloadLink).toHaveAttribute('download', 'DSTS-dat-giai-W16.pdf');
    });

    it('renders text preview and Download button for .txt files', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Hello from Alolan Ninetales!', {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        }),
      );

      const txtItem: LinkItem = {
        id: 'txt-item',
        title: 'Notes',
        url: './assets/files/notes.txt',
        displayMode: 'classic',
        contentType: 'file',
        actionType: 'file',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={txtItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('Hello from Alolan Ninetales!')).toBeInTheDocument();
      });
      expect(fetchSpy).toHaveBeenCalledWith(
        resolveAssetUrl('./assets/files/notes.txt'),
        expect.any(Object),
      );

      const downloadLink = screen.getByRole('link', { name: /download/i });
      expect(downloadLink).toHaveAttribute('href', resolveAssetUrl('./assets/files/notes.txt'));
      expect(downloadLink).toHaveAttribute('download', 'notes.txt');
    });

    it('renders Open in new tab fallback for generic web iframe embeds', () => {
      const webEmbedItem: LinkItem = {
        id: 'web-embed-item',
        title: 'Portfolio Widget',
        url: 'https://example.com/portfolio',
        embedUrl: 'https://example.com/portfolio',
        displayMode: 'classic',
        contentType: 'media',
        actionType: 'embed',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={webEmbedItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const iframe = document.querySelector('iframe');
      expect(iframe).toHaveAttribute('src', 'https://example.com/portfolio');

      const openNewTab = screen.getByRole('link', { name: /open in new tab/i });
      expect(openNewTab).toHaveAttribute('href', 'https://example.com/portfolio');
    });

    it('auto-detects YouTube smart embed URL when embedUrl is omitted and shows Open in YouTube CTA', () => {
      const ytItem: LinkItem = {
        id: 'yt-smart',
        title: 'Winter Live Session',
        url: 'https://youtu.be/dQw4w9WgXcQ',
        displayMode: 'classic',
        contentType: 'media',
        actionType: 'embed',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={ytItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const iframe = document.querySelector('iframe');
      expect(iframe).toHaveAttribute('src', 'https://www.youtube.com/embed/dQw4w9WgXcQ');
      expect(screen.getByRole('link', { name: /open in youtube/i })).toHaveAttribute(
        'href',
        'https://youtu.be/dQw4w9WgXcQ',
      );
    });

    it('rejects unsafe javascript: and data:text/html URLs in MediaEmbedModal without rendering iframe/media/links', () => {
      const unsafeEmbedItem: LinkItem = {
        id: 'unsafe-embed',
        title: 'Malicious Embed',
        url: 'data:text/html,<script>alert(1)</script>',
        embedUrl: 'javascript:alert(1)',
        displayMode: 'classic',
        contentType: 'media',
        actionType: 'embed',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={unsafeEmbedItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(document.querySelector('iframe')).toBeNull();
      expect(document.querySelector('audio')).toBeNull();
      expect(document.querySelector('video')).toBeNull();
      expect(document.querySelector('a')).toBeNull();
      expect(screen.getByText('Preview unavailable')).toBeInTheDocument();
    });

    it('rejects protocol-relative /\\evil.example and \\\\evil.example URLs in MediaEmbedModal', () => {
      const bypassItem: LinkItem = {
        id: 'protocol-bypass-embed',
        title: 'Protocol Bypass Embed',
        url: '/\\evil.example/phish',
        embedUrl: '/\\evil.example/embed',
        displayMode: 'classic',
        contentType: 'media',
        actionType: 'embed',
      };

      render(
        <MediaEmbedModal
          isOpen={true}
          item={bypassItem}
          onClose={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(document.querySelector('iframe')).toBeNull();
      expect(document.querySelector('audio')).toBeNull();
      expect(document.querySelector('video')).toBeNull();
      expect(document.querySelector('a')).toBeNull();
      expect(screen.getByText('Preview unavailable')).toBeInTheDocument();
    });
  });

  describe('StationPassModal', () => {
    it('shows public "Rainbow Line · Express #38" card and Imagination Steam toggle without password input initially', () => {
      const onToggleAtmosphere = vi.fn();
      const { container } = render(
        <StationPassModal
          isOpen={true}
          profile={seedConfig.profile}
          studioAuth={seedConfig.studioAuth}
          atmosphereEnabled={true}
          isUnlocked={false}
          onToggleAtmosphere={onToggleAtmosphere}
          onUnlockSuccess={vi.fn()}
          onOpenStudio={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Rainbow Line · Express #38/i)).toBeInTheDocument();
      expect(screen.getByText(/Super Sentai #38 · ToQGer/i)).toBeInTheDocument();
      expect(screen.getByText(/Buttercream Rainbow Line/i)).toBeInTheDocument();
      expect(screen.queryByLabelText(/password/i)).toBeNull();
      expect(document.querySelector('input[type="password"]')).toBeNull();

      const steamSwitch = screen.getByRole('switch', { name: /imagination steam/i });
      expect(steamSwitch).toHaveAttribute('aria-checked', 'true');
      fireEvent.click(steamSwitch);
      expect(onToggleAtmosphere).toHaveBeenCalledTimes(1);

      expect(screen.getByRole('button', { name: 'Unlock Studio' })).toBeInTheDocument();
      assertZeroLinktreeBranding(container);
    });

    it('shows Open Studio button directly when isUnlocked is true', async () => {
      const user = userEvent.setup();
      const onOpenStudio = vi.fn();

      render(
        <StationPassModal
          isOpen={true}
          profile={seedConfig.profile}
          studioAuth={seedConfig.studioAuth}
          atmosphereEnabled={false}
          isUnlocked={true}
          onToggleAtmosphere={vi.fn()}
          onUnlockSuccess={vi.fn()}
          onOpenStudio={onOpenStudio}
          onClose={vi.fn()}
        />,
      );

      const openStudioBtn = screen.getByRole('button', { name: /open studio/i });
      await user.click(openStudioBtn);
      expect(onOpenStudio).toHaveBeenCalledTimes(1);
    });

    it('reveals password input on clicking padlock, shows error on wrong password without echoing it, and calls onUnlockSuccess on correct password', async () => {
      const user = userEvent.setup();
      const onUnlockSuccess = vi.fn();
      const fastAuth = await hashStudioPassword('alolan-ninetales-038', 10000);

      render(
        <StationPassModal
          isOpen={true}
          profile={seedConfig.profile}
          studioAuth={fastAuth}
          atmosphereEnabled={true}
          isUnlocked={false}
          onToggleAtmosphere={vi.fn()}
          onUnlockSuccess={onUnlockSuccess}
          onOpenStudio={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      await user.click(screen.getByRole('button', { name: 'Unlock Studio' }));

      const input = screen.getByLabelText(/password/i);
      expect(input).toHaveFocus();

      await user.type(input, 'wrong-secret-guess');
      await user.click(screen.getByRole('button', { name: /^unlock$/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/incorrect password/i);
      });
      expect(screen.getByRole('alert').textContent).not.toContain('wrong-secret-guess');
      expect(onUnlockSuccess).not.toHaveBeenCalled();

      await user.clear(input);
      await user.type(input, 'alolan-ninetales-038');
      await user.click(screen.getByRole('button', { name: /^unlock$/i }));

      await waitFor(() => {
        expect(onUnlockSuccess).toHaveBeenCalledTimes(1);
      });
    });

    it('enforces progressive cooldown (1s -> 2s -> 4s) after 3 failed password attempts and clears cleanly on unmount', async () => {
      const fastAuth = await hashStudioPassword('alolan-ninetales-038', 10000);
      vi.useFakeTimers({ shouldAdvanceTime: true });

      const onUnlockSuccess = vi.fn();
      const { unmount } = render(
        <StationPassModal
          isOpen={true}
          profile={seedConfig.profile}
          studioAuth={fastAuth}
          atmosphereEnabled={true}
          isUnlocked={false}
          onToggleAtmosphere={vi.fn()}
          onUnlockSuccess={onUnlockSuccess}
          onOpenStudio={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Unlock Studio' }));

      const submitWrong = async (attemptValue: string) => {
        const input = screen.getByLabelText(/password/i);
        fireEvent.change(input, { target: { value: attemptValue } });
        await act(async () => {
          fireEvent.submit(input.closest('form')!);
          await Promise.resolve();
        });
        await waitFor(() => {
          expect(screen.getByRole('button', { name: /^unlock$/i })).toBeTruthy();
        });
      };

      // Failures 1 & 2: no cooldown yet
      await submitWrong('bad-1');
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/incorrect password/i);
      });
      expect(screen.getByRole('button', { name: /^unlock$/i })).not.toBeDisabled();

      await submitWrong('bad-2');
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^unlock$/i })).not.toBeDisabled();
      });

      // Failure 3: 1s cooldown
      await submitWrong('bad-3');
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/1s/i);
      });
      expect(screen.getByRole('button', { name: /unlock|wait/i })).toBeDisabled();

      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByRole('button', { name: /^unlock$/i })).not.toBeDisabled();
      expect(screen.getByRole('alert')).toHaveTextContent(/^Incorrect password\. Please try again\.$/);

      // Failure 4: 2s cooldown
      await submitWrong('bad-4');
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/2s/i);
      });

      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole('button', { name: /^unlock$/i })).not.toBeDisabled();

      // Failure 5: 4s cooldown, then unmount mid-cooldown without warnings
      await submitWrong('bad-5');
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/4s/i);
      });

      unmount();
      await act(async () => {
        vi.advanceTimersByTime(5000);
      });
      expect(onUnlockSuccess).not.toHaveBeenCalled();
    });
  });

  describe('ProfileFooter', () => {
    it('renders personalized Share CTA, QR Code, Steam, About controls, and Rainbow Line #38 whisper with zero Linktree strings', async () => {
      const user = userEvent.setup();
      const onOpenShare = vi.fn();
      const onOpenQr = vi.fn();
      const onToggleAtmosphere = vi.fn();
      const onOpenAbout = vi.fn();

      const { container } = render(
        <ProfileFooter
          displayName="Minh Đạt"
          atmosphereEnabled={true}
          onOpenShare={onOpenShare}
          onOpenQr={onOpenQr}
          onToggleAtmosphere={onToggleAtmosphere}
          onOpenAbout={onOpenAbout}
        />,
      );

      await user.click(screen.getByRole('button', { name: "Share Minh Đạt's Page" }));
      expect(onOpenShare).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /qr code/i }));
      expect(onOpenQr).toHaveBeenCalledTimes(1);

      const steamBtn = screen.getByRole('button', { name: /steam/i });
      expect(steamBtn).toHaveAttribute('aria-pressed', 'true');
      await user.click(steamBtn);
      expect(onToggleAtmosphere).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /about/i }));
      expect(onOpenAbout).toHaveBeenCalledTimes(1);

      expect(screen.getByText(/Rainbow Line #38\s*·\s*Ressha Express/i)).toBeInTheDocument();
      assertZeroLinktreeBranding(container);
    });
  });

  describe('DesktopQrWidget', () => {
    it('renders hidden sm:flex bottom-right View on mobile card with live SVG QR code', async () => {
      const { container } = render(<DesktopQrWidget url={PAGE_URL} />);

      const widget = container.firstElementChild as HTMLElement;
      expect(widget).toBeInTheDocument();
      expect(widget.className).toContain('hidden');
      expect(widget.className).toContain('sm:flex');
      expect(screen.getByText('View on mobile')).toBeInTheDocument();

      await waitFor(() => {
        const qrContainer = screen.getByRole('img', { name: /view on mobile|qr/i });
        expect(qrContainer.querySelector('svg')).not.toBeNull();
      });

      assertZeroLinktreeBranding(container);
    });
  });
});
