import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalShell } from './ModalShell';
import { QrCodeSvg } from './QrCodeSvg';
import { AlolanAtmosphere } from '../theme/AlolanAtmosphere';
import { TopBar } from '../header/TopBar';
import {
  AlolanCrestIcon,
  PlatformIcon,
  SUPPORTED_PLATFORM_NAMES,
} from '../icons/BrandIcons';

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

describe('AlolanAtmosphere', () => {
  it('renders subtle desktop filigree and toggles 16 ambient snow motes based on snowEnabled', () => {
    const { container, rerender } = render(<AlolanAtmosphere snowEnabled={true} />);

    expect(container.querySelector('[data-filigree="left"]')).toBeInTheDocument();
    expect(container.querySelector('[data-filigree="right"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-snow-mote="true"]')).toHaveLength(16);

    rerender(<AlolanAtmosphere snowEnabled={false} />);
    expect(container.querySelectorAll('[data-snow-mote="true"]')).toHaveLength(0);
  });
});

describe('TopBar & BrandIcons', () => {
  it('renders About & Theme and Share profile buttons and invokes callbacks', async () => {
    const user = userEvent.setup();
    const onOpenAbout = vi.fn();
    const onOpenShare = vi.fn();

    render(<TopBar onOpenAbout={onOpenAbout} onOpenShare={onOpenShare} />);

    await user.click(screen.getByRole('button', { name: 'About & Theme' }));
    await user.click(screen.getByRole('button', { name: 'Share profile' }));

    expect(onOpenAbout).toHaveBeenCalledTimes(1);
    expect(onOpenShare).toHaveBeenCalledTimes(1);
  });

  it('renders AlolanCrestIcon and all supported platform icons cleanly', () => {
    const { container } = render(
      <div>
        <AlolanCrestIcon />
        {SUPPORTED_PLATFORM_NAMES.map((name) => (
          <PlatformIcon key={name} name={name} />
        ))}
        <PlatformIcon name="unknown-custom-platform" />
      </div>,
    );

    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(SUPPORTED_PLATFORM_NAMES.length + 2);
  });
});
