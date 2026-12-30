import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  CollectionLayout,
  DisplayMode,
  HeaderShape,
  HeaderStyle,
  LinkItem,
  ProfileConfig,
  Section,
  WorkOverrides,
} from '../../../../shared/schema';
import { TopBar } from '../../profile/TopBar';
import { ProfileHeader } from '../../profile/ProfileHeader';
import { CollectionSection } from '../../profile/CollectionSection';
import { ProfileFooter } from '../../profile/ProfileFooter';
import { ContentItemRenderer } from '../ContentItemRenderer';
import { EventFooterMeta, type CardActionHandlers } from '../cardShared';
import { CarouselCard } from '../CarouselCard';
import { UniversalBlockCard } from '../UniversalBlockCard';

const DISPLAY_MODES: readonly DisplayMode[] = [
  'classic',
  'featured',
  'cards',
  'grid',
  'carousel',
  'profile',
  'single',
];

const COLLECTION_LAYOUTS: readonly CollectionLayout[] = [
  'list',
  'grid',
  'carousel',
  'showcase',
];

const HEADER_STYLES: readonly HeaderStyle[] = [
  'classic',
  'hero',
  'banner',
  'cutout',
  'shape',
];

const HEADER_SHAPES: readonly HeaderShape[] = [
  'voxel-oct',
  'portal-arch',
  'shield',
  'diamond',
  'squircle',
  'lobe',
];

const BASE_PROFILE: ProfileConfig = {
  displayName: 'Minh Đạt',
  handle: 'mdat.ths04',
  bio: 'Chemistry student and indie builder crafting quiet chalk interfaces.',
  bioTranslations: {
    vi: 'Sinh viên hóa học và lập trình viên độc lập.',
    de: 'Chemiestudent und unabhängiger Entwickler.',
  },
  avatarUrl: '/assets/media/avatar.gif',
  pageTitle: 'Minh Đạt · ths04.id.vn',
  headerStyle: 'classic',
  headerShape: 'voxel-oct',
  dioramaEnabled: true,
  location: 'Vietnam',
};

const WORK_OVERRIDES: WorkOverrides = {
  displayName: 'Minh Đạt — Engineering',
  handle: 'ths04mdat',
  roleLine: 'Android & Cloudflare Full-Stack Builder',
  bio: 'Shipping native Kotlin apps and low-latency edge tools.',
  bioTranslations: {
    vi: 'Phát triển ứng dụng Kotlin và công cụ edge độ trễ thấp.',
  },
  pageTitle: 'Work · ths04.id.vn',
  ctaLabel: 'Email contact@ths04.id.vn',
  ctaUrl: 'mailto:contact@ths04.id.vn',
  contactEmail: 'contact@ths04.id.vn',
  minecraftIntensity: 'subtle',
  showDiorama: false,
  showToasts: false,
};

function makeExternalItem(overrides: Partial<LinkItem> = {}): LinkItem {
  return {
    id: 'item-ext-1',
    title: 'Catalyst Chronicles',
    subtitle: 'Elemental memory archive',
    url: 'https://chronicles.ths04.id.vn',
    badge: 'Live',
    enabled: true,
    audience: 'both',
    displayMode: 'classic',
    contentType: 'link',
    actionType: 'link',
    highlight: 'none',
    statusEffectIds: ['builder'],
    visualMode: 'motif',
    motifId: 'brewing-vial',
    ...overrides,
  };
}

function makeHandlers(overrides: Partial<CardActionHandlers> = {}): CardActionHandlers {
  return {
    onTrackClick: vi.fn(),
    onShareItem: vi.fn(),
    onOpenEmbed: vi.fn(),
    onOpenVault: vi.fn(),
    onDownloadFile: vi.fn(),
    onDownloadVCard: vi.fn(),
    onDownloadIcs: vi.fn(),
    onCopyText: vi.fn(),
    soundEnabled: false,
    ...overrides,
  };
}

