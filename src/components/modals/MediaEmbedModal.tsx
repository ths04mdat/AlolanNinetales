import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import { detectSmartEmbed, inspectFileUrl } from '../../lib/contentUtils';
import type { LinkItem } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';
import {
  CloseIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileIcon,
  ShareIcon,
} from '../icons/BrandIcons';

export interface MediaEmbedModalProps {
  isOpen: boolean;
  item: LinkItem | null;
  onClose: () => void;
  onShare: (item: LinkItem) => void;
}

type ResolvedMediaView =
  | { kind: 'blocked' }
  | { kind: 'audio'; src: string; externalHref: string; fileName: string }
  | { kind: 'video'; src: string; externalHref: string; fileName: string }
  | { kind: 'image'; src: string; externalHref: string; fileName: string }
  | { kind: 'pdf'; src: string; externalHref: string; fileName: string }
  | { kind: 'text'; src: string; externalHref: string; fileName: string; badge: string }
  | {
      kind: 'download';
      externalHref: string;
      fileName: string;
      badge: string;
      sizeLabel?: string;
    }
  | {
      kind: 'iframe';
      src: string;
      externalHref: string;
      provider: string;
      providerLabel: string;
    };

function isIframeSafeUrl(safeUrl: string): boolean {
  if (/^[\\/]{2}/.test(safeUrl)) return false;
  if (safeUrl.startsWith('./') || safeUrl.startsWith('../') || safeUrl.startsWith('/')) {
    return true;
  }
  return /^(?:https?|blob):/i.test(safeUrl);
}

function resolveMediaView(item: LinkItem | null): ResolvedMediaView {
  if (!item) return { kind: 'blocked' };

  const hasRawEmbedUrl =
    typeof item.embedUrl === 'string' && item.embedUrl.trim().length > 0;
  const safeExplicitEmbed = hasRawEmbedUrl
    ? sanitizeExternalUrl(item.embedUrl!)
    : null;
  const safeItemUrl =
    typeof item.url === 'string' && item.url.trim().length > 0
      ? sanitizeExternalUrl(item.url)
      : null;
  const resolvedItemUrl = safeItemUrl ? resolveAssetUrl(safeItemUrl) : null;

  if (hasRawEmbedUrl) {
    if (!safeExplicitEmbed || !isIframeSafeUrl(safeExplicitEmbed)) {
      return { kind: 'blocked' };
    }

    const resolvedEmbedSrc = resolveAssetUrl(safeExplicitEmbed);
    const detectedFromEmbed = detectSmartEmbed(safeExplicitEmbed);
    const providerLabel =
      item.embedProvider?.trim() || detectedFromEmbed?.providerLabel || 'Web';
    const provider =
      detectedFromEmbed?.provider ??
      (providerLabel.toLowerCase() === 'spotify' ? 'spotify' : 'web');

    return {
      kind: 'iframe',
      src: resolvedEmbedSrc,
      externalHref: resolvedItemUrl ?? resolvedEmbedSrc,
      provider,
      providerLabel,
    };
  }

  if (!safeItemUrl || !resolvedItemUrl) {
    return { kind: 'blocked' };
  }

  const fileInfo = inspectFileUrl(safeItemUrl, item.fileMeta);

  if (fileInfo.previewKind === 'audio') {
    return {
      kind: 'audio',
      src: resolvedItemUrl,
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
    };
  }

  if (fileInfo.previewKind === 'video') {
    return {
      kind: 'video',
      src: resolvedItemUrl,
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
    };
  }

  if (fileInfo.previewKind === 'image') {
    return {
      kind: 'image',
      src: resolvedItemUrl,
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
    };
  }

  if (fileInfo.previewKind === 'pdf') {
    if (!isIframeSafeUrl(safeItemUrl)) {
      return { kind: 'blocked' };
    }
    return {
      kind: 'pdf',
      src: resolvedItemUrl,
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
    };
  }

  if (fileInfo.previewKind === 'text') {
    return {
      kind: 'text',
      src: resolvedItemUrl,
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
      badge: fileInfo.badge,
    };
  }

  if (item.contentType === 'file' || item.actionType === 'file' || item.fileMeta) {
    return {
      kind: 'download',
      externalHref: resolvedItemUrl,
      fileName: fileInfo.fileName,
      badge: fileInfo.badge,
      sizeLabel: item.fileMeta?.sizeLabel,
    };
  }

  const detected = detectSmartEmbed(safeItemUrl);
  if (detected && isIframeSafeUrl(detected.embedUrl)) {
    const providerLabel = item.embedProvider?.trim() || detected.providerLabel;
    return {
      kind: 'iframe',
      src: resolveAssetUrl(detected.embedUrl),
      externalHref: resolvedItemUrl,
      provider: detected.provider,
      providerLabel,
    };
  }

  return { kind: 'blocked' };
}

