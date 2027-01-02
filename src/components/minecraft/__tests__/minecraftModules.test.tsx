import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SocialLink, StatusEffect } from '../../../../shared/schema';
import type { GitHubSnapshot, SpotifyLiveState } from '../../../lib/apiClient';
import * as chalkAudio from '../../../lib/chalkAudio';
import { ChalkDioramaHeader } from '../ChalkDioramaHeader';
import { ChalkHotbar } from '../ChalkHotbar';
import { JukeboxPopover } from '../JukeboxPopover';
import { MinecraftHudVitals, computeYearXpProgress } from '../MinecraftHudVitals';
import { StatusEffectsBar } from '../StatusEffectsBar';
import { AdvancementToast } from '../AdvancementToast';
import { MinecraftChatLine } from '../MinecraftChatLine';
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

  it('renders 10-slot Minecraft loadout (left-hand F Totem + Netherite Spear in slot 5), item-masked enchantment, and filters invalid URLs', () => {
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

    const { container } = render(<ChalkHotbar socials={elevenPlusUnsafe} soundEnabled={false} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(10);

    // Visual DOM order is Left-Hand [F] first, then [1..9]
    const expectedKeys = ['F', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const expectedItems = ['totem', 'sword', 'axe', 'pickaxe', 'shovel', 'spear', 'trident', 'fishing-rod', 'bow', 'firework'];
    const expectedEnchanted = ['false', 'true', 'true', 'true', 'true', 'true', 'true', 'true', 'true', 'false'];

    for (const [idx, link] of links.entries()) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer me');
      expect(link.className).toContain('min-h-11');
      expect(link.className).toContain('mc-hotbar-slot');
      expect(link).toHaveAttribute('data-slot-key', expectedKeys[idx]);
      expect(link).toHaveAttribute('data-item', expectedItems[idx]);
      expect(link).toHaveAttribute('data-enchanted', expectedEnchanted[idx]);
    }
    expect(container.querySelector('[data-offhand="left"] [data-slot-key="F"][data-item="totem"]')).not.toBeNull();
    expect(container.querySelector('[data-slot-key="5"][data-item="spear"][data-enchanted="true"]')).not.toBeNull();
    expect(container.querySelectorAll('.mc-hotbar-item-enchanted')).toHaveLength(8);
    expect(screen.queryByText('Bad Link')).not.toBeInTheDocument();
  });

  it('shows italic link name + weapon stats Minecraft tooltip on select/hover, supports "F" for left-hand Totem, and opens on Enter', () => {
    const onSlotSelect = vi.fn();
    const onTrackClick = vi.fn();
    const onHotkeyUsed = vi.fn();
    const onToggleMusic = vi.fn();
    const playSpy = vi.spyOn(chalkAudio, 'playChalkTap').mockImplementation(() => {});

    render(
      <ChalkHotbar
        socials={SAMPLE_SOCIALS}
        soundEnabled
        onSlotSelect={onSlotSelect}
        onTrackClick={onTrackClick}
        onHotkeyUsed={onHotkeyUsed}
        quickActions={{ onToggleMusic }}
      />,
    );

    const links = screen.getAllByRole('link');
    links[1].addEventListener('click', (event) => event.preventDefault());

    fireEvent.keyDown(window, { key: '2' });
    expect(links[1]).toHaveAttribute('data-selected', 'true');
    expect(onSlotSelect).toHaveBeenCalledWith(1, SAMPLE_SOCIALS[1]);
    expect(onHotkeyUsed).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledWith('slot', true);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('GitHub');
    expect(tooltip).toHaveTextContent('10 Attack Damage');
    expect(tooltip).toHaveTextContent('1 Attack Speed');
    expect(screen.queryByText(/slot 2 selected/i)).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: '5' });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Netherite Spear');
    expect(screen.getByRole('tooltip')).toHaveTextContent('5 Attack Damage');
    expect(screen.getByRole('tooltip')).toHaveTextContent('0.87 Attack Speed');

    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onTrackClick).toHaveBeenCalledWith(SAMPLE_SOCIALS[1]);

    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.getByRole('tooltip')).toHaveTextContent(/undying melody/i);
    expect(screen.getByRole('tooltip')).toHaveTextContent('When in Off Hand:');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onToggleMusic).toHaveBeenCalledTimes(1);

    fireEvent.mouseMove(links[0], { clientX: 320, clientY: 640 });
    const cursorTip = screen.getByRole('tooltip');
    expect(cursorTip.className).toContain('fixed');
    expect(cursorTip.style.left).toBe('334px');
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

    rerender(
      <AdvancementToast
        advancement={{ ...payload, repeatable: true }}
        surface="overworld"
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Quick Draw');
  });
});

