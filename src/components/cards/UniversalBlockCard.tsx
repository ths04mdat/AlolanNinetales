import { Fragment, useState, type ReactNode } from 'react';
import { Clock, Eye, MapPin } from 'lucide-react';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import { formatCountdown, inspectFileUrl } from '../../lib/contentUtils';
import type { CommerceMeta, LinkItem } from '../../types/config';
import { SafeImage } from '../common/SafeImage';
import {
  CalendarIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileIcon,
  MailIcon,
  PhoneIcon,
  QrCodeIcon,
  ShoppingBagIcon,
  ToqgerCrestIcon,
} from '../icons/BrandIcons';
import { ClassicCard } from './ClassicCard';

export interface ContentFooterHandlers {
  onActivate: (item: LinkItem, subUrl?: string) => void;
  onCopy: (item: LinkItem, value: string, label?: string) => void;
  onDownloadVCard: (item: LinkItem) => void;
  onDownloadIcs: (item: LinkItem) => void;
}

export interface UniversalBlockCardProps extends ContentFooterHandlers {
  item: LinkItem;
  onShare: (item: LinkItem) => void;
}

/**
 * Formats a commerce price with optional currency prefix/suffix without duplicating symbols.
 */
export function formatCommercePrice(meta?: CommerceMeta): string {
  const price = meta?.price?.trim() ?? '';
  if (!price) return '';

  const currency = meta?.currency?.trim() ?? '';
  if (!currency || price.includes(currency)) return price;

  if (['$', '€', '£', '¥', '₩', '₹'].includes(currency)) {
    return `${currency}${price}`;
  }
  if (currency === '₫' || currency === 'đ') {
    return `${price}${currency}`;
  }
  return `${price} ${currency}`;
}

function formatEventDateTime(startIso: string, endIso?: string): string {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) {
    return startIso.trim() || 'Date TBD';
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    const startText = formatter.format(start);

    if (endIso) {
      const end = new Date(endIso);
      if (!Number.isNaN(end.getTime())) {
        const sameDay =
          start.getFullYear() === end.getFullYear() &&
          start.getMonth() === end.getMonth() &&
          start.getDate() === end.getDate();
        const endText = sameDay
          ? new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(end)
          : formatter.format(end);
        return `${startText} – ${endText}`;
      }
    }

    return startText;
  } catch {
    return start.toISOString();
  }
}

/**
 * Computes the optional pill badge label displayed alongside the title across all 7 card modes.
 */
export function getContentBadgeText(item: LinkItem): string | undefined {
  if (item.contentType === 'file') {
    return inspectFileUrl(item.url || '', item.fileMeta).badge;
  }

  if (item.contentType === 'commerce') {
    const tag = item.commerceMeta?.tag?.trim();
    return tag || undefined;
  }

  if (item.contentType === 'event' && item.eventMeta?.startIso) {
    const countdown = formatCountdown(item.eventMeta.startIso);
    return countdown.label !== 'Invalid date' ? countdown.label : undefined;
  }

  return undefined;
}