/**
 * In-page Rainbow Line media & file preview modal supporting Spotify/YouTube/smart/web
 * iframes, native HTML5 audio/video, image lightboxes, and PDF/text file previews with strict URL sanitization.
 */
export function MediaEmbedModal({
  isOpen,
  item,
  onClose,
  onShare,
}: MediaEmbedModalProps) {
  const view = resolveMediaView(item);
  const viewKey =
    view.kind === 'iframe' ||
    view.kind === 'pdf' ||
    view.kind === 'text' ||
    view.kind === 'audio' ||
    view.kind === 'video' ||
    view.kind === 'image'
      ? `${view.kind}:${view.src}`
      : view.kind;

  const [isLoading, setIsLoading] = useState(true);
  const [textState, setTextState] = useState<{
    status: 'loading' | 'loaded' | 'error';
    content: string;
  }>({ status: 'loading', content: '' });

  useEffect(() => {
    setIsLoading(true);
  }, [isOpen, viewKey]);

  useEffect(() => {
    if (!isOpen || view.kind !== 'text') return;

    const controller = new AbortController();
    let cancelled = false;
    setTextState({ status: 'loading', content: '' });

    fetch(view.src, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((content) => {
        if (!cancelled) {
          setTextState({ status: 'loaded', content });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTextState({ status: 'error', content: '' });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, view.kind, view.kind === 'text' ? view.src : '']);

  const title = item?.title || 'Media preview';

  const getIframeHeightClass = (provider: string): string => {
    if (provider === 'spotify') return 'h-[352px] sm:h-[380px]';
    if (provider === 'youtube' || provider === 'vimeo') return 'aspect-video';
    return 'h-[55vh] min-h-[320px]';
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      hideHeader
      maxWidthClass="max-w-[540px]"
    >
      <div className="flex flex-col">
        <div className="px-5 py-4 border-b border-[rgba(216,198,152,0.45)] text-center">
          <h2 className="text-[16px] font-semibold text-[var(--ink-primary)] truncate">
            {title}
          </h2>
          {item?.subtitle && (
            <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)] truncate">
              {item.subtitle}
            </p>
          )}
        </div>

        <div className="p-4 sm:p-5">
          {view.kind === 'blocked' && (
            <div className="rounded-[20px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] px-5 py-8 text-center">
              <p className="text-[14px] font-medium text-[var(--ink-primary)]">
                Preview unavailable
              </p>
              <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                This media source is missing or blocked because its URL is invalid or unsafe.
              </p>
            </div>
          )}

          {view.kind === 'iframe' && (
            <div className="space-y-2.5">
              <div
                className={`relative w-full ${getIframeHeightClass(
                  view.provider,
                )} rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]`}
              >
                {isLoading && (
                  <div
                    role="status"
                    aria-label="Loading preview"
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#FFFDF7]/90 text-[var(--ink-secondary)]"
                  >
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                    <span className="text-[12px] font-medium">Loading preview…</span>
                  </div>
                )}
                <iframe
                  title={title}
                  src={view.src}
                  loading="eager"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  referrerPolicy="no-referrer-when-downgrade"
                  onLoad={() => setIsLoading(false)}
                  onError={() => setIsLoading(false)}
                  className="w-full h-full border-0"
                />
              </div>
              {view.provider === 'web' && (
                <p className="text-center text-[12px] text-[var(--ink-secondary)]">
                  If this page blocks framing, use Open in new tab below.
                </p>
              )}
            </div>
          )}

          {view.kind === 'audio' && (
            <div className="rounded-[22px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] p-5 flex flex-col items-center gap-4">
              {item?.thumbnailUrl && (
                <div className="w-28 h-28 rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.75)] shadow-sm">
                  <SafeImage
                    src={item.thumbnailUrl}
                    alt={title}
                    fallbackLabel={title}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <p className="text-[13px] font-medium text-[var(--ink-secondary)] truncate max-w-full">
                {view.fileName}
              </p>
              <audio controls src={view.src} className="w-full" />
            </div>
          )}

          {view.kind === 'video' && (
            <div className="rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.85)] bg-[#211B14]/5">
              <video
                controls
                playsInline
                src={view.src}
                className="w-full max-h-[60vh] block"
              />
            </div>
          )}

          {view.kind === 'image' && (
            <div className="rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] flex items-center justify-center p-2">
              <SafeImage
                src={view.src}
                alt={title}
                fallbackLabel={title}
                loading="eager"
                className="max-h-[62vh] w-auto max-w-full rounded-[14px] object-contain"
              />
            </div>
          )}

          {view.kind === 'pdf' && (
            <div className="relative w-full h-[58vh] min-h-[340px] rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]">
              {isLoading && (
                <div
                  role="status"
                  aria-label="Loading PDF preview"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#FFFDF7]/90 text-[var(--ink-secondary)]"
                >
                  <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                  <span className="text-[12px] font-medium">Loading PDF…</span>
                </div>
              )}
              <iframe
                title={title}
                src={view.src}
                onLoad={() => setIsLoading(false)}
                onError={() => setIsLoading(false)}
                className="w-full h-full border-0"
              />
            </div>
          )}

          {view.kind === 'text' && (
            <div className="rounded-[20px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[rgba(216,198,152,0.55)] bg-[rgba(246,229,175,0.28)]">
                <span className="text-[13px] font-medium text-[var(--ink-primary)] truncate">
                  {view.fileName}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[rgba(246,229,175,0.85)] text-[var(--ink-primary)]">
                  {view.badge}
                </span>
              </div>
              <div className="p-4 max-h-[50vh] overflow-auto">
                {textState.status === 'loading' && (
                  <p className="text-[13px] text-[var(--ink-secondary)]">Loading text…</p>
                )}
                {textState.status === 'loaded' && (
                  <pre className="text-[13px] leading-relaxed font-mono text-[var(--ink-primary)] whitespace-pre-wrap break-words m-0">
                    {textState.content}
                  </pre>
                )}
                {textState.status === 'error' && (
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    Direct text preview is unavailable. Use Download or Open in new tab below.
                  </p>
                )}
              </div>
            </div>
          )}

          {view.kind === 'download' && (
            <div className="rounded-[22px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] p-6 flex flex-col items-center text-center gap-2.5">
              <span className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[rgba(246,229,175,0.6)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)]">
                <FileIcon className="w-6 h-6" aria-hidden="true" />
              </span>
              <p className="text-[15px] font-semibold text-[var(--ink-primary)] break-all">
                {view.fileName}
              </p>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                {[view.badge, view.sizeLabel].filter(Boolean).join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[rgba(216,198,152,0.45)] flex items-center justify-between gap-2.5 bg-[#FFFDF7]/60">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {view.kind === 'iframe' && (
              <a
                href={view.externalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-accent-butter)]/75 hover:bg-[var(--color-accent-sky)]/85 border border-[var(--color-border-default)] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors"
              >
                <span>
                  {view.providerLabel.toLowerCase() !== 'web'
                    ? `Open in ${view.providerLabel}`
                    : 'Open in new tab'}
                </span>
                <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}

            {(view.kind === 'pdf' || view.kind === 'text' || view.kind === 'download') && (
              <>
                <a
                  href={view.externalHref}
                  download={view.fileName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#211B14] hover:bg-[#342B20] text-[#FFFDF4] text-[13px] font-semibold transition-colors"
                >
                  <DownloadIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
                <a
                  href={view.externalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFDF7] hover:bg-[rgba(246,229,175,0.55)] border border-[rgba(216,198,152,0.85)] text-[13px] font-medium text-[var(--ink-primary)] transition-colors"
                >
                  <span>Open in new tab</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </>
            )}

            {(view.kind === 'audio' || view.kind === 'video' || view.kind === 'image') && (
              <a
                href={view.externalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-accent-butter)]/75 hover:bg-[var(--color-accent-sky)]/85 border border-[var(--color-border-default)] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors"
              >
                <span>Open in new tab</span>
                <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {item && (
              <button
                type="button"
                aria-label="Share"
                title="Share"
                onClick={() => onShare(item)}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-[#FFFDF7] hover:bg-[rgba(246,229,175,0.65)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <ShareIcon className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="Close"
              title="Close"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[#FFFDF7] hover:bg-[rgba(246,229,175,0.65)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
