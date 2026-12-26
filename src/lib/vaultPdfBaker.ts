export interface NormalizedRedactionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RasterizeOptions {
  maxWidth?: number;
  maxPages?: number;
}

export interface FlattenOptions {
  quality?: number;
  canvasFactory?: () => HTMLCanvasElement;
}

export const DEFAULT_MAX_PAGE_WIDTH = 1600;
export const DEFAULT_MAX_PAGES = 50;
export const DEFAULT_WATERMARK_TEXT = 'Viewed on ths04.id.vn';

const SUPPORTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const REDACTION_FILL_COLOR = '#12151B';
const REDACTION_STROKE_COLOR = '#323A4A';
const WATERMARK_FILL_COLOR = 'rgba(107, 116, 135, 0.24)';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function computeScaledDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
): { width: number; height: number } {
  const safeMaxWidth = Math.max(1, Math.round(maxWidth));
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) {
    return { width: 1, height: 1 };
  }
  if (sourceWidth <= safeMaxWidth) {
    return {
      width: Math.max(1, Math.round(sourceWidth)),
      height: Math.max(1, Math.round(sourceHeight)),
    };
  }
  const scale = safeMaxWidth / sourceWidth;
  return {
    width: safeMaxWidth,
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode the selected image file.'));
    img.src = url;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode redacted page as WebP.'));
          return;
        }
        if (blob.type !== 'image/webp') {
          reject(
            new Error(
              `Expected image/webp output blob but received "${blob.type || 'unknown'}".`,
            ),
          );
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

export async function rasterizeLocalDocumentToCanvasPages(
  file: File,
  options: RasterizeOptions = {},
): Promise<HTMLCanvasElement[]> {
  const maxWidth = options.maxWidth ?? DEFAULT_MAX_PAGE_WIDTH;
  const maxPages = Math.max(1, options.maxPages ?? DEFAULT_MAX_PAGES);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    const pdfjsLib = await import('pdfjs-dist');
    const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    let pdfDoc: Awaited<typeof loadingTask.promise> | null = null;

    try {
      pdfDoc = await loadingTask.promise;
      const pageCount = Math.min(pdfDoc.numPages, maxPages);
      const canvases: HTMLCanvasElement[] = [];

      for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
        const page = await pdfDoc.getPage(pageNum);
        try {
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = baseViewport.width > maxWidth ? maxWidth / baseViewport.width : 1;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Unable to acquire 2D canvas context for PDF rendering.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({ canvas, viewport, background: '#FFFFFF' }).promise;
          canvases.push(canvas);
        } finally {
          page.cleanup();
        }
      }

      return canvases;
    } finally {
      if (pdfDoc) {
        try {
          await pdfDoc.cleanup();
        } catch {
          // Ignore PDF teardown errors.
        }
      }
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore loading task teardown errors.
      }
    }
  }

  if (SUPPORTED_IMAGE_TYPES.has(file.type)) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await loadImageFromUrl(objectUrl);
      const { width, height } = computeScaledDimensions(
        image.naturalWidth || image.width,
        image.naturalHeight || image.height,
        maxWidth,
      );
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Unable to acquire 2D canvas context for image rasterization.');
      }
      ctx.drawImage(image, 0, 0, width, height);
      return [canvas];
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  throw new Error('Unsupported document type. Please select a PDF, PNG, JPEG, or WebP file.');
}

function drawDiagonalWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
): void {
  const fontSize = Math.max(14, Math.min(28, Math.round(width * 0.022)));
  const span = Math.ceil(Math.hypot(width, height));
  const stepX = Math.max(260, Math.round(text.length * fontSize * 0.82) + 96);
  const stepY = Math.max(120, Math.round(fontSize * 5.2));

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.font = `600 ${fontSize}px sans-serif`;
  ctx.fillStyle = WATERMARK_FILL_COLOR;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let rowIndex = 0;
  for (let y = -span; y <= span; y += stepY) {
    const offset = rowIndex % 2 === 0 ? 0 : Math.round(stepX / 2);
    for (let x = -span; x <= span; x += stepX) {
      ctx.fillText(text, x + offset, y);
    }
    rowIndex += 1;
  }

  ctx.restore();
}

export async function flattenRedactedWebpPages(
  canvases: HTMLCanvasElement[],
  redactionsByPage: Record<number, NormalizedRedactionRect[]>,
  watermarkText: string,
  options: FlattenOptions = {},
): Promise<Blob[]> {
  const quality = options.quality ?? 0.88;
  const createCanvas = options.canvasFactory ?? (() => document.createElement('canvas'));
  const resolvedWatermark = watermarkText.trim() || DEFAULT_WATERMARK_TEXT;
  const outputBlobs: Blob[] = [];

  for (let index = 0; index < canvases.length; index += 1) {
    const source = canvases[index];
    const { width, height } = computeScaledDimensions(
      source.width,
      source.height,
      DEFAULT_MAX_PAGE_WIDTH,
    );

    const out = createCanvas();
    out.width = width;
    out.height = height;

    const ctx = out.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to acquire 2D canvas context for WebP export.');
    }

    ctx.drawImage(source, 0, 0, width, height);

    const rects = redactionsByPage[index] ?? [];
    for (const rawRect of rects) {
      const x = clamp01(rawRect.x);
      const y = clamp01(rawRect.y);
      const rw = Math.min(1 - x, clamp01(rawRect.width));
      const rh = Math.min(1 - y, clamp01(rawRect.height));
      if (rw <= 0 || rh <= 0) continue;

      const px = Math.round(x * width);
      const py = Math.round(y * height);
      const pw = Math.round(rw * width);
      const ph = Math.round(rh * height);

      ctx.save();
      ctx.fillStyle = REDACTION_FILL_COLOR;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = REDACTION_STROKE_COLOR;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();
    }

    drawDiagonalWatermark(ctx, width, height, resolvedWatermark);
    outputBlobs.push(await canvasToWebpBlob(out, quality));
  }

  return outputBlobs;
}
