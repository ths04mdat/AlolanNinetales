import { copyTextToClipboard } from '../../lib/clipboard';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import {
  detectSmartEmbed,
  generateIcsCalendar,
  generateVCard,
  inspectFileUrl,
} from '../../lib/contentUtils';
import type { LinkActionType, LinkItem } from '../../types/config';
import { CardsFanCard } from './CardsFanCard';
import { CarouselCard } from './CarouselCard';
import { ClassicCard } from './ClassicCard';
import { FeaturedCard } from './FeaturedCard';
import { GridBentoCard } from './GridBentoCard';
import { ProfileHighlightCard } from './ProfileHighlightCard';
import { SingleSpotlightCard } from './SingleSpotlightCard';
import {
  getContentBadgeText,
  renderContentFooterMeta,
  UniversalBlockCard,
} from './UniversalBlockCard';
import type { DisplayCardProps } from './types';

export interface ContentItemRendererProps {
  item: LinkItem;
  fallbackOwnerName?: string;
  onOpenEmbed: (item: LinkItem) => void;
  onOpenFilePreview: (item: LinkItem) => void;
  onShare: (item: LinkItem) => void;
  onCopyToast: (message: string) => void;
}

/**
 * Triggers a client-side Blob download for generated `.vcf` and `.ics` payloads.
 */