describe('PortalSwitch', () => {
  it('renders centered Easter-Egg Bossbar title that toggles between Overworld and Work with portal SFX', async () => {
    const user = userEvent.setup();
    const onSwitch = vi.fn();
    const playSpy = vi.spyOn(chalkAudio, 'playChalkTap').mockImplementation(() => {});

    const { rerender } = render(
      <PortalSwitch surface="overworld" soundEnabled onSwitch={onSwitch} />,
    );

    const overworldBossBtn = screen.getByRole('button', { name: /sovereign of the pale horizon/i });
    expect(overworldBossBtn).toHaveAttribute('aria-pressed', 'false');
    expect(overworldBossBtn.className).toContain('min-h-11');
    expect(screen.queryByText(/crafting bench/i)).toBeNull();

    await user.click(overworldBossBtn);
    expect(onSwitch).toHaveBeenCalledWith('work');
    expect(playSpy).toHaveBeenCalledWith('portal', true);

    rerender(<PortalSwitch surface="work" soundEnabled={false} onSwitch={onSwitch} />);
    const workBossBtn = screen.getByRole('button', { name: /grand artificer of the runes/i });
    expect(workBossBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('[data-bossbar="blue-chalk"]')).not.toBeNull();
    expect(document.querySelector('.mc-bossbar-track')).not.toBeNull();
    expect(document.querySelector('.mc-bossbar-notches')).not.toBeNull();

    await user.click(workBossBtn);
    expect(onSwitch).toHaveBeenCalledWith('overworld');
  });
});

