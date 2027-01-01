import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedSiteConfig } from '../../../../shared/seedConfig';
import { SiteConfigSchema, type HeaderShape, type HeaderStyle, type SiteConfig } from '../../../../shared/schema';
import type { VaultDocumentMeta } from '../../../lib/studioApiClient';
import { flattenRedactedWebpPages, type NormalizedRedactionRect } from '../../../lib/vaultPdfBaker';
import { AppearanceTab } from '../AppearanceTab';
import { WorkAndVaultTab } from '../WorkAndVaultTab';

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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeFakeCanvas(width: number, height: number): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  Object.defineProperty(el, 'getContext', {
    configurable: true,
    value: vi.fn(() => ({
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fillText: vi.fn(),
    })),
  });
  return el;
}

function renderAppearanceHarness(initialConfig: SiteConfig = createSeedSiteConfig()) {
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
    return <AppearanceTab config={config} onChangeConfig={handleChange} />;
  }

  const utils = render(<Harness />);
  return { ...utils, getConfig: () => latestConfig };
}

function renderWorkVaultHarness(options: {
  initialConfig?: SiteConfig;
  initialDocs?: VaultDocumentMeta[];
  rasterizeFn?: (file: File) => Promise<HTMLCanvasElement[]>;
  flattenFn?: (
    canvases: HTMLCanvasElement[],
    redactionsByPage: Record<number, NormalizedRedactionRect[]>,
    watermarkText: string,
  ) => Promise<Blob[]>;
} = {}) {
  const initialConfig = options.initialConfig ?? createSeedSiteConfig();
  const initialDocs = options.initialDocs ?? SAMPLE_VAULT_DOCS;
  let latestConfig = initialConfig;
  let latestDocs = initialDocs;

  function Harness() {
    const [config, setConfig] = useState<SiteConfig>(initialConfig);
    const [docs, setDocs] = useState<VaultDocumentMeta[]>(initialDocs);
    const handleConfig = (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => {
      setConfig((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        latestConfig = next;
        return next;
      });
    };
    const handleDocs = (
      nextOrUpdater: VaultDocumentMeta[] | ((prev: VaultDocumentMeta[]) => VaultDocumentMeta[]),
    ) => {
      setDocs((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        latestDocs = next;
        return next;
      });
    };
    return (
      <WorkAndVaultTab
        config={config}
        vaultDocs={docs}
        onChangeConfig={handleConfig}
        onVaultDocsChange={handleDocs}
        rasterizeFn={options.rasterizeFn}
        flattenFn={options.flattenFn}
      />
    );
  }

  const utils = render(<Harness />);
  return {
    ...utils,
    getConfig: () => latestConfig,
    getDocs: () => latestDocs,
  };
}

describe('Studio AppearanceTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('switches all 5 Header Styles and all 6 Chalk-Voxel Shapes and caps chalkDustOpacity at 0.045', () => {
    const { getConfig } = renderAppearanceHarness();

    const headerStyleGroup = screen.getByRole('group', { name: /header style/i });
    const expectedStyles: HeaderStyle[] = ['classic', 'hero', 'banner', 'cutout', 'shape'];
    for (const style of expectedStyles) {
      const btn = within(headerStyleGroup).getByRole('button', { name: new RegExp(style, 'i') });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      expect(getConfig().profile.headerStyle).toBe(style);
    }

    const shapeGroup = screen.getByRole('group', { name: /avatar shape/i });
    const expectedShapes: HeaderShape[] = ['voxel-oct', 'portal-arch', 'shield', 'diamond', 'squircle', 'lobe'];
    for (const shape of expectedShapes) {
      const labelPattern = new RegExp(shape.replace('-', '[ -]'), 'i');
      const btn = within(shapeGroup).getByRole('button', { name: labelPattern });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      expect(getConfig().profile.headerShape).toBe(shape);
    }

    const dustSlider = screen.getByLabelText(/chalk dust opacity/i);
    expect(dustSlider).toHaveAttribute('min', '0');
    expect(dustSlider).toHaveAttribute('max', '0.045');
    expect(dustSlider).toHaveAttribute('step', '0.005');
    fireEvent.change(dustSlider, { target: { value: '0.025' } });
    expect(getConfig().theme.chalkDustOpacity).toBe(0.025);

    const parsed = SiteConfigSchema.safeParse(getConfig());
    expect(parsed.success).toBe(true);
  });

  it('adds Hotbar slots up to 9 and strictly disables the Add button at 9', () => {
    const { getConfig } = renderAppearanceHarness();
    expect(getConfig().socials).toHaveLength(8);

    const addBtn = screen.getByRole('button', { name: /add hotbar slot/i });
    expect(addBtn).not.toBeDisabled();

    fireEvent.click(addBtn);
    expect(getConfig().socials).toHaveLength(9);
    expect(addBtn).toBeDisabled();

    // Edit newly added slot and verify valid schema
    const labelInputs = screen.getAllByLabelText(/hotbar label/i);
    fireEvent.change(labelInputs[8], { target: { value: 'LinkedIn' } });
    expect(getConfig().socials[8].label).toBe('LinkedIn');

    // Remove a slot re-enables Add button
    const removeButtons = screen.getAllByRole('button', { name: /remove hotbar slot/i });
    fireEvent.click(removeButtons[8]);
    expect(getConfig().socials).toHaveLength(8);
    expect(addBtn).not.toBeDisabled();
  });

  it('adds and edits Status Effects and toggles vi/de locales while locking en enabled', () => {
    const { getConfig } = renderAppearanceHarness();
    const initialEffectsCount = getConfig().statusEffects.length;

    fireEvent.click(screen.getByRole('button', { name: /add status effect/i }));
    expect(getConfig().statusEffects).toHaveLength(initialEffectsCount + 1);

    const labelInputs = screen.getAllByLabelText(/effect label/i);
    const lastIdx = labelInputs.length - 1;
    fireEvent.change(labelInputs[lastIdx], { target: { value: 'Speedrunner' } });
    expect(getConfig().statusEffects[lastIdx].label).toBe('Speedrunner');

    const motifSelects = screen.getAllByLabelText(/effect motif/i);
    fireEvent.change(motifSelects[lastIdx], { target: { value: 'diamond-ore' } });
    expect(getConfig().statusEffects[lastIdx].motifId).toBe('diamond-ore');

    const tokenSelects = screen.getAllByLabelText(/effect color token/i);
    fireEvent.change(tokenSelects[lastIdx], { target: { value: '--mc-diamond' } });
    expect(getConfig().statusEffects[lastIdx].tokenVar).toBe('--mc-diamond');

    // Locale controls: EN locked on, toggle VI & DE
    const localeGroup = screen.getByRole('group', { name: /enabled locales/i });
    const enBtn = within(localeGroup).getByRole('button', { name: /\ben\b/i });
    expect(enBtn).toHaveAttribute('aria-pressed', 'true');
    expect(enBtn).toBeDisabled();

    const viBtn = within(localeGroup).getByRole('button', { name: /\bvi\b/i });
    const deBtn = within(localeGroup).getByRole('button', { name: /\bde\b/i });
    fireEvent.click(viBtn);
    fireEvent.click(deBtn);
    expect(getConfig().enabledLocales).toEqual(expect.arrayContaining(['en', 'vi', 'de']));

    const defaultSelect = screen.getByLabelText(/default locale/i);
    fireEvent.change(defaultSelect, { target: { value: 'vi' } });
    expect(getConfig().defaultLocale).toBe('vi');

    // Disabling active defaultLocale resets defaultLocale back to 'en'
    fireEvent.click(viBtn);
    expect(getConfig().enabledLocales).not.toContain('vi');
    expect(getConfig().defaultLocale).toBe('en');

    fireEvent.change(screen.getByLabelText(/bio \(vi\)/i), { target: { value: 'Xin chào phấn đêm' } });
    expect(getConfig().profile.bioTranslations?.vi).toBe('Xin chào phấn đêm');
  });

  it('uploads an avatar image via uploadStudioMedia("thumbnail", file) with visible focus ring on label', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        ok: true,
        key: 'uploads/avatar-99.webp',
        url: '/media/uploads/avatar-99.webp',
        contentType: 'image/webp',
        size: 2048,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig } = renderAppearanceHarness();
    const input = screen.getByLabelText(/upload avatar/i);
    const label = input.closest('label');
    expect(label?.className).toContain('focus-within:');

    const avatarFile = new File(['webp'], 'avatar.webp', { type: 'image/webp' });
    fireEvent.change(input, { target: { files: [avatarFile] } });

    await waitFor(() => {
      expect(getConfig().profile.avatarUrl).toBe('/media/uploads/avatar-99.webp');
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.body as FormData).get('kind')).toBe('thumbnail');
  });

  it('configures default soundscape preset, mix volumes, and uploads custom audio via kind="audio"', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        ok: true,
        key: 'uploads/audio-custom.mp3',
        url: '/media/uploads/audio-custom.mp3',
        contentType: 'audio/mpeg',
        size: 16384,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { getConfig } = renderAppearanceHarness();

    const presetGroup = screen.getByRole('group', { name: /default ambient preset/i });
    const soulBtn = within(presetGroup).getByRole('button', { name: /soul lantern night/i });
    fireEvent.click(soulBtn);
    expect(soulBtn).toHaveAttribute('aria-pressed', 'true');
    expect(getConfig().theme.ambientPreset).toBe('soul-lantern-night');

    fireEvent.change(screen.getByLabelText(/default music volume/i), { target: { value: '0.7' } });
    fireEvent.change(screen.getByLabelText(/default nature volume/i), { target: { value: '0.5' } });
    fireEvent.change(screen.getByLabelText(/default sfx volume/i), { target: { value: '0.8' } });
    expect(getConfig().theme.ambientMusicVolume).toBe(0.7);
    expect(getConfig().theme.ambientNatureVolume).toBe(0.5);
    expect(getConfig().theme.sfxVolume).toBe(0.8);

    const audioInput = screen.getByLabelText(/upload audio/i);
    const mp3File = new File([new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00])], 'pale_dusk.mp3', {
      type: 'audio/mpeg',
    });
    fireEvent.change(audioInput, { target: { files: [mp3File] } });

    await waitFor(() => {
      expect(getConfig().theme.ambientAudioUrl).toBe('/media/uploads/audio-custom.mp3');
    });
    expect(getConfig().theme.ambientAudioTitle).toBe('pale dusk');
    expect(getConfig().theme.ambientPreset).toBe('cc0-piano-track');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.body as FormData).get('kind')).toBe('audio');
    expect(SiteConfigSchema.safeParse(getConfig()).success).toBe(true);
  });
});