export function triggerFileDownload(
  filename: string,
  mimeType: string,
  content: string,
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  if (typeof URL.createObjectURL !== 'function') return;

  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (typeof URL.revokeObjectURL === 'function') {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

function triggerExternalDownload(url: string, fileName: string): void {
  if (typeof document === 'undefined') return;
  const safe = sanitizeExternalUrl(url);
  if (!safe) return;

  const resolved = resolveAssetUrl(safe);
  const link = document.createElement('a');
  link.href = resolved;
  link.download = fileName || 'download';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function openSafeExternalUrl(rawUrl: string): void {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe || typeof window === 'undefined') return;
  const resolved = resolveAssetUrl(safe);
  window.open(resolved, '_blank', 'noopener,noreferrer');
}

function buildSlug(title: string, fallback: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || fallback
  );
}

function inferActionType(item: LinkItem): LinkActionType {
  if (item.contentType === 'file') return 'file';
  if (item.contentType === 'text' || item.contentType === 'divider') return 'none';
  if (item.embedUrl && sanitizeExternalUrl(item.embedUrl)) return 'embed';

  if (item.contentType === 'contact') {
    if (item.url && sanitizeExternalUrl(item.url)) return 'link';
    if (item.contactMeta?.copyValue?.trim()) return 'copy';
    if (item.contactMeta) return 'vcard';
  }

  if (item.contentType === 'event') {
    if (item.url && sanitizeExternalUrl(item.url)) return 'link';
    if (item.eventMeta) return 'ics';
  }

  return 'link';
}

export interface ContentItemActionCallbacks {
  fallbackOwnerName?: string;
  onOpenEmbed: (item: LinkItem) => void;
  onOpenFilePreview: (item: LinkItem) => void;
  onCopyToast: (message: string) => void;
}

export interface ContentItemHandlers {
  handleActivate: (activatedItem: LinkItem, subUrl?: string) => void;
  handleCopy: (targetItem: LinkItem, value: string, label?: string) => Promise<void>;
  handleDownloadVCard: (targetItem: LinkItem) => void;
  handleDownloadIcs: (targetItem: LinkItem) => void;
}

/**
 * Builds shared click, copy, embed, file-preview, vCard, and `.ics` handlers
 * used across both `ContentItemRenderer` and `CollectionSection` layouts.
 */
export function createContentItemHandlers({
  fallbackOwnerName = '',
  onOpenEmbed,
  onOpenFilePreview,
  onCopyToast,
}: ContentItemActionCallbacks): ContentItemHandlers {
  const handleCopy = async (_targetItem: LinkItem, value: string, label?: string) => {
    const cleanValue = value.trim();
    if (!cleanValue) return;

    const ok = await copyTextToClipboard(cleanValue);
    if (ok) {
      onCopyToast(label ? `Copied · ${label}` : 'Copied to clipboard!');
    } else {
      onCopyToast('Unable to copy to clipboard');
    }
  };

  const handleDownloadVCard = (targetItem: LinkItem) => {
    const meta = targetItem.contactMeta ?? { name: targetItem.title };
    const vcard = generateVCard(meta, fallbackOwnerName || targetItem.title);
    const slug = buildSlug(meta.name || targetItem.title, 'contact');
    triggerFileDownload(`${slug}.vcf`, 'text/vcard;charset=utf-8', vcard);
  };

  const handleDownloadIcs = (targetItem: LinkItem) => {
    if (!targetItem.eventMeta) return;

    try {
      const ics = generateIcsCalendar(targetItem.eventMeta, targetItem.title);
      const slug = buildSlug(targetItem.title, 'event');
      triggerFileDownload(`${slug}.ics`, 'text/calendar;charset=utf-8', ics);
    } catch {
      onCopyToast('Unable to export calendar: invalid event date');
    }
  };

  const handleActivate = (activatedItem: LinkItem, subUrl?: string) => {
    const sanitizedItemUrl = activatedItem.url ? sanitizeExternalUrl(activatedItem.url) : null;
    const sanitizedSubUrl = subUrl ? sanitizeExternalUrl(subUrl) : null;
    const isDistinctSubUrl = Boolean(sanitizedSubUrl) && sanitizedSubUrl !== sanitizedItemUrl;

    if (isDistinctSubUrl && sanitizedSubUrl) {
      openSafeExternalUrl(sanitizedSubUrl);
      return;
    }

    const effectiveAction = activatedItem.actionType ?? inferActionType(activatedItem);

    switch (effectiveAction) {
      case 'embed': {
        const safeExplicitEmbed = activatedItem.embedUrl
          ? sanitizeExternalUrl(activatedItem.embedUrl)
          : null;
        if (safeExplicitEmbed) {
          onOpenEmbed(activatedItem);
          return;
        }
        const detected = activatedItem.url ? detectSmartEmbed(activatedItem.url) : null;
        if (detected) {
          onOpenEmbed({
            ...activatedItem,
            embedUrl: detected.embedUrl,
            embedProvider: activatedItem.embedProvider || detected.providerLabel,
          });
          return;
        }
        if (sanitizedItemUrl) {
          openSafeExternalUrl(sanitizedItemUrl);
        }
        return;
      }

      case 'file': {
        if (!sanitizedItemUrl) return;
        const fileInfo = inspectFileUrl(activatedItem.url || '', activatedItem.fileMeta);
        if (fileInfo.previewKind !== 'download') {
          onOpenFilePreview(activatedItem);
          return;
        }
        triggerExternalDownload(sanitizedItemUrl, fileInfo.fileName);
        return;
      }

      case 'vcard':
        handleDownloadVCard(activatedItem);
        return;

      case 'ics':
        handleDownloadIcs(activatedItem);
        return;

      case 'copy': {
        const val =
          activatedItem.contactMeta?.copyValue?.trim() ||
          activatedItem.contactMeta?.email?.trim() ||
          activatedItem.contactMeta?.phone?.trim() ||
          activatedItem.url?.trim() ||
          activatedItem.subtitle?.trim() ||
          activatedItem.title;
        void handleCopy(activatedItem, val, activatedItem.contactMeta?.copyLabel);
        return;
      }

      case 'link': {
        const target = sanitizedSubUrl ?? sanitizedItemUrl;
        if (target) {
          openSafeExternalUrl(target);
        }
        return;
      }

      case 'none':
      default:
        return;
    }
  };

  return {
    handleActivate,
    handleCopy,
    handleDownloadVCard,
    handleDownloadIcs,
  };
}

/**
 * Unified feed item renderer supporting all 7 unlocked display modes and all unrestricted
 * content block types (`social`, `link`, `media`, `file`, `commerce`, `contact`, `event`, `text`, `divider`).
 */
export function ContentItemRenderer({
  item,
  fallbackOwnerName = '',
  onOpenEmbed,
  onOpenFilePreview,
  onShare,
  onCopyToast,
}: ContentItemRendererProps) {
  if (item.enabled === false) {
    return null;
  }

  const { handleActivate, handleCopy, handleDownloadVCard, handleDownloadIcs } =
    createContentItemHandlers({
      fallbackOwnerName,
      onOpenEmbed,
      onOpenFilePreview,
      onCopyToast,
    });

  if (item.contentType === 'divider' || item.contentType === 'text') {
    return (
      <UniversalBlockCard
        item={item}
        onActivate={handleActivate}
        onShare={onShare}
        onCopy={handleCopy}
        onDownloadVCard={handleDownloadVCard}
        onDownloadIcs={handleDownloadIcs}
      />
    );
  }

  const cardProps: DisplayCardProps = {
    item,
    onActivate: handleActivate,
    onShare,
    badgeText: getContentBadgeText(item),
    footerMeta: renderContentFooterMeta(item, {
      onActivate: handleActivate,
      onCopy: handleCopy,
      onDownloadVCard: handleDownloadVCard,
      onDownloadIcs: handleDownloadIcs,
    }),
  };

  switch (item.displayMode) {
    case 'featured':
      return <FeaturedCard {...cardProps} />;
    case 'cards':
      return <CardsFanCard {...cardProps} />;
    case 'grid':
      return <GridBentoCard {...cardProps} />;
    case 'carousel':
      return <CarouselCard {...cardProps} />;
    case 'profile':
      return <ProfileHighlightCard {...cardProps} />;
    case 'single':
      return <SingleSpotlightCard {...cardProps} />;
    case 'classic':
    default:
      return <ClassicCard {...cardProps} />;
  }
}
