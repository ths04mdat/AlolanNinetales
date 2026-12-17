import { useEffect, useRef, useState } from 'react';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import { buildShareTargets } from '../../lib/contentUtils';
import type { LinkItem, ProfileIdentity } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { QrCodeSvg } from '../common/QrCodeSvg';
import { SafeImage } from '../common/SafeImage';
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  PlatformIcon,
  QrCodeIcon,
  ShareIcon,
} from '../icons/BrandIcons';

export interface ShareModalProps {
  isOpen: boolean;
  mode: 'profile' | 'link';
  profile: ProfileIdentity;
  item?: LinkItem;
  pageUrl: string;
  initialTab?: 'share' | 'qr';
  onClose: () => void;
  onToast: (message: string) => void;
}

function isMobileClient(): boolean {
  if (
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  ) {
    return true;
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  }

  return false;
}

function toAbsoluteShareUrl(safeUrl: string): string {
  const resolved = resolveAssetUrl(safeUrl);
  if (/^[a-z][a-z0-9+.-]*:/i.test(resolved)) {
    return resolved;
  }

  if (typeof window !== 'undefined' && window.location?.href) {
    try {
      return new URL(resolved, window.location.href).href;
    } catch {
      return resolved;
    }
  }

  return resolved;
}

function formatDisplayUrl(rawUrl: string): string {
  return rawUrl.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/\/+$/, '');
}

async function writeToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for non-HTTPS or social in-app WebViews
    }
  }

  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }

  const activeElement =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  try {
    document.body.appendChild(textarea);
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    if (textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
    if (activeElement && activeElement.isConnected) {
      activeElement.focus({ preventScroll: true });
    }
  }
}

/**
 * Interactive Share modal supporting Profile sharing (obsidian-aurora preview card + QR tab)
 * and Per-Link sharing (warm cream preview card + Open link CTA) with desktop Messenger fallback.
 */
