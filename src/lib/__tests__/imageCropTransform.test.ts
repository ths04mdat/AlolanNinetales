import { describe, expect, it, vi } from 'vitest';
import {
  bakeCroppedRotatedBlob,
  createDefaultCropRect,
  getRotatedDimensions,
  moveCropRect,
  resizeCropRect,
  rotateClockwise,
  rotateCounterClockwise,
  scaleCropRect,
} from '../imageCropTransform';

describe('imageCropTransform geometry', () => {
  it('cycles 90-degree rotations and swaps rotated dimensions cleanly', () => {
    expect(rotateClockwise(0)).toBe(90);
    expect(rotateClockwise(90)).toBe(180);
    expect(rotateClockwise(180)).toBe(270);
    expect(rotateClockwise(270)).toBe(0);

    expect(rotateCounterClockwise(0)).toBe(270);
    expect(rotateCounterClockwise(90)).toBe(0);
    expect(rotateCounterClockwise(180)).toBe(90);
    expect(rotateCounterClockwise(270)).toBe(180);

    expect(getRotatedDimensions(800, 400, 0)).toEqual({ width: 800, height: 400 });
    expect(getRotatedDimensions(800, 400, 90)).toEqual({ width: 400, height: 800 });
    expect(getRotatedDimensions(800, 400, 180)).toEqual({ width: 800, height: 400 });
    expect(getRotatedDimensions(800, 400, 270)).toEqual({ width: 400, height: 800 });
  });

  it('creates centered default crop rects for 1:1, 16:9, 4:3, and free aspect presets', () => {
    // 800x400 image with 1:1 preset -> centered 400x400 square (width 0.5, height 1.0, x 0.25, y 0)
    const sq = createDefaultCropRect(800, 400, '1:1');
    expect(sq.x).toBeCloseTo(0.25, 4);
    expect(sq.y).toBeCloseTo(0, 4);
    expect(sq.width).toBeCloseTo(0.5, 4);
    expect(sq.height).toBeCloseTo(1, 4);

    // 400x400 image with 16:9 preset -> full width 1.0, height 9/16 = 0.5625 centered
    const wide = createDefaultCropRect(400, 400, '16:9');
    expect(wide.x).toBeCloseTo(0, 4);
    expect(wide.width).toBeCloseTo(1, 4);
    expect(wide.height).toBeCloseTo(9 / 16, 4);
    expect(wide.y).toBeCloseTo((1 - 9 / 16) / 2, 4);

    // Free preset -> full image
    expect(createDefaultCropRect(800, 400, 'free')).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
  });

  it('pans, resizes with locked aspect ratio, and scales strictly within [0, 1]', () => {
    const start = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
    const panned = moveCropRect(start, 0.8, -0.8);
    expect(panned.x).toBeCloseTo(0.5, 4);
    expect(panned.y).toBeCloseTo(0, 4);
    expect(panned.width).toBeCloseTo(0.5, 4);
    expect(panned.height).toBeCloseTo(0.5, 4);

    // Resize SE corner on 800x400 image locked to 1:1
    const baseSq = { x: 0.25, y: 0.1, width: 0.4, height: 0.8 }; // 320x320 px
    const shrunk = resizeCropRect(baseSq, 'se', -0.1, -0.2, 800, 400, '1:1');
    const pxW = shrunk.width * 800;
    const pxH = shrunk.height * 400;
    expect(pxW).toBeCloseTo(pxH, 1);
    expect(shrunk.x).toBeCloseTo(0.25, 4);
    expect(shrunk.y).toBeCloseTo(0.1, 4);

    // Resize NW corner keeps SE anchor fixed
    const movedNw = resizeCropRect(baseSq, 'nw', 0.05, 0.1, 800, 400, '1:1');
    expect(movedNw.x + movedNw.width).toBeCloseTo(baseSq.x + baseSq.width, 4);
    expect(movedNw.y + movedNw.height).toBeCloseTo(baseSq.y + baseSq.height, 4);

    // Zoom scale stays inside [0, 1] and honors aspect ratio
    const zoomed = scaleCropRect(baseSq, 2, 800, 400, '1:1');
    expect(zoomed.x).toBeGreaterThanOrEqual(0);
    expect(zoomed.y).toBeGreaterThanOrEqual(0);
    expect(zoomed.x + zoomed.width).toBeLessThanOrEqual(1.0001);
    expect(zoomed.y + zoomed.height).toBeLessThanOrEqual(1.0001);
  });

  it('bakes rotated and cropped image onto canvas and resolves a WebP/PNG Blob', async () => {
    const drawImage = vi.fn();
    const rotate = vi.fn();
    const translate = vi.fn();
    const createdCanvases: Array<{ width: number; height: number }> = [];

    const canvasFactory = () => {
      const record = { width: 0, height: 0 };
      createdCanvases.push(record);
      return {
        get width() { return record.width; },
        set width(v: number) { record.width = v; },
        get height() { return record.height; },
        set height(v: number) { record.height = v; },
        getContext: () => ({
          save: vi.fn(),
          restore: vi.fn(),
          translate,
          rotate,
          drawImage,
          clearRect: vi.fn(),
        }),
        toBlob: (cb: (blob: Blob | null) => void, type?: string) => {
          cb(new Blob(['RIFF0000WEBP'], { type: type ?? 'image/webp' }));
        },
      } as unknown as HTMLCanvasElement;
    };

    const fakeImage = { naturalWidth: 800, naturalHeight: 400 } as HTMLImageElement;
    const blob = await bakeCroppedRotatedBlob(
      fakeImage,
      90,
      { x: 0, y: 0.25, width: 1, height: 0.5 }, // 400x400 px on 400x800 rotated image
      { maxOutputDim: 1024, canvasFactory },
    );

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/webp');
    expect(rotate).toHaveBeenCalledWith(Math.PI / 2);
    // Output canvas should be 400x400
    const outputCanvas = createdCanvases[createdCanvases.length - 1]!;
    expect(outputCanvas.width).toBe(400);
    expect(outputCanvas.height).toBe(400);
  });
});