function stubBlobDownload(): {
  blobTexts: string[];
  clickedDownloads: string[];
  restore: () => void;
} {
  const blobTexts: string[] = [];
  const clickedDownloads: string[] = [];
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  URL.createObjectURL = vi.fn((obj: Blob | MediaSource) => {
    if (obj instanceof Blob) {
      void obj.text().then((txt) => blobTexts.push(txt));
    }
    return 'blob:mock-download';
  });
  URL.revokeObjectURL = vi.fn();

  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      clickedDownloads.push(this.getAttribute('download') ?? '');
    });

  return {
    blobTexts,
    clickedDownloads,
    restore: () => {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      clickSpy.mockRestore();
    },
  };
}

describe('Card Display Modes & Semantic Link Invariants', () => {
  let openSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    openSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it.each(DISPLAY_MODES)(
    'renders genuine <a href> with rel="noopener noreferrer me" and sibling ShareDotsButton in "%s" mode',
    async (displayMode) => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const item = makeExternalItem({
        id: `mode-${displayMode}`,
        displayMode,
        contentType: displayMode === 'profile' ? 'social' : 'link',
        connectedAccount:
          displayMode === 'profile'
            ? {
                platform: 'github',
                handle: 'ths04mdat',
                confirmed: true,
                autoSyncAvatar: false,
                verifiedLabel: 'Confirmed Connected',
              }
            : undefined,
        mediaItems:
          displayMode === 'cards' || displayMode === 'carousel'
            ? [
                { id: 'm1', imageUrl: '/assets/media/biere-front.jpg', alt: 'Cover 1' },
                { id: 'm2', imageUrl: '/assets/media/biere-left.jpg', alt: 'Cover 2' },
              ]
            : undefined,
      });

      const { container } = render(
        <ContentItemRenderer item={item} biome="overworld" handlers={handlers} />,
      );

      const link = await screen.findByRole('link', { name: /catalyst chronicles/i }, { timeout: 4000 });
      expect(link).toHaveAttribute('href', 'https://chronicles.ths04.id.vn');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer me');

      const shareBtn = screen.getByRole('button', { name: /share catalyst chronicles/i });
      expect(shareBtn.className).toContain('w-11');
      expect(shareBtn.className).toContain('h-11');
      expect(shareBtn.closest('a')).toBeNull();
      expect(link.contains(shareBtn)).toBe(false);
      expect(container.querySelector('a button, button a')).toBeNull();

      link.addEventListener('click', (event) => event.preventDefault());
      await user.click(link);
      expect(handlers.onTrackClick).toHaveBeenCalledWith(item);
      await user.click(shareBtn);
      expect(handlers.onShareItem).toHaveBeenCalledWith(item);
      expect(openSpy).not.toHaveBeenCalled();
    },
  );

  it('never renders unsafe javascript: URLs as anchors and never calls window.open', () => {
    const handlers = makeHandlers();
    const unsafe = makeExternalItem({ url: 'javascript:alert(1)' });

    render(<ContentItemRenderer item={unsafe} handlers={handlers} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('renders <button type="button"> for non-link actions (embed, vault, vcard, event)', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();

    const embedItem = makeExternalItem({
      id: 'embed-1',
      title: 'Jukebox Mix',
      contentType: 'media',
      actionType: 'embed',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      embedProvider: 'Spotify',
    });

    const { rerender } = render(<ContentItemRenderer item={embedItem} handlers={handlers} />);
    const embedBtn = screen.getByRole('button', { name: /^(?!share\b).*jukebox mix/i });
    expect(embedBtn).toHaveAttribute('type', 'button');
    expect(screen.queryByRole('link', { name: /jukebox mix/i })).toBeNull();
    await user.click(embedBtn);
    expect(handlers.onOpenEmbed).toHaveBeenCalledWith(embedItem);

    const vaultItem = makeExternalItem({
      id: 'vault-1',
      title: 'Certificate W16',
      contentType: 'link',
      actionType: 'vault',
      fileMeta: {
        mode: 'vault',
        fileName: 'Certificate W16',
        vaultDocId: 'cert-w16',
        pageCount: 1,
      },
    });

    rerender(<ContentItemRenderer item={vaultItem} handlers={handlers} />);
    const vaultBtn = screen.getByRole('button', { name: /^(?!share\b).*certificate w16/i });
    expect(vaultBtn).toHaveAttribute('type', 'button');
    await user.click(vaultBtn);
    expect(handlers.onOpenVault).toHaveBeenCalledWith(vaultItem);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('triggers vCard and ICS blob downloads from CardPrimaryTrigger as well as notification callbacks', async () => {
    const user = userEvent.setup();
    const blobStub = stubBlobDownload();
    const handlers = makeHandlers();

    try {
      const vcardLinkItem = makeExternalItem({
        id: 'vc-card',
        title: 'Quick vCard',
        contentType: 'link',
        actionType: 'vcard',
        contactMeta: { fullName: 'Minh Đạt', email: 'contact@ths04.id.vn' },
      });

      const { rerender } = render(
        <ContentItemRenderer item={vcardLinkItem} handlers={handlers} />,
      );
      await user.click(screen.getByRole('button', { name: /^(?!share\b).*quick vcard/i }));
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(handlers.onDownloadVCard).toHaveBeenCalledWith(vcardLinkItem);
      expect(blobStub.clickedDownloads[0]).toMatch(/\.vcf$/i);

      const eventLinkItem = makeExternalItem({
        id: 'ev-card',
        title: 'Quick Event',
        contentType: 'link',
        actionType: 'event',
        eventMeta: { startsAt: '2026-10-01T10:00:00Z', venue: 'Online' },
      });

      rerender(<ContentItemRenderer item={eventLinkItem} handlers={handlers} />);
      await user.click(screen.getByRole('button', { name: /^(?!share\b).*quick event/i }));
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(handlers.onDownloadIcs).toHaveBeenCalledWith(eventLinkItem);
      expect(blobStub.clickedDownloads[1]).toMatch(/\.ics$/i);
    } finally {
      blobStub.restore();
    }
  });

  it('advances CarouselCard slides with >= 44px Prev/Next and dot controls without nesting', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();
    const item = makeExternalItem({
      id: 'carousel-card-1',
      displayMode: 'carousel',
      mediaItems: [
        { id: 'c1', imageUrl: '/assets/media/biere-front.jpg', alt: 'First slide', caption: 'Track 1' },
        { id: 'c2', imageUrl: '/assets/media/biere-left.jpg', alt: 'Second slide', caption: 'Track 2' },
      ],
    });

    const { container } = render(<CarouselCard item={item} handlers={handlers} />);
    expect(container.querySelector('a button, button a')).toBeNull();
    expect(screen.getByText(/slide 1 of 2/i)).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: /next slide/i });
    const prevBtn = screen.getByRole('button', { name: /previous slide/i });
    expect(nextBtn.className).toContain('min-w-11');
    expect(nextBtn.className).toContain('min-h-11');
    expect(prevBtn.className).toContain('min-w-11');
    expect(prevBtn.className).toContain('min-h-11');

    await user.click(nextBtn);
    expect(screen.getByText(/slide 2 of 2/i)).toBeInTheDocument();
  });
});

