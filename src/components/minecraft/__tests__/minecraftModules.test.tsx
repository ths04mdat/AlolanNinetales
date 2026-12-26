import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SocialLink, StatusEffect } from '../../../../shared/schema';
import type { GitHubSnapshot, SpotifyLiveState } from '../../../lib/apiClient';
import * as chalkAudio from '../../../lib/chalkAudio';
import { ChalkDioramaHeader } from '../ChalkDioramaHeader';
import { ChalkHotbar } from '../ChalkHotbar';
import { StatusEffectsBar } from '../StatusEffectsBar';
import { AdvancementToast } from '../AdvancementToast';
import { PortalSwitch } from '../PortalSwitch';
import { LiveWidgetsStrip } from '../LiveWidgetsStrip';

const SAMPLE_SOCIALS: SocialLink[] = [
  { id: 's1', platform: 'instagram', url: 'https://instagram.com/ths04', label: 'Instagram', audience: 'both' },
  { id: 's2', platform: 'github', url: 'https://github.com/ths04mdat', label: 'GitHub', audience: 'both' },
  { id: 's3', platform: 'youtube', url: 'https://youtube.com/@ths04', label: 'YouTube', audience: 'personal' },
  { id: 's4', platform: 'email', url: 'mailto:hello@ths04.id.vn', label: 'Email', audience: 'both' },
];

const SAMPLE_EFFECTS: StatusEffect[] = [
  {
    id: 'builds',
    label: 'Builds',
    motifId: 'crafting-bench',
    tokenVar: '--mc-torch',
    translations: { vi: 'Dự án' },
  },
  {
    id: 'audio',
    label: 'Audio',
    motifId: 'jukebox-disc',
    tokenVar: '--mc-diamond',
    translations: { vi: 'Âm nhạc' },
  },
];

const SAMPLE_SPOTIFY_PLAYING: SpotifyLiveState = {
  isPlaying: true,
  trackName: 'Sweden',
  artistName: 'C418',
  albumArtUrl: 'https://i.scdn.co/image/example',
  trackUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
};

const SAMPLE_SPOTIFY_RECENT: SpotifyLiveState = {
  isPlaying: false,
  trackName: 'Mice on Venus',
  artistName: 'C418',
  trackUrl: 'https://open.spotify.com/track/example-recent',
};

const SAMPLE_GITHUB: GitHubSnapshot = {
  username: 'ths04mdat',
  profileUrl: 'https://github.com/ths04mdat',
  publicRepos: 42,
  followers: 987654,
  topLanguages: ['TypeScript', 'Rust', 'CSS'],
  repos: [
    {
      name: 'howdidwegethere',
      description: 'Nocturne Chalk bio-link hub',
      url: 'https://github.com/ths04mdat/howdidwegethere',
      stars: 128,
      language: 'TypeScript',
    },
  ],
};

