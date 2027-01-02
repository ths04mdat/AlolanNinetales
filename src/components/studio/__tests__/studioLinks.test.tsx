import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import { SiteConfigSchema, type SiteConfig } from '../../../../shared/schema';
import type { VaultDocumentMeta } from '../../../lib/studioApiClient';
import { LinksTab } from '../LinksTab';

const SAMPLE_VAULT_DOCS: VaultDocumentMeta[] = [
  {
    id: 'achievement-w16',
    title: 'Achievement Certificate (W16)',
    pageCount: 1,
    r2Prefix: 'vault/achievement-w16/',
    watermarkText: 'Viewed on ths04.id.vn',
    createdAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'resume-2026',
    title: 'Engineering Resume 2026',
    pageCount: 2,
    r2Prefix: 'vault/resume-2026/',
    watermarkText: 'Confidential',
    createdAt: '2026-12-21T00:00:00.000Z',
  },
];

function makeCompactConfig(): SiteConfig {
  const seed = createSeedSiteConfig();
  return {
    ...seed,
    sections: [
      {
        id: 'sec-alpha',
        biome: 'overworld',
        title: 'Alpha Section',
        layout: 'list',
        audience: 'both',
        enabled: true,
        items: [
          {
            id: 'item-one',
            title: 'Alpha First Link',
            subtitle: 'First subtitle',
            url: 'https://example.com/one',
            enabled: true,
            audience: 'both',
            displayMode: 'classic',
            contentType: 'link',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'auto',
          },
          {
            id: 'item-two',
            title: 'Alpha Second Link',
            subtitle: 'Second subtitle',
            url: 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
            enabled: true,
            audience: 'personal',
            displayMode: 'featured',
            contentType: 'link',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: ['music'],
            visualMode: 'auto',
          },
        ],
      },
      {
        id: 'sec-beta',
        biome: 'crafting-bench',
        title: 'Beta Section',
        layout: 'grid',
        audience: 'work',
        enabled: true,
        items: [
          {
            id: 'item-three',
            title: 'Beta Project',
            subtitle: 'Third item',
            url: 'https://github.com/ths04mdat',
            enabled: true,
            audience: 'work',
            displayMode: 'cards',
            contentType: 'link',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: ['builder'],
            visualMode: 'motif',
            motifId: 'crafting-bench',
          },
        ],
      },
    ],
  };
}