describe('MinecraftHudVitals & yearly weekly XP progress', () => {
  it('computes yearly level and weekly stepped XP progress accurately', () => {
    expect(computeYearXpProgress(new Date(2026, 0, 1))).toEqual({
      year: 2026,
      week: 1,
      totalWeeks: 53,
      percent: 1.9,
    });
    expect(computeYearXpProgress(new Date(2026, 0, 8))).toEqual({
      year: 2026,
      week: 2,
      totalWeeks: 53,
      percent: 3.8,
    });
    expect(computeYearXpProgress(new Date(2026, 11, 30))).toEqual({
      year: 2026,
      week: 52,
      totalWeeks: 53,
      percent: 98.1,
    });
    expect(computeYearXpProgress(new Date(2027, 0, 1))).toEqual({
      year: 2027,
      week: 1,
      totalWeeks: 53,
      percent: 1.9,
    });
  });

  it('renders 10 chainmail armor, 8 golden absorption hearts, 10 rose hearts, 10 tropical fish, and 2026 XP bar', () => {
    const { container } = render(<MinecraftHudVitals now={new Date(2026, 11, 30)} />);
    expect(container.querySelectorAll('[data-hud-row="chainmail"] .mc-hud-chainmail')).toHaveLength(10);
    expect(container.querySelectorAll('[data-hud-row="absorption"] .mc-hud-gold-heart')).toHaveLength(8);
    expect(container.querySelectorAll('[data-hud-row="hearts"] .mc-hud-rose-heart')).toHaveLength(10);
    expect(container.querySelectorAll('[data-hud-row="food"] .mc-hud-tropical-fish')).toHaveLength(10);
    expect(container.querySelector('[data-hud-xp-level="2026"]')).toHaveTextContent('2026');
    expect(container.querySelector('[data-hud-xp="yearly"]')).toHaveAttribute('data-xp-percent', '98.1');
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

describe('JukeboxPopover, Hotbar copy deduplication, and StatusEffectsBar SFX', () => {
  it('renders Jukebox mixer trigger above [F], avoids double-fire on slot [9] copy, and fires potion SFX on StatusEffectsBar', () => {
    const playSpy = vi.spyOn(chalkAudio, 'playChalkTap').mockImplementation(() => {});
    const onCopyLink = vi.fn();
    const onToggleJukebox = vi.fn();

    render(
      <>
        <StatusEffectsBar
          effects={SAMPLE_EFFECTS}
          activeEffectId={null}
          soundEnabled
          onToggleEffect={vi.fn()}
        />
        <ChalkHotbar
          socials={SAMPLE_SOCIALS}
          soundEnabled
          quickActions={{
            onCopyLink,
            onToggleMusic: vi.fn(),
            onToggleJukebox,
            showMusicHint: true,
          }}
        />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: /builds/i }));
    expect(playSpy).toHaveBeenCalledWith('potion', true);

    playSpy.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /copy profile link/i }));
    expect(onCopyLink).toHaveBeenCalledTimes(1);
    expect(playSpy).not.toHaveBeenCalledWith('slot', true);

    fireEvent.click(screen.getByRole('button', { name: /open jukebox soundscape mixer/i }));
    expect(onToggleJukebox).toHaveBeenCalledTimes(1);
  });

  it('allows switching all 4 presets, adjusting 3 mixer sliders, and closing via Escape in JukeboxPopover', () => {
    const onClose = vi.fn();
    const onTogglePlay = vi.fn();
    const onToggleSound = vi.fn();
    const onOpenOfficialOst = vi.fn();

    render(
      <JukeboxPopover
        isOpen
        onClose={onClose}
        playing={false}
        soundEnabled
        activeSurface="overworld"
        embedModalOpen={false}
        onTogglePlay={onTogglePlay}
        onToggleSound={onToggleSound}
        onPlaybackSync={vi.fn()}
        onOpenOfficialOst={onOpenOfficialOst}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: /pale garden jukebox/i });
    expect(dialog).toBeInTheDocument();

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    fireEvent.click(screen.getByRole('radio', { name: /soul lantern night/i }));
    expect(screen.getByRole('radio', { name: /soul lantern night/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    const melodySlider = screen.getByLabelText(/^melody$/i);
    fireEvent.change(melodySlider, { target: { value: '0.75' } });
    expect(melodySlider).toHaveValue('0.75');

    fireEvent.click(screen.getByRole('button', { name: /official minecraft ost/i }));
    expect(onOpenOfficialOst).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('MinecraftChatLine', () => {
  it('renders Minecraft-style bottom-left chat hint on overworld and hides on work', () => {
    const { container, rerender } = render(
      <MinecraftChatLine
        sender="Minh Đạt"
        mode="playing"
        surface="overworld"
        playingMessage="Use the {totem} (F) to turn off the music."
        unlockMessage="Click anywhere to start music · Use the {totem} (F) to turn it off."
        totemLabel="Totem of Undying"
      />,
    );

    const status = screen.getByRole('status');
    expect(status.className).toContain('mc-chat-bar');
    expect(status.className).toContain('pointer-events-none');
    expect(status).toHaveTextContent('[Minh Đạt]');
    expect(status).toHaveTextContent('Totem of Undying');

    rerender(
      <MinecraftChatLine
        sender="Minh Đạt"
        mode="unlock"
        surface="overworld"
        playingMessage="Use the {totem} (F) to turn off the music."
        unlockMessage="Click anywhere to start music · Use the {totem} (F) to turn it off."
        totemLabel="Totem of Undying"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(/click anywhere to start music/i);

    rerender(
      <MinecraftChatLine
        sender="Minh Đạt"
        mode="playing"
        surface="work"
        playingMessage="Use the {totem} (F) to turn off the music."
        unlockMessage="Click anywhere to start music · Use the {totem} (F) to turn it off."
        totemLabel="Totem of Undying"
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});