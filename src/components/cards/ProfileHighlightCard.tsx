import { resolveItemThumbnail } from '../../data/resshaCatalog';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import {
  CardBadgePill,
  CardFooterMeta,
  RainbowLineFallback,
  ShareDotsButton,
} from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `profile` display mode:
 * 3-tile banner strip (or Rainbow Line pastel fallback when fewer than 3 images),
 * overlapping circular avatar, handle/bio/stats, Follow/Visit CTA pill, and 3-dot Share button.
 */
export function ProfileHighlightCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const bannerImages = Array.isArray(item.mediaItems) ? item.mediaItems : [];
  const hasFullBanner = bannerImages.length >= 3;
  const visual = resolveItemThumbnail(item);
  const avatarSrc =
    item.profileMeta?.avatarUrl?.trim() ||
    (visual.kind === 'photo' ? visual.imageUrl ?? '' : '') ||
    bannerImages[0]?.imageUrl ||
    (visual.kind === 'ressha' ? visual.imageUrl ?? '' : '');

  const rawHandle = item.profileMeta?.handle?.trim() ?? '';
  const formattedHandle = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle
      : `@${rawHandle}`
    : '';
  const bioText = item.profileMeta?.bio?.trim() || item.subtitle?.trim() || '';
  const statsText = item.profileMeta?.stats?.trim() || '';
  const ctaLabel =
    item.profileMeta?.ctaLabel?.trim() ||
    (item.contentType === 'social' || item.platformBadge ? 'Follow' : 'Visit');

  return (
    <div
      data-display-mode="profile"
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="p-[14px] pb-0">
        {hasFullBanner ? (
          <div
            data-profile-banner="tiles"
            className="grid grid-cols-3 gap-1 h-24 sm:h-28 rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.55)] bg-[#FFFDF4]"
          >
            {bannerImages.slice(0, 3).map((tile, idx) => (
              <div key={tile.id ?? `${item.id}-banner-${idx}`} className="w-full h-full overflow-hidden">
                <SafeImage
                  src={tile.imageUrl}
                  alt=""
                  fallbackLabel={item.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        ) : bannerImages.length > 0 ? (
          <div
            data-profile-banner="fallback"
            className="grid grid-cols-3 gap-1 h-24 sm:h-28 rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.55)] bg-[#FFFDF4]"
          >
            {[0, 1, 2].map((slotIdx) => {
              const tile = bannerImages[slotIdx];
              if (tile) {
                return (
                  <div key={tile.id ?? `${item.id}-banner-${slotIdx}`} className="w-full h-full overflow-hidden">
                    <SafeImage
                      src={tile.imageUrl}
                      alt=""
                      fallbackLabel={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              }
              return (
                <RainbowLineFallback
                  key={`${item.id}-fallback-slot-${slotIdx}`}
                  iconName={item.platformBadge || item.icon || 'crest'}
                  variant={slotIdx % 2 === 0 ? 'butter' : 'rainbow'}
                  className="w-full h-full"
                />
              );
            })}
          </div>
        ) : (
          <div
            data-profile-banner="fallback"
            className="h-24 sm:h-28 rounded-[20px] overflow-hidden border border-[var(--color-border-default)]/70"
          >
            <RainbowLineFallback
              iconName={item.platformBadge || item.icon || 'crest'}
              variant="rainbow"
              className="w-full h-full"
            />
          </div>
        )}
      </div>

      <div className="px-5 flex flex-col items-center text-center">
        <div
          className="relative z-10 -mt-9 w-[72px] h-[72px] rounded-full overflow-hidden ring-4 ring-[#FFFDF4] bg-[#FFFDF4]"
          style={{ boxShadow: 'var(--avatar-halo)' }}
        >
          <SafeImage
            src={avatarSrc}
            fallbackSrc={!item.profileMeta?.avatarUrl?.trim() ? item.fallbackThumbnailUrl : undefined}
            alt={item.title}
            fallbackLabel={item.title}
            fallbackIcon={
              item.icon ? <PlatformIcon name={item.icon} className="w-7 h-7" /> : undefined
            }
            className="w-full h-full object-cover"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onActivate(item)}
            className="text-[16px] font-semibold tracking-[-0.2px] text-[var(--ink-primary)] hover:underline cursor-pointer bg-transparent"
          >
            {item.title}
          </button>
          {badgeText && <CardBadgePill text={badgeText} />}
        </div>

        {formattedHandle && (
          <p className="mt-0.5 text-[13px] font-medium text-[var(--ink-secondary)]">
            {formattedHandle}
          </p>
        )}

        {bioText && (
          <p className="mt-1 text-[13px] leading-[1.45] text-[var(--ink-secondary)] max-w-[36ch]">
            {bioText}
          </p>
        )}

        {statsText && (
          <p className="mt-1.5 inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium text-[var(--ink-secondary)] bg-[rgba(255,253,247,0.85)] border border-[rgba(216,198,152,0.65)]">
            {statsText}
          </p>
        )}
      </div>

      <div className="relative px-4 pt-3 pb-4 flex items-center justify-center">
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="inline-flex items-center justify-center gap-2 px-6 py-2 rounded-full text-[14px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer shadow-sm"
        >
          {item.platformBadge && (
            <PlatformIcon name={item.platformBadge} className="w-4 h-4" />
          )}
          <span>{ctaLabel}</span>
        </button>

        <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
          <ShareDotsButton title={item.title} onClick={() => onShare(item)} />
        </div>
      </div>

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