export function ShareModal({
  isOpen,
  mode,
  profile,
  item,
  pageUrl,
  initialTab = 'share',
  onClose,
  onToast,
}: ShareModalProps) {
  const [activeTab, setActiveTab] = useState<'share' | 'qr'>(
    mode === 'profile' ? initialTab : 'share',
  );
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(mode === 'profile' ? initialTab : 'share');
    } else {
      setCopied(false);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    }
  }, [isOpen, mode, initialTab]);

  const rawTargetUrl = mode === 'link' ? (item?.url ?? '') : pageUrl;
  const safeTargetUrl = rawTargetUrl.trim() ? sanitizeExternalUrl(rawTargetUrl) : null;
  const shareUrl = safeTargetUrl ? toAbsoluteShareUrl(safeTargetUrl) : '';
  const resolvedOpenHref = safeTargetUrl ? resolveAssetUrl(safeTargetUrl) : null;

  const safePageUrl = pageUrl.trim() ? sanitizeExternalUrl(pageUrl) : null;
  const qrUrl = safePageUrl ? toAbsoluteShareUrl(safePageUrl) : '';

  const shareTitle =
    mode === 'link' && item?.title.trim()
      ? item.title.trim()
      : `${profile.displayName} (@${profile.handle})`;

  const shareTargets = buildShareTargets(shareUrl, shareTitle);

  const handleCopy = async () => {
    if (!shareUrl) {
      onToast('No valid link available to copy');
      return;
    }

    const ok = await writeToClipboard(shareUrl);
    if (!isMountedRef.current) return;

    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopied(false);
        }
      }, 2000);
      onToast('Link copied!');
    } else {
      onToast('Unable to copy link');
    }
  };

  const handleMessenger = async () => {
    if (!shareUrl) return;

    if (isMobileClient()) {
      const deepLink = `fb-messenger://share/?link=${encodeURIComponent(shareUrl)}`;
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        const opened = window.open(deepLink, '_blank', 'noopener,noreferrer');
        if (opened !== null) {
          return;
        }
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: shareTitle, url: shareUrl });
          return;
        } catch (error) {
          const isAbortError =
            typeof error === 'object' &&
            error !== null &&
            (error as { name?: string }).name === 'AbortError';
          if (isAbortError) {
            return;
          }
        }
      }

      const copied = await writeToClipboard(shareUrl);
      if (!isMountedRef.current) return;
      onToast(copied ? 'Link copied — paste in Messenger' : 'Unable to copy link');
      return;
    }

    const copied = await writeToClipboard(shareUrl);
    if (!isMountedRef.current) return;
    onToast(
      copied
        ? 'Link copied — paste in Messenger'
        : 'Unable to copy link — opening Messenger',
    );
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open('https://www.messenger.com/', '_blank', 'noopener,noreferrer');
    }
  };

  const modalTitle = mode === 'link' ? 'Share link' : 'Share profile';
  const linkThumbnail = item?.thumbnailUrl || item?.mediaItems?.[0]?.imageUrl;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      maxWidthClass="max-w-[440px]"
    >
      <div className="p-5 space-y-5">
        {mode === 'profile' && (
          <div
            role="tablist"
            aria-label="Share options"
            className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[rgba(246,229,175,0.38)] border border-[rgba(216,198,152,0.7)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'share'}
              onClick={() => setActiveTab('share')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                activeTab === 'share'
                  ? 'bg-[#FFFDF7] text-[var(--ink-primary)] shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <ShareIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Share</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'qr'}
              onClick={() => setActiveTab('qr')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                activeTab === 'qr'
                  ? 'bg-[#FFFDF7] text-[var(--ink-primary)] shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <QrCodeIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>QR Code</span>
            </button>
          </div>
        )}

        {mode === 'profile' && activeTab === 'qr' ? (
          <div className="rounded-[24px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] p-6 flex flex-col items-center text-center gap-3 shadow-[0_10px_28px_rgba(84,66,36,0.08)]">
            <div className="p-3 rounded-[22px] bg-white border border-[rgba(216,198,152,0.65)] shadow-sm">
              <QrCodeSvg
                value={qrUrl}
                size={200}
                ariaLabel={`QR code for ${profile.displayName}`}
              />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[var(--ink-primary)]">
                {profile.displayName}
              </p>
              <p className="text-[13px] text-[var(--ink-secondary)]">
                @{profile.handle}
              </p>
            </div>
            {qrUrl && (
              <p className="text-[12px] text-[var(--ink-secondary)]/85 break-all max-w-full px-2">
                {formatDisplayUrl(qrUrl)}
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[rgba(246,229,175,0.65)] hover:bg-[rgba(246,229,175,0.9)] border border-[rgba(216,198,152,0.85)] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              {copied ? (
                <CheckIcon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CopyIcon className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied!' : 'Copy link'}</span>
            </button>
          </div>
        ) : (
          <>
            {mode === 'profile' ? (
              <div
                data-share-preview="profile"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 84% 16%, rgba(214, 238, 252, 0.16), transparent 52%), radial-gradient(circle at 14% 86%, rgba(246, 229, 175, 0.18), transparent 52%)',
                }}
                className="relative rounded-[24px] bg-[#25211C] border border-[rgba(246,229,175,0.34)] px-6 py-7 flex flex-col items-center text-center shadow-[0_16px_36px_rgba(33,27,20,0.22)]"
              >
                <div
                  style={{ boxShadow: 'var(--avatar-halo)' }}
                  className="w-20 h-20 rounded-full overflow-hidden shrink-0"
                >
                  <SafeImage
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    fallbackLabel={profile.displayName}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="mt-4 text-[18px] font-semibold text-[#FFFDF4] leading-snug">
                  {profile.displayName}
                </p>
                <p className="mt-1 text-[13px] font-medium text-[#E5D7B3]">
                  @{profile.handle}
                </p>
                {shareUrl && (
                  <p className="mt-2 text-[12px] text-[#D6EEFC]/80 truncate max-w-full">
                    {formatDisplayUrl(shareUrl)}
                  </p>
                )}
              </div>
            ) : (
              <div
                data-share-preview="link"
                className="rounded-[22px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF4] p-4 flex items-center gap-3.5 shadow-[0_6px_18px_rgba(84,66,36,0.06)]"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[rgba(216,198,152,0.65)] shrink-0">
                  <SafeImage
                    src={linkThumbnail}
                    alt={item?.title || 'Shared link'}
                    fallbackLabel={item?.title || 'Link'}
                    fallbackIcon={
                      item?.icon ? (
                        <PlatformIcon name={item.icon} className="w-5 h-5 text-[var(--ink-primary)]" />
                      ) : undefined
                    }
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[var(--ink-primary)] truncate">
                    {item?.title || 'Shared link'}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)] truncate">
                    {safeTargetUrl ? formatDisplayUrl(shareUrl) : 'Link unavailable'}
                  </p>
                </div>
              </div>
            )}

            <div
              aria-label="Share channels"
              className="flex items-start gap-2.5 overflow-x-auto pb-1 pt-0.5"
            >
              {shareTargets.map((target) => {
                if (target.action === 'copy') {
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => void handleCopy()}
                      disabled={!shareUrl}
                      className="flex flex-col items-center gap-1.5 min-w-[64px] shrink-0 group cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[rgba(246,229,175,0.58)] group-hover:bg-[rgba(246,229,175,0.92)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] transition-colors">
                        {copied ? (
                          <CheckIcon className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <CopyIcon className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                        {copied ? 'Copied!' : target.label}
                      </span>
                    </button>
                  );
                }

                if (target.action === 'messenger') {
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => void handleMessenger()}
                      disabled={!shareUrl}
                      className="flex flex-col items-center gap-1.5 min-w-[64px] shrink-0 group cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[#FFFDF7] group-hover:bg-[rgba(214,238,252,0.62)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] transition-colors">
                        <PlatformIcon name="messenger" className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                        {target.label}
                      </span>
                    </button>
                  );
                }

                if (!target.href) {
                  return (
                    <button
                      key={target.id}
                      type="button"
                      disabled
                      className="flex flex-col items-center gap-1.5 min-w-[64px] shrink-0 opacity-45 cursor-not-allowed"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[#FFFDF7] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)]">
                        <PlatformIcon name={target.id} className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                        {target.label}
                      </span>
                    </button>
                  );
                }

                const isEmail = target.id === 'email';
                return (
                  <a
                    key={target.id}
                    href={target.href}
                    target={isEmail ? undefined : '_blank'}
                    rel={isEmail ? undefined : 'noopener noreferrer'}
                    className="flex flex-col items-center gap-1.5 min-w-[64px] shrink-0 group"
                  >
                    <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[#FFFDF7] group-hover:bg-[rgba(214,238,252,0.62)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] transition-colors">
                      <PlatformIcon name={target.id} className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                      {target.label}
                    </span>
                  </a>
                );
              })}
            </div>

            {mode === 'link' && resolvedOpenHref && (
              <a
                href={resolvedOpenHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#211B14] hover:bg-[#342B20] text-[#FFFDF4] text-[14px] font-semibold transition-colors shadow-sm"
              >
                <span>Open link</span>
                <ExternalLinkIcon className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
}
