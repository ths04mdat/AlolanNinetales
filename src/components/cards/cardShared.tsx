import type { ReactNode } from 'react';
import { getResshaById, resolveItemThumbnail } from '../../data/resshaCatalog';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import type { LinkItem, MediaItem, ResshaId } from '../../types/config';
import { MoreDotsIcon, PlatformIcon } from '../icons/BrandIcons';

/**
 * Returns a sanitized external/relative sub-URL or `undefined` if missing or unsafe.
 */
export function getSafeSubUrl(url?: string): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  return sanitizeExternalUrl(url) ?? undefined;
}

/**
 * Detects whether a media URL points to a square pastel ToQGer Ressha badge illustration
 * so wide/tall media frames use `object-contain` padding instead of cropping the train.
 */
export function isResshaAssetUrl(url?: string): boolean {
  return typeof url === 'string' && url.includes('assets/toqger/ressha/');
}

/**
 * Resolves `item.mediaItems` for multi-media cards, delegating to `resolveItemThumbnail`
 * when `mediaItems` is absent so valid photos, explicit Ressha selections, deterministic
 * default Ressha trains, and `'none'` / unsafe-URL icon fallbacks stay consistent across
 * every display mode.
 */
export function resolveCardMediaItems(item: LinkItem): MediaItem[] {
  if (Array.isArray(item.mediaItems) && item.mediaItems.length > 0) {
    return item.mediaItems;
  }

  const visual = resolveItemThumbnail(item);
  if ((visual.kind === 'photo' || visual.kind === 'ressha') && visual.imageUrl) {
    return [
      {
        id: `${item.id}-${visual.kind}`,
        imageUrl: visual.imageUrl,
        caption: item.subtitle,
        url: item.url,
      },
    ];
  }

  return [];
}

/**
 * Small Buttercream Rainbow Line badge pill rendered beside card titles when `badgeText` is supplied.
 */
export function CardBadgePill({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide bg-[var(--color-accent-butter)]/85 border border-[var(--color-border-default)] text-[var(--ink-primary)] shrink-0">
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
      className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/60 transition-colors cursor-pointer shrink-0"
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
    <div className="px-4 pb-3.5 pt-1.5 border-t border-[var(--color-border-default)]/55">
      {footerMeta}
    </div>
  );
}

/**
 * Graceful Buttercream Rainbow Line decorative panel used when multi-media slots are sparse or empty.
 */
export function RainbowLineFallback({
  resshaId,
  iconName,
  label,
  variant = 'butter',
  className = '',
}: {
  resshaId?: ResshaId;
  iconName?: string;
  label?: string;
  variant?: 'butter' | 'rainbow' | 'peach';
  className?: string;
}) {
  const ressha = resshaId ? getResshaById(resshaId) : undefined;
  const gradient =
    variant === 'rainbow'
      ? 'from-[#FCECB9] via-[#FFFDF6] to-[#FADCE7]'
      : variant === 'peach'
        ? 'from-[#FDE0C8] via-[#FFFDF6] to-[#D6EFE0]'
        : 'from-[#FAEDC8] via-[#FFFDF6] to-[#F9D6D0]/70';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${gradient} text-[#6B5D4D] ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 -right-6 w-24 h-24 rounded-full bg-[#FFFDF6]/65 blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -left-6 w-24 h-24 rounded-full bg-[#FCECB9]/65 blur-xl"
      />
      {ressha ? (
        <img
          src={resolveAssetUrl(ressha.thumbnailUrl)}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="relative z-10 w-16 h-16 rounded-2xl object-cover shadow-xs"
        />
      ) : (
        <PlatformIcon name={iconName || 'crest'} className="relative z-10 w-8 h-8 opacity-85" />
      )}
      {label && (
        <span className="relative z-10 mt-1.5 px-3 text-[12px] font-medium text-[var(--ink-secondary)] truncate max-w-full">
          {label}
        </span>
      )}
    </div>
  );
}
