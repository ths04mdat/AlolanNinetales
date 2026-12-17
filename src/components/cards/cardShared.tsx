import type { ReactNode } from 'react';
import { sanitizeExternalUrl } from '../../lib/configValidation';
import type { LinkItem, MediaItem } from '../../types/config';
import { MoreDotsIcon, PlatformIcon } from '../icons/BrandIcons';

/**
 * Returns a sanitized external/relative sub-URL or `undefined` if missing or unsafe.
 */
export function getSafeSubUrl(url?: string): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  return sanitizeExternalUrl(url) ?? undefined;
}

/**
 * Resolves `item.mediaItems` for multi-media cards, promoting a single `thumbnailUrl`
 * into a one-element list when `mediaItems` is absent or empty.
 */
export function resolveCardMediaItems(item: LinkItem): MediaItem[] {
  if (Array.isArray(item.mediaItems) && item.mediaItems.length > 0) {
    return item.mediaItems;
  }

  if (typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.trim().length > 0) {
    return [
      {
        id: `${item.id}-thumb`,
        imageUrl: item.thumbnailUrl,
        caption: item.subtitle,
        url: item.url,
      },
    ];
  }

  return [];
}

/**
 * Small Buttercream Aurora badge pill rendered beside card titles when `badgeText` is supplied.
 */
export function CardBadgePill({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide bg-[rgba(246,229,175,0.78)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)] shrink-0">
      {text}
    </span>
  );
}

/**
 * Accessible vertical 3-dot Share button isolated from the parent card click handler.
 */
export function ShareDotsButton({
  title,
  onClick,
}: {
  title: string;
  onClick: () => void;
}) {
  const label = `Share ${title.trim() || 'link'}`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.52)] transition-colors cursor-pointer shrink-0"
    >
      <MoreDotsIcon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

/**
 * Reusable centered title + optional badge + optional platform/subtitle block.
 */
export function CardTitleContent({
  title,
  subtitle,
  platformBadge,
  badgeText,
}: {
  title: string;
  subtitle?: string;
  platformBadge?: string;
  badgeText?: string;
}) {
  return (
    <>
      <span className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="text-[14px] sm:text-[16px] font-medium tracking-[-0.2px] leading-[1.35] text-[var(--ink-primary)] break-words">
          {title}
        </span>
        {badgeText && <CardBadgePill text={badgeText} />}
      </span>
      {subtitle && (
        <span className="mt-0.5 inline-flex items-center justify-center gap-1.5 text-[12px] sm:text-[13px] text-[var(--ink-secondary)] leading-[1.35] max-w-full">
          {platformBadge && (
            <PlatformIcon name={platformBadge} className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">{subtitle}</span>
        </span>
      )}
    </>
  );
}

/**
 * Bottom 64px card chin containing the centered title button and sibling 3-dot Share button.
 */
export function CardBottomChin({
  item,
  subtitleOverride,
  badgeText,
  onActivate,
  onShare,
}: {
  item: LinkItem;
  subtitleOverride?: string;
  badgeText?: string;
  onActivate: () => void;
  onShare: () => void;
}) {
  const subtitle = subtitleOverride ?? item.subtitle;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onActivate}
        className="w-full min-h-[64px] px-14 py-3 flex flex-col items-center justify-center text-center cursor-pointer bg-transparent rounded-b-[28px]"
      >
        <CardTitleContent
          title={item.title}
          subtitle={subtitle}
          platformBadge={item.platformBadge}
          badgeText={badgeText}
        />
      </button>
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
        <ShareDotsButton title={item.title} onClick={onShare} />
      </div>
    </div>
  );
}

/**
 * Optional metadata / action footer rendered outside primary card `<button>` elements.
 */
export function CardFooterMeta({ footerMeta }: { footerMeta?: ReactNode }) {
  if (!footerMeta) return null;
  return (
    <div className="px-4 pb-3.5 pt-1.5 border-t border-[rgba(216,198,152,0.42)]">
      {footerMeta}
    </div>
  );
}

/**
 * Graceful Buttercream Aurora decorative panel used when multi-media slots are sparse or empty.
 */
export function ButtercreamAuroraFallback({
  iconName,
  label,
  variant = 'butter',
  className = '',
}: {
  iconName?: string;
  label?: string;
  variant?: 'butter' | 'aurora';
  className?: string;
}) {
  const gradient =
    variant === 'aurora'
      ? 'from-[#E2F1FB] via-[#FFFDF4] to-[#F6E5AF]'
      : 'from-[#F6E5AF] via-[#FFFDF4] to-[#D6EEFC]';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${gradient} text-[#4A6B82] ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 -right-6 w-24 h-24 rounded-full bg-[#FFFDF4]/55 blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -left-6 w-24 h-24 rounded-full bg-[#D6EEFC]/55 blur-xl"
      />
      <PlatformIcon name={iconName || 'crest'} className="relative z-10 w-8 h-8 opacity-75" />
      {label && (
        <span className="relative z-10 mt-1.5 px-3 text-[12px] font-medium text-[var(--ink-secondary)] truncate max-w-full">
          {label}
        </span>
      )}
    </div>
  );
}
