import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import seedConfigJson from './test/fixtures/seed.profile.config.json';
import { computeConfigFingerprint, resolveAssetUrl } from './lib/configValidation';
import {
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_UNLOCKED_STORAGE_KEY,
  saveDraft,
} from './lib/draftStorage';
import type { ProfileConfig } from './types/config';

const seedConfig = seedConfigJson as ProfileConfig;

function cloneSeedConfig(): ProfileConfig {
  return JSON.parse(JSON.stringify(seedConfig)) as ProfileConfig;
}

function assertZeroLinktreeBranding() {
  expect(document.body.textContent ?? '').not.toMatch(/linktree/i);
  const links = Array.from(document.querySelectorAll('a[href]'));
  for (const link of links) {
    expect(link.getAttribute('href') ?? '').not.toMatch(/linktr\.ee|linktree/i);
  }
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  document.body.style.overflow = '';
  vi.restoreAllMocks();
});

describe('Task 10: End-to-End Application Integration', () => {
  it('renders the live deployed src/data/profile.config.json cleanly with zero Linktree branding', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(document.querySelector('main')).toBeInTheDocument();
    assertZeroLinktreeBranding();
  });

  it('renders clean public page with 3 sections, 16 cloned items, 283 followers, QR widget, and zero Linktree or Studio Draft UI', () => {
    render(<App deployedConfig={cloneSeedConfig()} />);

    expect(screen.getByRole('heading', { name: 'Minh Đạt', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "bạc 'hà' xỉu", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '283 followers' })).toBeInTheDocument();
    expect(document.title).toBe('Minh Đạt (@mdat.ths04) · Rainbow Line Express');

    expect(document.querySelector('header[data-header-style="classic"]')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Soziale Medien', level: 3 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Musik Express', level: 3 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Arbeitszimmer Depot', level: 3 })).toBeInTheDocument();

    const mainEl = document.querySelector('main');
    expect(mainEl).toBeInTheDocument();
    const cards = mainEl!.querySelectorAll('[data-display-mode]');
    expect(cards).toHaveLength(16);

    const expectedTitles = [
      'Instagram',
      'Facebook',
      'TikTok',
      'Locket',
      'Threads',
      'YouTube',
      'Telegram',
      'Reddit',
      'X',
      'bière',
      'Dành hết xuân thì để chờ em...',
      'Anh đếch cần gì nhiều ngoài em...',
      'Hay là em đi theo anh đến nơi...',
      'Anh vẫn sẽ luôn yêu em dẫu ai chê bai ngu si...',
      'GitHub',
      'My best Achievement',
    ];

    for (const title of expectedTitles) {
      expect(within(mainEl!).getByText(title)).toBeInTheDocument();
    }

    expect(screen.getByRole('complementary', { name: /view on mobile qr widget/i })).toBeInTheDocument();
    expect(screen.getByText('View on mobile')).toBeInTheDocument();

    assertZeroLinktreeBranding();
    expect(screen.queryByText(/studio draft/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lock studio/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reopen studio/i })).not.toBeInTheDocument();
  });

  it('opens Spotify MediaEmbedModal when clicking Dành hết xuân thì để chờ em...', async () => {
    const user = userEvent.setup();
    render(<App deployedConfig={cloneSeedConfig()} />);

    await user.click(screen.getByRole('button', { name: /^Dành hết xuân thì để chờ em\.\.\.$/ }));

    const dialog = screen.getByRole('dialog', {
      name: /Dành hết xuân thì để chờ em\.\.\./,
    });
    expect(dialog).toBeInTheDocument();

    const iframe = dialog.querySelector('iframe');
    expect(iframe).toBeInTheDocument();
    expect(iframe?.getAttribute('src')).toContain(
      'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
    );
    expect(within(dialog).getByRole('link', { name: /open in spotify/i })).toBeInTheDocument();

    // Sharing directly from inside MediaEmbedModal opens ShareModal on top
    await user.click(within(dialog).getByRole('button', { name: 'Share' }));
    const shareDialog = screen.getByRole('dialog', { name: 'Share link' });
    expect(within(shareDialog).getByText('Dành hết xuân thì để chờ em...')).toBeInTheDocument();
    await user.click(within(shareDialog).getByRole('button', { name: 'Close modal' }));

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens FollowersModal, profile ShareModal, and per-link 3-dot ShareModal', async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);

    render(<App deployedConfig={cloneSeedConfig()} />);

    // 1. FollowersModal
    await user.click(screen.getByRole('button', { name: '283 followers' }));
    const followersDialog = screen.getByRole('dialog', { name: 'Followers' });
    expect(within(followersDialog).getByText('việt kiều rau má trà đá không em 🍺')).toBeInTheDocument();
    expect(within(followersDialog).getByText('168 followers')).toBeInTheDocument();
    expect(within(followersDialog).getByText('em đã tìm quen người mới chưa?')).toBeInTheDocument();
    expect(within(followersDialog).getByText('113 followers')).toBeInTheDocument();
    expect(within(followersDialog).getByText('mdat 🦦')).toBeInTheDocument();
    expect(within(followersDialog).getByText('2 subscribers')).toBeInTheDocument();
    await user.click(within(followersDialog).getByRole('button', { name: 'Close modal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 2. Profile ShareModal (top-right Share button)
    await user.click(screen.getByRole('button', { name: 'Share profile' }));
    const profileShareDialog = screen.getByRole('dialog', { name: 'Share profile' });
    expect(profileShareDialog.querySelector('[data-share-preview="profile"]')).toBeInTheDocument();
    expect(within(profileShareDialog).getByText('@mdat.ths04')).toBeInTheDocument();

    await user.click(within(profileShareDialog).getByRole('button', { name: /copy link/i }));
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/link copied/i);

    await user.click(within(profileShareDialog).getByRole('button', { name: 'Close modal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 3. Per-link 3-dot ShareModal (GitHub shows its assigned pastel Diesel Ressha preview)
    await user.click(screen.getByRole('button', { name: 'Share GitHub' }));
    const linkShareDialog = screen.getByRole('dialog', { name: 'Share link' });
    expect(linkShareDialog.querySelector('[data-share-preview="link"]')).toBeInTheDocument();
    expect(within(linkShareDialog).getByText('GitHub')).toBeInTheDocument();
    expect(linkShareDialog.querySelector('[data-share-preview="link"] img')).toHaveAttribute(
      'src',
      resolveAssetUrl('./assets/toqger/ressha/diesel-utility.webp'),
    );
    const openLink = within(linkShareDialog).getByRole('link', { name: /open link/i });
    expect(openLink).toHaveAttribute('href', 'https://github.com/ths04mdat');

    assertZeroLinktreeBranding();
  });

  it('completes the full hidden Studio lifecycle: wrong password rejection, unlock, live Banner + Commerce Carousel draft, Lock Studio isolation, re-unlock restore, and stale-draft conflict', async () => {
    const user = userEvent.setup();
    const initialDeployed = cloneSeedConfig();
    const { unmount } = render(<App deployedConfig={initialDeployed} />);

    // 1. Click top-left Alolan crest -> public Alolan card without password input
    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    const aboutDialog = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    expect(within(aboutDialog).getByText('Buttercream Rainbow Line')).toBeInTheDocument();
    expect(within(aboutDialog).queryByLabelText(/studio password/i)).toBeNull();

    // 2. Click discreet padlock -> wrong password rejected -> right password unlocks Studio
    await user.click(within(aboutDialog).getByRole('button', { name: 'Unlock Studio' }));
    await user.type(within(aboutDialog).getByLabelText(/studio password/i), 'wrong-pass');
    await user.click(within(aboutDialog).getByRole('button', { name: 'Unlock' }));

    await waitFor(() => {
      expect(within(aboutDialog).getByRole('alert')).toHaveTextContent(/incorrect password/i);
    });

    await user.type(within(aboutDialog).getByLabelText(/studio password/i), 'alolan-ninetales-038');
    await user.click(within(aboutDialog).getByRole('button', { name: 'Unlock' }));

    const studioDialog = await screen.findByRole('dialog', { name: /rainbow line studio/i });

    // 3. Switch Header Style from Classic to Banner & add a Commerce item in Carousel mode
    await user.click(within(studioDialog).getByRole('tab', { name: 'Profile & Header' }));
    await user.click(within(studioDialog).getByRole('button', { name: 'Header style: Banner' }));

    expect(document.querySelector('header[data-header-style="banner"]')).toBeInTheDocument();
    expect(screen.getByText(/Studio Draft · Unsaved to GitHub/i)).toBeInTheDocument();

    await user.click(within(studioDialog).getByRole('tab', { name: 'Links & Content' }));
    await user.click(within(studioDialog).getByRole('button', { name: 'Add content to section 3' }));

    const catalogDialog = screen.getByRole('dialog', { name: /add content/i });
    await user.click(within(catalogDialog).getByRole('button', { name: 'Commerce' }));
    await user.click(within(catalogDialog).getByRole('button', { name: /product card/i }));

    await user.click(within(studioDialog).getByRole('button', { name: 'Edit Featured Product' }));
    await user.click(within(studioDialog).getByRole('button', { name: 'Display mode: Carousel' }));

    const mainWhileUnlocked = document.querySelector('main')!;
    const cardsWhileUnlocked = mainWhileUnlocked.querySelectorAll('[data-display-mode]');
    expect(cardsWhileUnlocked).toHaveLength(17);
    expect(cardsWhileUnlocked[16]).toHaveAttribute('data-display-mode', 'carousel');
    expect(cardsWhileUnlocked[16]).toHaveTextContent('Featured Product');
    expect(cardsWhileUnlocked[16]).toHaveTextContent('199.000₫');

    // 4. Click Lock Studio -> closes Studio, hides Studio Draft bar, reverts cleanly to deployed config
    await user.click(within(studioDialog).getByRole('tab', { name: 'Export & Import' }));
    await user.click(within(studioDialog).getByRole('button', { name: 'Lock Studio' }));

    expect(screen.queryByRole('dialog', { name: /rainbow line studio/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/studio draft/i)).not.toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="classic"]')).toBeInTheDocument();
    expect(document.querySelectorAll('main [data-display-mode]')).toHaveLength(16);
    expect(screen.queryByText('Featured Product')).not.toBeInTheDocument();

    // 5. Re-unlock Studio -> saved localStorage draft automatically re-activates
    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    const reAboutDialog = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    await user.click(within(reAboutDialog).getByRole('button', { name: 'Unlock Studio' }));
    await user.type(
      within(reAboutDialog).getByLabelText(/studio password/i),
      'alolan-ninetales-038',
    );
    await user.click(within(reAboutDialog).getByRole('button', { name: 'Unlock' }));

    await screen.findByRole('dialog', { name: /rainbow line studio/i });
    expect(screen.getByText(/Studio Draft · Unsaved to GitHub/i)).toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="banner"]')).toBeInTheDocument();
    const reUnlockedCards = document.querySelectorAll('main [data-display-mode]');
    expect(reUnlockedCards).toHaveLength(17);
    expect(reUnlockedCards[16]).toHaveAttribute('data-display-mode', 'carousel');
    expect(reUnlockedCards[16]).toHaveTextContent('Featured Product');

    // 6. Simulate newer deployed config fingerprint mismatch -> conflict banner with Keep Draft / Load Live Config
    unmount();

    const newerDeployedV2 = cloneSeedConfig();
    newerDeployedV2.profile.bio = 'v2 live bio from GitHub';

    const v2Render = render(<App deployedConfig={newerDeployedV2} />);
    const conflictAlert = screen.getByRole('alert');
    expect(conflictAlert).toHaveTextContent(
      /Live site was updated — Keep Draft or Load Live Config/i,
    );
    expect(screen.getByRole('button', { name: 'Keep Draft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load Live Config' })).toBeInTheDocument();

    // Test "Keep Draft"
    await user.click(screen.getByRole('button', { name: 'Keep Draft' }));
    expect(screen.queryByText(/Live site was updated/i)).not.toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="banner"]')).toBeInTheDocument();
    const keptDraftCards = document.querySelectorAll('main [data-display-mode]');
    expect(keptDraftCards).toHaveLength(17);
    expect(keptDraftCards[16]).toHaveTextContent('Featured Product');

    // Test "Load Live Config" on a subsequent newer deploy
    v2Render.unmount();
    const newerDeployedV3 = cloneSeedConfig();
    newerDeployedV3.profile.bio = 'v3 live bio from GitHub';

    render(<App deployedConfig={newerDeployedV3} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Live site was updated — Keep Draft or Load Live Config/i,
    );

    await user.click(screen.getByRole('button', { name: 'Load Live Config' }));
    expect(screen.queryByText(/Live site was updated/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/studio draft/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'v3 live bio from GitHub', level: 2 }),
    ).toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="classic"]')).toBeInTheDocument();
    expect(document.querySelectorAll('main [data-display-mode]')).toHaveLength(16);
    expect(screen.queryByText('Featured Product')).not.toBeInTheDocument();
  });

  it('respects prefers-reduced-motion: reduce and lets visitors toggle Imagination Steam live', async () => {
    const user = userEvent.setup();

    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { unmount } = render(<App deployedConfig={cloneSeedConfig()} />);
    expect(document.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Steam' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      /imagination steam stays off while reduced motion is enabled/i,
    );
    unmount();

    vi.restoreAllMocks();
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<App deployedConfig={cloneSeedConfig()} />);
    expect(document.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(12);

    const footerSteamBtn = screen.getByRole('button', { name: 'Steam' });
    expect(footerSteamBtn).toHaveAttribute('aria-pressed', 'true');
    await user.click(footerSteamBtn);
    expect(document.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'About' }));
    const aboutDialog = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    const switchEl = within(aboutDialog).getByRole('switch', { name: 'Imagination Steam' });
    expect(switchEl).toHaveAttribute('aria-checked', 'false');

    await user.click(switchEl);
    expect(document.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(12);
  });

  it('wires atmosphereIntensity "gentle" to 20 motes, hides empty sections on public view, and blocks invalid JSON export with a toast', async () => {
    const user = userEvent.setup();
    const customConfig = cloneSeedConfig();
    customConfig.theme.atmosphereIntensity = 'gentle';
    customConfig.sections.push({
      id: 'section-empty-public',
      title: 'Empty Public Section',
      items: [],
    });

    const { unmount } = render(<App deployedConfig={customConfig} />);
    expect(document.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(20);
    expect(screen.queryByRole('heading', { name: 'Empty Public Section' })).toBeNull();
    unmount();

    sessionStorage.setItem(STUDIO_UNLOCKED_STORAGE_KEY, 'true');
    const createObjectUrlMock = vi.fn(() => 'blob:mock-config-url');
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlMock,
      configurable: true,
      writable: true,
    });
    const writeTextSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);

    render(<App deployedConfig={customConfig} />);
    // Empty section IS visible while Studio is unlocked so the owner can populate it
    expect(screen.getByRole('heading', { name: 'Empty Public Section' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    await user.click(
      within(screen.getByRole('dialog', { name: /rainbow line · express #36/i })).getByRole('button', {
        name: 'Open Studio',
      }),
    );

    const studioDialog = await screen.findByRole('dialog', { name: /rainbow line studio/i });
    await user.click(within(studioDialog).getByRole('tab', { name: 'Profile & Header' }));
    const avatarInput = within(studioDialog).getByLabelText(/avatar url/i);
    await user.clear(avatarInput);
    await user.type(avatarInput, 'not-a-valid-url');

    // StudioDraftBar Export button blocks download & warns via toast
    await user.click(screen.getByRole('button', { name: 'Export JSON' }));
    expect(createObjectUrlMock).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(/cannot export invalid config/i);

    // Export & Import tab also displays inline validation errors and blocks Copy JSON
    await user.click(within(studioDialog).getByRole('tab', { name: 'Export & Import' }));
    expect(within(studioDialog).getByRole('alert')).toHaveTextContent(/avatarUrl/i);
    await user.click(within(studioDialog).getByRole('button', { name: /copy json/i }));
    expect(writeTextSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(/cannot copy invalid config/i);
  });

  it('exports/copies JSON in Studio and safely ignores corrupted localStorage draft', async () => {
    const user = userEvent.setup();
    localStorage.setItem(STUDIO_DRAFT_STORAGE_KEY, '{corrupted-json');
    sessionStorage.setItem(STUDIO_UNLOCKED_STORAGE_KEY, 'true');

    const writeTextSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const createObjectUrlMock = vi.fn(() => 'blob:mock-config-url');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlMock,
      configurable: true,
      writable: true,
    });

    render(<App deployedConfig={cloneSeedConfig()} />);
    expect(screen.getByRole('heading', { name: 'Minh Đạt', level: 1 })).toBeInTheDocument();
    expect(document.querySelectorAll('main [data-display-mode]')).toHaveLength(16);

    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    const aboutDialog = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    await user.click(within(aboutDialog).getByRole('button', { name: 'Open Studio' }));

    const studioDialog = await screen.findByRole('dialog', { name: /rainbow line studio/i });
    await user.click(within(studioDialog).getByRole('tab', { name: 'Export & Import' }));

    await user.click(within(studioDialog).getByRole('button', { name: /copy json/i }));
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    const copiedJson = writeTextSpy.mock.calls[0][0];
    expect(JSON.parse(copiedJson).profile.displayName).toBe('Minh Đạt');
    expect(screen.getByRole('status')).toHaveTextContent(/copied/i);

    await user.click(
      within(studioDialog).getByRole('button', { name: /download profile\.config\.json/i }),
    );
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/downloaded/i);
  });

  it('keeps StudioDrawer closed and surfaces conflict prompt when unlocking from a locked session onto a stale draft', async () => {
    const user = userEvent.setup();

    // Seed a valid draft saved against the older seedConfig while session remains locked
    const staleDraft = cloneSeedConfig();
    staleDraft.profile.headerStyle = 'banner';
    staleDraft.profile.bio = 'Draft bio before deploy';
    saveDraft(staleDraft, computeConfigFingerprint(seedConfig));

    // Newer deployed config differs from the draft's baseFingerprint
    const newerDeployed = cloneSeedConfig();
    newerDeployed.profile.bio = 'v2 deployed live bio';

    const firstRender = render(<App deployedConfig={newerDeployed} />);

    // Locked public state ignores stale draft completely
    expect(
      screen.getByRole('heading', { name: 'v2 deployed live bio', level: 2 }),
    ).toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="classic"]')).toBeInTheDocument();
    expect(screen.queryByText(/studio draft/i)).not.toBeInTheDocument();

    // Unlock Studio from locked session
    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    const aboutDialog = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    await user.click(within(aboutDialog).getByRole('button', { name: 'Unlock Studio' }));
    await user.type(
      within(aboutDialog).getByLabelText(/studio password/i),
      'alolan-ninetales-038',
    );
    await user.click(within(aboutDialog).getByRole('button', { name: 'Unlock' }));

    // Conflict prompt must appear immediately and StudioDrawer must stay closed so it is not covered
    const conflictAlert = await screen.findByRole('alert');
    expect(conflictAlert).toHaveTextContent(
      /Live site was updated — Keep Draft or Load Live Config/i,
    );
    expect(screen.queryByRole('dialog', { name: /rainbow line studio/i })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /Live site was updated — choose Keep Draft or Load Live Config/i,
    );

    // Resolve by choosing Keep Draft, then open Studio via Reopen Studio
    await user.click(screen.getByRole('button', { name: 'Keep Draft' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="banner"]')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Draft bio before deploy', level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reopen Studio' }));
    expect(screen.getByRole('dialog', { name: /rainbow line studio/i })).toBeInTheDocument();

    // Also verify resolving via Load Live Config from a fresh locked session
    firstRender.unmount();
    sessionStorage.clear();
    saveDraft(staleDraft, computeConfigFingerprint(seedConfig));

    render(<App deployedConfig={newerDeployed} />);
    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    const aboutDialog2 = screen.getByRole('dialog', { name: /rainbow line · express #36/i });
    await user.click(within(aboutDialog2).getByRole('button', { name: 'Unlock Studio' }));
    await user.type(
      within(aboutDialog2).getByLabelText(/studio password/i),
      'alolan-ninetales-038',
    );
    await user.click(within(aboutDialog2).getByRole('button', { name: 'Unlock' }));

    await screen.findByRole('alert');
    expect(screen.queryByRole('dialog', { name: /rainbow line studio/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load Live Config' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/studio draft/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'v2 deployed live bio', level: 2 }),
    ).toBeInTheDocument();
    expect(document.querySelector('header[data-header-style="classic"]')).toBeInTheDocument();
  });

  it('auto-syncs confirmed-connected follower counts and avatars on page refresh and shows Confirmed badge in FollowersModal', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith(`${resolveAssetUrl('./assets/live-sync.json')}?t=`)) {
        return new Response(
          JSON.stringify({
            updatedAt: '2026-12-17T08:00:00.000Z',
            accounts: {
              'instagram:ths04.mdat__': {
                key: 'instagram:ths04.mdat__',
                platform: 'instagram',
                handle: 'ths04.mdat__',
                avatarUrl: 'https://cdn.example.com/ig-fresh.jpg',
                followersCount: 200,
                updatedAt: '2026-12-17T08:00:00.000Z',
                source: 'meta-graph',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    render(<App deployedConfig={cloneSeedConfig()} />);

    // Seed total 283 (168+113+2) updates to 315 (200+113+2) after live-sync.json resolves
    const followersPill = await screen.findByRole('button', { name: '315 followers' });
    await user.click(followersPill);

    const followersDialog = screen.getByRole('dialog', { name: 'Followers' });
    expect(within(followersDialog).getByText('200 followers')).toBeInTheDocument();
    expect(within(followersDialog).getAllByText('Confirmed').length).toBeGreaterThanOrEqual(3);
    const igAvatar = within(followersDialog).getByRole('img', {
      name: /việt kiều rau má trà đá không em/i,
    });
    expect(igAvatar).toHaveAttribute('src', 'https://cdn.example.com/ig-fresh.jpg');
  });

  it('aborts in-flight live sync cleanly on rapid unmount without state-update warnings', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>(() => {
        // Never settles before unmount; relies on AbortController cleanup
      });
    });

    const { unmount } = render(<App deployedConfig={cloneSeedConfig()} />);
    await waitFor(() => {
      expect(capturedSignal).toBeDefined();
    });
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
