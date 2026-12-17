import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import { CardFooterMeta, CardTitleContent, ShareDotsButton } from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `featured` display mode card matching Linktree's inset 16:9 media card:
 * `p-[14px]` padding, `rounded-[20px]` preview, `64px` bottom chin, and 3-dot Share button.
 */
export function FeaturedCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const mediaSrc = item.thumbnailUrl?.trim() || item.mediaItems?.[0]?.imageUrl || '';

  return (
    <div
      data-display-mode="featured"
      className="an-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="w-full block cursor-pointer bg-transparent text-center"
        >
          <div className="p-[14px] pb-0">
            <div className="aspect-video w-full rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.55)] bg-[#FFFDF4]">
              <SafeImage
                src={mediaSrc}
                fallbackSrc={item.fallbackThumbnailUrl}
                alt=""
                fallbackLabel={item.title}
                fallbackIcon={
                  item.icon ? (
                    <PlatformIcon name={item.icon} className="w-10 h-10 opacity-80" />
                  ) : undefined
                }
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="min-h-[64px] px-14 py-3 flex flex-col items-center justify-center text-center">
            <CardTitleContent
              title={item.title}
              subtitle={item.subtitle}
              platformBadge={item.platformBadge}
              badgeText={badgeText}
            />
          </div>
        </button>

        <div className="absolute right-3 bottom-3.5 z-10">
          <ShareDotsButton title={item.title} onClick={() => onShare(item)} />
        </div>
      </div>

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
