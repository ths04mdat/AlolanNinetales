import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowsCounterClockwise,
  Check,
  Crop,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  bakeCroppedRotatedBlob,
  createDefaultCropRect,
  drawRotatedImageToCanvas,
  getRotatedDimensions,
  moveCropRect,
  resizeCropRect,
  rotateClockwise,
  rotateCounterClockwise,
  scaleCropRect,
  type AspectPreset,
  type NormalizedRect,
  type ResizeHandle,
  type RotationDegrees,
} from '../../lib/imageCropTransform';
import { StudioAuthError, uploadStudioMedia } from '../../lib/studioApiClient';
import { ModalShell } from '../common/ModalShell';

export interface ImageCropRotateModalProps {
  isOpen: boolean;
  imageUrl: string;
  onClose: () => void;
  onApply: (newThumbnailUrl: string) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

const ASPECT_OPTIONS: ReadonlyArray<{ id: AspectPreset; label: string }> = [
  { id: '1:1', label: '1:1' },
  { id: '16:9', label: '16:9' },
  { id: '4:3', label: '4:3' },
  { id: 'free', label: 'Free' },
];
const MAX_PREVIEW_W = 420;
const MAX_PREVIEW_H = 300;
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

type DragState =
  | { kind: 'move'; startX: number; startY: number; startRect: NormalizedRect }
  | { kind: 'resize'; handle: ResizeHandle; startX: number; startY: number; startRect: NormalizedRect };

const HANDLES: ReadonlyArray<{ id: ResizeHandle; label: string; posClass: string }> = [
  { id: 'nw', label: 'Resize top-left corner', posClass: '-top-2 -left-2 cursor-nwse-resize' },
  { id: 'ne', label: 'Resize top-right corner', posClass: '-top-2 -right-2 cursor-nesw-resize' },
  { id: 'sw', label: 'Resize bottom-left corner', posClass: '-bottom-2 -left-2 cursor-nesw-resize' },
  { id: 'se', label: 'Resize bottom-right corner', posClass: '-bottom-2 -right-2 cursor-nwse-resize' },
];

export function ImageCropRotateModal({
  isOpen,
  imageUrl,
  onClose,
  onApply,
  onAuthError,
}: ImageCropRotateModalProps) {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rotation, setRotation] = useState<RotationDegrees>(0);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('1:1');
  const [cropRect, setCropRect] = useState<NormalizedRect>({ x: 0, y: 0, width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!isOpen || !imageUrl) {
      setLoadedImage(null);
      setLoadError(null);
      setSaveError(null);
      return;
    }
    let cancelled = false;
    setLoadedImage(null);
    setLoadError(null);
    setSaveError(null);
    setRotation(0);
    setAspectPreset('1:1');
    setZoom(1);

    const img = new window.Image();
    if (/^https?:\/\//i.test(imageUrl)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      setLoadedImage(img);
      const dims = getRotatedDimensions(img.naturalWidth, img.naturalHeight, 0);
      setCropRect(createDefaultCropRect(dims.width, dims.height, '1:1'));
    };
    img.onerror = () => {
      if (cancelled) return;
      setLoadError('Could not load this image for cropping. Try uploading the image file again.');
    };
    img.src = imageUrl;

    return () => { cancelled = true; };
  }, [isOpen, imageUrl]);

  const rotDims = useMemo(
    () => (loadedImage ? getRotatedDimensions(loadedImage.naturalWidth, loadedImage.naturalHeight, rotation) : null),
    [loadedImage, rotation],
  );

  const previewDims = useMemo(() => {
    if (!rotDims) return { width: 320, height: 220 };
    const scale = Math.min(MAX_PREVIEW_W / rotDims.width, MAX_PREVIEW_H / rotDims.height, 1);
    return {
      width: Math.max(120, Math.round(rotDims.width * scale)),
      height: Math.max(120, Math.round(rotDims.height * scale)),
    };
  }, [rotDims]);

  useEffect(() => {
    if (!loadedImage || !canvasRef.current) return;
    drawRotatedImageToCanvas(canvasRef.current, loadedImage, rotation, previewDims.width, previewDims.height);
  }, [loadedImage, rotation, previewDims]);

  const applyRotation = (nextRotation: RotationDegrees) => {
    setRotation(nextRotation);
    setZoom(1);
    if (!loadedImage) return;
    const nextDims = getRotatedDimensions(loadedImage.naturalWidth, loadedImage.naturalHeight, nextRotation);
    setCropRect(createDefaultCropRect(nextDims.width, nextDims.height, aspectPreset));
  };

  const applyAspect = (nextPreset: AspectPreset) => {
    setAspectPreset(nextPreset);
    setZoom(1);
    if (!rotDims) return;
    setCropRect(createDefaultCropRect(rotDims.width, rotDims.height, nextPreset));
  };

  const handleReset = () => {
    setRotation(0);
    setAspectPreset('1:1');
    setZoom(1);
    setSaveError(null);
    if (!loadedImage) return;
    const dims = getRotatedDimensions(loadedImage.naturalWidth, loadedImage.naturalHeight, 0);
    setCropRect(createDefaultCropRect(dims.width, dims.height, '1:1'));
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    if (!rotDims) return;
    setCropRect((prev) => scaleCropRect(prev, nextZoom, rotDims.width, rotDims.height, aspectPreset));
  };

  const startDrag = (event: PointerEvent<HTMLElement>, state: DragState) => {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = state;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || !rotDims) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (event.clientX - drag.startX) / rect.width;
    const dy = (event.clientY - drag.startY) / rect.height;

    if (drag.kind === 'move') {
      setCropRect(moveCropRect(drag.startRect, dx, dy));
    } else {
      setCropRect(resizeCropRect(drag.startRect, drag.handle, dx, dy, rotDims.width, rotDims.height, aspectPreset));
    }
  };

  const endDrag = () => { dragRef.current = null; };

  const handleApply = async () => {
    if (!loadedImage || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const blob = await bakeCroppedRotatedBlob(loadedImage, rotation, cropRect, { maxOutputDim: 1024 });
      const uploaded = await uploadStudioMedia('thumbnail', blob);
      if (!mountedRef.current) return;
      onApply(uploaded.url);
      onClose();
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) {
        onAuthError?.(error);
        return;
      }
      setSaveError(error instanceof Error ? error.message : 'Unable to save cropped thumbnail.');
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const outputWidth = rotDims ? Math.max(1, Math.round(cropRect.width * rotDims.width)) : 0;
  const outputHeight = rotDims ? Math.max(1, Math.round(cropRect.height * rotDims.height)) : 0;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Crop & Rotate Thumbnail"
      maxWidthClass="max-w-xl"
      closeLabel="Close crop and rotate editor"
    >
      <div className="flex flex-col gap-4">
        {loadError ? (
          <div role="alert" className="p-3 rounded-[var(--radius-voxel)] border border-[var(--mc-redstone)] bg-[var(--chalk-board)] text-xs text-[var(--mc-redstone)] flex items-center gap-2">
            <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{loadError}</span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="group" aria-label="Rotation controls" className="flex flex-wrap items-center gap-1.5">
                <button type="button" aria-label="Rotate left 90 degrees" disabled={!loadedImage} onClick={() => applyRotation(rotateCounterClockwise(rotation))} className={BTN}>
                  <ArrowCounterClockwise className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>-90°</span>
                </button>
                <button type="button" aria-label="Rotate right 90 degrees" disabled={!loadedImage} onClick={() => applyRotation(rotateClockwise(rotation))} className={BTN}>
                  <ArrowClockwise className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>+90°</span>
                </button>
                <button type="button" disabled={!loadedImage} onClick={handleReset} className={BTN}>
                  <ArrowsCounterClockwise className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>Reset</span>
                </button>
              </div>

              <div role="group" aria-label="Aspect ratio" className="flex flex-wrap items-center gap-1">
                {ASPECT_OPTIONS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={aspectPreset === id}
                    disabled={!loadedImage}
                    onClick={() => applyAspect(id)}
                    className={`min-h-11 min-w-11 px-2.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${aspectPreset === id ? 'bg-[var(--mc-portal)] text-[var(--chalk-on-accent)] border-[var(--mc-portal)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-board)] p-3 min-h-[240px]">
              {!loadedImage ? (
                <span className="text-xs text-[var(--chalk-faint)]">Loading image preview…</span>
              ) : (
                <div
                  ref={stageRef}
                  style={{ width: previewDims.width, height: previewDims.height }}
                  className="relative overflow-hidden select-none touch-none rounded-[var(--radius-voxel)] border border-[var(--chalk-border)]"
                >
                  <canvas ref={canvasRef} className="block w-full h-full" />
                  <div
                    role="presentation"
                    style={{
                      left: `${cropRect.x * 100}%`,
                      top: `${cropRect.y * 100}%`,
                      width: `${cropRect.width * 100}%`,
                      height: `${cropRect.height * 100}%`,
                      boxShadow: '0 0 0 9999px var(--modal-scrim)',
                    }}
                    onPointerDown={(e) => startDrag(e, { kind: 'move', startX: e.clientX, startY: e.clientY, startRect: cropRect })}
                    onPointerMove={handlePointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className="absolute border-2 border-[var(--mc-creaking-pastel)] cursor-move touch-none"
                  >
                    {HANDLES.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-label={h.label}
                        onPointerDown={(e) => startDrag(e, { kind: 'resize', handle: h.id, startX: e.clientX, startY: e.clientY, startRect: cropRect })}
                        onPointerMove={handlePointerMove}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        className={`absolute w-4 h-4 rounded-full bg-[var(--chalk-card-elev)] border-2 border-[var(--mc-torch)] touch-none ${h.posClass}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="crop-zoom-slider" className="flex items-center gap-2 text-xs font-semibold text-[var(--chalk-dust)] flex-1 min-w-[180px]">
                <Crop className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden={true} />
                <span>Zoom</span>
                <input
                  id="crop-zoom-slider"
                  type="range"
                  min={1}
                  max={4}
                  step={0.05}
                  disabled={!loadedImage}
                  value={zoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  className="mc-audio-slider flex-1"
                />
                <span className="mc-mono mc-tabular w-10 text-right">{zoom.toFixed(1)}x</span>
              </label>

              {rotDims && (
                <span className="mc-mono mc-tabular text-xs text-[var(--chalk-faint)]">
                  {outputWidth} × {outputHeight} px · {rotation}°
                </span>
              )}
            </div>
          </>
        )}

        {saveError && (
          <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{saveError}</p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--chalk-line)]">
          <button type="button" onClick={onClose} className={BTN}>
            <span>Keep Original</span>
          </button>
          <button type="button" disabled={!loadedImage || saving} onClick={() => void handleApply()} className={BTN_PRIMARY}>
            <Check className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{saving ? 'Saving…' : 'Apply Crop & Rotate'}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