describe('vaultPdfBaker flattenRedactedWebpPages', () => {
  it('draws opaque redaction rects, diagonal watermark, clamps width <= 1600px, and emits strictly image/webp Blobs', async () => {
    const recordedContexts: Array<{
      canvas: HTMLCanvasElement;
      ops: Array<{ op: string; args: unknown[] }>;
      fillStyles: string[];
      strokeStyles: string[];
      toBlobType?: string;
    }> = [];

    const source = makeFakeCanvas(2400, 1200);
    const redactions: Record<number, NormalizedRedactionRect[]> = {
      0: [{ x: 0.1, y: 0.2, width: 0.5, height: 0.25 }],
    };

    const canvasFactory = () => {
      const out = document.createElement('canvas');
      const entry = {
        canvas: out,
        ops: [] as Array<{ op: string; args: unknown[] }>,
        fillStyles: [] as string[],
        strokeStyles: [] as string[],
        toBlobType: undefined as string | undefined,
      };
      let fillStyle = '';
      let strokeStyle = '';
      const ctx = {
        get fillStyle() {
          return fillStyle;
        },
        set fillStyle(v: string) {
          fillStyle = v;
          entry.fillStyles.push(v);
        },
        get strokeStyle() {
          return strokeStyle;
        },
        set strokeStyle(v: string) {
          strokeStyle = v;
          entry.strokeStyles.push(v);
        },
        lineWidth: 1,
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        drawImage: (...args: unknown[]) => entry.ops.push({ op: 'drawImage', args }),
        fillRect: (...args: unknown[]) => entry.ops.push({ op: 'fillRect', args }),
        strokeRect: (...args: unknown[]) => entry.ops.push({ op: 'strokeRect', args }),
        save: () => entry.ops.push({ op: 'save', args: [] }),
        restore: () => entry.ops.push({ op: 'restore', args: [] }),
        translate: (...args: unknown[]) => entry.ops.push({ op: 'translate', args }),
        rotate: (...args: unknown[]) => entry.ops.push({ op: 'rotate', args }),
        fillText: (...args: unknown[]) => entry.ops.push({ op: 'fillText', args }),
      };
      Object.defineProperty(out, 'getContext', {
        configurable: true,
        value: () => ctx,
      });
      Object.defineProperty(out, 'toBlob', {
        configurable: true,
        value: (cb: BlobCallback, type?: string) => {
          entry.toBlobType = type;
          cb(new Blob(['RIFFfakeWEBP'], { type: type ?? 'image/png' }));
        },
      });
      recordedContexts.push(entry);
      return out;
    };

    const blobs = await flattenRedactedWebpPages([source], redactions, 'Confidential Preview', {
      quality: 0.9,
      canvasFactory,
    });

    expect(blobs).toHaveLength(1);
    expect(blobs[0].type).toBe('image/webp');
    expect(recordedContexts[0].canvas.width).toBe(1600);
    expect(recordedContexts[0].canvas.height).toBe(800);
    expect(recordedContexts[0].toBlobType).toBe('image/webp');

    expect(recordedContexts[0].ops.some((o) => o.op === 'drawImage' && o.args[0] === source)).toBe(true);
    expect(recordedContexts[0].fillStyles).toContain('#12151B');
    expect(recordedContexts[0].strokeStyles).toContain('#323A4A');
    expect(recordedContexts[0].ops).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ op: 'fillRect', args: [160, 160, 800, 200] }),
        expect.objectContaining({ op: 'strokeRect', args: [160, 160, 800, 200] }),
      ]),
    );
    expect(recordedContexts[0].ops.some((o) => o.op === 'rotate')).toBe(true);
    expect(
      recordedContexts[0].ops.some((o) => o.op === 'fillText' && o.args[0] === 'Confidential Preview'),
    ).toBe(true);
  });

  it('rejects when canvas.toBlob returns a non-WebP blob', async () => {
    const source = makeFakeCanvas(800, 600);
    const badCanvasFactory = () => {
      const out = makeFakeCanvas(800, 600);
      Object.defineProperty(out, 'toBlob', {
        configurable: true,
        value: (cb: BlobCallback) => cb(new Blob(['png'], { type: 'image/png' })),
      });
      return out;
    };

    await expect(
      flattenRedactedWebpPages([source], {}, '', { canvasFactory: badCanvasFactory }),
    ).rejects.toThrow(/image\/webp/i);
  });
});