function mockReducedMotion(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('ChalkDioramaHeader', () => {
  it('returns null when intensity is off', () => {
    const { container } = render(<ChalkDioramaHeader surface="overworld" intensity="off" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders decorative diorama artwork on overworld when intensity is full', () => {
    const { container } = render(<ChalkDioramaHeader surface="overworld" intensity="full" />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('src', '/assets/chalk/diorama-overworld.webp');
    expect(img).toHaveAttribute('alt', '');
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders subtle voxel corner ticks without diorama artwork on work or subtle mode', () => {
    const { container, rerender } = render(<ChalkDioramaHeader surface="work" intensity="subtle" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('[data-chalk-tick]').length).toBe(4);

    rerender(<ChalkDioramaHeader surface="overworld" intensity="subtle" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelectorAll('[data-chalk-tick]').length).toBe(4);

    rerender(<ChalkDioramaHeader surface="work" intensity="full" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelectorAll('[data-chalk-tick]').length).toBe(4);
  });
});

describe('ChalkHotbar', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders up to 9 semantic external anchor slots and filters invalid URLs', () => {
    const elevenPlusUnsafe: SocialLink[] = [
      ...Array.from({ length: 10 }, (_, idx) => ({
        id: `s-${idx}`,
        platform: 'github',
        url: `https://example.com/${idx}`,
        label: `Link ${idx + 1}`,
        audience: 'both' as const,
      })),
      {
        id: 'unsafe',
        platform: 'globe',
        url: 'javascript:alert(1)',
        label: 'Bad Link',
        audience: 'both',
      },
    ];

    render(<ChalkHotbar socials={elevenPlusUnsafe} soundEnabled={false} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(9);
    for (const [idx, link] of links.entries()) {
      expect(link).toHaveAttribute('href', `https://example.com/${idx}`);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer me');
      expect(link.className).toContain('w-12');
      expect(link.className).toContain('h-12');
      expect(link).toHaveTextContent(String(idx + 1));
    }
    expect(screen.queryByText('Bad Link')).not.toBeInTheDocument();
  });

  it('selects slot 2 on key "2", plays slot sound, and opens it on Enter outside interactive elements', () => {
    const onSlotSelect = vi.fn();
    const onTrackClick = vi.fn();
    const onHotkeyUsed = vi.fn();
    const playSpy = vi.spyOn(chalkAudio, 'playChalkTap').mockImplementation(() => {});

    render(
      <ChalkHotbar
        socials={SAMPLE_SOCIALS}
        soundEnabled
        onSlotSelect={onSlotSelect}
        onTrackClick={onTrackClick}
        onHotkeyUsed={onHotkeyUsed}
      />,
    );

    const links = screen.getAllByRole('link');
    links[1].addEventListener('click', (event) => event.preventDefault());

    fireEvent.keyDown(window, { key: '2' });
    expect(links[1]).toHaveAttribute('data-selected', 'true');
    expect(onSlotSelect).toHaveBeenCalledWith(1, SAMPLE_SOCIALS[1]);
    expect(onHotkeyUsed).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledWith('slot', true);
    expect(screen.getByText(/GitHub/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: '9' });
    expect(links[1]).toHaveAttribute('data-selected', 'true');
    expect(onSlotSelect).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onTrackClick).toHaveBeenCalledWith(SAMPLE_SOCIALS[1]);
  });

  it('does not hijack Enter when focus is already on a button', () => {
    const onTrackClick = vi.fn();

    render(
      <div>
        <button type="button">Other action</button>
        <ChalkHotbar socials={SAMPLE_SOCIALS} soundEnabled={false} onTrackClick={onTrackClick} />
      </div>,
    );

    fireEvent.keyDown(window, { key: '2' });
    const otherButton = screen.getByRole('button', { name: 'Other action' });
    otherButton.focus();
    fireEvent.keyDown(otherButton, { key: 'Enter' });

    expect(onTrackClick).not.toHaveBeenCalled();
  });

  it('ignores hotkeys inside inputs, textareas, selects, contenteditable, and when a dialog is open', () => {
    const onSlotSelect = vi.fn();

    const { rerender } = render(
      <div>
        <input aria-label="Search" />
        <textarea aria-label="Notes" />
        <select aria-label="Choice">
          <option value="a">A</option>
        </select>
        <div aria-label="Editable" contentEditable="true" suppressContentEditableWarning />
        <ChalkHotbar socials={SAMPLE_SOCIALS} soundEnabled={false} onSlotSelect={onSlotSelect} />
      </div>,
    );

    fireEvent.keyDown(screen.getByLabelText('Search'), { key: '2' });
    fireEvent.keyDown(screen.getByLabelText('Notes'), { key: '2' });
    fireEvent.keyDown(screen.getByLabelText('Choice'), { key: '2' });
    fireEvent.keyDown(screen.getByLabelText('Editable'), { key: '2' });
    expect(onSlotSelect).not.toHaveBeenCalled();

    rerender(
      <div>
        <div role="dialog" aria-label="Modal" />
        <ChalkHotbar socials={SAMPLE_SOCIALS} soundEnabled={false} onSlotSelect={onSlotSelect} />
      </div>,
    );

    fireEvent.keyDown(window, { key: '2' });
    expect(onSlotSelect).not.toHaveBeenCalled();
  });

  it('does not arm global Enter on pointer hover, clears armed state on Escape/leave, and ignores isComposing', () => {
    const onSlotSelect = vi.fn();
    const onTrackClick = vi.fn();

    render(
      <ChalkHotbar
        socials={SAMPLE_SOCIALS}
        soundEnabled={false}
        onSlotSelect={onSlotSelect}
        onTrackClick={onTrackClick}
      />,
    );

    const links = screen.getAllByRole('link');
    links[1].addEventListener('click', (event) => event.preventDefault());

    fireEvent.mouseEnter(links[1]);
    expect(links[1]).toHaveAttribute('data-selected', 'true');
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onTrackClick).not.toHaveBeenCalled();

    fireEvent.mouseLeave(links[1]);
    expect(links[1]).toHaveAttribute('data-selected', 'false');

    fireEvent.keyDown(window, { key: '2', isComposing: true });
    expect(onSlotSelect).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: '2' });
    expect(onSlotSelect).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(links[1]).toHaveAttribute('data-selected', 'false');
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onTrackClick).not.toHaveBeenCalled();
  });
});

