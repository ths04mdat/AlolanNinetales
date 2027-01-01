import { useMemo } from 'react';
import { WarningCircle } from './modalIcons';
import { detectSmartEmbed } from '../../../shared/embedAndShare';
import { sanitizeExternalUrl, sanitizeImageUrl } from '../../../shared/sanitize';
import { useI18n } from '../../lib/i18nContext';
import { ChalkExternalIcon } from '../common/ChalkIcons';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';

export interface MediaEmbedModalLabels {
  close: string;
  mediaSandboxNote: string;
  openProvider: string;
  blockedMessage: string;
}

export interface MediaEmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  url: string;
  fallbackUrl?: string;
  mediaKind?: 'embed' | 'image' | 'audio' | 'video' | 'text';
  textContent?: string;
  soundEnabled?: boolean;
  labels?: Partial<MediaEmbedModalLabels>;
}

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const TEXT_CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SAFE_RELATIVE_MEDIA_RE = /^(?:\/assets\/|\.\/assets\/|\/media\/)/;

function sanitizeMediaUrl(raw: string): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
    return null;
  }
  if (SAFE_RELATIVE_MEDIA_RE.test(trimmed)) {
    let decoded = trimmed;
    try {
      decoded = decodeURIComponent(trimmed);
    } catch {
      return null;
    }
    if (decoded.includes('\\') || CONTROL_CHAR_RE.test(decoded)) {
      return null;
    }
    const cleanPath = decoded.split('?')[0]?.split('#')[0] ?? decoded;
    return cleanPath.split('/').some((seg) => seg === '..') ? null : trimmed;
  }

  const external = sanitizeExternalUrl(trimmed);
  if (!external) {
    return null;
  }
  try {
    const parsed = new URL(external);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? external : null;
  } catch {
    return null;
  }
}

function sanitizePlainText(raw: string): string {
  return raw.replace(TEXT_CONTROL_CHAR_RE, '').trim();
}

function getEmbedFrameClass(
  provider: string,
  aspectRatio: '16/9' | '4/3' | 'compact',
  embedUrl: string,
): string {
  if (aspectRatio === '4/3') {
    return 'w-full aspect-[4/3]';
  }
  if (aspectRatio === 'compact') {
    if (provider === 'spotify' && (embedUrl.includes('/track/') || embedUrl.includes('/episode/'))) {
      return 'w-full h-[152px]';
    }
    return 'w-full h-[352px]';
  }
  return 'w-full aspect-video';
}

/**
 * Sandboxed media lightbox supporting smart iframe embeds, safe images,
 * sanitized native audio/video playback, and plain text previews.
 */
export function MediaEmbedModal({
  isOpen,
  onClose,
  title,
  url,
  fallbackUrl,
  mediaKind = 'embed',
  textContent,
  soundEnabled = false,
  labels,
}: MediaEmbedModalProps) {
  const dict = useI18n();
  const copy = useMemo<MediaEmbedModalLabels>(
    () => ({
      close: dict.modals.close,
      mediaSandboxNote: dict.modals.mediaSandboxNote,
      openProvider: dict.modals.openProvider,
      blockedMessage: dict.modals.unsafeMedia,
      ...labels,
    }),
    [dict, labels],
  );
  const safeFallbackUrl = useMemo(
    () => (fallbackUrl ? sanitizeExternalUrl(fallbackUrl) : null),
    [fallbackUrl],
  );
  const embed = useMemo(
    () => (mediaKind === 'embed' ? detectSmartEmbed(url) : null),
    [mediaKind, url],
  );
  const safeImageUrl = useMemo(
    () => (mediaKind === 'image' ? sanitizeImageUrl(url) : null),
    [mediaKind, url],
  );
  const safeDirectMediaUrl = useMemo(
    () => (mediaKind === 'audio' || mediaKind === 'video' ? sanitizeMediaUrl(url) : null),
    [mediaKind, url],
  );
  const safeText = useMemo(
    () => (mediaKind === 'text' ? sanitizePlainText(textContent ?? url) : ''),
    [mediaKind, textContent, url],
  );

  const safeOpenUrl = useMemo(() => {
    if (safeFallbackUrl) {
      return safeFallbackUrl;
    }
    if (mediaKind === 'embed') {
      const candidate = sanitizeExternalUrl(url);
      return candidate && /^https?:/i.test(candidate) ? candidate : null;
    }
    return safeDirectMediaUrl && /^https?:/i.test(safeDirectMediaUrl)
      ? safeDirectMediaUrl
      : null;
  }, [mediaKind, safeDirectMediaUrl, safeFallbackUrl, url]);

  const renderBlockedState = () => (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 p-5 text-center rounded-[var(--radius-voxel)] border border-[var(--mc-redstone)] bg-[var(--chalk-tile)]"
    >
      <WarningCircle className="w-7 h-7 text-[var(--mc-redstone)]" aria-hidden={true} />
      <p className="m-0 text-sm text-[var(--chalk-white)]">{copy.blockedMessage}</p>
      {safeFallbackUrl && (
        <a
          href={safeFallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-11 px-4 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] text-sm font-semibold"
        >
          <span>{dict.cards.openExternal}</span>
          <ChalkExternalIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
        </a>
      )}
    </div>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeLabel={copy.close}
      soundEnabled={soundEnabled}
      maxWidthClass="max-w-2xl"
    >
      {isOpen && (
        <div className="flex flex-col gap-3">
          {mediaKind === 'embed' &&
            (embed ? (
              <>
                <div className="overflow-hidden rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)]">
                  <iframe
                    src={embed.embedUrl}
                    title={title}
                    sandbox={embed.sandbox}
                    allow={embed.allow}
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                    className={`block border-0 ${getEmbedFrameClass(embed.provider, embed.aspectRatio, embed.embedUrl)}`}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--chalk-dust)]">
                  <span>{copy.mediaSandboxNote.replace('{provider}', embed.providerLabel)}</span>
                  {safeOpenUrl && (
                    <a
                      href={safeOpenUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] text-xs font-medium"
                    >
                      <span>{copy.openProvider.replace('{provider}', embed.providerLabel)}</span>
                      <ChalkExternalIcon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                    </a>
                  )}
                </div>
              </>
            ) : (
              renderBlockedState()
            ))}

          {mediaKind === 'image' &&
            (safeImageUrl ? (
              <SafeImage
                src={safeImageUrl}
                fallbackSrc={safeFallbackUrl}
                alt={title}
                loading="eager"
                className="block w-full max-h-[65vh] object-contain rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)]"
              />
            ) : (
              renderBlockedState()
            ))}

          {mediaKind === 'audio' &&
            (safeDirectMediaUrl ? (
              <div className="p-4 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)]">
                <audio controls preload="metadata" src={safeDirectMediaUrl} className="w-full" />
              </div>
            ) : (
              renderBlockedState()
            ))}

          {mediaKind === 'video' &&
            (safeDirectMediaUrl ? (
              <video
                controls
                preload="metadata"
                src={safeDirectMediaUrl}
                className="block w-full max-h-[65vh] rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)]"
              />
            ) : (
              renderBlockedState()
            ))}

          {mediaKind === 'text' &&
            (safeText ? (
              <div className="p-4 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] max-h-[65vh] overflow-y-auto">
                <pre className="m-0 font-sans text-sm leading-relaxed text-[var(--chalk-white)] whitespace-pre-wrap break-words">
                  {safeText}
                </pre>
              </div>
            ) : (
              renderBlockedState()
            ))}
        </div>
      )}
    </ModalShell>
  );
}
