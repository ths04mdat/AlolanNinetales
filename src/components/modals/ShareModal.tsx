import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { LinkedinLogo, WhatsappLogo } from './modalIcons';
import { buildShareTargets, type SharePlatform } from '../../../shared/embedAndShare';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import { useI18n } from '../../lib/i18nContext';
import { playChalkTap } from '../../lib/chalkAudio';
import { copyToClipboard } from '../../lib/clipboard';
import {
  ChalkCheckIcon,
  ChalkCopyIcon,
  ChalkPlatformIcon,
  ChalkQrIcon,
  ChalkShareIcon,
} from '../common/ChalkIcons';
import { ModalShell } from '../common/ModalShell';
import { QrCodeSvg } from '../common/QrCodeSvg';

export interface ShareModalLabels {
  title: string;
  subtitle: string;
  copyUrl: string;
  copiedUrl: string;
  qrLabel: string;
  qrDownloadHint: string;
  shareVia: string;
  shareItemTitle: string;
  shortlinkLabel: string;
  close: string;
  copyFailed: string;
}

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
  subtitle?: string;
  mode: 'profile' | 'link';
  initialTab?: 'share' | 'qr';
  soundEnabled?: boolean;
  onQrOpened?: () => void;
  onCopySuccess?: (url: string) => void;
  labels?: Partial<ShareModalLabels>;
}

function renderShareIcon(id: SharePlatform) {
  if (id === 'whatsapp') {
    return <WhatsappLogo className="w-5 h-5 shrink-0 text-[var(--mc-emerald)]" aria-hidden={true} />;
  }
  if (id === 'linkedin') {
    return <LinkedinLogo className="w-5 h-5 shrink-0 text-[var(--mc-diamond)]" aria-hidden={true} />;
  }
  return <ChalkPlatformIcon name={id} className="w-5 h-5 shrink-0 text-[var(--chalk-white)]" />;
}

