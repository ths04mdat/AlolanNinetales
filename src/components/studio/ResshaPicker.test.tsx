import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RESSHA_CATALOG } from '../../data/resshaCatalog';
import { ResshaPicker } from './ResshaPicker';

afterEach(() => {
  cleanup();
});

describe('ResshaPicker', () => {
  it('renders all 10 Ressha train tiles plus Auto (Default) and Icon only options', () => {
    render(
      <ResshaPicker
        value={undefined}
        hasCustomThumbnail={false}
        onSelect={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: /ressha: auto \(default\)/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: /ressha: icon only/i }),
    ).toHaveAttribute('aria-pressed', 'false');

    for (const ressha of RESSHA_CATALOG) {
      const btn = screen.getByRole('button', {
        name: new RegExp(`Ressha: ${ressha.name}`, 'i'),
      });
      expect(btn).toBeInTheDocument();
      expect(btn.querySelector('img')).toBeInTheDocument();
    }

    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(10);
  });

  it('filters displayed trains accurately across All, Steam (2), Electric (4), and Support (4) tabs', async () => {
    const user = userEvent.setup();
    render(
      <ResshaPicker
        value="red-steam"
        hasCustomThumbnail={false}
        onSelect={vi.fn()}
      />,
    );

    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: /^Steam$/i }));
    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Red Ressha · Steam/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hyper Ressha · Grand Steam/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Electric$/i }));
    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(4);
    expect(screen.getByRole('button', { name: /Blue Ressha · Shinkansen/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Support$/i }));
    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(4);
    expect(screen.getByRole('button', { name: /Fire Ressha · Rescue/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^All$/i }));
    expect(document.querySelectorAll('[data-ressha-tile]')).toHaveLength(10);
  });

  it('invokes onSelect with the chosen ResshaId, "none" for Icon only, and undefined for Auto', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <ResshaPicker
        value="red-steam"
        hasCustomThumbnail={false}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Fire Ressha · Rescue/i }));
    expect(onSelect).toHaveBeenLastCalledWith('fire-rescue');

    await user.click(screen.getByRole('button', { name: /ressha: icon only/i }));
    expect(onSelect).toHaveBeenLastCalledWith('none');

    await user.click(screen.getByRole('button', { name: /ressha: auto \(default\)/i }));
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
  });

  it('shows a non-blocking custom-thumbnail priority notice with a working "Use Ressha instead" button when hasCustomThumbnail is true', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClearCustomThumbnail = vi.fn();

    render(
      <ResshaPicker
        value="diesel-utility"
        hasCustomThumbnail={true}
        onSelect={onSelect}
        onClearCustomThumbnail={onClearCustomThumbnail}
      />,
    );

    expect(
      screen.getByText(/custom photo thumbnail is currently active/i),
    ).toBeInTheDocument();

    // Still non-blocking: user can pre-select a train even while a photo thumbnail is set
    await user.click(screen.getByRole('button', { name: /Hyper Ressha · Grand Steam/i }));
    expect(onSelect).toHaveBeenCalledWith('hyper-gold');

    await user.click(screen.getByRole('button', { name: /use ressha instead/i }));
    expect(onClearCustomThumbnail).toHaveBeenCalledTimes(1);
  });
});
