import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import seedConfigJson from '../../test/fixtures/seed.profile.config.json';
import { inspectFileUrl } from '../../lib/contentUtils';
import { applyLiveSyncToConfig } from '../../lib/socialSync';
import { verifyStudioPassword } from '../../lib/studioCrypto';
import type { ProfileConfig } from '../../types/config';
import { StudioDraftBar } from './StudioDraftBar';
import { StudioDrawer } from './StudioDrawer';

const seedConfig = seedConfigJson as ProfileConfig;

function cloneSeedConfig(): ProfileConfig {
  return JSON.parse(JSON.stringify(seedConfig)) as ProfileConfig;
}

function assertZeroLinktreeBranding(container: HTMLElement) {
  expect(container.textContent ?? '').not.toMatch(/linktree/i);
  expect(document.body.textContent ?? '').not.toMatch(/linktree/i);
}

interface HarnessProps {
  initialConfig?: ProfileConfig;
  onExportJson?: () => void;
  onCopyJson?: () => void;
  onImportConfig?: (nextConfig: ProfileConfig) => void;
  onDiscardDraft?: () => void;
  onLockStudio?: () => void;
  onClose?: () => void;
  onToast?: (msg: string) => void;
  onConfigSpy?: (nextConfig: ProfileConfig) => void;
}

function StudioTestHarness({
  initialConfig = cloneSeedConfig(),
  onExportJson = vi.fn(),
  onCopyJson = vi.fn(),
  onImportConfig = vi.fn(),
  onDiscardDraft = vi.fn(),
  onLockStudio = vi.fn(),
  onClose = vi.fn(),
  onToast = vi.fn(),
  onConfigSpy,
}: HarnessProps) {
  const [config, setConfig] = useState<ProfileConfig>(initialConfig);

  const handleChangeConfig = (next: ProfileConfig) => {
    setConfig(next);
    onConfigSpy?.(next);
  };

  return (
    <StudioDrawer
      isOpen={true}
      config={config}
      onChangeConfig={handleChangeConfig}
      onExportJson={onExportJson}
      onCopyJson={onCopyJson}
      onImportConfig={onImportConfig}
      onDiscardDraft={onDiscardDraft}
      onLockStudio={onLockStudio}
      onClose={onClose}
      onToast={onToast}
    />
  );
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
  vi.restoreAllMocks();
});