describe('CollectionSection — 4 Layouts & Scheduling Defense-in-Depth', () => {
  const fixedNow = new Date('2026-06-15T12:00:00Z');

  it.each(COLLECTION_LAYOUTS)(
    'renders <h2>, biome badge, and semantic <a href> tiles for "%s" layout',
    (layout) => {
      const handlers = makeHandlers();
      const section: Section = {
        id: `sec-${layout}`,
        biome: 'jukebox',
        title: 'Jukebox Shelf',
        description: 'Late-night rotations',
        layout,
        audience: 'both',
        enabled: true,
        items: [
          makeExternalItem({ id: 'a1', title: 'Alpha Mix', url: 'https://example.com/a1' }),
          makeExternalItem({ id: 'a2', title: 'Beta Mix', url: 'https://example.com/a2' }),
        ],
      };

      const { container } = render(
        <CollectionSection
          section={section}
          surface="overworld"
          now={fixedNow}
          handlers={handlers}
        />,
      );

      expect(screen.getByRole('heading', { level: 2, name: 'Jukebox Shelf' })).toBeInTheDocument();
      expect(screen.queryByText('Late-night rotations')).toBeNull();
      expect(container.querySelector('.mc-item-frame-mini')).not.toBeNull();
      expect(container.querySelector(`[data-layout="${layout}"]`)).not.toBeNull();

      const links = screen.getAllByRole('link');
      expect(links).toHaveLength(2);
      for (const link of links) {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer me');
      }

      if (layout === 'carousel') {
        const prevBtn = screen.getByRole('button', { name: /previous slide/i });
        const nextBtn = screen.getByRole('button', { name: /next slide/i });
        expect(prevBtn.className).toContain('min-w-11');
        expect(nextBtn.className).toContain('min-w-11');
        fireEvent.click(nextBtn);
        expect(screen.getByText(/slide 2 of 2/i)).toBeInTheDocument();
      }
    },
  );

  it('hides future, expired, disabled, and inverted-window items on public feed (Review Focus #4)', () => {
    const handlers = makeHandlers();
    const section: Section = {
      id: 'sec-sched',
      biome: 'crafting-bench',
      title: 'Scheduled Blocks',
      layout: 'list',
      audience: 'both',
      enabled: true,
      items: [
        makeExternalItem({
          id: 'live',
          title: 'Live Now',
          publishAt: '2026-06-01T00:00:00Z',
          expireAt: '2026-06-30T00:00:00Z',
        }),
        makeExternalItem({
          id: 'future',
          title: 'Future Launch',
          publishAt: '2026-07-01T00:00:00Z',
        }),
        makeExternalItem({
          id: 'expired',
          title: 'Past Promo',
          expireAt: '2026-06-10T00:00:00Z',
        }),
        makeExternalItem({
          id: 'inverted',
          title: 'Inverted Window',
          publishAt: '2026-06-20T00:00:00Z',
          expireAt: '2026-06-10T00:00:00Z',
        }),
        makeExternalItem({
          id: 'disabled',
          title: 'Hidden Draft',
          enabled: false,
        }),
      ],
    };

    render(
      <CollectionSection
        section={section}
        surface="overworld"
        now={fixedNow}
        handlers={handlers}
      />,
    );

    expect(screen.getByText('Live Now')).toBeInTheDocument();
    expect(screen.queryByText('Future Launch')).not.toBeInTheDocument();
    expect(screen.queryByText('Past Promo')).not.toBeInTheDocument();
    expect(screen.queryByText('Inverted Window')).not.toBeInTheDocument();
    expect(screen.queryByText('Hidden Draft')).not.toBeInTheDocument();
  });

  it('filters items by activeEffectId and returns null when empty', () => {
    const handlers = makeHandlers();
    const section: Section = {
      id: 'sec-filter',
      biome: 'overworld',
      title: 'Filtered',
      layout: 'list',
      audience: 'both',
      enabled: true,
      items: [
        makeExternalItem({ id: 'b1', title: 'Code Item', statusEffectIds: ['builder'] }),
        makeExternalItem({ id: 'm1', title: 'Music Item', statusEffectIds: ['music'] }),
      ],
    };

    const { container, rerender } = render(
      <CollectionSection
        section={section}
        surface="overworld"
        activeEffectId="builder"
        now={fixedNow}
        handlers={handlers}
      />,
    );

    expect(screen.getByText('Code Item')).toBeInTheDocument();
    expect(screen.queryByText('Music Item')).not.toBeInTheDocument();

    rerender(
      <CollectionSection
        section={section}
        surface="overworld"
        activeEffectId="chemist"
        now={fixedNow}
        handlers={handlers}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('filters personal-only sections and items out of surface="work" (defense-in-depth)', () => {
    const handlers = makeHandlers();
    const personalSection: Section = {
      id: 'sec-personal',
      biome: 'jukebox',
      title: 'Personal Only Shelf',
      layout: 'list',
      audience: 'personal',
      enabled: true,
      items: [makeExternalItem({ id: 'p-sec-item', title: 'Private Playlist', audience: 'personal' })],
    };

    const { container, rerender } = render(
      <CollectionSection
        section={personalSection}
        surface="work"
        now={fixedNow}
        handlers={handlers}
      />,
    );
    expect(container.firstChild).toBeNull();

    const mixedSection: Section = {
      id: 'sec-mixed',
      biome: 'crafting-bench',
      title: 'Mixed Projects',
      layout: 'list',
      audience: 'both',
      enabled: true,
      items: [
        makeExternalItem({ id: 'i-personal', title: 'Meme Thread', audience: 'personal' }),
        makeExternalItem({ id: 'i-work', title: 'Resume Link', audience: 'work' }),
        makeExternalItem({ id: 'i-both', title: 'GitHub Repo', audience: 'both' }),
      ],
    };

    rerender(
      <CollectionSection
        section={mixedSection}
        surface="work"
        now={fixedNow}
        handlers={handlers}
      />,
    );
    expect(screen.queryByText('Meme Thread')).not.toBeInTheDocument();
    expect(screen.getByText('Resume Link')).toBeInTheDocument();
    expect(screen.getByText('GitHub Repo')).toBeInTheDocument();

    rerender(
      <CollectionSection
        section={mixedSection}
        surface="overworld"
        now={fixedNow}
        handlers={handlers}
      />,
    );
    expect(screen.getByText('Meme Thread')).toBeInTheDocument();
    expect(screen.queryByText('Resume Link')).not.toBeInTheDocument();
    expect(screen.getByText('GitHub Repo')).toBeInTheDocument();
  });
});

describe('ProfileHeader, TopBar & ProfileFooter', () => {
  it.each(HEADER_STYLES)(
    'renders single <h1> displayName, <p> bio (not <h2>), no follower count in "%s" style',
    (headerStyle) => {
      const { container } = render(
        <ProfileHeader
          profile={{ ...BASE_PROFILE, headerStyle }}
          workOverrides={WORK_OVERRIDES}
          surface="overworld"
          locale="en"
        />,
      );

      const h1s = screen.getAllByRole('heading', { level: 1 });
      expect(h1s).toHaveLength(1);
      expect(h1s[0]).toHaveTextContent('Minh Đạt');

      const bio = screen.getByText(BASE_PROFILE.bio);
      expect(bio.tagName).toBe('P');
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
      expect(container.textContent?.toLowerCase()).not.toContain('follower');
      expect(container.querySelector(`[data-header-style="${headerStyle}"]`)).not.toBeNull();
    },
  );

  it.each(HEADER_SHAPES)('applies chalk-voxel shape class "mc-shape-%s" inside unclipped drop-shadow wrapper', (headerShape) => {
    const { container } = render(
      <ProfileHeader
        profile={{ ...BASE_PROFILE, headerStyle: 'shape', headerShape }}
        workOverrides={WORK_OVERRIDES}
        surface="overworld"
      />,
    );
    const shaped = container.querySelector(`.mc-shape-${headerShape}`);
    expect(shaped).not.toBeNull();
    const shadowWrapper = shaped?.parentElement;
    expect(shadowWrapper?.className).toContain('drop-shadow(4px_4px_0_var(--chalk-shadow-hard))');
    expect(shadowWrapper?.className).not.toContain(`mc-shape-${headerShape}`);
  });

  it('applies workOverrides cleanly on surface="work" with semantic CTA link', () => {
    const { container } = render(
      <ProfileHeader
        profile={BASE_PROFILE}
        workOverrides={WORK_OVERRIDES}
        surface="work"
        locale="vi"
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Minh Đạt — Engineering',
    );
    expect(screen.getByText('@ths04mdat')).toBeInTheDocument();
    expect(screen.getByText(WORK_OVERRIDES.roleLine!)).toBeInTheDocument();
    expect(screen.getByText(WORK_OVERRIDES.bioTranslations!.vi!)).toBeInTheDocument();
    expect(container.querySelector('img[src="/assets/chalk/diorama-overworld.webp"]')).toBeNull();

    const cta = screen.getByRole('link', { name: WORK_OVERRIDES.ctaLabel! });
    expect(cta).toHaveAttribute('href', 'mailto:contact@ths04.id.vn');
    expect(cta).toHaveAttribute('rel', 'noopener noreferrer me');
  });

  it('renders TopBar as a dedicated Blue Chalk Bossbar without duplicate Share/QR/Sound buttons', async () => {
    const user = userEvent.setup();
    const onSwitchSurface = vi.fn();
    const onShareProfile = vi.fn();

    const { container } = render(
      <TopBar
        surface="overworld"
        showPortalSwitch
        sticky
        onSwitchSurface={onSwitchSurface}
        onShareProfile={onShareProfile}
        locale="en"
        availableLocales={['en', 'vi']}
        onChangeLocale={vi.fn()}
      />,
    );

    const header = container.querySelector('header');
    expect(header?.querySelector('.mc-voxel-panel')).not.toBeNull();
    expect(header?.querySelector('[data-bossbar="blue-chalk"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /share profile/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /show qr code/i })).toBeNull();

    const bossToggleBtn = screen.getByRole('button', { name: /sovereign of the pale horizon/i });
    expect(bossToggleBtn.className).toContain('min-h-11');
    await user.click(bossToggleBtn);
    expect(onSwitchSurface).toHaveBeenCalledWith('work');
  });

  it('renders ProfileFooter with verbatim Mojang disclaimer, contact mailto, QR, Share, and Sound toggle', async () => {
    const user = userEvent.setup();
    const onShare = vi.fn();
    const onOpenQr = vi.fn();
    const onToggleSound = vi.fn();

    render(
      <ProfileFooter
        onShare={onShare}
        onOpenQr={onOpenQr}
        soundEnabled
        onToggleSound={onToggleSound}
      />,
    );

    expect(
      screen.getByText(
        'Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.',
      ),
    ).toBeInTheDocument();

    const mailLink = screen.getByRole('link', { name: /contact@ths04\.id\.vn/i });
    expect(mailLink).toHaveAttribute('href', 'mailto:contact@ths04.id.vn');
    expect(mailLink).toHaveAttribute('rel', 'noopener noreferrer me');

    const soundBtn = screen.getByRole('button', { name: /sound/i });
    expect(soundBtn).toHaveAttribute('aria-pressed', 'true');
    expect(soundBtn.className).toContain('min-h-11');
    await user.click(soundBtn);
    expect(onToggleSound).toHaveBeenCalledTimes(1);

    const shareBtn = screen.getByRole('button', { name: /share/i });
    expect(shareBtn.className).toContain('min-h-11');
    await user.click(shareBtn);
    expect(onShare).toHaveBeenCalledTimes(1);

    const qrBtn = screen.getByRole('button', { name: /qr/i });
    expect(qrBtn.className).toContain('min-h-11');
    await user.click(qrBtn);
    expect(onOpenQr).toHaveBeenCalledTimes(1);
  });
});

describe('EventFooterMeta live countdown & UniversalBlockCard (6 Pro Blocks)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ticks countdown live every 1000ms and clears interval once past', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
    const clearSpy = vi.spyOn(globalThis, 'clearInterval');

    const { unmount } = render(
      <EventFooterMeta
        eventMeta={{
          startsAt: '2026-06-15T12:01:05Z',
          venue: 'Ho Chi Minh City',
        }}
      />,
    );

    expect(screen.getByText('1m 5s')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('1m 3s')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(65000);
    });
    expect(screen.getByText('Live now')).toBeInTheDocument();
    expect(clearSpy).toHaveBeenCalled();

    unmount();
  });

  it('handles invalid, past, and ended event dates cleanly without running useless intervals', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
    const setSpy = vi.spyOn(globalThis, 'setInterval');
    const clearSpy = vi.spyOn(globalThis, 'clearInterval');

    const { rerender } = render(
      <EventFooterMeta eventMeta={{ startsAt: 'not-a-date' }} />,
    );
    expect(screen.getByText('Date unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/starts in/i)).toBeNull();
    expect(screen.queryByText(/invalid date/i)).toBeNull();
    expect(setSpy).not.toHaveBeenCalled();

    rerender(<EventFooterMeta eventMeta={{ startsAt: '2026-06-15T11:00:00Z' }} />);
    expect(screen.getByText('Live now')).toBeInTheDocument();
    expect(setSpy).not.toHaveBeenCalled();

    rerender(
      <EventFooterMeta
        eventMeta={{
          startsAt: '2026-06-15T10:00:00Z',
          endsAt: '2026-06-15T11:00:00Z',
        }}
      />,
    );
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(setSpy).not.toHaveBeenCalled();

    rerender(
      <EventFooterMeta
        eventMeta={{
          startsAt: '2026-06-15T11:59:00Z',
          endsAt: '2026-06-15T12:00:02Z',
        }}
      />,
    );
    expect(screen.getByText('Live now')).toBeInTheDocument();
    expect(setSpy).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('renders text block with safe inline markdown links and blocks javascript: URLs', () => {
    const item = makeExternalItem({
      id: 'txt-1',
      title: 'About Note',
      contentType: 'text',
      actionType: 'none',
      body: 'Read [Docs](https://ths04.id.vn/docs) and ignore [Bad](javascript:alert(1)).',
    });

    const { container } = render(
      <UniversalBlockCard item={item} handlers={makeHandlers()} />,
    );

    const safeLink = screen.getByRole('link', { name: 'Docs' });
    expect(safeLink).toHaveAttribute('href', 'https://ths04.id.vn/docs');
    expect(safeLink).toHaveAttribute('target', '_blank');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer me');

    expect(screen.queryByRole('link', { name: 'Bad' })).toBeNull();
    expect(container.textContent).toContain('Bad');
  });

  it('renders divider and commerce blocks cleanly', () => {
    const handlers = makeHandlers();
    const dividerItem = makeExternalItem({
      id: 'div-1',
      title: 'Archives',
      contentType: 'divider',
      actionType: 'none',
    });

    const { container, rerender } = render(
      <UniversalBlockCard item={dividerItem} handlers={handlers} />,
    );
    expect(container.querySelector('hr')).not.toBeNull();
    expect(screen.getByText('Archives')).toBeInTheDocument();

    const commerceItem = makeExternalItem({
      id: 'com-1',
      title: 'Chalk Icon Pack',
      contentType: 'commerce',
      actionType: 'link',
      commerceMeta: {
        price: '12',
        originalPrice: '20',
        currency: 'USD',
        badge: '40% off',
        ctaLabel: 'Get Pack',
        checkoutUrl: 'https://shop.ths04.id.vn/chalk-pack',
      },
    });

    rerender(<UniversalBlockCard item={commerceItem} handlers={handlers} />);
    expect(screen.getByText('40% off')).toBeInTheDocument();
    expect(screen.getByText(/12/)).toBeInTheDocument();
    expect(screen.getByText(/20/)).toBeInTheDocument();
    const buyLink = screen.getByRole('link', { name: /get pack/i });
    expect(buyLink).toHaveAttribute('href', 'https://shop.ths04.id.vn/chalk-pack');
    expect(buyLink).toHaveAttribute('target', '_blank');
    expect(buyLink).toHaveAttribute('rel', 'noopener noreferrer me');
  });

  it('exports vCard (.vcf) with ContactMeta.fullName and copies email', async () => {
    const user = userEvent.setup();
    const blobStub = stubBlobDownload();
    const handlers = makeHandlers();

    const contactItem = makeExternalItem({
      id: 'ct-1',
      title: 'Direct Contact',
      contentType: 'contact',
      actionType: 'vcard',
      contactMeta: {
        fullName: 'Minh Đạt Nguyễn',
        email: 'contact@ths04.id.vn',
        role: 'Builder',
        location: 'Vietnam',
      },
    });

    try {
      render(<UniversalBlockCard item={contactItem} handlers={handlers} />);
      expect(screen.getByText('Minh Đạt Nguyễn')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /save contact/i }));
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(handlers.onDownloadVCard).toHaveBeenCalledWith(contactItem);
      expect(blobStub.clickedDownloads[0]).toMatch(/\.vcf$/i);
      expect(blobStub.blobTexts[0]).toContain('BEGIN:VCARD');
      expect(blobStub.blobTexts[0]).toContain('FN:Minh Đạt Nguyễn');

      await user.click(screen.getByRole('button', { name: /copy/i }));
      expect(handlers.onCopyText).toHaveBeenCalledWith('contact@ths04.id.vn', contactItem);
    } finally {
      blobStub.restore();
    }
  });

  it('exports calendar (.ics) with EventMeta.startsAt and renders RSVP anchor', async () => {
    const user = userEvent.setup();
    const blobStub = stubBlobDownload();
    const handlers = makeHandlers();

    const eventItem = makeExternalItem({
      id: 'ev-1',
      title: 'Chalk Design Demo Day',
      contentType: 'event',
      actionType: 'event',
      eventMeta: {
        startsAt: '2026-09-01T10:00:00Z',
        endsAt: '2026-09-01T12:00:00Z',
        venue: 'Saigon Studio',
        rsvpUrl: 'https://ths04.id.vn/rsvp',
        ctaLabel: 'RSVP Now',
      },
    });

    try {
      render(<UniversalBlockCard item={eventItem} handlers={handlers} />);
      await user.click(screen.getByRole('button', { name: /add to calendar/i }));
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(handlers.onDownloadIcs).toHaveBeenCalledWith(eventItem);
      expect(blobStub.clickedDownloads[0]).toMatch(/\.ics$/i);
      expect(blobStub.blobTexts[0]).toContain('BEGIN:VCALENDAR');
      expect(blobStub.blobTexts[0]).toContain('DTSTART:20260901T100000Z');

      const rsvpLink = screen.getByRole('link', { name: /rsvp now/i });
      expect(rsvpLink).toHaveAttribute('href', 'https://ths04.id.vn/rsvp');
      expect(rsvpLink).toHaveAttribute('rel', 'noopener noreferrer me');
    } finally {
      blobStub.restore();
    }
  });

  it('renders file block distinctly for download vs vault mode', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();

    const downloadItem = makeExternalItem({
      id: 'file-dl',
      title: 'Press Kit PDF',
      contentType: 'file',
      actionType: 'download',
      fileMeta: {
        mode: 'download',
        fileName: 'press-kit.pdf',
        sizeLabel: '2.4 MB',
        downloadUrl: 'https://ths04.id.vn/files/press-kit.pdf',
      },
    });

    const { rerender } = render(
      <UniversalBlockCard item={downloadItem} handlers={handlers} />,
    );
    const dlLink = screen.getByRole('link', { name: /press kit pdf|download file/i });
    expect(dlLink).toHaveAttribute('href', 'https://ths04.id.vn/files/press-kit.pdf');
    expect(dlLink).toHaveAttribute('download', 'press-kit.pdf');

    const vaultItem = makeExternalItem({
      id: 'file-vault',
      title: 'Achievement Certificate',
      contentType: 'file',
      actionType: 'vault',
      fileMeta: {
        mode: 'vault',
        fileName: 'achievement-w16.pdf',
        vaultDocId: 'achievement-w16',
        pageCount: 2,
      },
    });

    rerender(<UniversalBlockCard item={vaultItem} handlers={handlers} />);
    expect(screen.getByText(/view only/i)).toBeInTheDocument();
    const vaultBtn = screen.getByRole('button', { name: /^(?!share\b).*achievement certificate/i });
    await user.click(vaultBtn);
    expect(handlers.onOpenVault).toHaveBeenCalledWith(vaultItem);
  });
});