describe('Studio WorkAndVaultTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('updates /work Recruiter overrides including roleLine, bio, and minecraftIntensity off', () => {
    const { getConfig } = renderWorkVaultHarness();

    fireEvent.change(screen.getByLabelText(/role line/i), {
      target: { value: 'Senior Edge Systems Engineer' },
    });
    fireEvent.change(screen.getByLabelText(/recruiter bio/i), {
      target: { value: 'Focused on resilient Cloudflare Workers and Android apps.' },
    });

    const intensityGroup = screen.getByRole('group', { name: /minecraft intensity/i });
    const offBtn = within(intensityGroup).getByRole('button', { name: /^off$/i });
    fireEvent.click(offBtn);
    expect(offBtn).toHaveAttribute('aria-pressed', 'true');

    expect(getConfig().workOverrides.roleLine).toBe('Senior Edge Systems Engineer');
    expect(getConfig().workOverrides.bio).toBe('Focused on resilient Cloudflare Workers and Android apps.');
    expect(getConfig().workOverrides.minecraftIntensity).toBe('off');
  });

  it('bakes redacted pages and uploads ONLY image/webp blobs to POST /api/studio/vault (never raw PDFs)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        ok: true,
        document: {
          id: 'transcript-2026',
          title: 'Redacted Transcript 2026',
          pageCount: 2,
          r2Prefix: 'vault/transcript-2026/',
          watermarkText: 'Viewed on ths04.id.vn',
          createdAt: '2026-12-26T15:00:00.000Z',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const fakePage1 = makeFakeCanvas(800, 1000);
    const fakePage2 = makeFakeCanvas(800, 1000);
    const rasterizeFn = vi.fn().mockResolvedValue([fakePage1, fakePage2]);
    const flattenFn = vi
      .fn()
      .mockResolvedValue([
        new Blob(['webp-page-1'], { type: 'image/webp' }),
        new Blob(['webp-page-2'], { type: 'image/webp' }),
      ]);

    const { getDocs } = renderWorkVaultHarness({ rasterizeFn, flattenFn });

    const fileInput = screen.getByLabelText(/choose pdf or image/i);
    const label = fileInput.closest('label');
    expect(label?.className).toContain('focus-within:');

    const secretPdf = new File(['%PDF-1.7-secret'], 'secret-transcript.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [secretPdf] } });

    await waitFor(() => {
      expect(rasterizeFn).toHaveBeenCalledWith(secretPdf);
    });

    expect(await screen.findByText(/page 1 \/ 2/i)).toBeInTheDocument();
    expect(screen.getByText(/diagonal watermark baked on export/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/document title/i), {
      target: { value: 'Redacted Transcript 2026' },
    });
    fireEvent.change(screen.getByLabelText(/document id/i), {
      target: { value: 'transcript-2026' },
    });

    // Draw a redaction box via pointer drag on page 1, test Undo / Clear / pagination
    const stage = screen.getByTestId('vault-redaction-stage');
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, left: 0, top: 0, width: 400, height: 500, right: 400, bottom: 500, toJSON: () => ({}),
    });
    fireEvent.pointerDown(stage, { clientX: 40, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 200, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(stage, { clientX: 200, clientY: 200, pointerId: 1 });
    expect(screen.getByText(/1 box on page/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /undo last box/i }));
    expect(screen.getByText(/0 boxes on page/i)).toBeInTheDocument();

    fireEvent.pointerDown(stage, { clientX: 20, clientY: 50, pointerId: 2 });
    fireEvent.pointerUp(stage, { clientX: 220, clientY: 150, pointerId: 2 });
    expect(screen.getByText(/1 box on page/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    expect(screen.getByText(/page 2 \/ 2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /previous page/i }));
    expect(screen.getByText(/page 1 \/ 2/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /bake & upload redacted pages/i }));
    expect(flattenFn).toHaveBeenCalledTimes(1);
    const [passedCanvases, passedRedactions, passedWatermark] = flattenFn.mock.calls[0] as [
      HTMLCanvasElement[],
      Record<number, NormalizedRedactionRect[]>,
      string,
    ];
    expect(passedCanvases).toEqual([fakePage1, fakePage2]);
    expect(passedWatermark).toBe('Viewed on ths04.id.vn');
    expect(passedRedactions[0]).toHaveLength(1);
    expect(passedRedactions[0][0].x).toBeCloseTo(0.05, 6);
    expect(passedRedactions[0][0].y).toBeCloseTo(0.1, 6);
    expect(passedRedactions[0][0].width).toBeCloseTo(0.5, 6);
    expect(passedRedactions[0][0].height).toBeCloseTo(0.2, 6);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/studio/vault');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);

    const formData = init.body as FormData;
    expect(formData.get('title')).toBe('Redacted Transcript 2026');
    expect(formData.get('docId')).toBe('transcript-2026');

    const uploadedPages = formData.getAll('pages');
    expect(uploadedPages).toHaveLength(2);
    for (const entry of uploadedPages) {
      expect(entry).toBeInstanceOf(Blob);
      expect((entry as Blob).type).toBe('image/webp');
      expect((entry as Blob).type).not.toBe('application/pdf');
      if (entry instanceof File) {
        expect(entry.name.toLowerCase()).not.toMatch(/\.pdf$/);
      }
    }

    // Ensure no form field anywhere carries a PDF blob or filename
    for (const [, val] of formData.entries()) {
      if (val instanceof Blob) {
        expect(val.type).toBe('image/webp');
      } else {
        expect(String(val).toLowerCase()).not.toContain('secret-transcript.pdf');
      }
    }

    await waitFor(() => {
      expect(getDocs().some((d) => d.id === 'transcript-2026')).toBe(true);
    });
  });

  it('deletes an existing vault document via DELETE /api/studio/vault/:docId', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    const { getDocs } = renderWorkVaultHarness();
    expect(screen.getByText('Engineering Resume 2026')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete engineering resume 2026/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/studio/vault/resume-2026',
        expect.objectContaining({ method: 'DELETE', credentials: 'same-origin' }),
      );
    });
    await waitFor(() => {
      expect(getDocs().some((d) => d.id === 'resume-2026')).toBe(false);
    });
  });

  it('cancels in-flight bake/upload on Discard Draft and disables Bake while rasterizing', async () => {
    let resolveRasterize!: (pages: HTMLCanvasElement[]) => void;
    let resolveUpload!: (res: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const page1 = makeFakeCanvas(800, 1000);
    const rasterizeFn = vi
      .fn()
      .mockResolvedValueOnce([page1])
      .mockImplementationOnce(
        () =>
          new Promise<HTMLCanvasElement[]>((resolve) => {
            resolveRasterize = resolve;
          }),
      );
    const flattenFn = vi.fn().mockResolvedValue([new Blob(['webp'], { type: 'image/webp' })]);

    const { getDocs } = renderWorkVaultHarness({ rasterizeFn, flattenFn });
    const initialCount = getDocs().length;
    const fileInput = screen.getByLabelText(/choose pdf or image/i);

    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF'], 'first.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText(/page 1 \/ 1/i)).toBeInTheDocument();

    // Start rasterizing a replacement while page 1 is still open -> Bake must be disabled
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF'], 'second.pdf', { type: 'application/pdf' })] },
    });
    const bakeBtn = screen.getByRole('button', { name: /bake & upload redacted pages/i });
    expect(bakeBtn).toBeDisabled();

    resolveRasterize([page1]);
    await waitFor(() => expect(bakeBtn).not.toBeDisabled());

    // Start bake & upload, then discard draft before POST /api/studio/vault resolves
    fireEvent.click(bakeBtn);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: /discard draft/i }));
    expect(screen.queryByRole('button', { name: /bake & upload redacted pages/i })).not.toBeInTheDocument();

    resolveUpload(
      jsonResponse({
        ok: true,
        document: {
          id: 'stale-doc',
          title: 'Stale Doc',
          pageCount: 1,
          r2Prefix: 'vault/stale-doc/',
          watermarkText: 'Viewed on ths04.id.vn',
          createdAt: '2026-12-26T15:00:00.000Z',
        },
      }),
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(getDocs()).toHaveLength(initialCount);
    expect(getDocs().some((d) => d.id === 'stale-doc')).toBe(false);
    expect(screen.queryByText(/uploaded redacted webp document/i)).not.toBeInTheDocument();
  });

  it('resets docTitle and docId when loading a replacement file', async () => {
    const rasterizeFn = vi.fn().mockResolvedValue([makeFakeCanvas(800, 1000)]);
    renderWorkVaultHarness({ rasterizeFn });

    const fileInput = screen.getByLabelText(/choose pdf or image/i);
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF'], 'resume_2026.pdf', { type: 'application/pdf' })] },
    });
    const titleInput = (await screen.findByLabelText(/document title/i)) as HTMLInputElement;
    const idInput = screen.getByLabelText(/document id/i) as HTMLInputElement;
    expect(titleInput.value).toBe('resume 2026');

    fireEvent.change(idInput, { target: { value: 'resume-2026' } });
    expect(idInput.value).toBe('resume-2026');

    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF'], 'certificate_2027.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() => expect(rasterizeFn).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(titleInput.value).toBe('certificate 2027');
      expect(idInput.value).toBe('');
    });
  });

  it('shows an error instead of "Copied" when navigator.clipboard is unavailable', async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });

    try {
      renderWorkVaultHarness();
      fireEvent.click(screen.getByRole('button', { name: /copy id for engineering resume 2026/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/clipboard/i);
      expect(screen.queryByText(/^copied$/i)).not.toBeInTheDocument();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(navigator, 'clipboard', originalDescriptor);
      } else {
        delete (navigator as { clipboard?: unknown }).clipboard;
      }
    }
  });
});