function renderLinksHarness(initialConfig: SiteConfig = makeCompactConfig()) {
  let latestConfig = initialConfig;

  function Harness() {
    const [config, setConfig] = useState<SiteConfig>(initialConfig);
    const handleChange = (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => {
      setConfig((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        latestConfig = next;
        return next;
      });
    };
    return (
      <LinksTab
        config={config}
        vaultDocs={SAMPLE_VAULT_DOCS}
        onChangeConfig={handleChange}
      />
    );
  }

  const utils = render(<Harness />);
  return {
    ...utils,
    getConfig: () => latestConfig,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Studio LinksTab, ItemEditorPanel & AddContentCatalog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens AddContentCatalog, lists all 8 categories, filters by search, and inserts a template into the target section', () => {
    const { getConfig } = renderLinksHarness();

    const alphaCard = screen.getByTestId('studio-section-sec-alpha');
    fireEvent.click(within(alphaCard).getByRole('button', { name: /add content/i }));

    const dialog = screen.getByRole('dialog', { name: /add content/i });
    for (const category of [
      'Social',
      'Link',
      'Media Embed',
      'Document / Vault',
      'Commerce',
      'Contact vCard',
      'Event',
      'Text & Divider',
    ]) {
      expect(within(dialog).getByRole('button', { name: category })).toBeInTheDocument();
    }

    const searchInput = within(dialog).getByLabelText(/search content templates/i);
    fireEvent.change(searchInput, { target: { value: 'Spotify' } });

    const spotifyBtn = within(dialog).getByRole('button', { name: /spotify playlist/i });
    fireEvent.click(spotifyBtn);

    expect(screen.queryByRole('dialog', { name: /add content/i })).not.toBeInTheDocument();

    const alphaSection = getConfig().sections.find((s) => s.id === 'sec-alpha')!;
    expect(alphaSection.items).toHaveLength(3);
    const inserted = alphaSection.items[2];
    expect(inserted.id).toMatch(/^item-/);
    expect(inserted.contentType).toBe('media');
    expect(inserted.actionType).toBe('embed');
    expect(inserted.embedProvider).toBe('spotify');
  });

  it('edits display mode, Chalk Motif, audience, status effects, and link scheduling states (Scheduled, Expired, Invalid window)', () => {
    const { getConfig } = renderLinksHarness();

    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
    const dialog = screen.getByRole('dialog', { name: /edit/i });

    // Switch Display Mode to carousel
    const carouselBtn = within(dialog).getByRole('button', { name: /carousel/i });
    fireEvent.click(carouselBtn);
    expect(carouselBtn).toHaveAttribute('aria-pressed', 'true');

    // Assign Chalk Motif nether-portal
    const motifBtn = within(dialog).getByRole('button', { name: /nether portal/i });
    fireEvent.click(motifBtn);
    expect(motifBtn).toHaveAttribute('aria-pressed', 'true');

    // Set audience to work
    const audienceSelect = within(dialog).getByLabelText(/^audience$/i);
    fireEvent.change(audienceSelect, { target: { value: 'work' } });

    // Toggle a status effect pill
    const builderPill = within(dialog).getByRole('button', { name: /builder/i });
    fireEvent.click(builderPill);

    const publishInput = within(dialog).getByLabelText(/publish at/i);
    const expireInput = within(dialog).getByLabelText(/expire at/i);

    // Inverted window: expireAt <= publishAt
    fireEvent.change(publishInput, { target: { value: '2027-06-15T12:00' } });
    fireEvent.change(expireInput, { target: { value: '2027-06-10T12:00' } });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/invalid window/i);

    // Close and verify row badge also shows Invalid window
    fireEvent.click(within(dialog).getByRole('button', { name: /close/i }));
    const alphaCard = screen.getByTestId('studio-section-sec-alpha');
    expect(within(alphaCard).getByText(/invalid window/i)).toBeInTheDocument();

    // Check Scheduled (future publishAt)
    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
    const dialog2 = screen.getByRole('dialog', { name: /edit/i });
    fireEvent.change(within(dialog2).getByLabelText(/expire at/i), { target: { value: '2099-06-20T12:00' } });
    fireEvent.change(within(dialog2).getByLabelText(/publish at/i), { target: { value: '2099-06-10T12:00' } });
    expect(within(dialog2).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(dialog2).getByText(/^scheduled$/i)).toBeInTheDocument();

    // Check Expired (past expireAt)
    fireEvent.change(within(dialog2).getByLabelText(/publish at/i), { target: { value: '2020-01-01T10:00' } });
    fireEvent.change(within(dialog2).getByLabelText(/expire at/i), { target: { value: '2020-01-02T10:00' } });
    expect(within(dialog2).getByText(/^expired$/i)).toBeInTheDocument();

    const edited = getConfig().sections[0].items[0];
    expect(edited.displayMode).toBe('carousel');
    expect(edited.visualMode).toBe('motif');
    expect(edited.motifId).toBe('nether-portal');
    expect(edited.audience).toBe('work');
    expect(edited.statusEffectIds).toContain('builder');
    expect(edited.publishAt).toBeTruthy();
    expect(edited.expireAt).toBeTruthy();
  });

  it('uploads a thumbnail file via POST /api/studio/media and sets thumbnailUrl to returned R2 URL', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        ok: true,
        key: 'uploads/thumb-123.webp',
        url: '/media/uploads/thumb-123.webp',
        contentType: 'image/webp',
        size: 4096,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig } = renderLinksHarness();
    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
    const dialog = screen.getByRole('dialog', { name: /edit/i });

    const fileInput = within(dialog).getByLabelText(/upload thumbnail/i);
    const thumbFile = new File(['fake-webp'], 'cover.webp', { type: 'image/webp' });
    fireEvent.change(fileInput, { target: { files: [thumbFile] } });

    await waitFor(() => {
      expect(getConfig().sections[0].items[0].thumbnailUrl).toBe('/media/uploads/thumb-123.webp');
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/studio/media',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
      }),
    );
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('kind')).toBe('thumbnail');
    expect(getConfig().sections[0].items[0].visualMode).toBe('image');
  });

  it('converts a Spotify playlist URL into an inline Smart Embed with one click', () => {
    const { getConfig } = renderLinksHarness();

    fireEvent.click(screen.getByRole('button', { name: /edit alpha second link/i }));
    const dialog = screen.getByRole('dialog', { name: /edit/i });

    fireEvent.click(within(dialog).getByRole('button', { name: /convert to smart embed/i }));

    const updated = getConfig().sections[0].items[1];
    expect(updated.contentType).toBe('media');
    expect(updated.actionType).toBe('embed');
    expect(updated.embedProvider).toBe('spotify');
    expect(updated.embedUrl).toBe('https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR');
  });

  it('reorders items up/down, duplicates, toggles visibility, moves across sections, and deletes an item', () => {
    const { getConfig } = renderLinksHarness();

    // Move item-one down -> [item-two, item-one]
    fireEvent.click(screen.getByRole('button', { name: /move alpha first link down/i }));
    expect(getConfig().sections[0].items.map((i) => i.id)).toEqual(['item-two', 'item-one']);

    // Move item-one back up -> [item-one, item-two]
    fireEvent.click(screen.getByRole('button', { name: /move alpha first link up/i }));
    expect(getConfig().sections[0].items.map((i) => i.id)).toEqual(['item-one', 'item-two']);

    // Toggle visibility on item-one -> Hidden badge
    fireEvent.click(screen.getByRole('button', { name: /hide alpha first link/i }));
    expect(getConfig().sections[0].items[0].enabled).toBe(false);
    expect(within(screen.getByTestId('studio-section-sec-alpha')).getByText(/^hidden$/i)).toBeInTheDocument();

    // Duplicate item-two -> length 3
    fireEvent.click(screen.getByRole('button', { name: /duplicate alpha second link/i }));
    expect(getConfig().sections[0].items).toHaveLength(3);
    const clonedId = getConfig().sections[0].items[2].id;
    expect(clonedId).not.toBe('item-two');

    // Move item-one to sec-beta
    const moveSelect = screen.getByLabelText(/move alpha first link to section/i);
    fireEvent.change(moveSelect, { target: { value: 'sec-beta' } });
    expect(getConfig().sections[0].items.some((i) => i.id === 'item-one')).toBe(false);
    expect(getConfig().sections[1].items.some((i) => i.id === 'item-one')).toBe(true);

    // Delete item-one from sec-beta
    fireEvent.click(screen.getByRole('button', { name: /delete alpha first link/i }));
    expect(getConfig().sections[1].items.some((i) => i.id === 'item-one')).toBe(false);
  });

  it('adds, renames, toggles enabled, changes layout/biome/audience, reorders, and deletes a section', () => {
    const { getConfig } = renderLinksHarness();

    // Add section
    fireEvent.click(screen.getByRole('button', { name: /add section/i }));
    expect(getConfig().sections).toHaveLength(3);
    const newSec = getConfig().sections[2];
    const newCard = screen.getByTestId(`studio-section-${newSec.id}`);

    // Rename
    fireEvent.change(within(newCard).getByLabelText(/section title/i), {
      target: { value: 'Nether Archive' },
    });
    expect(getConfig().sections[2].title).toBe('Nether Archive');

    // Change biome
    fireEvent.change(within(newCard).getByLabelText(/section biome/i), {
      target: { value: 'nether-portal' },
    });
    expect(getConfig().sections[2].biome).toBe('nether-portal');

    // Change audience
    fireEvent.change(within(newCard).getByLabelText(/section audience/i), {
      target: { value: 'work' },
    });
    expect(getConfig().sections[2].audience).toBe('work');

    // Change layout to showcase
    const showcaseBtn = within(newCard).getByRole('button', { name: /showcase/i });
    fireEvent.click(showcaseBtn);
    expect(showcaseBtn).toHaveAttribute('aria-pressed', 'true');
    expect(getConfig().sections[2].layout).toBe('showcase');

    // Toggle section enabled
    fireEvent.click(within(newCard).getByRole('button', { name: /hide section/i }));
    expect(getConfig().sections[2].enabled).toBe(false);

    // Reorder up
    fireEvent.click(within(newCard).getByRole('button', { name: /move section nether archive up/i }));
    expect(getConfig().sections[1].id).toBe(newSec.id);

    // Delete section
    fireEvent.click(within(newCard).getByRole('button', { name: /delete section/i }));
    expect(getConfig().sections).toHaveLength(2);
    expect(getConfig().sections.some((s) => s.id === newSec.id)).toBe(false);
  });

  it('edits vault document metadata inside ItemMetaFields using vaultDocs', () => {
    const { getConfig } = renderLinksHarness();

    fireEvent.click(screen.getByRole('button', { name: /edit beta project/i }));
    const dialog = screen.getByRole('dialog', { name: /edit/i });

    fireEvent.change(within(dialog).getByLabelText(/^content type$/i), {
      target: { value: 'file' },
    });
    fireEvent.change(within(dialog).getByLabelText(/file mode/i), {
      target: { value: 'vault' },
    });
    const vaultSelect = within(dialog).getByLabelText(/vault document/i);
    fireEvent.change(vaultSelect, { target: { value: 'resume-2026' } });

    expect(getConfig().sections[1].items[0].fileMeta?.mode).toBe('vault');
    expect(getConfig().sections[1].items[0].fileMeta?.vaultDocId).toBe('resume-2026');
    expect(getConfig().sections[1].items[0].fileMeta?.fileName).toBe('Engineering Resume 2026');
    expect(getConfig().sections[1].items[0].fileMeta?.watermarkText).toBe('Confidential');

    // Verify nested metadata groups seed schema-valid defaults and stay valid on empty clears
    fireEvent.change(within(dialog).getByLabelText(/commerce badge/i), { target: { value: 'Sale' } });
    fireEvent.change(within(dialog).getByLabelText(/^price$/i), { target: { value: '' } });
    fireEvent.change(within(dialog).getByLabelText(/^organization$/i), { target: { value: 'Studio Lab' } });
    fireEvent.change(within(dialog).getByLabelText(/^venue$/i), { target: { value: 'Main Hall' } });

    expect(within(dialog).queryByText(/connected account/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /import avatar/i })).not.toBeInTheDocument();

    const parsed = SiteConfigSchema.safeParse(getConfig());
    expect(parsed.success).toBe(true);
  });

  it('uses sequential h2 -> h3 heading hierarchy inside ItemEditorPanel and ignores stale uploads after switching items', async () => {
    let resolveFirstUpload!: (res: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFirstUpload = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig } = renderLinksHarness();

    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
    const dialog = screen.getByRole('dialog', { name: /edit/i });

    expect(within(dialog).getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(within(dialog).queryAllByRole('heading', { level: 4 })).toHaveLength(0);
    expect(within(dialog).getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(4);

    // Start upload on item-one, then close and open item-two before upload resolves
    const fileInput = within(dialog).getByLabelText(/upload thumbnail/i);
    fireEvent.change(fileInput, {
      target: { files: [new File(['old'], 'old.webp', { type: 'image/webp' })] },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /close/i }));
    fireEvent.click(screen.getByRole('button', { name: /edit alpha second link/i }));

    resolveFirstUpload(
      jsonResponse({
        ok: true,
        key: 'uploads/stale.webp',
        url: '/media/uploads/stale.webp',
        contentType: 'image/webp',
        size: 1024,
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(getConfig().sections[0].items[0].thumbnailUrl).toBeUndefined();
    expect(getConfig().sections[0].items[1].thumbnailUrl).toBeUndefined();
  });

  it('invalidates in-flight uploads on editor close/reopen of the same item and on ItemMetaFields unmount', async () => {
    const resolvers: Array<(res: Response) => void> = [];
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig } = renderLinksHarness();

    // 1. Thumbnail upload -> close -> immediately reopen SAME item before resolve
    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
    const dialog1 = screen.getByRole('dialog', { name: /edit/i });
    fireEvent.change(within(dialog1).getByLabelText(/upload thumbnail/i), {
      target: { files: [new File(['old'], 'old.webp', { type: 'image/webp' })] },
    });
    fireEvent.click(within(dialog1).getByRole('button', { name: /close/i }));
    fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));

    resolvers[0](
      jsonResponse({
        ok: true,
        key: 'uploads/reopen-stale.webp',
        url: '/media/uploads/reopen-stale.webp',
        contentType: 'image/webp',
        size: 1024,
      }),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    await Promise.resolve();
    expect(getConfig().sections[0].items[0].thumbnailUrl).toBeUndefined();

    // 2. ItemMetaFields R2 file upload -> close (unmount) before resolve
    const dialog2 = screen.getByRole('dialog', { name: /edit/i });
    fireEvent.change(within(dialog2).getByLabelText(/upload file to r2/i), {
      target: { files: [new File(['pdf'], 'doc.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(within(dialog2).getByRole('button', { name: /close/i }));

    resolvers[1](
      jsonResponse({
        ok: true,
        key: 'uploads/unmount-stale.pdf',
        url: '/media/uploads/unmount-stale.pdf',
        contentType: 'application/pdf',
        size: 2048,
      }),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await Promise.resolve();
    await Promise.resolve();
    expect(getConfig().sections[0].items[0].fileMeta).toBeUndefined();
  });

  it('supports uploading a thumbnail via Link URL and cropping/rotating it into a new R2 WebP thumbnail', async () => {
    const originalImage = globalThis.Image;
    class MockImage {
      naturalWidth = 800;
      naturalHeight = 400;
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      clearRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, type) => {
      cb(new Blob(['RIFF0000WEBP'], { type: type ?? 'image/webp' }));
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          ok: true,
          key: 'uploads/from-link-1.webp',
          url: '/media/uploads/from-link-1.webp',
          contentType: 'image/webp',
          size: 4096,
        }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          ok: true,
          key: 'uploads/cropped-2.webp',
          url: '/media/uploads/cropped-2.webp',
          contentType: 'image/webp',
          size: 2048,
        }, 201),
      );
    vi.stubGlobal('fetch', fetchMock);

    try {
      const { getConfig } = renderLinksHarness();
      fireEvent.click(screen.getByRole('button', { name: /edit alpha first link/i }));
      const editDialog = screen.getByRole('dialog', { name: /edit/i });

      // Switch to Upload Link mode and import image URL
      fireEvent.click(within(editDialog).getByRole('button', { name: /upload link/i }));
      fireEvent.change(within(editDialog).getByLabelText(/thumbnail image url/i), {
        target: { value: 'https://cdn.example.com/photo.webp' },
      });
      fireEvent.click(within(editDialog).getByRole('button', { name: /upload from link/i }));

      await waitFor(() => {
        expect(getConfig().sections[0].items[0].thumbnailUrl).toBe('/media/uploads/from-link-1.webp');
      });
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        '/api/studio/media/from-url',
        expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
      );

      // Crop & Rotate modal opens automatically after upload
      const cropDialog = await screen.findByRole('dialog', { name: /crop & rotate/i });
      fireEvent.click(within(cropDialog).getByRole('button', { name: /rotate right/i }));
      fireEvent.click(within(cropDialog).getByRole('button', { name: '1:1' }));
      fireEvent.click(within(cropDialog).getByRole('button', { name: /apply crop & rotate/i }));

      await waitFor(() => {
        expect(getConfig().sections[0].items[0].thumbnailUrl).toBe('/media/uploads/cropped-2.webp');
      });
      expect(screen.queryByRole('dialog', { name: /crop & rotate/i })).not.toBeInTheDocument();

      // Re-open Crop & Rotate manually via button on thumbnail bar
      fireEvent.click(within(editDialog).getByRole('button', { name: /crop & rotate/i }));
      expect(await screen.findByRole('dialog', { name: /crop & rotate/i })).toBeInTheDocument();
    } finally {
      globalThis.Image = originalImage;
    }
  });
});
