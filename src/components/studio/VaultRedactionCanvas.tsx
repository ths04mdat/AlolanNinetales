import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowCounterClockwise, CaretLeft, CaretRight, ShieldCheck, Trash } from '@phosphor-icons/react';
import type { NormalizedRedactionRect } from '../../lib/vaultPdfBaker';

export interface VaultRedactionCanvasProps {
  canvases: readonly HTMLCanvasElement[];
  redactionsByPage: Record<number, NormalizedRedactionRect[]>;
  watermarkText: string;
  onChangeRedactions: (pageIndex: number, rects: NormalizedRedactionRect[]) => void;
}

interface DragState {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

function toNormalizedRect(drag: DragState): NormalizedRedactionRect {
  const x = Math.min(drag.startX, drag.curX);
  const y = Math.min(drag.startY, drag.curY);
  const width = Math.abs(drag.curX - drag.startX);
  const height = Math.abs(drag.curY - drag.startY);
  return { x, y, width, height };
}

export function VaultRedactionCanvas({
  canvases,
  redactionsByPage,
  watermarkText,
  onChangeRedactions,
}: VaultRedactionCanvasProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [drag, setDrag] = useState<DragState | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const safePageIndex = Math.min(pageIndex, Math.max(0, canvases.length - 1));
  const activeCanvas = canvases[safePageIndex] ?? null;
  const pageRects = redactionsByPage[safePageIndex] ?? [];
  const resolvedWatermark = watermarkText.trim() || 'Viewed on ths04.id.vn';

  useEffect(() => {
    if (pageIndex !== safePageIndex) setPageIndex(safePageIndex);
  }, [pageIndex, safePageIndex]);

  useEffect(() => {
    const dest = displayCanvasRef.current;
    if (!dest || !activeCanvas) return;
    dest.width = Math.max(1, activeCanvas.width);
    dest.height = Math.max(1, activeCanvas.height);
    const ctx = dest.getContext('2d');
    if (ctx) {
      ctx.drawImage(activeCanvas, 0, 0, dest.width, dest.height);
    }
  }, [activeCanvas]);

  const readPoint = (event: PointerEvent<HTMLDivElement>): { x: number; y: number } | null => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const pt = readPoint(event);
    if (!pt) return;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore pointer capture issues in synthetic test environments.
      }
    }
    setDrag({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const pt = readPoint(event);
    if (!pt) return;
    setDrag((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const pt = readPoint(event) ?? { x: drag.curX, y: drag.curY };
    const nextRect = toNormalizedRect({ ...drag, curX: pt.x, curY: pt.y });
    setDrag(null);
    if (nextRect.width >= 0.01 && nextRect.height >= 0.01) {
      onChangeRedactions(safePageIndex, [...pageRects, nextRect]);
    }
  };

  if (!activeCanvas) return null;

  const previewRect = drag ? toNormalizedRect(drag) : null;

  return (
    <div className="flex flex-col gap-3 p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] border-[var(--chalk-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous page"
            disabled={safePageIndex <= 0}
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            className={BTN}
          >
            <CaretLeft className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Prev</span>
          </button>
          <span className="mc-mono mc-tabular text-xs text-[var(--chalk-white)] px-2">
            Page {safePageIndex + 1} / {canvases.length}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={safePageIndex >= canvases.length - 1}
            onClick={() => setPageIndex((p) => Math.min(canvases.length - 1, p + 1))}
            className={BTN}
          >
            <span>Next</span>
            <CaretRight className="w-4 h-4 shrink-0" aria-hidden={true} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageRects.length === 0}
            onClick={() => onChangeRedactions(safePageIndex, pageRects.slice(0, -1))}
            className={BTN}
          >
            <ArrowCounterClockwise className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Undo last box</span>
          </button>
          <button
            type="button"
            disabled={pageRects.length === 0}
            onClick={() => onChangeRedactions(safePageIndex, [])}
            className={BTN}
          >
            <Trash className="w-4 h-4 shrink-0 text-[var(--mc-redstone)]" aria-hidden={true} />
            <span>Clear page boxes</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border border-[var(--chalk-line)] text-xs text-[var(--chalk-dust)]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--mc-emerald)]" aria-hidden={true} />
          <span>Diagonal watermark baked on export: {resolvedWatermark}</span>
        </span>
        <span className="mc-mono mc-tabular text-[var(--chalk-faint)]">
          {pageRects.length} {pageRects.length === 1 ? 'box' : 'boxes'} on page
        </span>
      </div>

      <p className="m-0 text-xs text-[var(--chalk-faint)]">
        Drag across the page preview below to place opaque slate redaction boxes before baking to WebP.
      </p>

      <div
        ref={stageRef}
        data-testid="vault-redaction-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={() => setDrag(null)}
        className="relative w-full overflow-hidden rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-border)] bg-[var(--chalk-card)] cursor-crosshair select-none touch-none"
      >
        <canvas
          ref={displayCanvasRef}
          aria-label={`Redaction preview for page ${safePageIndex + 1}`}
          className="block w-full h-auto"
        />

        {pageRects.map((rect, idx) => (
          <div
            key={`${safePageIndex}-${idx}`}
            aria-hidden={true}
            className="pointer-events-none absolute bg-[var(--redaction-fill)] border-[1.5px] border-[var(--mc-redstone)]"
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.width * 100}%`,
              height: `${rect.height * 100}%`,
            }}
          />
        ))}

        {previewRect && (
          <div
            aria-hidden={true}
            className="pointer-events-none absolute bg-[var(--redaction-fill)] opacity-85 border-[1.5px] border-dashed border-[var(--mc-torch)]"
            style={{
              left: `${previewRect.x * 100}%`,
              top: `${previewRect.y * 100}%`,
              width: `${previewRect.width * 100}%`,
              height: `${previewRect.height * 100}%`,
            }}
          />
        )}
      </div>
    </div>
  );
}
