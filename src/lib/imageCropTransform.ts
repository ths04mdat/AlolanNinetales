export type RotationDegrees = 0 | 90 | 180 | 270;
export type AspectPreset = '1:1' | '16:9' | '4:3' | 'free';
export type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se';

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BakeOptions {
  maxOutputDim?: number;
  quality?: number;
  canvasFactory?: () => HTMLCanvasElement;
}

const MIN_NORM_SIZE = 0.1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function rotateClockwise(deg: RotationDegrees): RotationDegrees {
  return (((deg + 90) % 360) as RotationDegrees);
}

export function rotateCounterClockwise(deg: RotationDegrees): RotationDegrees {
  return (((deg + 270) % 360) as RotationDegrees);
}

export function getRotatedDimensions(
  naturalWidth: number,
  naturalHeight: number,
  rotation: RotationDegrees,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(naturalWidth));
  const safeH = Math.max(1, Math.round(naturalHeight));
  return rotation === 90 || rotation === 270
    ? { width: safeH, height: safeW }
    : { width: safeW, height: safeH };
}

export function getAspectRatioValue(preset: AspectPreset): number | null {
  switch (preset) {
    case '1:1':
      return 1;
    case '16:9':
      return 16 / 9;
    case '4:3':
      return 4 / 3;
    case 'free':
      return null;
  }
}