function getMessengerTarget(safeUrl: string): { href: string; isMobile: boolean } | null {
  try {
    const parsed = new URL(safeUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
  } catch {
    return null;
  }
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return isMobile
    ? { href: `fb-messenger://share/?link=${encodeURIComponent(safeUrl)}`, isMobile: true }
    : { href: 'https://www.messenger.com/', isMobile: false };
}

/**
 * Profile & per-link share modal with direct copy, lazy-loaded QR tab,
 * and 8 semantic share intent links.
 */
export function ShareModal({
  isOpen,
  onClose,
  url,
  title,
  subtitle,
  mode,
  initialTab = 'share',
  soundEnabled = false,
  onQrOpened,
  onCopySuccess,
  labels,
}: ShareModalProps) {
  const dict = useI18n();
  const copy = useMemo<ShareModalLabels>(
    () => ({
      title: dict.share.title,
      subtitle: dict.share.subtitle,
      copyUrl: dict.share.copyUrl,
      copiedUrl: dict.share.copiedUrl,
      qrLabel: dict.share.qrLabel,
      qrDownloadHint: dict.share.qrDownloadHint,
      shareVia: dict.share.shareVia,
      shareItemTitle: dict.share.shareItemTitle,
      shortlinkLabel: dict.share.shortlinkLabel,
      close: dict.modals.close,
      copyFailed: dict.errors.copyFailed,
      ...labels,
    }),
    [dict, labels],
  );
  const [activeTab, setActiveTab] = useState<'share' | 'qr'>(initialTab);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimerRef = useRef<number | null>(null);
  const qrNotifiedForOpenRef = useRef(false);
  const onQrOpenedRef = useRef(onQrOpened);
  onQrOpenedRef.current = onQrOpened;
  const sharePanelId = useId();
  const qrPanelId = useId();
  const shareTabId = useId();
  const qrTabId = useId();

  const safeUrl = useMemo(() => sanitizeExternalUrl(url), [url]);
  const shareTargets = useMemo(
    () => (safeUrl ? buildShareTargets(safeUrl, title) : []),
    [safeUrl, title],
  );
  const messengerTarget = useMemo(
    () => (safeUrl ? getMessengerTarget(safeUrl) : null),
    [safeUrl],
  );

  const clearCopyTimer = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      clearCopyTimer();
      setCopyState('idle');
      qrNotifiedForOpenRef.current = false;
      return;
    }
    setActiveTab(initialTab);
    setCopyState('idle');
    qrNotifiedForOpenRef.current = false;
  }, [isOpen, initialTab, url]);

  useEffect(() => {
    if (isOpen && activeTab === 'qr' && safeUrl && !qrNotifiedForOpenRef.current) {
      qrNotifiedForOpenRef.current = true;
      onQrOpenedRef.current?.();
    }
  }, [isOpen, activeTab, safeUrl]);

  useEffect(() => () => clearCopyTimer(), []);

  const handleCopy = async () => {
    if (!safeUrl) {
      return;
    }
    clearCopyTimer();
    const ok = await copyToClipboard(safeUrl);
    if (ok) {
      setCopyState('copied');
      onCopySuccess?.(safeUrl);
    } else {
      setCopyState('failed');
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      copyTimerRef.current = null;
    }, 2000);
  };

  const modalTitle =
    mode === 'link'
      ? copy.shareItemTitle.replace('{title}', title)
      : copy.title;
  const description = subtitle ?? (mode === 'profile' ? copy.subtitle : undefined);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      closeLabel={copy.close}
      soundEnabled={soundEnabled}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4">
        {description && (
          <p className="m-0 text-sm text-[var(--chalk-dust)] leading-relaxed">
            {description}
          </p>
        )}

        {!safeUrl ? (
          <div
            role="alert"
            className="p-3 rounded-[var(--radius-voxel)] border border-[var(--mc-redstone)] bg-[var(--chalk-tile)] text-sm text-[var(--chalk-white)]"
          >
            This link cannot be shared safely.
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="mc-mono text-[11px] uppercase tracking-wider text-[var(--chalk-faint)]">
                {copy.shortlinkLabel}
              </span>
              <div className="flex items-stretch gap-2">
                <div className="flex-1 min-w-0 px-3 py-2.5 flex items-center rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)]">
                  <span className="mc-mono text-xs text-[var(--chalk-white)] break-all">
                    {safeUrl}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className={`min-h-11 min-w-11 px-3.5 shrink-0 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer transition-colors ${
                    copyState === 'copied'
                      ? 'bg-[var(--mc-emerald)] text-[var(--chalk-on-accent)] border-[var(--mc-emerald)]'
                      : 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
                  }`}
                >
                  {copyState === 'copied' ? (
                    <>
                      <ChalkCheckIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
                      <span>{copy.copiedUrl}</span>
                    </>
                  ) : (
                    <>
                      <ChalkCopyIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
                      <span>{copy.copyUrl}</span>
                    </>
                  )}
                </button>
              </div>
              {copyState === 'failed' && (
                <p role="status" className="m-0 text-xs text-[var(--mc-redstone)]">
                  {copy.copyFailed}
                </p>
              )}
            </div>

            <div
              role="tablist"
              aria-label={copy.shareVia}
              className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border border-[var(--chalk-line)]"
            >
              <button
                id={shareTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === 'share'}
                aria-controls={sharePanelId}
                onClick={() => { if (activeTab !== 'share') playChalkTap('pageFlip', soundEnabled); setActiveTab('share'); }}
                className={`min-h-11 px-3 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium rounded-[var(--radius-voxel)] border cursor-pointer transition-colors ${
                  activeTab === 'share'
                    ? 'bg-[var(--chalk-tile-active)] border-[var(--mc-torch)] text-[var(--mc-torch)]'
                    : 'bg-transparent border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)]'
                }`}
              >
                <ChalkShareIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>{copy.shareVia}</span>
              </button>

              <button
                id={qrTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === 'qr'}
                aria-controls={qrPanelId}
                onClick={() => { if (activeTab !== 'qr') playChalkTap('pageFlip', soundEnabled); setActiveTab('qr'); }}
                className={`min-h-11 px-3 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium rounded-[var(--radius-voxel)] border cursor-pointer transition-colors ${
                  activeTab === 'qr'
                    ? 'bg-[var(--chalk-tile-active)] border-[var(--mc-torch)] text-[var(--mc-torch)]'
                    : 'bg-transparent border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)]'
                }`}
              >
                <ChalkQrIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>{dict.share.qrTab}</span>
              </button>
            </div>

            {activeTab === 'share' ? (
              <div
                id={sharePanelId}
                role="tabpanel"
                aria-labelledby={shareTabId}
                className="grid grid-cols-2 gap-2"
              >
                {shareTargets.map((target) => (
                  <a
                    key={target.id}
                    href={target.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 min-w-11 px-3 py-2 inline-flex items-center gap-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-sm font-medium text-[var(--chalk-white)] hover:border-[var(--mc-torch)] hover:bg-[var(--chalk-tile-active)] transition-colors"
                  >
                    {renderShareIcon(target.id)}
                    <span className="truncate">{target.label}</span>
                  </a>
                ))}
                {messengerTarget && safeUrl && (
                  <a
                    href={messengerTarget.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (!messengerTarget.isMobile) {
                        void copyToClipboard(safeUrl);
                      }
                    }}
                    aria-label={
                      messengerTarget.isMobile
                        ? 'Messenger'
                        : 'Messenger (copies link for desktop chat)'
                    }
                    className="col-span-2 min-h-11 min-w-11 px-3 py-2 inline-flex items-center justify-center gap-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-sm font-medium text-[var(--chalk-white)] hover:border-[var(--mc-diamond)] hover:bg-[var(--chalk-tile-active)] transition-colors"
                  >
                    <ChalkPlatformIcon
                      name="facebook"
                      className="w-5 h-5 shrink-0 text-[var(--mc-diamond)]"
                    />
                    <span className="truncate">
                      {messengerTarget.isMobile ? dict.share.messenger : dict.share.messengerDesktop}
                    </span>
                  </a>
                )}
              </div>
            ) : (
              <div
                id={qrPanelId}
                role="tabpanel"
                aria-labelledby={qrTabId}
                className="flex flex-col items-center gap-3.5 pt-5 pb-2"
              >
                <div data-qr-frame="item-frame" className="mc-qr-item-frame">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 rounded-[1px] bg-[var(--mc-creaking-pastel)] border border-[var(--mc-wood-ink)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 rounded-[1px] bg-[var(--mc-soul-pastel)] border border-[var(--mc-wood-ink)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-[1px] bg-[var(--mc-soul-pastel)] border border-[var(--mc-wood-ink)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-[1px] bg-[var(--mc-creaking-pastel)] border border-[var(--mc-wood-ink)]"
                  />
                  <span
                    aria-hidden="true"
                    data-size="xs"
                    className="mc-item-frame-mini mc-qr-frame-crest pointer-events-none w-8 h-8"
                  >
                    <img
                      src="/assets/chalk/motifs/compass.webp"
                      alt=""
                      className="w-full h-full object-contain select-none"
                    />
                  </span>
                  <div className="mc-qr-item-frame-mat">
                    <QrCodeSvg
                      value={safeUrl}
                      size={196}
                      ariaLabel={copy.qrLabel.replace('{url}', safeUrl)}
                      className="border-0 shadow-none"
                    />
                  </div>
                </div>
                <p className="m-0 text-xs text-center text-[var(--chalk-dust)]">
                  {copy.qrDownloadHint}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
}
