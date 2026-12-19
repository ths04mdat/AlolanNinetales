import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CollectionLayout, LinkItem, Section } from '../../types/config';
import { CollectionSection } from './CollectionSection';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function assertNoNestedInteractiveElements(container: HTMLElement) {
  expect(container.querySelectorAll('button button, a button, button a')).toHaveLength(0);
}

function makeHandlers() {
  return {
    onOpenEmbed: vi.fn(),
    onOpenFilePreview: vi.fn(),
    onShare: vi.fn(),
    onCopyToast: vi.fn(),
  };
}

const sampleItems: LinkItem[] = [
  {
    id: 'item-spotify',
    title: 'Dành hết xuân thì để chờ em...',
    subtitle: 'Spotify Playlist',
    url: 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
    embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
    embedProvider: 'Spotify',
    displayMode: 'classic',
    contentType: 'media',
    actionType: 'embed',
    platformBadge: 'spotify',
    thumbnailUrl: './assets/media/spotify-1.jpeg',
  },
  {
    id: 'item-pdf',
    title: 'My best Achievement',
    url: './assets/files/certificate.pdf',
    displayMode: 'classic',
    contentType: 'file',
    actionType: 'file',
    icon: 'award',
  },
  {
    id: 'item-github',
    title: 'GitHub',
    subtitle: 'Open Source',
    url: 'https://github.com/ths04mdat',
    displayMode: 'classic',
    contentType: 'link',
    actionType: 'link',
    icon: 'github',
  },
  {
    id: 'item-contact',
    title: 'Work Email',
    subtitle: 'Direct contact',
    displayMode: 'classic',
    contentType: 'contact',
    actionType: 'copy',
    icon: 'email',
    contactMeta: {
      name: 'Minh Đạt',
      email: 'dat@alolan.dev',
      copyValue: 'dat@alolan.dev',
      copyLabel: 'Copy email',
    },
  },
  {
    id: 'item-commerce',
    title: 'Alolan Charm',
    url: 'https://shopee.vn/alolan-charm',
    displayMode: 'classic',
    contentType: 'commerce',
    actionType: 'link',
    thumbnailUrl: './assets/media/instagram-featured.jpeg',
    commerceMeta: {
      price: '199.000',
      currency: '₫',
      tag: 'New',
      ctaLabel: 'Buy now',
    },
  },
];