function CommerceFooterMeta({
  item,
  onActivate,
}: {
  item: LinkItem;
  onActivate: (item: LinkItem, subUrl?: string) => void;
}) {
  const [showQr, setShowQr] = useState(false);
  const meta = item.commerceMeta;
  const formattedPrice = formatCommercePrice(meta);
  const originalPrice = meta?.originalPrice?.trim() || '';
  const description = meta?.description?.trim() || '';
  const hasSafeUrl = Boolean(item.url && sanitizeExternalUrl(item.url));
  const safeQrUrl = meta?.qrImageUrl ? sanitizeExternalUrl(meta.qrImageUrl) : null;
  const ctaLabel = meta?.ctaLabel?.trim() || 'View item';

  if (!formattedPrice && !originalPrice && !description && !hasSafeUrl && !safeQrUrl) {
    return null;
  }

  return (
    <div data-content-meta="commerce" className="space-y-2 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          {formattedPrice && (
            <span className="text-[15px] font-semibold text-[var(--ink-primary)]">
              {formattedPrice}
            </span>
          )}
          {originalPrice && (
            <span className="text-[12px] line-through text-[var(--ink-secondary)]">
              {originalPrice}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {safeQrUrl && (
            <button
              type="button"
              onClick={() => setShowQr((prev) => !prev)}
              aria-expanded={showQr}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium border border-[var(--item-border)] bg-[#FFFDF4] text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.45)] transition-colors cursor-pointer"
            >
              <QrCodeIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showQr ? 'Hide QR' : 'Payment QR'}</span>
            </button>
          )}
          {hasSafeUrl && (
            <button
              type="button"
              onClick={() => onActivate(item)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
            >
              <ShoppingBagIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{ctaLabel}</span>
            </button>
          )}
        </div>
      </div>

      {description && (
        <p className="text-[12px] leading-[1.45] text-[var(--ink-secondary)]">{description}</p>
      )}

      {showQr && safeQrUrl && (
        <div className="pt-1 flex justify-center">
          <div className="w-40 h-40 rounded-[16px] overflow-hidden border border-[var(--item-border)] bg-[#FFFDF4] p-1.5">
            <SafeImage
              src={safeQrUrl}
              alt={`${item.title} payment QR`}
              fallbackLabel="QR"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function FileFooterMeta({
  item,
  onActivate,
}: {
  item: LinkItem;
  onActivate: (item: LinkItem, subUrl?: string) => void;
}) {
  const fileInfo = inspectFileUrl(item.url || '', item.fileMeta);
  const sizeLabel = item.fileMeta?.sizeLabel?.trim() || '';
  const isPreviewable = fileInfo.previewKind !== 'download';
  const hasSafeUrl = Boolean(item.url && sanitizeExternalUrl(item.url));

  return (
    <div
      data-content-meta="file"
      className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-secondary)]"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <FileIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{fileInfo.fileName}</span>
        {sizeLabel && <span className="shrink-0">· {sizeLabel}</span>}
      </div>

      {hasSafeUrl && (
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium border border-[var(--item-border)] bg-[#FFFDF6] text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/60 transition-colors cursor-pointer shrink-0"
        >
          {isPreviewable ? (
            <>
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview file</span>
            </>
          ) : (
            <>
              <DownloadIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download file</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

function ContactFooterMeta({
  item,
  onCopy,
  onDownloadVCard,
}: {
  item: LinkItem;
  onCopy: (item: LinkItem, value: string, label?: string) => void;
  onDownloadVCard: (item: LinkItem) => void;
}) {
  const meta = item.contactMeta;
  const copyValue =
    meta?.copyValue?.trim() ||
    meta?.email?.trim() ||
    meta?.phone?.trim() ||
    (item.actionType === 'copy' ? item.url?.trim() || item.subtitle?.trim() : '') ||
    '';
  const copyLabel =
    meta?.copyLabel?.trim() ||
    (meta?.email ? 'Copy email' : meta?.phone ? 'Copy phone' : 'Copy contact');
  const hasVCard = Boolean(meta) || item.actionType === 'vcard';

  const roleOrg = [meta?.role?.trim(), meta?.org?.trim()].filter(Boolean).join(' · ');
  const email = meta?.email?.trim() || '';
  const phone = meta?.phone?.trim() || '';
  const note = meta?.note?.trim() || '';

  return (
    <div data-content-meta="contact" className="space-y-2 text-left">
      {(roleOrg || email || phone || note) && (
        <div className="space-y-1 text-[12px] text-[var(--ink-secondary)]">
          {roleOrg && <p className="font-medium text-[var(--ink-primary)]">{roleOrg}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {email && (
              <span className="inline-flex items-center gap-1">
                <MailIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{email}</span>
              </span>
            )}
            {phone && (
              <span className="inline-flex items-center gap-1">
                <PhoneIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{phone}</span>
              </span>
            )}
          </div>
          {note && <p>{note}</p>}
        </div>
      )}

      {(copyValue || hasVCard) && (
        <div className="flex flex-wrap items-center gap-2">
          {copyValue && (
            <button
              type="button"
              onClick={() => onCopy(item, copyValue, copyLabel)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium border border-[var(--item-border)] bg-[#FFFDF4] text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.48)] transition-colors cursor-pointer"
            >
              <CopyIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copyLabel}</span>
            </button>
          )}
          {hasVCard && (
            <button
              type="button"
              onClick={() => onDownloadVCard(item)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
            >
              <DownloadIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Contact (.vcf)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function EventFooterMeta({
  item,
  onActivate,
  onDownloadIcs,
}: {
  item: LinkItem;
  onActivate: (item: LinkItem, subUrl?: string) => void;
  onDownloadIcs: (item: LinkItem) => void;
}) {
  const meta = item.eventMeta;
  const formattedDate = meta?.startIso ? formatEventDateTime(meta.startIso, meta.endIso) : '';
  const location = meta?.location?.trim() || '';
  const description = meta?.description?.trim() || '';
  const hasRsvpUrl = Boolean(item.url && sanitizeExternalUrl(item.url));
  const rsvpLabel = meta?.ctaLabel?.trim() || 'RSVP';

  return (
    <div data-content-meta="event" className="space-y-2 text-left">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--ink-secondary)]">
        {formattedDate && (
          <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-primary)]">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{formattedDate}</span>
          </span>
        )}
        {location && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)]/75 border border-[var(--primitive-color-ressha-blue-mid)]/70 text-[var(--ink-primary)]">
            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{location}</span>
          </span>
        )}
      </div>

      {description && (
        <p className="text-[12px] leading-[1.45] text-[var(--ink-secondary)]">{description}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {hasRsvpUrl && (
          <button
            type="button"
            onClick={() => onActivate(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
          >
            <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{rsvpLabel}</span>
          </button>
        )}
        {meta && (
          <button
            type="button"
            onClick={() => onDownloadIcs(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium border border-[var(--item-border)] bg-[#FFFDF6] text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/60 transition-colors cursor-pointer"
          >
            <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add to Calendar (.ics)</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Builds the structured metadata/action footer for `commerce`, `file`, `contact`, and `event` blocks.
 */
export function renderContentFooterMeta(
  item: LinkItem,
  handlers: ContentFooterHandlers,
): ReactNode {
  switch (item.contentType) {
    case 'commerce':
      return <CommerceFooterMeta item={item} onActivate={handlers.onActivate} />;
    case 'file':
      return <FileFooterMeta item={item} onActivate={handlers.onActivate} />;
    case 'contact':
      return (
        <ContactFooterMeta
          item={item}
          onCopy={handlers.onCopy}
          onDownloadVCard={handlers.onDownloadVCard}
        />
      );
    case 'event':
      return (
        <EventFooterMeta
          item={item}
          onActivate={handlers.onActivate}
          onDownloadIcs={handlers.onDownloadIcs}
        />
      );
    default:
      return undefined;
  }
}

const INLINE_TOKEN_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g;

function renderSafeInlineText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(text.slice(lastIndex, matchIndex));
    }

    const mdLabel = match[1];
    const mdUrl = match[2];
    const bareUrl = match[3];
    const rawUrl = mdUrl || bareUrl || '';
    const safeUrl = sanitizeExternalUrl(rawUrl);

    if (safeUrl) {
      nodes.push(
        <a
          key={`${matchIndex}-${safeUrl}`}
          href={resolveAssetUrl(safeUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[rgba(102,91,76,0.5)] underline-offset-2 text-[var(--ink-primary)] hover:text-[#3A5A70]"
        >
          {mdLabel || rawUrl}
        </a>,
      );
    } else {
      nodes.push(match[0]);
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function DividerBlockCard({ item }: { item: LinkItem }) {
  const rawTitle = item.title?.trim() ?? '';
  const showLabel =
    rawTitle.length > 0 &&
    rawTitle.toLowerCase() !== 'divider' &&
    !/^[-_*•·]+$/.test(rawTitle);

  return (
    <div
      role="separator"
      aria-label={showLabel ? rawTitle : 'Section divider'}
      data-content-type="divider"
      className="py-2 px-2 flex items-center gap-3 select-none"
    >
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--color-border-default)] to-[var(--primitive-color-ressha-gold-mid)]/85"
      />
      {showLabel ? (
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
          {rawTitle}
        </span>
      ) : (
        <ToqgerCrestIcon className="w-5 h-5 opacity-90 shrink-0" />
      )}
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-r from-[var(--primitive-color-ressha-gold-mid)]/85 via-[var(--color-border-default)] to-transparent"
      />
    </div>
  );
}

function TextBlockCard({ item }: { item: LinkItem }) {
  const tint = item.textTint ?? 'none';
  const align = item.textAlign === 'center' ? 'center' : 'left';
  const title = item.title?.trim() || '';
  const subtitle = item.subtitle?.trim() || '';
  const body = item.textBody ?? '';
  const safeOptionalUrl = item.url ? sanitizeExternalUrl(item.url) : null;

  const tintClass =
    tint === 'butter'
      ? 'bg-[var(--color-accent-butter)]/42 border-[var(--color-border-default)]'
      : tint === 'aurora'
        ? 'bg-[var(--color-accent-sky)]/50 border-[var(--primitive-color-ressha-blue-mid)]/75'
        : 'bg-[var(--item-bg)] border-[var(--item-border)]';

  const alignClass = align === 'center' ? 'text-center items-center' : 'text-left items-start';
  const lines = body.split(/\r?\n/);

  return (
    <div
      data-content-type="text"
      data-text-tint={tint}
      data-text-align={align}
      className={`rounded-[28px] border px-5 py-4 flex flex-col gap-1.5 ${tintClass} ${alignClass}`}
    >
      {title && (
        <h4 className="text-[15px] sm:text-[16px] font-semibold tracking-[-0.2px] text-[var(--ink-primary)] leading-[1.35]">
          {title}
        </h4>
      )}
      {subtitle && (
        <p className="text-[12px] font-medium text-[var(--ink-secondary)]">{subtitle}</p>
      )}
      {body && (
        <p className="text-[14px] leading-[1.55] text-[var(--ink-primary)] whitespace-pre-line break-words">
          {lines.map((line, idx) => (
            <Fragment key={idx}>
              {renderSafeInlineText(line)}
              {idx < lines.length - 1 ? '\n' : null}
            </Fragment>
          ))}
        </p>
      )}
      {safeOptionalUrl && (
        <a
          href={resolveAssetUrl(safeOptionalUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ink-primary)] underline underline-offset-2"
        >
          <span>Learn more</span>
          <ExternalLinkIcon className="w-3 h-3" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

/**
 * Universal content block component handling `divider`, `text`, `event`, `contact`,
 * `commerce`, and `file` items cleanly within the Buttercream Aurora design system.
 */
export function UniversalBlockCard({
  item,
  onActivate,
  onShare,
  onCopy,
  onDownloadVCard,
  onDownloadIcs,
}: UniversalBlockCardProps) {
  if (item.contentType === 'divider') {
    return <DividerBlockCard item={item} />;
  }

  if (item.contentType === 'text') {
    return <TextBlockCard item={item} />;
  }

  return (
    <ClassicCard
      item={item}
      onActivate={onActivate}
      onShare={onShare}
      badgeText={getContentBadgeText(item)}
      footerMeta={renderContentFooterMeta(item, {
        onActivate,
        onCopy,
        onDownloadVCard,
        onDownloadIcs,
      })}
    />
  );
}
