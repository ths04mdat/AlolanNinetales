import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import seedConfigJson from '../../test/fixtures/seed.profile.config.json';
import type { ProfileConfig } from '../../types/config';
import { ModalShell } from './ModalShell';
import { QrCodeSvg } from './QrCodeSvg';
import { ProfileHeader } from '../header/ProfileHeader';
import { TopBar } from '../header/TopBar';
import {
  ToqgerCrestIcon,
  ToqgerFooterTrainDivider,
  ToqgerHeaderArchArt,
  ToqgerLeftFlankArt,
  ToqgerRightFlankArt,
  ToqgerTerminalPortrait,
} from '../icons/ToqgerArtwork';
import {
  PlatformIcon,
  SUPPORTED_PLATFORM_NAMES,
} from '../icons/BrandIcons';
import { ProfileFooter } from '../layout/ProfileFooter';
import { StationPassModal } from '../modals/StationPassModal';
import { ResshaAtmosphere } from '../theme/ResshaAtmosphere';

const seedConfig = seedConfigJson as ProfileConfig;

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('ModalShell', () => {
  it('renders accessible dialog, locks body scroll, and closes on Escape and backdrop click', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { rerender } = render(
      <ModalShell isOpen={true} onClose={onClose} title="Share profile">
        <p>Dialog body content</p>
      </ModalShell>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Share profile' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    // Clicking inside dialog content must not close
    await user.click(screen.getByText('Dialog body content'));
    expect(onClose).not.toHaveBeenCalled();

    // Pressing Escape closes modal
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Backdrop click closes modal
    const backdrop = document.querySelector('[data-modal-backdrop="true"]');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Close button works
    await user.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(onClose).toHaveBeenCalledTimes(3);

    // Closing restores body scroll
    rerender(
      <ModalShell isOpen={false} onClose={onClose} title="Share profile">
        <p>Dialog body content</p>
      </ModalShell>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('supports hideHeader while keeping accessible dialog label', () => {
    render(
      <ModalShell isOpen={true} onClose={vi.fn()} title="Hidden Header Dialog" hideHeader>
        <p>Custom header inside</p>
      </ModalShell>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Hidden Header Dialog' });
    expect(dialog).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close modal' })).toBeNull();
  });

  it('traps Tab and Shift+Tab focus inside the modal without escaping to background elements', async () => {
    const user = userEvent.setup();

    render(
      <div>
        <button type="button">Background link</button>
        <ModalShell isOpen={true} onClose={vi.fn()} title="Focus Trap Dialog">
          <button type="button">First action</button>
          <button type="button">Last action</button>
        </ModalShell>
      </div>,
    );

    const closeBtn = screen.getByRole('button', { name: 'Close modal' });
    const firstBtn = screen.getByRole('button', { name: 'First action' });
    const lastBtn = screen.getByRole('button', { name: 'Last action' });
    const backgroundBtn = screen.getByRole('button', { name: 'Background link' });

    // Initial focus is on the dialog container; Shift+Tab wraps directly to last focusable item
    expect(screen.getByRole('dialog', { name: 'Focus Trap Dialog' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(lastBtn).toHaveFocus();

    // Tab from last wraps back to first (Close modal), never escaping to backgroundBtn
    await user.tab();
    expect(closeBtn).toHaveFocus();
    expect(backgroundBtn).not.toHaveFocus();

    // Tab forward through modal controls
    await user.tab();
    expect(firstBtn).toHaveFocus();
    await user.tab();
    expect(lastBtn).toHaveFocus();

    // Shift+Tab backwards wraps from first back to last
    await user.tab();
    expect(closeBtn).toHaveFocus();
    await user.tab({ shift: true });
    expect(lastBtn).toHaveFocus();
    expect(backgroundBtn).not.toHaveFocus();
  });

  it('keeps focus on dialog panel on Tab and Shift+Tab when no focusable descendants exist', async () => {
    const user = userEvent.setup();

    render(
      <div>
        <button type="button">Outside button</button>
        <ModalShell isOpen={true} onClose={vi.fn()} title="Empty Focus Dialog" hideHeader>
          <p>Static informational dialog</p>
        </ModalShell>
      </div>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Empty Focus Dialog' });
    expect(dialog).toHaveFocus();

    await user.tab();
    expect(dialog).toHaveFocus();

    await user.tab({ shift: true });
    expect(dialog).toHaveFocus();
  });

  it('traps focus only within the topmost stacked modal', async () => {
    const user = userEvent.setup();

    render(
      <div>
        <ModalShell isOpen={true} onClose={vi.fn()} title="Parent Modal">
          <button type="button">Parent Action</button>
        </ModalShell>
        <ModalShell isOpen={true} onClose={vi.fn()} title="Topmost Modal" hideHeader>
          <button type="button">Top First</button>
          <button type="button">Top Last</button>
        </ModalShell>
      </div>,
    );

    const topFirst = screen.getByRole('button', { name: 'Top First' });
    const topLast = screen.getByRole('button', { name: 'Top Last' });
    const parentAction = screen.getByRole('button', { name: 'Parent Action' });

    await user.tab();
    expect(topFirst).toHaveFocus();

    await user.tab();
    expect(topLast).toHaveFocus();

    await user.tab();
    expect(topFirst).toHaveFocus();
    expect(parentAction).not.toHaveFocus();
  });
});

describe('QrCodeSvg', () => {
  it('renders an inline SVG QR code for a URL and handles unmount safely', async () => {
    const { container, unmount } = render(
      <QrCodeSvg value="https://ths04mdat.github.io/AlolanNinetales/" size={120} ariaLabel="Profile QR" />,
    );

    const wrapper = screen.getByRole('img', { name: 'Profile QR' });
    expect(wrapper).toHaveStyle({ width: '120px', height: '120px' });

    await waitFor(() => {
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
    });

    unmount();
  });

  it('renders fallback skeleton for empty value', () => {
    const { container } = render(<QrCodeSvg value="   " size={96} />);
    expect(container.querySelector('[data-qr-skeleton="true"]')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('ResshaAtmosphere', () => {
  it('renders desktop flanking train artwork and wires atmosphereIntensity (12 subtle, 20 gentle, 0 off/disabled)', () => {
    const { container, rerender } = render(<ResshaAtmosphere atmosphereEnabled={true} />);

    const leftFlank = container.querySelector('[data-toqger-art="flank-left"]');
    const rightFlank = container.querySelector('[data-toqger-art="flank-right"]');
    expect(leftFlank).toBeInTheDocument();
    expect(rightFlank).toBeInTheDocument();
    expect(leftFlank).toHaveAttribute('aria-hidden', 'true');
    expect(leftFlank?.getAttribute('class') ?? '').toContain('pointer-events-none');
    expect(container.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(12);

    rerender(<ResshaAtmosphere atmosphereEnabled={true} atmosphereIntensity="gentle" />);
    expect(container.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(20);
    expect(container.querySelectorAll('[data-toqger-watermark]').length).toBeGreaterThanOrEqual(7);

    rerender(<ResshaAtmosphere atmosphereEnabled={true} atmosphereIntensity="off" />);
    expect(container.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(0);

    rerender(<ResshaAtmosphere atmosphereEnabled={false} atmosphereIntensity="gentle" />);
    expect(container.querySelectorAll('[data-steam-mote="true"]')).toHaveLength(0);
  });
});

describe('TopBar & BrandIcons', () => {
  it('renders About & Theme and Share profile buttons with pastel ToQGer express crest image', async () => {
    const user = userEvent.setup();
    const onOpenAbout = vi.fn();
    const onOpenShare = vi.fn();

    render(<TopBar onOpenAbout={onOpenAbout} onOpenShare={onOpenShare} />);

    const aboutBtn = screen.getByRole('button', { name: 'About & Theme' });
    const expressCrest = aboutBtn.querySelector('[data-icon="toqger-express-crest"]');
    expect(expressCrest).toBeInTheDocument();
    expect(expressCrest?.tagName).toBe('IMG');
    expect(expressCrest).toHaveAttribute('aria-hidden', 'true');

    await user.click(aboutBtn);
    await user.click(screen.getByRole('button', { name: 'Share profile' }));

    expect(onOpenAbout).toHaveBeenCalledTimes(1);
    expect(onOpenShare).toHaveBeenCalledTimes(1);
  });

  it('renders ToqgerCrestIcon as raster express crest and all supported platform icons cleanly', () => {
    const { container } = render(
      <div>
        <ToqgerCrestIcon />
        {SUPPORTED_PLATFORM_NAMES.map((name) => (
          <PlatformIcon key={name} name={name} />
        ))}
        <PlatformIcon name="unknown-custom-platform" />
      </div>,
    );

    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(SUPPORTED_PLATFORM_NAMES.length + 1);
    expect(container.querySelector('[data-icon="toqger-express-crest"]')).toBeInTheDocument();
  });
});

describe('ToQGer Rainbow Line Pastel Artwork & Integration', () => {
  it('renders standalone ToqgerArtwork primitives as accessible decorative raster images with zero hand-coded decorative SVGs', () => {
    const { container } = render(
      <div>
        <ToqgerCrestIcon />
        <ToqgerCrestIcon />
        <ToqgerLeftFlankArt />
        <ToqgerRightFlankArt />
        <ToqgerHeaderArchArt />
        <ToqgerFooterTrainDivider />
        <ToqgerTerminalPortrait />
      </div>,
    );

    expect(container.querySelectorAll('svg')).toHaveLength(0);

    const crests = container.querySelectorAll('[data-icon="toqger-express-crest"]');
    expect(crests).toHaveLength(2);
    crests.forEach((el) => expect(el).toHaveAttribute('aria-hidden', 'true'));

    for (const marker of ['flank-left', 'flank-right', 'header-arch', 'footer-divider', 'modal-portrait']) {
      const el = container.querySelector(`[data-toqger-art="${marker}"]`);
      expect(el).toBeInTheDocument();
      expect(el).toHaveAttribute('aria-hidden', 'true');
      expect(el?.getAttribute('class') ?? '').toContain('pointer-events-none');
    }
  });

  it('wires non-intrusive header arch, footer train divider, and modal terminal portrait across UI components', () => {
    const { container } = render(
      <div>
        <ProfileHeader
          profile={seedConfig.profile}
          socials={seedConfig.socials}
          totalFollowers={283}
          onOpenFollowers={vi.fn()}
        />
        <ProfileFooter
          displayName={seedConfig.profile.displayName}
          atmosphereEnabled={true}
          onOpenShare={vi.fn()}
          onOpenQr={vi.fn()}
          onToggleAtmosphere={vi.fn()}
          onOpenAbout={vi.fn()}
        />
        <StationPassModal
          isOpen={true}
          profile={seedConfig.profile}
          studioAuth={seedConfig.studioAuth}
          atmosphereEnabled={true}
          isUnlocked={false}
          onToggleAtmosphere={vi.fn()}
          onUnlockSuccess={vi.fn()}
          onOpenStudio={vi.fn()}
          onClose={vi.fn()}
        />
      </div>,
    );

    const headerArch = container.querySelector('[data-toqger-art="header-arch"]');
    expect(headerArch).toBeInTheDocument();
    expect(headerArch).toHaveAttribute('aria-hidden', 'true');
    expect(headerArch?.getAttribute('class') ?? '').toContain('pointer-events-none');

    const footerDivider = container.querySelector('[data-toqger-art="footer-divider"]');
    expect(footerDivider).toBeInTheDocument();
    expect(footerDivider).toHaveAttribute('aria-hidden', 'true');
    expect(footerDivider?.getAttribute('class') ?? '').toContain('pointer-events-none');

    const modalPortrait = document.querySelector('[data-toqger-art="modal-portrait"]');
    expect(modalPortrait).toBeInTheDocument();
    expect(modalPortrait).toHaveAttribute('aria-hidden', 'true');
    expect(modalPortrait?.getAttribute('class') ?? '').toContain('pointer-events-none');
  });
});