describe('Task 9: Hidden Password-Protected Studio Workspace', () => {
  describe('Links & Content tab', { timeout: 15000 }, () => {
    it('adds, renames, reorders, and deletes sections', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      const { container } = render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      expect(screen.getByRole('tab', { name: /links & content/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );

      const newSectionInput = screen.getByLabelText(/new section title/i);
      await user.type(newSectionInput, '✨ Extras');
      await user.click(screen.getByRole('button', { name: /add section/i }));

      const latestAfterAdd = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latestAfterAdd.sections).toHaveLength(4);
      expect(latestAfterAdd.sections[3].title).toBe('✨ Extras');

      const section4Input = screen.getByLabelText('Section 4 title');
      await user.clear(section4Input);
      await user.type(section4Input, '✨ Portfolio');

      const latestAfterRename = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latestAfterRename.sections[3].title).toBe('✨ Portfolio');

      await user.click(screen.getByRole('button', { name: 'Move section 4 up' }));
      const latestAfterMove = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latestAfterMove.sections[2].title).toBe('✨ Portfolio');
      expect(latestAfterMove.sections[3].title).toBe('Arbeitszimmer Depot');

      await user.click(screen.getByRole('button', { name: 'Delete section 3' }));
      const latestAfterDelete = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latestAfterDelete.sections).toHaveLength(3);
      assertZeroLinktreeBranding(container);
    });

    it('opens AddContentCatalogModal with all 8 categories, instant search, and adds unlimited blocks', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));

      const catalogDialog = screen.getByRole('dialog', { name: /add content/i });
      const catalog = within(catalogDialog);

      for (const category of [
        'Suggested',
        'Commerce',
        'Social',
        'Media',
        'Contact',
        'Events',
        'Text',
        'View all',
      ]) {
        expect(catalog.getByRole('button', { name: category })).toBeInTheDocument();
      }

      // Filter by category: Commerce
      await user.click(catalog.getByRole('button', { name: 'Commerce' }));
      expect(catalog.getByRole('button', { name: /product card/i })).toBeInTheDocument();
      expect(catalog.queryByRole('button', { name: /rainbow line divider/i })).toBeNull();

      // Instant search across catalog
      const searchInput = catalog.getByLabelText(/search content templates/i);
      await user.type(searchInput, 'vCard');
      expect(catalog.getByRole('button', { name: /save contact/i })).toBeInTheDocument();
      expect(catalog.queryByRole('button', { name: /product card/i })).toBeNull();

      // Add a vCard Contact block
      await user.click(catalog.getByRole('button', { name: /save contact/i }));

      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items).toHaveLength(3);
      expect(latest.sections[2].items[2].contentType).toBe('contact');
      expect(latest.sections[2].items[2].actionType).toBe('vcard');

      // Add a second block (Rich Text) & third block (Event) — unlimited items supported
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const dialog2 = within(screen.getByRole('dialog', { name: /add content/i }));
      await dialog2.getByRole('button', { name: 'Text' }).click();
      await user.click(dialog2.getByRole('button', { name: /rich text/i }));

      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const dialog3 = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(dialog3.getByRole('button', { name: 'Events' }));
      await user.click(dialog3.getByRole('button', { name: /upcoming event/i }));

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items).toHaveLength(5);
      expect(latest.sections[2].items[3].contentType).toBe('text');
      expect(latest.sections[2].items[4].contentType).toBe('event');
    });

    it('renders all 7 unlocked DisplayModePicker modes, switches to Carousel, and manages unlimited mediaItems', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      // Expand GitHub item inside section 3
      await user.click(screen.getByRole('button', { name: 'Edit GitHub' }));

      const modes = ['Classic', 'Featured', 'Cards', 'Grid', 'Carousel', 'Profile', 'Single'];
      for (const modeLabel of modes) {
        const btn = screen.getByRole('button', { name: new RegExp(`Display mode: ${modeLabel}`, 'i') });
        expect(btn).toBeInTheDocument();
        expect(btn.textContent).not.toMatch(/\bpro\b/i);
        expect(btn).not.toBeDisabled();
      }

      await user.click(screen.getByRole('button', { name: /display mode: carousel/i }));

      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      const githubItem = latest.sections[2].items[0];
      expect(githubItem.displayMode).toBe('carousel');

      // Add 4 unlimited media items
      for (let idx = 1; idx <= 4; idx++) {
        await user.click(screen.getByRole('button', { name: /add media item/i }));
        const urlInput = screen.getByLabelText(`Media ${idx} image URL`);
        fireEvent.change(urlInput, { target: { value: `https://example.com/slide-${idx}.jpg` } });
        const captionInput = screen.getByLabelText(`Media ${idx} caption`);
        fireEvent.change(captionInput, { target: { value: `Slide ${idx}` } });
      }

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].mediaItems).toHaveLength(4);
      expect(latest.sections[2].items[0].mediaItems?.[3]).toMatchObject({
        imageUrl: 'https://example.com/slide-4.jpg',
        caption: 'Slide 4',
      });

      // Reorder media 2 up -> becomes #1, then delete media 4
      await user.click(screen.getByRole('button', { name: 'Move media 2 up' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].mediaItems?.[0].caption).toBe('Slide 2');

      await user.click(screen.getByRole('button', { name: 'Delete media 4' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].mediaItems).toHaveLength(3);
    });

    it('reorders, duplicates, toggles visibility, detects smart embeds, and deletes items', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      // Duplicate GitHub in section 3
      await user.click(screen.getByRole('button', { name: 'Duplicate GitHub' }));
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items).toHaveLength(3);
      expect(latest.sections[2].items[1].title).toContain('GitHub');
      expect(latest.sections[2].items[1].id).not.toBe(latest.sections[2].items[0].id);

      // Reorder My best Achievement up
      await user.click(screen.getByRole('button', { name: 'Move My best Achievement up' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[1].id).toBe('item-achievement');

      // Toggle visibility off on GitHub
      await user.click(screen.getByRole('button', { name: 'Toggle visibility for GitHub' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].enabled).toBe(false);

      // Expand GitHub and paste a YouTube URL -> smart embed helper pill appears & applies embed
      await user.click(screen.getByRole('button', { name: 'Edit GitHub' }));
      const urlInput = screen.getByLabelText(/destination url/i);
      await user.clear(urlInput);
      await user.type(urlInput, 'https://youtu.be/dQw4w9WgXcQ');

      const smartBtn = await screen.findByRole('button', { name: /enable youtube embed/i });
      await user.click(smartBtn);

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].actionType).toBe('embed');
      expect(latest.sections[2].items[0].embedUrl).toBe(
        'https://www.youtube.com/embed/dQw4w9WgXcQ',
      );

      // Delete the duplicated item
      await user.click(screen.getByRole('button', { name: /delete github \(copy\)/i }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items).toHaveLength(2);
    });

    it('renders Collection Cards with folder icon, 4 unlocked layout options, collapse/expand, options menu, drag-and-drop across collections, Move to collection selector, and bottom + Add pill', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      const sec1Card = document.querySelector('[data-collection-card="section-social"]') as HTMLElement;
      const sec3Card = document.querySelector('[data-collection-card="section-arbeitszimmer"]') as HTMLElement;
      expect(sec1Card).toBeInTheDocument();
      expect(sec3Card).toBeInTheDocument();

      // Folder icon + inline title placeholder
      expect(sec1Card.querySelector('[data-collection-folder="true"]')).toBeInTheDocument();
      expect(within(sec1Card).getByPlaceholderText('Add collection title')).toBeInTheDocument();

      // 4 unlocked Collection Layout Picker options (List, Grid, Carousel, Showcase)
      for (const layoutLabel of ['List', 'Grid', 'Carousel', 'Showcase']) {
        const btn = within(sec1Card).getByRole('button', {
          name: new RegExp(`Collection layout: ${layoutLabel}`, 'i'),
        });
        expect(btn).toBeInTheDocument();
        expect(btn).not.toBeDisabled();
        expect(btn.textContent).not.toMatch(/\bpro\b/i);
      }

      expect(
        within(sec1Card).getByRole('button', { name: /collection layout: list/i }),
      ).toHaveAttribute('aria-pressed', 'true');

      await user.click(
        within(sec1Card).getByRole('button', { name: /collection layout: grid/i }),
      );
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].layout).toBe('grid');
      expect(
        within(sec1Card).getByRole('button', { name: /collection layout: grid/i }),
      ).toHaveAttribute('aria-pressed', 'true');

      // Drag-and-drop dropzone text present
      expect(
        within(sec3Card).getByText(/add or drag links into this collection/i),
      ).toBeInTheDocument();

      // Drag GitHub from section 3 into section 1 dropzone -> moves cleanly without duplicating IDs
      const githubRow = sec3Card.querySelector('[data-studio-item-id="item-github"]') as HTMLElement;
      expect(githubRow).toHaveAttribute('draggable', 'true');

      const sec1Dropzone = sec1Card.querySelector(
        '[data-collection-dropzone="section-social"]',
      ) as HTMLElement;
      const store: Record<string, string> = {};
      const dt = {
        effectAllowed: 'move',
        dropEffect: 'move',
        setData: (type: string, val: string) => {
          store[type] = val;
        },
        getData: (type: string) => store[type] ?? '',
      };

      fireEvent.dragStart(githubRow, { dataTransfer: dt });
      fireEvent.dragOver(sec1Dropzone, { dataTransfer: dt });
      fireEvent.drop(sec1Dropzone, { dataTransfer: dt });
      fireEvent.dragEnd(githubRow, { dataTransfer: dt });

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].items.some((i) => i.id === 'item-github')).toBe(true);
      expect(latest.sections[2].items.some((i) => i.id === 'item-github')).toBe(false);
      const allIdsAfterDrop = latest.sections.flatMap((s) => s.items.map((i) => i.id));
      expect(new Set(allIdsAfterDrop).size).toBe(allIdsAfterDrop.length);

      // Self-drop and unknown payload drop do not duplicate or trigger spurious config changes
      const callsBeforeNoOpDrops = onConfigSpy.mock.calls.length;
      const movedGithubRow = sec1Card.querySelector(
        '[data-studio-item-id="item-github"]',
      ) as HTMLElement;
      fireEvent.dragStart(movedGithubRow, { dataTransfer: dt });
      fireEvent.drop(sec1Dropzone, { dataTransfer: dt });
      fireEvent.dragEnd(movedGithubRow, { dataTransfer: dt });

      const unknownDt = {
        setData: vi.fn(),
        getData: () => 'unknown-garbage-payload',
      };
      fireEvent.drop(sec3Card, { dataTransfer: unknownDt });

      expect(onConfigSpy).toHaveBeenCalledTimes(callsBeforeNoOpDrops);
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].items.filter((i) => i.id === 'item-github')).toHaveLength(1);

      // Accessible "Move to collection" select moves GitHub back to section 3
      const moveSelect = within(sec1Card).getByLabelText(/move github to collection/i);
      await user.selectOptions(moveSelect, 'section-arbeitszimmer');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].items.some((i) => i.id === 'item-github')).toBe(false);
      expect(latest.sections[2].items.some((i) => i.id === 'item-github')).toBe(true);

      // Drag-and-drop within the same collection reorders cleanly
      const sec3AchievementRow = sec3Card.querySelector(
        '[data-studio-item-id="item-achievement"]',
      ) as HTMLElement;
      const sec3GithubRow = sec3Card.querySelector(
        '[data-studio-item-id="item-github"]',
      ) as HTMLElement;
      fireEvent.dragStart(sec3GithubRow, { dataTransfer: dt });
      fireEvent.dragOver(sec3AchievementRow, { dataTransfer: dt });
      fireEvent.drop(sec3AchievementRow, { dataTransfer: dt });
      fireEvent.dragEnd(sec3GithubRow, { dataTransfer: dt });

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items.map((i) => i.id)).toEqual([
        'item-github',
        'item-achievement',
      ]);

      // Collapse / expand collection card
      const collapseBtn = within(sec3Card).getByRole('button', {
        name: /collapse section 3/i,
      });
      expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
      await user.click(collapseBtn);
      expect(
        within(sec3Card).getByRole('button', { name: /expand section 3/i }),
      ).toHaveAttribute('aria-expanded', 'false');
      expect(within(sec3Card).queryByText('My best Achievement')).toBeNull();
      await user.click(within(sec3Card).getByRole('button', { name: /expand section 3/i }));
      expect(within(sec3Card).getByText('My best Achievement')).toBeInTheDocument();

      // ⋮ options menu -> Duplicate collection generates fresh IDs
      await user.click(within(sec3Card).getByRole('button', { name: 'Collection 3 options' }));
      await user.click(within(sec3Card).getByRole('button', { name: 'Duplicate collection' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections).toHaveLength(4);
      expect(latest.sections[3].title).toContain('Copy');
      expect(latest.sections[3].id).not.toBe(latest.sections[2].id);
      const allIdsAfterDup = latest.sections.flatMap((s) => s.items.map((i) => i.id));
      expect(new Set(allIdsAfterDup).size).toBe(allIdsAfterDup.length);

      // Bottom + Add pill button opens AddContentCatalogModal for section 4
      const sec4Card = document.querySelector(
        `[data-collection-card="${latest.sections[3].id}"]`,
      ) as HTMLElement;
      await user.click(within(sec4Card).getByRole('button', { name: /add to section 4/i }));
      const cat = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(cat.getByRole('button', { name: /website link/i }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[3].items.some((i) => i.title === 'Website Link')).toBe(true);
    });

    it('enforces the 250 KB local file check and never embeds SVG/HTML data URLs', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('button', { name: 'Edit My best Achievement' }));
      const fileInput = screen.getByLabelText(/local file \/ image/i) as HTMLInputElement;

      // 1. Small raster PNG (< 250 KB) embeds data URL preview AND offers repo path switch
      const smallPng = new File([new Uint8Array(128)], 'badge.png', { type: 'image/png' });
      await user.upload(fileInput, smallPng);

      await waitFor(() => {
        const latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
        const ach = latest.sections[2].items[1];
        expect(ach.thumbnailUrl).toMatch(/^data:image\/png;base64,/);
      });

      await user.click(
        screen.getByRole('button', { name: /use repo path \(\.\/assets\/files\/badge\.png\)/i }),
      );
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[1].thumbnailUrl).toBe('./assets/files/badge.png');
      expect(screen.getByText(/public\/assets\/files\//i)).toBeInTheDocument();

      // 2. Large raster PNG (>= 250 KB) defaults straight to ./assets/files/<filename> with reminder
      const largeBytes = new Uint8Array(260 * 1024);
      const largePng = new File([largeBytes], 'huge-poster.png', { type: 'image/png' });
      await user.upload(fileInput, largePng);

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[1].thumbnailUrl).toBe('./assets/files/huge-poster.png');
      expect(latest.sections[2].items[1].thumbnailUrl).not.toMatch(/^data:/);
      const reminderBanner = screen.getByRole('status');
      expect(reminderBanner).toHaveTextContent(/250 KB/i);
      expect(reminderBanner).toHaveTextContent(/public\/assets\/files\//i);

      // 3. Unsafe SVG & HTML (< 250 KB) never embed data:image/svg+xml or data:text/html
      const smallSvg = new File(['<svg><script>alert(1)</script></svg>'], 'vector.svg', {
        type: 'image/svg+xml',
      });
      await user.upload(fileInput, smallSvg);

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[1].url).toBe('./assets/files/vector.svg');
      expect(latest.sections[2].items[1].url).not.toMatch(/^data:image\/svg\+xml/);
      expect(latest.sections[2].items[1].thumbnailUrl ?? '').not.toMatch(/^data:image\/svg\+xml/);

      const smallHtml = new File(['<h1>xss</h1>'], 'snippet.html', { type: 'text/html' });
      await user.upload(fileInput, smallHtml);

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[1].url).toBe('./assets/files/snippet.html');
      expect(latest.sections[2].items[1].url).not.toMatch(/^data:text\/html/);
    });

    it('closes AddContentCatalogModal on Escape without closing StudioDrawer, then closes StudioDrawer on second Escape', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<StudioTestHarness onClose={onClose} />);

      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      expect(screen.getByRole('dialog', { name: /add content/i })).toBeInTheDocument();

      await user.keyboard('{Escape}');
      expect(screen.queryByRole('dialog', { name: /add content/i })).toBeNull();
      expect(onClose).not.toHaveBeenCalled();

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('edits type-specific commerce and text metadata fields cleanly', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      // Add a Commerce Product Card to section 3 (auto-added at index 2)
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const cat1 = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(cat1.getByRole('button', { name: 'Commerce' }));
      await user.click(cat1.getByRole('button', { name: /product card/i }));

      await user.click(screen.getByRole('button', { name: 'Edit Featured Product' }));
      expect(screen.getByLabelText(/monochrome icon/i)).toHaveValue('commerce');
      fireEvent.change(screen.getByLabelText(/^price$/i), { target: { value: '250.000' } });
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[2].commerceMeta?.price).toBe('250.000');

      // Add a Rich Text block to section 3 (index 3) and edit textBody + alignment
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const cat2 = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(cat2.getByRole('button', { name: 'Text' }));
      await user.click(cat2.getByRole('button', { name: /rich text/i }));

      await user.click(screen.getByRole('button', { name: 'Edit Note' }));
      fireEvent.change(screen.getByLabelText(/text body/i), {
        target: { value: 'Updated Buttercream Aurora note' },
      });
      await user.selectOptions(screen.getByLabelText(/alignment/i), 'center');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[3].textBody).toBe('Updated Buttercream Aurora note');
      expect(latest.sections[2].items[3].textAlign).toBe('center');
    });

    it('edits event startIso buffering, contact metadata, and catalog content icons cleanly', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      // Add an Upcoming Event block to section 3 (index 2), verify calendar icon, clear startIso without snap-back, and edit location
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const catEvent = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(catEvent.getByRole('button', { name: 'Events' }));
      await user.click(catEvent.getByRole('button', { name: /upcoming event/i }));

      await user.click(screen.getByRole('button', { name: 'Edit Upcoming Event' }));
      expect(screen.getByLabelText(/monochrome icon/i)).toHaveValue('calendar');

      const startIsoInput = screen.getByLabelText(/start date\/time/i) as HTMLInputElement;
      await user.clear(startIsoInput);
      expect(startIsoInput.value).toBe('');
      await user.type(startIsoInput, '2026-12-31T20:00:00Z');
      fireEvent.change(screen.getByLabelText(/location \/ venue/i), {
        target: { value: 'Ho Chi Minh City' },
      });

      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[2].eventMeta?.startIso).toBe('2026-12-31T20:00:00Z');
      expect(latest.sections[2].items[2].eventMeta?.location).toBe('Ho Chi Minh City');

      // Clearing startIso and blurring restores a valid non-empty fallback ISO value
      await user.clear(startIsoInput);
      expect(startIsoInput.value).toBe('');
      fireEvent.blur(startIsoInput);
      expect(startIsoInput.value.length).toBeGreaterThan(0);

      // Add a Contact vCard block to section 3 (index 3), verify phone icon, and edit email/phone/copyValue
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const catContact = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(catContact.getByRole('button', { name: 'Contact' }));
      await user.click(catContact.getByRole('button', { name: /save contact/i }));

      await user.click(screen.getByRole('button', { name: 'Edit Save My Contact' }));
      expect(screen.getByLabelText(/monochrome icon/i)).toHaveValue('phone');

      fireEvent.change(screen.getByLabelText(/^email$/i), {
        target: { value: 'dat@alolan.dev' },
      });
      fireEvent.change(screen.getByLabelText(/^phone$/i), {
        target: { value: '+84901234567' },
      });
      fireEvent.change(screen.getByLabelText(/1-click copy value/i), {
        target: { value: 'dat@alolan.dev' },
      });

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[3].contactMeta).toMatchObject({
        email: 'dat@alolan.dev',
        phone: '+84901234567',
        copyValue: 'dat@alolan.dev',
      });
    });

    it('omits hardcoded fileMeta on catalog file templates so editing Destination URL updates inspectFileUrl dynamically and supports Auto (from URL)', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      const cat = within(screen.getByRole('dialog', { name: /add content/i }));
      await user.click(cat.getByRole('button', { name: /pdf \/ document \/ file/i }));

      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      let addedItem = latest.sections[2].items[2];
      expect(addedItem.fileMeta).toBeUndefined();
      expect(inspectFileUrl(addedItem.url || '', addedItem.fileMeta)).toMatchObject({
        extension: 'pdf',
        badge: 'PDF',
        previewKind: 'pdf',
        fileName: 'document.pdf',
      });

      await user.click(screen.getByRole('button', { name: 'Edit PDF Document' }));

      const urlInput = screen.getByLabelText(/destination url/i);
      await user.clear(urlInput);
      await user.type(urlInput, './assets/files/cv.docx');

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      addedItem = latest.sections[2].items[2];
      expect(inspectFileUrl(addedItem.url || '', addedItem.fileMeta)).toMatchObject({
        extension: 'docx',
        badge: 'DOCX',
        previewKind: 'download',
      });

      const previewKindSelect = screen.getByLabelText(/preview kind/i) as HTMLSelectElement;
      expect(previewKindSelect.value).toBe('');
      await user.selectOptions(previewKindSelect, 'text');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[2].fileMeta?.previewKind).toBe('text');

      await user.selectOptions(previewKindSelect, '');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[2].fileMeta?.previewKind).toBeUndefined();
      expect(inspectFileUrl(latest.sections[2].items[2].url || '', latest.sections[2].items[2].fileMeta)).toMatchObject({
        extension: 'docx',
        badge: 'DOCX',
        previewKind: 'download',
      });

      // Re-selecting the same local file works because input value resets cleanly
      const fileInput = screen.getByLabelText(/local file \/ image/i) as HTMLInputElement;
      const docFile = new File([new Uint8Array(64)], 'same-name.pdf', { type: 'application/pdf' });
      await user.upload(fileInput, docFile);
      expect(fileInput.value).toBe('');
      await user.upload(fileInput, docFile);
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[2].url).toBe('./assets/files/same-name.pdf');
    });

    it('shows inline role="alert" validation hints on secondary URL inputs in StudioItemEditor', async () => {
      const user = userEvent.setup();
      render(<StudioTestHarness />);

      // Expand GitHub item and test Thumbnail URL, Embed iframe URL, Media image URL, Media link URL, Profile Spotlight avatar URL
      await user.click(screen.getByRole('button', { name: 'Edit GitHub' }));

      const thumbInput = screen.getByLabelText(/thumbnail url/i);
      fireEvent.change(thumbInput, { target: { value: 'not-a-valid-url' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(thumbInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      await user.selectOptions(screen.getByLabelText(/content type/i), 'media');
      const embedInput = screen.getByLabelText(/embed iframe url/i);
      fireEvent.change(embedInput, { target: { value: '/\\evil.example' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(embedInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      await user.click(screen.getByRole('button', { name: /add media item/i }));
      const mediaImgInput = screen.getByLabelText('Media 1 image URL');
      fireEvent.change(mediaImgInput, { target: { value: 'evil.example/no-scheme.png' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(mediaImgInput, { target: { value: 'https://example.com/ok.png' } });
      expect(screen.queryByRole('alert')).toBeNull();

      const mediaLinkInput = screen.getByLabelText('Media 1 link URL');
      fireEvent.change(mediaLinkInput, { target: { value: 'javascript:alert(1)' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(mediaLinkInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      await user.click(screen.getByRole('button', { name: /display mode: profile/i }));
      const spotlightAvatarInput = screen.getByLabelText(/spotlight avatar url/i);
      fireEvent.change(spotlightAvatarInput, { target: { value: 'bad-avatar' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(spotlightAvatarInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      // Commerce Payment QR image URL
      await user.selectOptions(screen.getByLabelText(/content type/i), 'commerce');
      const qrInput = screen.getByLabelText(/payment qr image url/i);
      fireEvent.change(qrInput, { target: { value: 'bad-qr-url' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(qrInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      // Contact website
      await user.selectOptions(screen.getByLabelText(/content type/i), 'contact');
      const websiteInput = screen.getByLabelText(/^website$/i);
      fireEvent.change(websiteInput, { target: { value: 'example.com/missing-scheme' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(websiteInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('manages StudioDrawer focus, traps Tab/Shift+Tab, locks body scroll cleanly across nested modals, and guards backdrop drag-clicks', async () => {
      const user = userEvent.setup();

      function ControlledDrawerTest() {
        const [isOpen, setIsOpen] = useState(false);
        const [config, setConfig] = useState<ProfileConfig>(() => cloneSeedConfig());

        return (
          <div>
            <button type="button" onClick={() => setIsOpen(true)}>
              Open Studio Trigger
            </button>
            <button type="button">Outside Background Button</button>
            <StudioDrawer
              isOpen={isOpen}
              config={config}
              onChangeConfig={setConfig}
              onExportJson={vi.fn()}
              onCopyJson={vi.fn()}
              onImportConfig={vi.fn()}
              onDiscardDraft={vi.fn()}
              onLockStudio={vi.fn()}
              onClose={() => setIsOpen(false)}
              onToast={vi.fn()}
            />
          </div>
        );
      }

      render(<ControlledDrawerTest />);

      const openTrigger = screen.getByRole('button', { name: 'Open Studio Trigger' });
      const outsideBtn = screen.getByRole('button', { name: 'Outside Background Button' });
      openTrigger.focus();
      expect(openTrigger).toHaveFocus();
      expect(document.body.style.overflow).toBe('');

      await user.click(openTrigger);

      const drawerDialog = screen.getByRole('dialog', { name: /rainbow line studio/i });
      expect(drawerDialog).toHaveFocus();
      expect(document.body.style.overflow).toBe('hidden');

      // Shift+Tab from dialog root wraps to last focusable element inside drawer, never escaping outside
      await user.tab({ shift: true });
      expect(drawerDialog.contains(document.activeElement)).toBe(true);
      expect(outsideBtn).not.toHaveFocus();

      // Tab from last focusable element wraps back to first focusable element (Close Studio)
      await user.tab();
      expect(screen.getByRole('button', { name: 'Close Studio' })).toHaveFocus();
      expect(outsideBtn).not.toHaveFocus();

      // Opening and closing nested AddContentCatalogModal keeps body overflow locked until StudioDrawer itself closes
      await user.click(screen.getByRole('button', { name: /add content to section 3/i }));
      expect(screen.getByRole('dialog', { name: /add content/i })).toBeInTheDocument();
      expect(document.body.style.overflow).toBe('hidden');

      await user.keyboard('{Escape}');
      expect(screen.queryByRole('dialog', { name: /add content/i })).toBeNull();
      expect(document.body.style.overflow).toBe('hidden');

      // mouseDown inside drawer input -> click on backdrop does NOT dismiss drawer
      const backdrop = document.querySelector('[data-studio-backdrop="true"]') as HTMLElement;
      expect(backdrop).not.toBeNull();
      const newSectionInput = screen.getByLabelText(/new section title/i);
      fireEvent.mouseDown(newSectionInput);
      fireEvent.click(backdrop);
      expect(screen.getByRole('dialog', { name: /rainbow line studio/i })).toBeInTheDocument();

      // Direct mouseDown + click on backdrop closes drawer, restores body scroll & restores focus to trigger
      fireEvent.mouseDown(backdrop);
      fireEvent.click(backdrop);
      expect(screen.queryByRole('dialog', { name: /rainbow line studio/i })).toBeNull();
      expect(document.body.style.overflow).toBe('');
      expect(openTrigger).toHaveFocus();
    });

    it('lets owner assign a Ressha train via ResshaPicker, clear custom thumbnails with 1 click, and edit collection station lineCode & lineColor', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      const cfgWithAutoSync = cloneSeedConfig();
      cfgWithAutoSync.sections[0].items[0].connectedAccount = {
        platform: 'instagram',
        handle: 'ths04.mdat__',
        confirmed: true,
        autoSyncAvatar: true,
        autoSyncFollowers: false,
      };
      render(<StudioTestHarness initialConfig={cfgWithAutoSync} onConfigSpy={onConfigSpy} />);

      // 1. Update section 1 station lineCode & lineColor
      const lineCodeInput = screen.getByLabelText('Collection 1 line code');
      await user.clear(lineCodeInput);
      await user.type(lineCodeInput, '06');
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].lineCode).toBe('06');

      const lineColorSelect = screen.getByLabelText('Collection 1 line color');
      await user.selectOptions(lineColorSelect, 'orange');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].lineColor).toBe('orange');

      // 2. Edit GitHub (thumbnail-less) and switch Ressha from diesel-utility -> fire-rescue
      await user.click(screen.getByRole('button', { name: 'Edit GitHub' }));
      await user.click(screen.getByRole('button', { name: /Ressha: Fire Ressha · Rescue/i }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[2].items[0].resshaId).toBe('fire-rescue');

      // 3. Edit Instagram (has custom thumbnailUrl & autoSyncAvatar: true) -> shows custom-photo notice & 1-click "Use Ressha instead"
      await user.click(screen.getByRole('button', { name: 'Edit Instagram' }));
      expect(screen.getByText(/custom photo thumbnail is currently active/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /use ressha instead/i }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.sections[0].items[0].thumbnailUrl).toBeUndefined();
      expect(latest.sections[0].items[0].connectedAccount?.autoSyncAvatar).toBe(false);

      // Live sync snapshot must NOT snap Instagram back to synced photo once owner chose Ressha
      const afterSync = applyLiveSyncToConfig(latest, {
        'instagram:ths04.mdat__': {
          key: 'instagram:ths04.mdat__',
          platform: 'instagram',
          handle: 'ths04.mdat__',
          avatarUrl: 'https://cdn.example.com/fresh-ig.jpg',
          followersCount: 199,
          updatedAt: '2026-12-19T00:00:00.000Z',
          source: 'test',
        },
      });
      expect(afterSync.sections[0].items[0].thumbnailUrl).toBeUndefined();
    });
  });

  describe('Profile & Header tab', () => {
    it('renders all 5 unlocked HeaderStylePicker styles and 6 shape presets, and updates profile fields', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('tab', { name: /profile & header/i }));

      for (const styleLabel of ['Classic', 'Hero', 'Banner', 'Cutout', 'Shape']) {
        const btn = screen.getByRole('button', {
          name: new RegExp(`Header style: ${styleLabel}`, 'i'),
        });
        expect(btn).toBeInTheDocument();
        expect(btn.textContent).not.toMatch(/pro/i);
        expect(btn).not.toBeDisabled();
      }

      // Switch to Shape -> reveals 6 shape presets
      await user.click(screen.getByRole('button', { name: /header style: shape/i }));
      for (const shapeLabel of ['Lobe', 'Squircle', 'Arch', 'Flower', 'Hexagon', 'Star']) {
        expect(
          screen.getByRole('button', { name: new RegExp(`Shape preset: ${shapeLabel}`, 'i') }),
        ).toBeInTheDocument();
      }

      await user.click(screen.getByRole('button', { name: /shape preset: hexagon/i }));
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.profile.headerStyle).toBe('shape');
      expect(latest.profile.headerShape).toBe('hexagon');

      // Update displayName & bio
      const nameInput = screen.getByLabelText(/^display name$/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Minh Đạt Studio');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.profile.displayName).toBe('Minh Đạt Studio');
    });

    it('adds, edits, and deletes social links and follower breakdown accounts', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('tab', { name: /profile & header/i }));

      // Add social link
      await user.click(screen.getByRole('button', { name: /add social link/i }));
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.socials).toHaveLength(6);

      const newSocialUrl = screen.getByLabelText('Social 6 URL');
      await user.clear(newSocialUrl);
      await user.type(newSocialUrl, 'https://discord.gg/alolan');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.socials[5].url).toBe('https://discord.gg/alolan');

      await user.click(screen.getByRole('button', { name: 'Delete social 6' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.socials).toHaveLength(5);

      // Add follower account
      await user.click(screen.getByRole('button', { name: /add follower account/i }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.followers).toHaveLength(4);

      const countInput = screen.getByLabelText('Follower 4 count');
      await user.clear(countInput);
      await user.type(countInput, '50');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.followers[3].count).toBe(50);

      await user.click(screen.getByRole('button', { name: 'Delete follower 4' }));
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.followers).toHaveLength(3);
    });

    it('shows inline role="alert" validation hints on secondary URL inputs in Profile & Header tab', async () => {
      const user = userEvent.setup();
      render(<StudioTestHarness />);

      await user.click(screen.getByRole('tab', { name: /profile & header/i }));

      const avatarInput = screen.getByLabelText(/avatar url/i);
      fireEvent.change(avatarInput, { target: { value: 'missing-scheme.png' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(avatarInput, { target: { value: './assets/media/avatar.gif' } });
      expect(screen.queryByRole('alert')).toBeNull();

      const heroInput = screen.getByLabelText(/hero portrait url/i);
      fireEvent.change(heroInput, { target: { value: '/\\evil.example' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(heroInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      const bannerInput = screen.getByLabelText(/banner cover url/i);
      fireEvent.change(bannerInput, { target: { value: 'javascript:alert(1)' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(bannerInput, { target: { value: '' } });
      expect(screen.queryByRole('alert')).toBeNull();

      const socialUrlInput = screen.getByLabelText('Social 1 URL');
      fireEvent.change(socialUrlInput, { target: { value: 'instagram.com/no-https' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(socialUrlInput, { target: { value: 'https://instagram.com/ths04.mdat__' } });
      expect(screen.queryByRole('alert')).toBeNull();

      const followerUrlInput = screen.getByLabelText('Follower 1 URL');
      fireEvent.change(followerUrlInput, { target: { value: '//evil.example' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
      fireEvent.change(followerUrlInput, { target: { value: 'https://instagram.com/ths04.mdat__' } });
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('supports Confirmed-Connected avatar import in StudioItemEditor, Profile Avatar, and Follower Sync Now', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      const onToast = vi.fn();

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url === 'https://api.github.com/users/ths04mdat') {
          return new Response(
            JSON.stringify({
              avatar_url: 'https://avatars.githubusercontent.com/u/555?v=4',
              followers: 99,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('Not Found', { status: 404 });
      });

      render(<StudioTestHarness onConfigSpy={onConfigSpy} onToast={onToast} />);

      // 1. Item editor: expand Facebook item in section 1, import avatar via Confirmed Connected
      await user.click(screen.getByRole('button', { name: 'Edit Facebook' }));
      expect(screen.getByText(/import avatar from profile/i)).toBeInTheDocument();
      const itemHandleInput = screen.getByLabelText(/connected handle/i);
      await user.clear(itemHandleInput);
      await user.type(itemHandleInput, 'mdatchuyenhoa');
      await user.click(screen.getByRole('button', { name: /^connect & import$/i }));

      await waitFor(() => {
        const latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
        const fbItem = latest.sections[0].items[1];
        expect(fbItem.thumbnailUrl).toBe('https://unavatar.io/facebook/mdatchuyenhoa');
        expect(fbItem.fallbackThumbnailUrl).toBe('./assets/media/facebook.jpeg');
        expect(fbItem.connectedAccount?.confirmed).toBe(true);
      });
      expect(screen.getByText('Confirmed Connected')).toBeInTheDocument();

      // 2. Profile & Header tab: Profile avatar import + Follower Sync Now
      await user.click(screen.getByRole('tab', { name: /profile & header/i }));
      await user.selectOptions(screen.getByLabelText(/profile avatar connected platform/i), 'github');
      const profileHandleInput = screen.getByLabelText(/profile avatar connected handle/i);
      await user.clear(profileHandleInput);
      await user.type(profileHandleInput, 'ths04mdat');
      await user.click(screen.getByRole('button', { name: /connect & import avatar/i }));

      await waitFor(() => {
        const latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
        expect(latest.profile.avatarUrl).toBe('https://avatars.githubusercontent.com/u/555?v=4');
        expect(latest.profile.fallbackAvatarUrl).toBe('./assets/media/avatar.gif');
        expect(latest.profile.connectedAvatar?.confirmed).toBe(true);
      });

      // Add a GitHub follower account, connect & sync live count
      await user.click(screen.getByRole('button', { name: /add follower account/i }));
      await user.selectOptions(screen.getByLabelText('Follower 4 platform'), 'github');
      const followerHandleInput = screen.getByLabelText('Follower 4 connected handle');
      await user.clear(followerHandleInput);
      await user.type(followerHandleInput, 'ths04mdat');
      await user.click(screen.getByRole('button', { name: /sync follower 4/i }));

      await waitFor(() => {
        const latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
        expect(latest.followers[3].count).toBe(99);
        expect(latest.followers[3].avatarUrl).toBe(
          'https://avatars.githubusercontent.com/u/555?v=4',
        );
        expect(latest.followers[3].connectedAccount?.confirmed).toBe(true);
      });
    });
  });

  describe('Theme & Password tab', () => {
    it('rotates Studio password via PBKDF2-SHA256 without storing plaintext and triggers confirmation toast', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      const onToast = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} onToast={onToast} />);

      await user.click(screen.getByRole('tab', { name: /theme & password/i }));

      // Toggle Imagination Steam off and adjust intensity cleanly without legacy snow fields
      const steamSwitch = screen.getByRole('switch', { name: /default imagination steam/i });
      expect(steamSwitch).toHaveAttribute('aria-checked', 'true');
      await user.click(steamSwitch);
      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.theme.atmosphereEnabled).toBe(false);
      expect(latest.theme.snowEnabled).toBeUndefined();

      const intensitySelect = screen.getByLabelText(/steam & sparkle intensity/i);
      await user.selectOptions(intensitySelect, 'gentle');
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.theme.atmosphereIntensity).toBe('gentle');
      expect(latest.theme.snowIntensity).toBeUndefined();

      // Mismatch password validation
      const newPassInput = screen.getByLabelText(/^new password$/i) as HTMLInputElement;
      const confirmPassInput = screen.getByLabelText(/^confirm password$/i) as HTMLInputElement;

      await user.type(newPassInput, 'aurora-secret-2026');
      await user.type(confirmPassInput, 'different-secret');
      await user.click(screen.getByRole('button', { name: /update studio password/i }));
      expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i);

      // Valid password rotation
      await user.clear(confirmPassInput);
      await user.type(confirmPassInput, 'aurora-secret-2026');
      await user.click(screen.getByRole('button', { name: /update studio password/i }));

      await waitFor(() => {
        expect(onToast).toHaveBeenCalledWith(expect.stringMatching(/password updated/i));
      });

      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.studioAuth.algorithm).toBe('PBKDF2-SHA256');
      expect(latest.studioAuth.salt).not.toBe(seedConfig.studioAuth.salt);
      expect(latest.studioAuth.hash).not.toBe(seedConfig.studioAuth.hash);
      expect(JSON.stringify(latest)).not.toContain('aurora-secret-2026');
      expect(newPassInput.value).toBe('');
      expect(confirmPassInput.value).toBe('');

      const verified = await verifyStudioPassword('aurora-secret-2026', latest.studioAuth);
      expect(verified).toBe(true);
    });

    it('rejects passwords shorter than 6 characters without mutating studioAuth or calling onToast', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      const onToast = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} onToast={onToast} />);

      await user.click(screen.getByRole('tab', { name: /theme & password/i }));

      const newPassInput = screen.getByLabelText(/^new password$/i);
      const confirmPassInput = screen.getByLabelText(/^confirm password$/i);

      await user.type(newPassInput, '12345');
      await user.type(confirmPassInput, '12345');
      await user.click(screen.getByRole('button', { name: /update studio password/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(/at least 6 characters/i);
      expect(onConfigSpy).not.toHaveBeenCalled();
      expect(onToast).not.toHaveBeenCalled();
    });

    it('lets owner toggle Live Profile Sync autoSyncOnLoad and validate customSyncEndpoint', async () => {
      const user = userEvent.setup();
      const onConfigSpy = vi.fn();
      render(<StudioTestHarness onConfigSpy={onConfigSpy} />);

      await user.click(screen.getByRole('tab', { name: /theme.*sync/i }));

      const autoSyncSwitch = screen.getByRole('switch', { name: /auto-sync on page refresh/i });
      expect(autoSyncSwitch).toHaveAttribute('aria-checked', 'true');
      await user.click(autoSyncSwitch);

      let latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.syncSettings?.autoSyncOnLoad).toBe(false);

      const endpointInput = screen.getByLabelText(/custom live sync endpoint url/i);
      fireEvent.change(endpointInput, { target: { value: 'javascript:alert(1)' } });
      expect(screen.getByRole('alert')).toBeInTheDocument();

      fireEvent.change(endpointInput, { target: { value: 'https://sync.example.com/feed.json' } });
      expect(screen.queryByRole('alert')).toBeNull();
      latest = onConfigSpy.mock.calls.at(-1)?.[0] as ProfileConfig;
      expect(latest.syncSettings?.customSyncEndpoint).toBe('https://sync.example.com/feed.json');
    });
  });

  describe('Export & Import tab', () => {
    it('exports JSON, copies JSON, rejects invalid JSON without mutating state, imports valid JSON, and locks Studio', async () => {
      const user = userEvent.setup();
      const onExportJson = vi.fn();
      const onCopyJson = vi.fn();
      const onImportConfig = vi.fn();
      const onDiscardDraft = vi.fn();
      const onLockStudio = vi.fn();
      const onToast = vi.fn();

      render(
        <StudioTestHarness
          onExportJson={onExportJson}
          onCopyJson={onCopyJson}
          onImportConfig={onImportConfig}
          onDiscardDraft={onDiscardDraft}
          onLockStudio={onLockStudio}
          onToast={onToast}
        />,
      );

      await user.click(screen.getByRole('tab', { name: /export & import/i }));

      await user.click(screen.getByRole('button', { name: /download profile\.config\.json/i }));
      expect(onExportJson).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /copy json/i }));
      expect(onCopyJson).toHaveBeenCalledTimes(1);

      // 1. Invalid JSON syntax
      const pasteArea = screen.getByLabelText(/paste profile\.config\.json/i);
      fireEvent.change(pasteArea, { target: { value: '{broken-json' } });
      await user.click(screen.getByRole('button', { name: /import json/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(/invalid json/i);
      expect(onImportConfig).not.toHaveBeenCalled();

      // 2. Schema-invalid JSON (unsafe URL)
      const unsafeConfig = cloneSeedConfig();
      unsafeConfig.sections[0].items[0].url = 'javascript:alert(1)';
      fireEvent.change(pasteArea, { target: { value: JSON.stringify(unsafeConfig) } });
      await user.click(screen.getByRole('button', { name: /import json/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(/url/i);
      expect(onImportConfig).not.toHaveBeenCalled();

      // 3. Valid JSON import
      const updatedConfig = cloneSeedConfig();
      updatedConfig.profile.displayName = 'Minh Đạt Imported';
      fireEvent.change(pasteArea, { target: { value: JSON.stringify(updatedConfig) } });
      await user.click(screen.getByRole('button', { name: /import json/i }));

      expect(screen.queryByRole('alert')).toBeNull();
      expect(onImportConfig).toHaveBeenCalledWith(updatedConfig);
      expect(onToast).toHaveBeenCalled();

      // 4. File upload import (valid .json file)
      const fileConfig = cloneSeedConfig();
      fileConfig.profile.handle = 'mdat.imported';
      const jsonFile = new File([JSON.stringify(fileConfig)], 'profile.config.json', {
        type: 'application/json',
      });
      const uploadInput = screen.getByLabelText(/upload json file/i);
      await user.upload(uploadInput, jsonFile);
      await waitFor(() => {
        expect(onImportConfig).toHaveBeenCalledWith(fileConfig);
      });

      await user.click(screen.getByRole('button', { name: /discard local draft/i }));
      expect(onDiscardDraft).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /lock studio/i }));
      expect(onLockStudio).toHaveBeenCalledTimes(1);
    });

    it('displays validation summary alert and blocks export/copy with toast when active config is invalid', async () => {
      const user = userEvent.setup();
      const onExportJson = vi.fn();
      const onCopyJson = vi.fn();
      const onToast = vi.fn();
      const invalidConfig = cloneSeedConfig();
      invalidConfig.profile.avatarUrl = 'javascript:alert(1)';

      render(
        <StudioTestHarness
          initialConfig={invalidConfig}
          onExportJson={onExportJson}
          onCopyJson={onCopyJson}
          onToast={onToast}
        />,
      );

      await user.click(screen.getByRole('tab', { name: /export & import/i }));

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/avatarUrl/i);

      await user.click(screen.getByRole('button', { name: /download profile\.config\.json/i }));
      expect(onExportJson).not.toHaveBeenCalled();
      expect(onToast).toHaveBeenCalledWith(expect.stringMatching(/cannot export|fix validation/i));

      await user.click(screen.getByRole('button', { name: /copy json/i }));
      expect(onCopyJson).not.toHaveBeenCalled();
      expect(onToast).toHaveBeenCalledTimes(2);
    });
  });

  describe('StudioDraftBar', () => {
    it('renders nothing when neither hasDraft nor hasConflict is true', () => {
      const { container } = render(
        <StudioDraftBar
          hasDraft={false}
          hasConflict={false}
          onOpenStudio={vi.fn()}
          onExportJson={vi.fn()}
          onDiscardDraft={vi.fn()}
          onKeepDraftOnConflict={vi.fn()}
          onLoadLiveOnConflict={vi.fn()}
          onLockStudio={vi.fn()}
        />,
      );

      expect(container.firstChild).toBeNull();
    });

    it('renders draft controls and live-site conflict reconciliation actions', async () => {
      const user = userEvent.setup();
      const onOpenStudio = vi.fn();
      const onExportJson = vi.fn();
      const onDiscardDraft = vi.fn();
      const onKeepDraftOnConflict = vi.fn();
      const onLoadLiveOnConflict = vi.fn();
      const onLockStudio = vi.fn();

      const { container } = render(
        <StudioDraftBar
          hasDraft={true}
          hasConflict={true}
          onOpenStudio={onOpenStudio}
          onExportJson={onExportJson}
          onDiscardDraft={onDiscardDraft}
          onKeepDraftOnConflict={onKeepDraftOnConflict}
          onLoadLiveOnConflict={onLoadLiveOnConflict}
          onLockStudio={onLockStudio}
        />,
      );

      expect(
        screen.getByText(/live site was updated — keep draft or load live config/i),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /keep draft/i }));
      expect(onKeepDraftOnConflict).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /load live config/i }));
      expect(onLoadLiveOnConflict).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /reopen studio/i }));
      expect(onOpenStudio).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /export json/i }));
      expect(onExportJson).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /discard draft/i }));
      expect(onDiscardDraft).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /lock studio/i }));
      expect(onLockStudio).toHaveBeenCalledTimes(1);

      assertZeroLinktreeBranding(container);
    });
  });
});
