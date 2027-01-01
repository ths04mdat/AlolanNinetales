import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight } from '../common/ChalkUiIcons';
import { ShieldCheck, WarningCircle } from './modalIcons';
import en from '../../i18n/en.json';
import { fetchVaultMeta, type VaultMetaResponse } from '../../lib/apiClient';
import { playChalkTap } from '../../lib/chalkAudio';
import { ChalkLockIcon } from '../common/ChalkIcons';
import { ModalShell } from '../common/ModalShell';

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

function hasUnsafePath(candidate: string): boolean {
  const cleanPath = candidate.split('?')[0]?.split('#')[0] ?? candidate;
  return (
    candidate.includes('\\') ||
    CONTROL_CHAR_RE.test(candidate) ||
    cleanPath.split('/').some((seg) => seg === '..')
  );
}

/**
 * Validates same-origin or relative `/api/vault/...` signed page URLs, rejecting
 * raw and percent-encoded path traversal, backslashes, and control characters.
 */
export function validateVaultPageUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  if (hasUnsafePath(trimmed) || hasUnsafePath(decoded)) return null;

  let twiceDecoded = decoded;
  try {
    twiceDecoded = decodeURIComponent(decoded);
  } catch {
    // Keep once-decoded value when not double-encoded.
  }
  if (hasUnsafePath(twiceDecoded)) return null;

  if (trimmed.startsWith('/api/vault/')) {
    return decoded.startsWith('/api/vault/') ? trimmed : null;
  }
  try {
    const parsed = new URL(trimmed);
    const sameOrigin = typeof window !== 'undefined' ? parsed.origin === window.location.origin : false;
    if (
      sameOrigin &&
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.pathname.startsWith('/api/vault/')
    ) {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

export interface VaultViewerModalLabels {
  viewOnlyBadge: string;
  watermarkNote: string;
  pageIndicator: string;
  prevPage: string;
  nextPage: string;
  loading: string;
  error: string;
  unavailable: string;
  protectionNote: string;
  retry: string;
  close: string;
}

export interface VaultViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  docId: string;
  title: string;
  surface: 'overworld' | 'work';
  soundEnabled?: boolean;
  labels?: Partial<VaultViewerModalLabels>;
}

const DEFAULT_LABELS: VaultViewerModalLabels = {
  viewOnlyBadge: en.vault.viewOnlyBadge,
  watermarkNote: en.vault.watermarkNote,
  pageIndicator: en.vault.pageIndicator,
  prevPage: en.vault.prevPage,
  nextPage: en.vault.nextPage,
  loading: en.vault.loading,
  error: en.vault.error,
  unavailable: en.vault.unavailable,
  protectionNote: en.vault.protectionNote,
  retry: en.errors.retry,
  close: en.modals.close,
};

/**
 * View-only document vault modal painting signed flattened WebP pages onto an HTML5 canvas
 * with context-menu suppression, retry/navigation resilience, and zero download or print controls.
 */
export function VaultViewerModal({
  isOpen,
  onClose,
  docId,
  title,
  surface,
  soundEnabled = false,
  labels,
}: VaultViewerModalProps) {
  const copy = useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels]);
  const [meta, setMeta] = useState<VaultMetaResponse | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [metaLoading, setMetaLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [metaRetryNonce, setMetaRetryNonce] = useState(0);
  const [pageRetryNonce, setPageRetryNonce] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen || !docId) {
      setMeta(null);
      setPageIndex(0);
      setMetaLoading(false);
      setPageLoading(false);
      setMetaError(null);
      setPageError(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setMeta(null);
    setPageIndex(0);
    setMetaLoading(true);
    setPageLoading(false);
    setMetaError(null);
    setPageError(null);

    void fetchVaultMeta(docId, surface, controller.signal)
      .then((result) => {
        if (cancelled) return;
        if (!result.pages || result.pages.length === 0) {
          setMetaError(copy.unavailable);
        } else {
          setMeta(result);
        }
      })
      .catch(() => {
        if (!cancelled && !controller.signal.aborted) {
          setMetaError(copy.error);
        }
      })
      .finally(() => {
        if (!cancelled) setMetaLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, docId, surface, metaRetryNonce, copy.error, copy.unavailable]);

  const activePage = meta?.pages[pageIndex] ?? null;

  useEffect(() => {
    if (!isOpen || !activePage) return;

    const safePageUrl = validateVaultPageUrl(activePage.url);
    if (!safePageUrl) {
      setPageError(copy.error);
      setPageLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    let objectUrl: string | null = null;
    let decoderImg: HTMLImageElement | null = null;

    const releaseObjectUrl = () => {
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    setPageLoading(true);
    setPageError(null);

    void fetch(safePageUrl, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Vault page fetch failed (${response.status})`);
        const blob = await response.blob();
        if (cancelled) return;
        if (typeof URL.createObjectURL !== 'function') throw new Error('Object URL unavailable');

        objectUrl = URL.createObjectURL(blob);
        const img = new Image();
        decoderImg = img;

        img.onload = () => {
          if (cancelled) {
            releaseObjectUrl();
            return;
          }
          const canvas = canvasRef.current;
          if (canvas) {
            const width = img.naturalWidth || canvas.width || 1;
            const height = img.naturalHeight || canvas.height || 1;
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, width, height);
              ctx.drawImage(img, 0, 0, width, height);
            }
          }
          releaseObjectUrl();
          setPageLoading(false);
        };

        img.onerror = () => {
          releaseObjectUrl();
          if (!cancelled) {
            setPageError(copy.error);
            setPageLoading(false);
          }
        };

        img.src = objectUrl;
      })
      .catch(() => {
        releaseObjectUrl();
        if (!cancelled && !controller.signal.aborted) {
          setPageError(copy.error);
          setPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (decoderImg) {
        decoderImg.onload = null;
        decoderImg.onerror = null;
      }
      releaseObjectUrl();
    };
  }, [isOpen, activePage, pageRetryNonce, copy.error]);

  const totalPages = meta?.pages.length ?? 0;
  const displayTitle = meta?.title ?? title;
  const pageStatus =
    totalPages > 0
      ? copy.pageIndicator
          .replace('{current}', String(pageIndex + 1))
          .replace('{total}', String(totalPages))
      : '';

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={displayTitle} closeLabel={copy.close} soundEnabled={soundEnabled} maxWidthClass="max-w-3xl">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="mc-mono inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--mc-emerald)] text-[var(--mc-emerald)]">
            <ChalkLockIcon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
            <span>{copy.viewOnlyBadge}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--chalk-dust)]">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--mc-emerald)]" aria-hidden={true} />
            <span>{meta?.watermarkText ?? copy.watermarkNote}</span>
          </span>
        </div>

        {metaError ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center rounded-[var(--radius-voxel)] border border-[var(--mc-redstone)] bg-[var(--chalk-tile)]">
            <WarningCircle className="w-7 h-7 text-[var(--mc-redstone)]" aria-hidden={true} />
            <p className="m-0 text-sm text-[var(--chalk-white)]">{metaError}</p>
            <button
              type="button"
              onClick={() => setMetaRetryNonce((n) => n + 1)}
              className="min-w-11 min-h-11 px-4 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {copy.retry}
            </button>
          </div>
        ) : (
          <div
            onContextMenu={(event) => event.preventDefault()}
            className="relative flex items-center justify-center min-h-[240px] rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)] p-2 select-none"
          >
            <canvas
              ref={canvasRef}
              draggable={false}
              onContextMenu={(event) => event.preventDefault()}
              role="img"
              aria-label={totalPages > 0 ? `${displayTitle} — ${pageStatus}` : displayTitle}
              className={`block w-full h-auto max-h-[65vh] object-contain select-none rounded-[var(--radius-voxel)] ${
                pageError ? 'hidden' : metaLoading || pageLoading ? 'opacity-40' : 'opacity-100'
              }`}
            />

            {pageError && (
              <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center">
                <WarningCircle className="w-7 h-7 text-[var(--mc-redstone)]" aria-hidden={true} />
                <p className="m-0 text-sm text-[var(--chalk-white)]">{pageError}</p>
                <button
                  type="button"
                  onClick={() => setPageRetryNonce((n) => n + 1)}
                  className="min-w-11 min-h-11 px-4 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {copy.retry}
                </button>
              </div>
            )}

            {!pageError && (metaLoading || pageLoading) && (
              <div aria-live="polite" className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="px-3 py-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card-elev)] border border-[var(--chalk-border)] text-xs text-[var(--chalk-white)]">
                  {copy.loading}
                </span>
              </div>
            )}
          </div>
        )}

        {!metaError && totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={pageIndex === 0}
              onClick={() => { playChalkTap('pageFlip', soundEnabled); setPageIndex((prev) => Math.max(0, prev - 1)); }}
              className="min-w-11 min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-xs sm:text-sm font-medium text-[var(--chalk-white)] hover:border-[var(--mc-torch)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <CaretLeft className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>{copy.prevPage}</span>
            </button>

            <span aria-live="polite" className="mc-mono mc-tabular text-xs text-[var(--chalk-dust)]">
              {pageStatus}
            </span>

            <button
              type="button"
              disabled={pageIndex >= totalPages - 1}
              onClick={() => { playChalkTap('pageFlip', soundEnabled); setPageIndex((prev) => Math.min(totalPages - 1, prev + 1)); }}
              className="min-w-11 min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-xs sm:text-sm font-medium text-[var(--chalk-white)] hover:border-[var(--mc-torch)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <span>{copy.nextPage}</span>
              <CaretRight className="w-4 h-4 shrink-0" aria-hidden={true} />
            </button>
          </div>
        )}

        <p className="m-0 text-[11px] text-center text-[var(--chalk-faint)]">
          {copy.protectionNote}
        </p>
      </div>
    </ModalShell>
  );
}