describe('StatusEffectsBar', () => {
  it('returns null when effects list is empty', () => {
    const { container } = render(
      <StatusEffectsBar effects={[]} activeEffectId={null} onToggleEffect={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('toggles aria-pressed, calls onToggleEffect(id) / onToggleEffect(null), and localizes labels', async () => {
    const user = userEvent.setup();
    const onToggleEffect = vi.fn();

    const { rerender } = render(
      <StatusEffectsBar
        effects={[
          ...SAMPLE_EFFECTS,
          { id: 'bad', label: 'Unsafe', motifId: 'compass', tokenVar: '#ff0000' },
        ]}
        activeEffectId={null}
        locale="vi"
        onToggleEffect={onToggleEffect}
      />,
    );

    const buildsChip = screen.getByRole('button', { name: 'Dự án' });
    const audioChip = screen.getByRole('button', { name: 'Âm nhạc' });
    const badChip = screen.getByRole('button', { name: 'Unsafe' });

    expect(buildsChip).toHaveAttribute('aria-pressed', 'false');
    expect(buildsChip.className).toContain('min-h-11');
    expect(badChip.getAttribute('style')).toContain('var(--mc-torch)');
    expect(badChip.getAttribute('style')).not.toContain('#ff0000');

    await user.click(buildsChip);
    expect(onToggleEffect).toHaveBeenCalledWith('builds');

    rerender(
      <StatusEffectsBar
        effects={SAMPLE_EFFECTS}
        activeEffectId="builds"
        locale="vi"
        onToggleEffect={onToggleEffect}
      />,
    );

    expect(screen.getByRole('button', { name: 'Dự án' })).toHaveAttribute('aria-pressed', 'true');
    expect(audioChip).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('button', { name: 'Dự án' }));
    expect(onToggleEffect).toHaveBeenCalledWith(null);
  });
});

describe('AdvancementToast', () => {
  beforeEach(() => {
    mockReducedMotion(false);
  });

  const payload = {
    id: 'adv-1',
    title: 'Quick Draw',
    description: 'Selected a Hotbar slot with the keyboard.',
    motifId: 'compass' as const,
  };

  it('renders accessible role="status" toast on overworld and dismisses cleanly', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(<AdvancementToast advancement={payload} surface="overworld" onDismiss={onDismiss} />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Quick Draw');
    expect(status).toHaveTextContent('Selected a Hotbar slot with the keyboard.');

    const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
    expect(dismissBtn.className).toContain('min-w-11');
    expect(dismissBtn.className).toContain('min-h-11');
    await user.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('returns null when advancement is null, surface is work, or reduced motion is preferred', () => {
    const { container, rerender } = render(
      <AdvancementToast advancement={null} surface="overworld" onDismiss={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();

    rerender(<AdvancementToast advancement={payload} surface="work" onDismiss={vi.fn()} />);
    expect(container.firstChild).toBeNull();

    mockReducedMotion(true);
    rerender(<AdvancementToast advancement={payload} surface="overworld" onDismiss={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });
});

describe('PortalSwitch', () => {
  it('sets aria-current="page" on active dimension and triggers onSwitch + portal SFX', async () => {
    const user = userEvent.setup();
    const onSwitch = vi.fn();
    const playSpy = vi.spyOn(chalkAudio, 'playChalkTap').mockImplementation(() => {});

    const { rerender } = render(
      <PortalSwitch surface="overworld" soundEnabled onSwitch={onSwitch} />,
    );

    const overworldBtn = screen.getByRole('button', { name: /overworld/i });
    const workBtn = screen.getByRole('button', { name: /crafting bench/i });

    expect(overworldBtn).toHaveAttribute('aria-current', 'page');
    expect(workBtn).not.toHaveAttribute('aria-current');
    expect(overworldBtn.className).toContain('min-h-11');
    expect(workBtn.className).toContain('min-h-11');

    await user.click(overworldBtn);
    expect(onSwitch).not.toHaveBeenCalled();

    await user.click(workBtn);
    expect(onSwitch).toHaveBeenCalledWith('work');
    expect(playSpy).toHaveBeenCalledWith('portal', true);

    rerender(<PortalSwitch surface="work" soundEnabled={false} onSwitch={onSwitch} />);
    expect(screen.getByRole('button', { name: /crafting bench/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('LiveWidgetsStrip', () => {
  it('returns null when both spotify and github are null', () => {
    const { container } = render(
      <LiveWidgetsStrip spotify={null} github={null} surface="overworld" />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('enforces spotifyMode visibility rules', () => {
    const { container, rerender } = render(
      <LiveWidgetsStrip
        spotify={SAMPLE_SPOTIFY_RECENT}
        github={null}
        surface="overworld"
        spotifyMode="now_playing"
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <LiveWidgetsStrip
        spotify={SAMPLE_SPOTIFY_PLAYING}
        github={null}
        surface="overworld"
        spotifyMode="recent"
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <LiveWidgetsStrip
        spotify={SAMPLE_SPOTIFY_PLAYING}
        github={null}
        surface="overworld"
        spotifyMode="now_playing"
      />,
    );
    expect(screen.getByText('Sweden')).toBeInTheDocument();

    rerender(
      <LiveWidgetsStrip
        spotify={SAMPLE_SPOTIFY_RECENT}
        github={null}
        surface="overworld"
        spotifyMode="both"
      />,
    );
    expect(screen.getByText('Mice on Venus')).toBeInTheDocument();
  });

  it('renders semantic external links for Spotify & GitHub and omits follower count', () => {
    const { container } = render(
      <LiveWidgetsStrip
        spotify={SAMPLE_SPOTIFY_PLAYING}
        github={SAMPLE_GITHUB}
        surface="work"
        spotifyMode="both"
      />,
    );

    const spotifyLink = screen.getByRole('link', { name: /sweden/i });
    expect(spotifyLink).toHaveAttribute('href', SAMPLE_SPOTIFY_PLAYING.trackUrl);
    expect(spotifyLink).toHaveAttribute('target', '_blank');
    expect(spotifyLink).toHaveAttribute('rel', 'noopener noreferrer me');

    const profileLink = screen.getByRole('link', { name: /view github/i });
    expect(profileLink).toHaveAttribute('href', SAMPLE_GITHUB.profileUrl);
    expect(profileLink).toHaveAttribute('target', '_blank');
    expect(profileLink).toHaveAttribute('rel', 'noopener noreferrer me');

    const repoLink = screen.getByRole('link', { name: /howdidwegethere/i });
    expect(repoLink).toHaveAttribute('href', SAMPLE_GITHUB.repos[0].url);
    expect(repoLink).toHaveAttribute('target', '_blank');
    expect(repoLink).toHaveAttribute('rel', 'noopener noreferrer me');

    expect(container.textContent).toContain('42');
    expect(container.textContent).toContain('TypeScript');
    expect(container.textContent).toContain('128');
    expect(container.textContent).not.toContain('987654');
    expect(container.textContent?.toLowerCase()).not.toContain('follower');
  });

  it('sanitizes unsafe URLs so javascript: links are never rendered', () => {
    render(
      <LiveWidgetsStrip
        spotify={{ ...SAMPLE_SPOTIFY_PLAYING, trackUrl: 'javascript:alert(1)' }}
        github={{
          ...SAMPLE_GITHUB,
          profileUrl: 'javascript:alert(2)',
          repos: [{ ...SAMPLE_GITHUB.repos[0], url: 'javascript:alert(3)' }],
        }}
        surface="overworld"
      />,
    );

    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.getByText('Sweden')).toBeInTheDocument();
    expect(screen.getByText('howdidwegethere')).toBeInTheDocument();
  });
});