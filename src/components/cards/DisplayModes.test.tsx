import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resolveAssetUrl } from '../../lib/configValidation';
import type { LinkItem } from '../../types/config';
import { ClassicCard } from './ClassicCard';
import { FeaturedCard } from './FeaturedCard';
import { CardsFanCard } from './CardsFanCard';
import { GridBentoCard } from './GridBentoCard';
import { CarouselCard } from './CarouselCard';
import { ProfileHighlightCard } from './ProfileHighlightCard';
import { SingleSpotlightCard } from './SingleSpotlightCard';

afterEach(cleanup);

function assertNoNestedInteractiveElements(container: HTMLElement) {
  expect(container.querySelectorAll('button button, a button, button a')).toHaveLength(0);
}

describe('All 7 Unlocked Display Mode Cards', () => {
  describe('ClassicCard', () => {
    const facebookItem: LinkItem = {
      id: 'item-facebook',
      title: 'Facebook',
      url: 'https://www.facebook.com/mdatchuyenhoa',
      displayMode: 'classic',
      contentType: 'social',
      actionType: 'link',
      thumbnailUrl: './assets/media/facebook.jpeg',
    };

    const githubItem: LinkItem = {
      id: 'item-github',
      title: 'GitHub',
      url: 'https://github.com/ths04mdat',
      displayMode: 'classic',
      contentType: 'link',
      actionType: 'link',
      icon: 'github',
    };

    it('renders circular thumbnail, centered title, activates on main click, and isolates 3-dot Share click', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <ClassicCard item={facebookItem} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(container.querySelector('[data-display-mode="classic"]')).toBeInTheDocument();

      const img = container.querySelector('img');
      expect(img).not.toBeNull();
      expect(img).toHaveAttribute('src', resolveAssetUrl('./assets/media/facebook.jpeg'));

      const mainButton = screen.getByRole('button', { name: 'Facebook' });
      await user.click(mainButton);
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledWith(facebookItem);

      const shareButton = screen.getByRole('button', { name: 'Share Facebook' });
      await user.click(shareButton);
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onShare).toHaveBeenCalledWith(facebookItem);
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    it('renders pastel Ressha illustration when thumbnailUrl is absent, monochrome icon when resshaId is none, plus badgeText and footerMeta', () => {
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container, rerender } = render(
        <ClassicCard
          item={{ ...githubItem, resshaId: 'diesel-utility' }}
          onActivate={onActivate}
          onShare={onShare}
          badgeText="Open Source"
          footerMeta={<button type="button">Copy handle</button>}
        />,
      );

      assertNoNestedInteractiveElements(container);
      const resshaImg = container.querySelector('img');
      expect(resshaImg).not.toBeNull();
      expect(resshaImg).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/toqger/ressha/diesel-utility.webp'),
      );
      expect(screen.getByText('Open Source')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Copy handle' })).toBeInTheDocument();

      rerender(
        <ClassicCard
          item={{ ...githubItem, resshaId: 'none' }}
          onActivate={onActivate}
          onShare={onShare}
        />,
      );
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('[data-classic-icon="github"] svg')).toBeInTheDocument();
    });

    it('prioritizes custom photo thumbnailUrl over resshaId when both are provided', () => {
      const { container } = render(
        <ClassicCard
          item={{ ...facebookItem, resshaId: 'blue-shinkansen' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const img = container.querySelector('img');
      expect(img).toHaveAttribute('src', resolveAssetUrl('./assets/media/facebook.jpeg'));
    });

    it('renders safe fallback without img when thumbnailUrl is unsafe and falls back to icon slot when icon is present', () => {
      const { container, rerender } = render(
        <ClassicCard
          item={{ ...facebookItem, thumbnailUrl: 'javascript:alert(1)' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('[data-visual-kind="icon"]')).toBeInTheDocument();

      rerender(
        <ClassicCard
          item={{ ...facebookItem, thumbnailUrl: 'javascript:alert(1)', icon: 'github' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('[data-classic-icon="github"]')).toBeInTheDocument();
    });
  });

  describe('FeaturedCard', () => {
    const instagramItem: LinkItem = {
      id: 'item-instagram',
      title: 'Instagram',
      subtitle: '@ths04.mdat__',
      url: 'https://www.instagram.com/ths04.mdat__',
      displayMode: 'featured',
      contentType: 'social',
      actionType: 'link',
      thumbnailUrl: './assets/media/instagram-featured.jpeg',
    };

    it('renders 16:9 inset media, bottom chin title, badge, and isolates 3-dot Share button', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <FeaturedCard
          item={instagramItem}
          onActivate={onActivate}
          onShare={onShare}
          badgeText="Featured"
        />,
      );

      assertNoNestedInteractiveElements(container);
      expect(container.querySelector('[data-display-mode="featured"]')).toBeInTheDocument();

      const img = container.querySelector('img');
      expect(img).toHaveAttribute('src', resolveAssetUrl('./assets/media/instagram-featured.jpeg'));
      expect(screen.getByText('Featured')).toBeInTheDocument();
      expect(screen.getByText('@ths04.mdat__')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^Instagram/i }));
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledWith(instagramItem);

      await user.click(screen.getByRole('button', { name: 'Share Instagram' }));
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    it('renders Ressha train illustration when media is missing and fallback frame when resshaId is none', () => {
      const { container, rerender } = render(
        <FeaturedCard
          item={{ ...instagramItem, thumbnailUrl: undefined, mediaItems: [], resshaId: 'hyper-gold' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      const img = container.querySelector('img');
      expect(img).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/toqger/ressha/hyper-gold.webp'),
      );

      rerender(
        <FeaturedCard
          item={{ ...instagramItem, thumbnailUrl: undefined, mediaItems: [], resshaId: 'none' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('[data-fallback="true"]')).toBeInTheDocument();
    });
  });

  describe('CardsFanCard', () => {
    const biereItem: LinkItem = {
      id: 'item-biere',
      title: 'bière',
      subtitle: 'YouTube · Bùi Công Nam - Topic',
      url: 'https://youtube.com/playlist?list=PLKbdNhcZupNOQKh0SsXVhn1m6VMlJsdyf',
      displayMode: 'cards',
      contentType: 'media',
      actionType: 'link',
      platformBadge: 'youtube',
      thumbnailUrl: './assets/media/biere-front.jpg',
      mediaItems: [
        { id: 'biere-front', imageUrl: './assets/media/biere-front.jpg' },
        { id: 'biere-left', imageUrl: './assets/media/biere-left.jpg' },
        { id: 'biere-right', imageUrl: './assets/media/biere-right.jpg' },
      ],
    };

    it('renders fanned 3-layer media stack with subtitle and isolates Share button', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <CardsFanCard item={biereItem} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(container.querySelector('.tq-fan-stage')).toBeInTheDocument();
      expect(container.querySelector('.tq-fan-front')).toBeInTheDocument();
      expect(container.querySelector('.tq-fan-left')).toBeInTheDocument();
      expect(container.querySelector('.tq-fan-right')).toBeInTheDocument();

      const imgs = container.querySelectorAll('img');
      expect(imgs).toHaveLength(3);
      const srcs = Array.from(imgs).map((img) => img.getAttribute('src'));
      expect(srcs).toContain(resolveAssetUrl('./assets/media/biere-front.jpg'));
      expect(srcs).toContain(resolveAssetUrl('./assets/media/biere-left.jpg'));
      expect(srcs).toContain(resolveAssetUrl('./assets/media/biere-right.jpg'));

      expect(screen.getByText('YouTube · Bùi Công Nam - Topic')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^bière/i }));
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledWith(biereItem);

      await user.click(screen.getByRole('button', { name: 'Share bière' }));
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    it('renders gracefully with only 1 thumbnail by showing Buttercream fallback side cards', () => {
      const singleThumbItem: LinkItem = {
        id: 'single-thumb-cards',
        title: 'Solo Cover',
        url: 'https://example.com/solo',
        displayMode: 'cards',
        contentType: 'media',
        thumbnailUrl: './assets/media/spotify-1.jpeg',
      };

      const { container } = render(
        <CardsFanCard item={singleThumbItem} onActivate={vi.fn()} onShare={vi.fn()} />,
      );

      const frontImg = container.querySelector('.tq-fan-front img');
      expect(frontImg).toHaveAttribute('src', resolveAssetUrl('./assets/media/spotify-1.jpeg'));
      expect(container.querySelector('[data-fallback-side="left"]')).toBeInTheDocument();
      expect(container.querySelector('[data-fallback-side="right"]')).toBeInTheDocument();
    });

    it('renders gracefully with 0 thumbnails and shows overflow badge when more than 3 items exist', () => {
      const zeroThumb = {
        ...biereItem,
        thumbnailUrl: undefined,
        mediaItems: [],
        resshaId: 'none' as const,
      };
      const { container, rerender } = render(
        <CardsFanCard item={zeroThumb} onActivate={vi.fn()} onShare={vi.fn()} />,
      );

      expect(container.querySelector('.tq-fan-front img')).toBeNull();
      expect(container.querySelector('[data-fallback="true"]')).toBeInTheDocument();
      expect(container.querySelector('[data-fallback-side="left"]')).toBeInTheDocument();
      expect(container.querySelector('[data-fallback-side="right"]')).toBeInTheDocument();

      rerender(
        <CardsFanCard
          item={{
            ...biereItem,
            mediaItems: [
              { id: '1', imageUrl: './assets/media/biere-front.jpg' },
              { id: '2', imageUrl: './assets/media/biere-left.jpg' },
              { id: '3', imageUrl: './assets/media/biere-right.jpg' },
              { id: '4', imageUrl: './assets/media/spotify-1.jpeg' },
              { id: '5', imageUrl: './assets/media/spotify-2.jpeg' },
            ],
          }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(screen.getByText('+2')).toBeInTheDocument();
    });
  });

  describe('GridBentoCard', () => {
    const threeTileGrid: LinkItem = {
      id: 'grid-3',
      title: 'Bento Highlights',
      url: 'https://example.com/bento',
      displayMode: 'grid',
      contentType: 'media',
      mediaItems: [
        { id: 'g1', imageUrl: './assets/media/biere-front.jpg', caption: 'Main Track', url: 'https://example.com/t1' },
        { id: 'g2', imageUrl: './assets/media/biere-left.jpg', caption: 'Side A', url: 'https://example.com/t2' },
        { id: 'g3', imageUrl: './assets/media/biere-right.jpg', caption: 'Side B' },
      ],
    };

    it('renders 3-item 1-large + 2-stacked bento layout and forwards tile subUrl on click', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <GridBentoCard item={threeTileGrid} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      const bentoContainer = container.querySelector('[data-grid-layout="bento-3"]');
      expect(bentoContainer).toBeInTheDocument();

      const tiles = container.querySelectorAll('[data-grid-tile]');
      expect(tiles).toHaveLength(3);
      expect(tiles[0]).toHaveClass('row-span-2');

      await user.click(tiles[1]);
      expect(onActivate).toHaveBeenCalledWith(threeTileGrid, 'https://example.com/t2');

      await user.click(tiles[2]);
      expect(onActivate).toHaveBeenCalledWith(threeTileGrid, undefined);

      await user.click(screen.getByRole('button', { name: 'Share Bento Highlights' }));
      expect(onShare).toHaveBeenCalledTimes(1);
    });

    it('renders 6 items without dropping or truncating any tile (zero item cap)', () => {
      const sixTileGrid: LinkItem = {
        ...threeTileGrid,
        id: 'grid-6',
        title: 'Six Tile Grid',
        mediaItems: [
          { id: '1', imageUrl: './assets/media/biere-front.jpg', caption: 'Tile 1' },
          { id: '2', imageUrl: './assets/media/biere-left.jpg', caption: 'Tile 2' },
          { id: '3', imageUrl: './assets/media/biere-right.jpg', caption: 'Tile 3' },
          { id: '4', imageUrl: './assets/media/spotify-1.jpeg', caption: 'Tile 4' },
          { id: '5', imageUrl: './assets/media/spotify-2.jpeg', caption: 'Tile 5' },
          { id: '6', imageUrl: './assets/media/spotify-3.jpeg', caption: 'Tile 6' },
        ],
      };

      const { container } = render(
        <GridBentoCard item={sixTileGrid} onActivate={vi.fn()} onShare={vi.fn()} />,
      );

      const tiles = container.querySelectorAll('[data-grid-tile]');
      expect(tiles).toHaveLength(6);
      for (let i = 1; i <= 6; i++) {
        expect(screen.getByText(`Tile ${i}`)).toBeInTheDocument();
      }
    });

    it('sanitizes unsafe tile subUrl and renders 1-thumbnail fallback cleanly', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();

      const unsafeTileGrid: LinkItem = {
        ...threeTileGrid,
        mediaItems: [
          { id: 'unsafe', imageUrl: './assets/media/spotify-1.jpeg', caption: 'Unsafe', url: 'javascript:alert(1)' },
        ],
      };

      const { container, rerender } = render(
        <GridBentoCard item={unsafeTileGrid} onActivate={onActivate} onShare={vi.fn()} />,
      );

      await user.click(container.querySelector('[data-grid-tile="0"]') as HTMLElement);
      expect(onActivate).toHaveBeenCalledWith(unsafeTileGrid, undefined);

      rerender(
        <GridBentoCard
          item={{ ...threeTileGrid, thumbnailUrl: './assets/media/spotify-2.jpeg', mediaItems: [] }}
          onActivate={onActivate}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelectorAll('[data-grid-tile]')).toHaveLength(1);
    });

    it('resolves default Ressha train when mediaItems/thumbnailUrl are empty and renders fallback frame when resshaId is none', () => {
      const { container, rerender } = render(
        <GridBentoCard
          item={{ ...threeTileGrid, thumbnailUrl: undefined, mediaItems: [] }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/toqger/ressha/yellow-commuter.webp'),
      );

      rerender(
        <GridBentoCard
          item={{ ...threeTileGrid, thumbnailUrl: undefined, mediaItems: [], resshaId: 'none' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelector('[data-grid-fallback="true"]')).toBeInTheDocument();
    });
  });

  describe('CarouselCard', () => {
    const fiveSlideCarousel: LinkItem = {
      id: 'carousel-5',
      title: 'Tour Snapshots',
      url: 'https://example.com/tour',
      displayMode: 'carousel',
      contentType: 'media',
      mediaItems: [
        { id: 's1', imageUrl: './assets/media/spotify-1.jpeg', caption: 'Slide One', url: 'https://example.com/s1' },
        { id: 's2', imageUrl: './assets/media/spotify-2.jpeg', caption: 'Slide Two', url: 'https://example.com/s2' },
        { id: 's3', imageUrl: './assets/media/spotify-3.jpeg', caption: 'Slide Three', url: 'https://example.com/s3' },
        { id: 's4', imageUrl: './assets/media/biere-front.jpg', caption: 'Slide Four', url: 'https://example.com/s4' },
        { id: 's5', imageUrl: './assets/media/biere-left.jpg', caption: 'Slide Five', url: 'https://example.com/s5' },
      ],
    };

    it('renders all 5 slides, updates active index on Next/Prev and dots, and passes slide url on click', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <CarouselCard item={fiveSlideCarousel} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      const slides = container.querySelectorAll('[data-carousel-slide]');
      expect(slides).toHaveLength(5);

      const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
      const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });
      const dot4 = screen.getByRole('button', { name: 'Go to slide 4' });
      expect(dot1).toHaveAttribute('aria-current', 'true');

      await user.click(screen.getByRole('button', { name: 'Next slide' }));
      expect(dot2).toHaveAttribute('aria-current', 'true');
      expect(dot1).not.toHaveAttribute('aria-current', 'true');

      await user.click(screen.getByRole('button', { name: 'Previous slide' }));
      expect(dot1).toHaveAttribute('aria-current', 'true');

      await user.click(dot4);
      expect(dot4).toHaveAttribute('aria-current', 'true');
      expect(slides[3]).toHaveAttribute('data-active', 'true');

      await user.click(slides[3]);
      expect(onActivate).toHaveBeenCalledWith(fiveSlideCarousel, 'https://example.com/s4');

      await user.click(screen.getByRole('button', { name: 'Share Tour Snapshots' }));
      expect(onShare).toHaveBeenCalledTimes(1);
    });

    it('resolves default Ressha train when media is empty and renders fallback frame when resshaId is none', () => {
      const { container, rerender } = render(
        <CarouselCard
          item={{ ...fiveSlideCarousel, thumbnailUrl: undefined, mediaItems: [] }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/toqger/ressha/yellow-commuter.webp'),
      );

      rerender(
        <CarouselCard
          item={{ ...fiveSlideCarousel, thumbnailUrl: undefined, mediaItems: [], resshaId: 'none' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelector('[data-carousel-fallback="true"]')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Next slide' })).toBeNull();
    });
  });

  describe('ProfileHighlightCard', () => {
    const profileItem: LinkItem = {
      id: 'profile-ig',
      title: 'Minh Đạt IG',
      url: 'https://instagram.com/ths04.mdat__',
      displayMode: 'profile',
      contentType: 'social',
      platformBadge: 'instagram',
      thumbnailUrl: './assets/media/avatar.gif',
      mediaItems: [
        { id: 'p1', imageUrl: './assets/media/instagram-featured.jpeg' },
        { id: 'p2', imageUrl: './assets/media/facebook.jpeg' },
        { id: 'p3', imageUrl: './assets/media/tiktok.jpeg' },
      ],
      profileMeta: {
        handle: 'ths04.mdat__',
        bio: 'Morning coffee & winter beats',
        stats: '168 followers · 42 posts',
        avatarUrl: './assets/media/avatar.gif',
        ctaLabel: 'Follow',
      },
    };

    it('renders 3-tile banner, overlapping avatar, handle/bio/stats, CTA pill, and Share isolation', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <ProfileHighlightCard item={profileItem} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      const bannerTiles = container.querySelector('[data-profile-banner="tiles"]');
      expect(bannerTiles).toBeInTheDocument();
      expect(bannerTiles?.querySelectorAll('img')).toHaveLength(3);

      expect(screen.getByText('@ths04.mdat__')).toBeInTheDocument();
      expect(screen.getByText('Morning coffee & winter beats')).toBeInTheDocument();
      expect(screen.getByText('168 followers · 42 posts')).toBeInTheDocument();

      const avatar = screen.getByRole('img', { name: 'Minh Đạt IG' });
      expect(avatar).toHaveAttribute('src', resolveAssetUrl('./assets/media/avatar.gif'));

      const cta = screen.getByRole('button', { name: 'Follow' });
      await user.click(cta);
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledWith(profileItem);

      await user.click(screen.getByRole('button', { name: 'Share Minh Đạt IG' }));
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    it('renders Buttercream Aurora fallback banner when mediaItems is empty', () => {
      const { container } = render(
        <ProfileHighlightCard
          item={{
            ...profileItem,
            mediaItems: [],
            profileMeta: { ...profileItem.profileMeta, ctaLabel: 'Visit' },
          }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(container.querySelector('[data-profile-banner="fallback"]')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Visit' })).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Minh Đạt IG' })).toBeInTheDocument();
    });
  });

  describe('SingleSpotlightCard', () => {
    const fourPostSpotlight: LinkItem = {
      id: 'single-4',
      title: 'Featured Moments',
      url: 'https://example.com/moments',
      displayMode: 'single',
      contentType: 'media',
      mediaItems: [
        { id: 'm1', imageUrl: './assets/media/spotify-1.jpeg', caption: 'Post Alpha', url: 'https://example.com/p1' },
        { id: 'm2', imageUrl: './assets/media/spotify-2.jpeg', caption: 'Post Beta', url: 'https://example.com/p2' },
        { id: 'm3', imageUrl: './assets/media/spotify-3.jpeg', caption: 'Post Gamma', url: 'https://example.com/p3' },
        { id: 'm4', imageUrl: './assets/media/yt-playlist-2.jpeg', caption: 'Post Delta', url: 'https://example.com/p4' },
      ],
    };

    it('renders centered 1:1 spotlight and switches image and caption cleanly across all 4 posts', async () => {
      const user = userEvent.setup();
      const onActivate = vi.fn();
      const onShare = vi.fn();

      const { container } = render(
        <SingleSpotlightCard item={fourPostSpotlight} onActivate={onActivate} onShare={onShare} />,
      );

      assertNoNestedInteractiveElements(container);
      expect(container.querySelector('[data-display-mode="single"]')).toBeInTheDocument();

      const spotlightViewport = container.querySelector('[data-spotlight-viewport="true"]');
      expect(spotlightViewport).toHaveClass('aspect-square');

      expect(screen.getByText('Post Alpha')).toBeInTheDocument();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/media/spotify-1.jpeg'),
      );

      const dot1 = screen.getByRole('button', { name: 'View post 1' });
      const dot2 = screen.getByRole('button', { name: 'View post 2' });
      const dot3 = screen.getByRole('button', { name: 'View post 3' });
      const dot4 = screen.getByRole('button', { name: 'View post 4' });
      expect(dot1).toHaveAttribute('aria-current', 'true');

      await user.click(dot2);
      expect(dot2).toHaveAttribute('aria-current', 'true');
      expect(screen.getByText('Post Beta')).toBeInTheDocument();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/media/spotify-2.jpeg'),
      );

      await user.click(dot3);
      expect(dot3).toHaveAttribute('aria-current', 'true');
      expect(screen.getByText('Post Gamma')).toBeInTheDocument();

      await user.click(dot4);
      expect(dot4).toHaveAttribute('aria-current', 'true');
      expect(screen.getByText('Post Delta')).toBeInTheDocument();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/media/yt-playlist-2.jpeg'),
      );

      await user.click(spotlightViewport as HTMLElement);
      expect(onActivate).toHaveBeenCalledWith(fourPostSpotlight, 'https://example.com/p4');

      await user.click(screen.getByRole('button', { name: 'Share Featured Moments' }));
      expect(onShare).toHaveBeenCalledTimes(1);
    });

    it('resolves default Ressha train when media is empty and renders fallback when resshaId is none', () => {
      const { container, rerender } = render(
        <SingleSpotlightCard
          item={{ ...fourPostSpotlight, thumbnailUrl: undefined, mediaItems: [] }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );

      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        resolveAssetUrl('./assets/toqger/ressha/yellow-commuter.webp'),
      );

      rerender(
        <SingleSpotlightCard
          item={{ ...fourPostSpotlight, thumbnailUrl: undefined, mediaItems: [], resshaId: 'none' }}
          onActivate={vi.fn()}
          onShare={vi.fn()}
        />,
      );
      expect(container.querySelector('[data-fallback="true"]')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'View post 1' })).toBeNull();
    });
  });
});