describe('CollectionSection (4 unlocked collection layouts)', () => {
  it('defaults to list layout and delegates to ContentItemRenderer preserving embed and share actions', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();
    const section: Section = {
      id: 'sec-list',
      lineCode: '02',
      lineColor: 'yellow',
      title: 'Musik Express',
      items: sampleItems.slice(0, 2),
    };

    const { container } = render(
      <CollectionSection
        section={section}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );

    assertNoNestedInteractiveElements(container);
    const sectionEl = container.querySelector('section[data-collection-layout="list"]');
    expect(sectionEl).toBeInTheDocument();
    expect(screen.getByText('LINE 02')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Musik Express/i, level: 3 })).toBeInTheDocument();
    expect(sectionEl?.querySelectorAll('[data-display-mode]')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /^Dành hết xuân thì/i }));
    expect(handlers.onOpenEmbed).toHaveBeenCalledWith(sampleItems[0]);

    await user.click(screen.getByRole('button', { name: 'Share My best Achievement' }));
    expect(handlers.onShare).toHaveBeenCalledWith(sampleItems[1]);
  });

  it('renders grid layout as a 2-column grid with zero item cap, preserving embed/file/copy/link and 3-dot share actions without nested buttons', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    const section: Section = {
      id: 'sec-grid',
      title: 'Curated Shelf',
      layout: 'grid',
      items: sampleItems,
    };

    const { container } = render(
      <CollectionSection
        section={section}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );

    assertNoNestedInteractiveElements(container);
    const sectionEl = container.querySelector('section[data-collection-layout="grid"]');
    expect(sectionEl).toBeInTheDocument();

    const gridTrack = sectionEl?.querySelector('[data-collection-track="grid"]');
    expect(gridTrack).toBeInTheDocument();
    expect(gridTrack).toHaveClass('grid-cols-2');
    expect(gridTrack?.querySelectorAll('[data-collection-item]')).toHaveLength(5);

    // Every item action works in grid layout
    await user.click(screen.getByRole('button', { name: /^Dành hết xuân thì/i }));
    expect(handlers.onOpenEmbed).toHaveBeenCalledWith(sampleItems[0]);

    await user.click(screen.getByRole('button', { name: /^My best Achievement/i }));
    expect(handlers.onOpenFilePreview).toHaveBeenCalledWith(sampleItems[1]);

    await user.click(screen.getByRole('button', { name: /^GitHub/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://github.com/ths04mdat',
      '_blank',
      'noopener,noreferrer',
    );

    await user.click(screen.getByRole('button', { name: /Copy email/i }));
    expect(writeTextSpy).toHaveBeenCalledWith('dat@alolan.dev');
    expect(handlers.onCopyToast).toHaveBeenCalled();

    // Commerce badge & price visible + 3-dot Share isolated
    expect(screen.getByText('199.000₫')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Share Alolan Charm' }));
    expect(handlers.onShare).toHaveBeenCalledWith(sampleItems[4]);
  });

  it('renders carousel layout with horizontal snap strip, peeking cards, Next/Prev controls, counter, and preserved actions', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();

    const section: Section = {
      id: 'sec-carousel',
      title: 'Featured Carousel',
      layout: 'carousel',
      items: sampleItems.slice(0, 3),
    };

    const { container, rerender } = render(
      <CollectionSection
        section={section}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );

    assertNoNestedInteractiveElements(container);
    const sectionEl = container.querySelector('section[data-collection-layout="carousel"]');
    expect(sectionEl).toBeInTheDocument();

    const track = sectionEl?.querySelector('[data-collection-track="carousel"]');
    expect(track).toHaveClass('overflow-x-auto', 'snap-x', 'snap-mandatory');
    expect(track?.querySelectorAll('[data-collection-item]')).toHaveLength(3);

    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    const nextBtn = screen.getByRole('button', { name: /next item/i });
    const prevBtn = screen.getByRole('button', { name: /previous item/i });

    await user.click(nextBtn);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    await user.click(nextBtn);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();

    await user.click(prevBtn);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Dành hết xuân thì/i }));
    expect(handlers.onOpenEmbed).toHaveBeenCalledWith(sampleItems[0]);

    await user.click(screen.getByRole('button', { name: 'Share GitHub' }));
    expect(handlers.onShare).toHaveBeenCalledWith(sampleItems[2]);

    // 1-item carousel hides Next/Prev controls cleanly
    rerender(
      <CollectionSection
        section={{ ...section, items: [sampleItems[0]] }}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );
    expect(screen.queryByRole('button', { name: /next item/i })).toBeNull();
  });

  it('renders showcase layout with hero item on top and remaining items in a 2-column shelf (and hero-only for 1 item)', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();

    const section: Section = {
      id: 'sec-showcase',
      title: 'Spotlight Showcase',
      layout: 'showcase',
      items: sampleItems.slice(0, 3),
    };

    const { container, rerender } = render(
      <CollectionSection
        section={section}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );

    assertNoNestedInteractiveElements(container);
    const sectionEl = container.querySelector('section[data-collection-layout="showcase"]');
    expect(sectionEl).toBeInTheDocument();

    const heroEl = sectionEl?.querySelector('[data-showcase-hero="true"]') as HTMLElement;
    expect(heroEl).toBeInTheDocument();
    expect(within(heroEl).getByText('Dành hết xuân thì để chờ em...')).toBeInTheDocument();

    const shelfEl = sectionEl?.querySelector('[data-showcase-shelf="true"]') as HTMLElement;
    expect(shelfEl).toBeInTheDocument();
    expect(shelfEl).toHaveClass('grid-cols-2');
    expect(within(shelfEl).getByText('My best Achievement')).toBeInTheDocument();
    expect(within(shelfEl).getByText('GitHub')).toBeInTheDocument();

    // Hero embed click & shelf share click both work
    await user.click(within(heroEl).getByRole('button', { name: /^Dành hết xuân thì/i }));
    expect(handlers.onOpenEmbed).toHaveBeenCalledWith(sampleItems[0]);

    await user.click(within(shelfEl).getByRole('button', { name: 'Share GitHub' }));
    expect(handlers.onShare).toHaveBeenCalledWith(sampleItems[2]);

    // 1-item showcase renders only hero without shelf
    rerender(
      <CollectionSection
        section={{ ...section, items: [sampleItems[0]] }}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );
    expect(container.querySelector('[data-showcase-hero="true"]')).toBeInTheDocument();
    expect(container.querySelector('[data-showcase-shelf="true"]')).toBeNull();
  });

  it.each(['list', 'grid', 'carousel', 'showcase'] as CollectionLayout[])(
    'handles 0 visible items in "%s" layout: returns null when locked and renders empty state safely when unlocked',
    (layout) => {
      const handlers = makeHandlers();
      const emptySection: Section = {
        id: `sec-empty-${layout}`,
        title: `Empty ${layout}`,
        layout,
        items: [],
      };

      const { container, rerender } = render(
        <CollectionSection
          section={emptySection}
          fallbackOwnerName="Minh Đạt"
          isUnlocked={false}
          {...handlers}
        />,
      );
      expect(container.firstChild).toBeNull();

      rerender(
        <CollectionSection
          section={emptySection}
          fallbackOwnerName="Minh Đạt"
          isUnlocked={true}
          {...handlers}
        />,
      );
      expect(container.querySelector(`section[data-collection-layout="${layout}"]`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: `Empty ${layout}`, level: 3 })).toBeInTheDocument();
    },
  );

  it('preserves Event (.ics), Contact (.vcf), Divider, and Text blocks inside grid and showcase layouts without nested buttons', async () => {
    const user = userEvent.setup();
    const handlers = makeHandlers();
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-file');
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlSpy,
      configurable: true,
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const futureIso = new Date(Date.now() + 3 * 86400 * 1000).toISOString();
    const mixedSection: Section = {
      id: 'sec-mixed',
      title: 'Mixed Blocks',
      layout: 'grid',
      items: [
        {
          id: 'evt-1',
          title: 'Aurora Meetup',
          displayMode: 'classic',
          contentType: 'event',
          actionType: 'ics',
          eventMeta: { startIso: futureIso, location: 'Hanoi' },
        },
        {
          id: 'cnt-1',
          title: 'Card Contact',
          displayMode: 'classic',
          contentType: 'contact',
          actionType: 'vcard',
          contactMeta: { name: 'Minh Đạt', email: 'dat@example.com' },
        },
        {
          id: 'div-1',
          title: 'Divider',
          displayMode: 'classic',
          contentType: 'divider',
          actionType: 'none',
        },
        {
          id: 'txt-1',
          title: 'Note',
          textBody: 'Collection announcement body',
          displayMode: 'classic',
          contentType: 'text',
          actionType: 'none',
        },
      ],
    };

    const { container } = render(
      <CollectionSection
        section={mixedSection}
        fallbackOwnerName="Minh Đạt"
        isUnlocked={false}
        {...handlers}
      />,
    );

    assertNoNestedInteractiveElements(container);
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.getByText('Collection announcement body')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add to Calendar \(\.ics\)/i }));
    await user.click(screen.getByRole('button', { name: /Save Contact \(\.vcf\)/i }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
    expect(clickSpy).toHaveBeenCalledTimes(2);
  });

  it('cycles station badge colors through red -> blue -> yellow -> green -> pink -> orange -> purple -> red when lineColor is omitted', () => {
    const expected = ['red', 'blue', 'yellow', 'green', 'pink', 'orange', 'purple', 'red'];
    const handlers = makeHandlers();

    expected.forEach((expectedColor, idx) => {
      const { container, unmount } = render(
        <CollectionSection
          section={{
            id: `sec-cycle-${idx}`,
            lineCode: String(idx + 1).padStart(2, '0'),
            title: `Station ${idx + 1}`,
            items: [sampleItems[0]],
          }}
          sectionIndex={idx}
          fallbackOwnerName="Minh Đạt"
          isUnlocked={false}
          {...handlers}
        />,
      );
      const badge = container.querySelector('[data-station-line-badge]');
      expect(badge).toHaveAttribute('data-line-color', expectedColor);
      unmount();
    });
  });
});