export function createDefaultCropRect(
  rotWidth: number,
  rotHeight: number,
  preset: AspectPreset,
): NormalizedRect {
  const ratio = getAspectRatioValue(preset);
  if (!ratio || rotWidth <= 0 || rotHeight <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const imageRatio = rotWidth / rotHeight;
  let width = 1;
  let height = 1;

  if (imageRatio > ratio) {
    width = ratio / imageRatio;
  } else {
    height = imageRatio / ratio;
  }

  return {
    x: (1 - width) / 2,
    y: (1 - height) / 2,
    width,
    height,
  };
}

export function clampCropRect(rect: NormalizedRect, minSize = MIN_NORM_SIZE): NormalizedRect {
  const width = clamp(rect.width, minSize, 1);
  const height = clamp(rect.height, minSize, 1);
  const x = clamp(rect.x, 0, 1 - width);
  const y = clamp(rect.y, 0, 1 - height);
  return { x, y, width, height };
}

export function moveCropRect(
  rect: NormalizedRect,
  deltaX: number,
  deltaY: number,
): NormalizedRect {
  const width = clamp(rect.width, MIN_NORM_SIZE, 1);
  const height = clamp(rect.height, MIN_NORM_SIZE, 1);
  return {
    x: clamp(rect.x + deltaX, 0, 1 - width),
    y: clamp(rect.y + deltaY, 0, 1 - height),
    width,
    height,
  };
}

export function resizeCropRect(
  rect: NormalizedRect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  rotWidth: number,
  rotHeight: number,
  preset: AspectPreset,
): NormalizedRect {
  const safeW = Math.max(1, rotWidth);
  const safeH = Math.max(1, rotHeight);
  const ratio = getAspectRatioValue(preset);

  const leftPx = rect.x * safeW;
  const topPx = rect.y * safeH;
  const rightPx = (rect.x + rect.width) * safeW;
  const bottomPx = (rect.y + rect.height) * safeH;

  const anchorX = handle === 'nw' || handle === 'sw' ? rightPx : leftPx;
  const anchorY = handle === 'nw' || handle === 'ne' ? bottomPx : topPx;
  const signX = handle === 'nw' || handle === 'sw' ? -1 : 1;
  const signY = handle === 'nw' || handle === 'ne' ? -1 : 1;

  const rawMovingX = (signX < 0 ? leftPx : rightPx) + deltaX * safeW;
  const rawMovingY = (signY < 0 ? topPx : bottomPx) + deltaY * safeH;

  const maxAvailW = signX < 0 ? anchorX : safeW - anchorX;
  const maxAvailH = signY < 0 ? anchorY : safeH - anchorY;
  const minW = Math.min(maxAvailW, Math.max(16, safeW * MIN_NORM_SIZE));
  const minH = Math.min(maxAvailH, Math.max(16, safeH * MIN_NORM_SIZE));

  let nextW = clamp(Math.abs(rawMovingX - anchorX), minW, maxAvailW);
  let nextH = clamp(Math.abs(rawMovingY - anchorY), minH, maxAvailH);

  if (ratio) {
    const maxLockedW = Math.min(maxAvailW, maxAvailH * ratio);
    const minLockedW = Math.min(maxLockedW, Math.max(minW, minH * ratio));
    const widthFromY = nextH * ratio;
    const preferredW = Math.abs(deltaX * safeW) >= Math.abs(deltaY * safeH) ? nextW : widthFromY;
    nextW = clamp(preferredW, minLockedW, maxLockedW);
    nextH = nextW / ratio;
  }

  const nextLeft = signX < 0 ? anchorX - nextW : anchorX;
  const nextTop = signY < 0 ? anchorY - nextH : anchorY;

  return clampCropRect({
    x: nextLeft / safeW,
    y: nextTop / safeH,
    width: nextW / safeW,
    height: nextH / safeH,
  });
}

export function scaleCropRect(
  rect: NormalizedRect,
  zoom: number,
  rotWidth: number,
  rotHeight: number,
  preset: AspectPreset,
): NormalizedRect {
  const safeZoom = clamp(zoom, 1, 4);
  const base = createDefaultCropRect(rotWidth, rotHeight, preset);
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const nextW = clamp(base.width / safeZoom, MIN_NORM_SIZE, 1);
  const nextH = clamp(base.height / safeZoom, MIN_NORM_SIZE, 1);

  return {
    x: clamp(centerX - nextW / 2, 0, 1 - nextW),
    y: clamp(centerY - nextH / 2, 0, 1 - nextH),
    width: nextW,
    height: nextH,
  };
}

export function drawRotatedImageToCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  rotation: RotationDegrees,
  targetWidth: number,
  targetHeight: number,
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const w = Math.max(1, Math.round(targetWidth));
  const h = Math.max(1, Math.round(targetHeight));
  canvas.width = w;
  canvas.height = h;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  if (rotation === 90 || rotation === 270) {
    ctx.drawImage(image, -h / 2, -w / 2, h, w);
  } else {
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
  return true;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function bakeCroppedRotatedBlob(
  image: HTMLImageElement,
  rotation: RotationDegrees,
  cropRect: NormalizedRect,
  options: BakeOptions = {},
): Promise<Blob> {
  const maxOutputDim = options.maxOutputDim ?? 1024;
  const quality = options.quality ?? 0.9;
  const makeCanvas =
    options.canvasFactory ?? (() => document.createElement('canvas'));

  const rot = getRotatedDimensions(image.naturalWidth, image.naturalHeight, rotation);
  const rotatedCanvas = makeCanvas();
  if (!drawRotatedImageToCanvas(rotatedCanvas, image, rotation, rot.width, rot.height)) {
    throw new Error('2D canvas context unavailable for rotation');
  }

  const safeCrop = clampCropRect(cropRect);
  const srcX = Math.round(safeCrop.x * rot.width);
  const srcY = Math.round(safeCrop.y * rot.height);
  const srcW = Math.max(1, Math.round(safeCrop.width * rot.width));
  const srcH = Math.max(1, Math.round(safeCrop.height * rot.height));

  const scale = Math.min(1, maxOutputDim / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const outCanvas = makeCanvas();
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('2D canvas context unavailable for crop');
  }

  outCtx.drawImage(rotatedCanvas, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

  const webpBlob = await canvasToBlob(outCanvas, 'image/webp', quality);
  if (webpBlob && webpBlob.size > 0) {
    return webpBlob;
  }

  const pngBlob = await canvasToBlob(outCanvas, 'image/png', 1);
  if (pngBlob && pngBlob.size > 0) {
    return pngBlob;
  }

  throw new Error('Failed to encode cropped image');
}
