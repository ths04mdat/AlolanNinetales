import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resolveAssetUrl } from '../../lib/configValidation';
import { ProfileHeader } from './ProfileHeader';
import type { HeaderShape, HeaderStyle, ProfileIdentity, SocialLink } from '../../types/config';

afterEach(cleanup);

const BASE_PROFILE: ProfileIdentity = {
  displayName: 'Minh Đạt',
  handle: 'mdat.ths04',
  bio: "bạc 'hà' xỉu",
  avatarUrl: './assets/media/avatar.gif',
  pageTitle: 'Minh Đạt (@mdat.ths04) · Rainbow Line Express',
  headerStyle: 'classic',
  headerShape: 'lobe',
};

const SEED_SOCIALS: SocialLink[] = [
  {
    id: 'social-instagram',
    platform: 'instagram',
    url: 'https://instagram.com/ths04.mdat__',
    label: 'Instagram',
  },
  {
    id: 'social-facebook',
    platform: 'facebook',
    url: 'https://www.facebook.com/mdatchuyenhoa',
    label: 'Facebook',
  },
  {
    id: 'social-tiktok',
    platform: 'tiktok',
    url: 'https://tiktok.com/@ths04.mdat__',
    label: 'TikTok',
  },
  {
    id: 'social-youtube',
    platform: 'youtube',
    url: 'https://www.youtube.com/channel/UCi3GeTmqiImBannM0-dm-zA',
    label: 'YouTube',
  },
  {
    id: 'social-threads',
    platform: 'threads',
    url: 'https://www.threads.com/ths04.mdat__',
    label: 'Threads',
  },
];

describe('ProfileHeader', () => {
  it('renders displayName h1, bio h2, all 5 safe social links, and clickable followers pill', async () => {
    const user = userEvent.setup();
    const onOpenFollowers = vi.fn();

    render(
      <ProfileHeader
        profile={BASE_PROFILE}
        socials={SEED_SOCIALS}
        totalFollowers={283}
        onOpenFollowers={onOpenFollowers}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Minh Đạt' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: "bạc 'hà' xỉu" })).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(5);
    for (const social of SEED_SOCIALS) {
      const link = screen.getByRole('link', { name: social.label ?? social.platform });
      expect(link).toHaveAttribute('href', social.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }

    const followersButton = screen.getByRole('button', { name: /283 followers/i });
    expect(followersButton).toBeInTheDocument();
    await user.click(followersButton);
    expect(onOpenFollowers).toHaveBeenCalledTimes(1);
  });

  it('filters out unsafe social link schemes', () => {
    const socialsWithUnsafe: SocialLink[] = [
      ...SEED_SOCIALS,
      {
        id: 'unsafe-social',
        platform: 'globe',
        url: 'javascript:alert(1)',
        label: 'Evil Link',
      },
    ];

    render(
      <ProfileHeader
        profile={BASE_PROFILE}
        socials={socialsWithUnsafe}
        totalFollowers={283}
        onOpenFollowers={vi.fn()}
      />,
    );

    expect(screen.queryByRole('link', { name: 'Evil Link' })).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(5);
  });

  it.each<HeaderStyle>(['classic', 'hero', 'banner', 'cutout', 'shape'])(
    'renders unlocked headerStyle "%s" with structural marker',
    (style) => {
      const { container } = render(
        <ProfileHeader
          profile={{
            ...BASE_PROFILE,
            headerStyle: style,
            heroUrl: './assets/media/instagram-featured.jpeg',
            bannerUrl: './assets/media/biere-front.jpg',
          }}
          socials={SEED_SOCIALS}
          totalFollowers={283}
          onOpenFollowers={vi.fn()}
        />,
      );

      const header = container.querySelector('[data-header-style]');
      expect(header).toHaveAttribute('data-header-style', style);
      expect(container.querySelector('[data-toqger-art="header-arch"]')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Minh Đạt' })).toBeInTheDocument();
    },
  );

  it.each<HeaderShape>(['lobe', 'squircle', 'arch', 'flower', 'hexagon', 'star'])(
    'applies shape class and data marker when headerStyle is "shape" and headerShape is "%s"',
    (shape) => {
      const { container } = render(
        <ProfileHeader
          profile={{
            ...BASE_PROFILE,
            headerStyle: 'shape',
            headerShape: shape,
          }}
          socials={SEED_SOCIALS}
          totalFollowers={283}
          onOpenFollowers={vi.fn()}
        />,
      );

      const header = container.querySelector('[data-header-style="shape"]');
      expect(header).toBeInTheDocument();
      const shapeFrame = container.querySelector(`[data-header-shape="${shape}"]`);
      expect(shapeFrame).toBeInTheDocument();
      expect(shapeFrame).toHaveClass(`tq-shape-${shape}`);
    },
  );

  it('renders banner style gracefully with Buttercream Aurora fallback cover when bannerUrl is undefined', () => {
    const { container } = render(
      <ProfileHeader
        profile={{
          ...BASE_PROFILE,
          headerStyle: 'banner',
          bannerUrl: undefined,
        }}
        socials={SEED_SOCIALS}
        totalFollowers={283}
        onOpenFollowers={vi.fn()}
      />,
    );

    expect(container.querySelector('[data-header-style="banner"]')).toBeInTheDocument();
    expect(container.querySelector('[data-banner-fallback="true"]')).toBeInTheDocument();
    // Avatar still renders cleanly over the banner border
    const avatar = screen.getByRole('img', { name: 'Minh Đạt' });
    expect(avatar).toHaveAttribute('src', resolveAssetUrl('./assets/media/avatar.gif'));
  });

  it('renders hero style using avatarUrl fallback when heroUrl is undefined', () => {
    const { container } = render(
      <ProfileHeader
        profile={{
          ...BASE_PROFILE,
          headerStyle: 'hero',
          heroUrl: undefined,
        }}
        socials={SEED_SOCIALS}
        totalFollowers={283}
        onOpenFollowers={vi.fn()}
      />,
    );

    expect(container.querySelector('[data-header-style="hero"]')).toBeInTheDocument();
    const heroImg = screen.getByRole('img', { name: 'Minh Đạt' });
    expect(heroImg).toHaveAttribute('src', resolveAssetUrl('./assets/media/avatar.gif'));
  });
});
