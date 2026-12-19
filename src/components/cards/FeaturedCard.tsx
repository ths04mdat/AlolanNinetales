import { resolveItemThumbnail } from '../../data/resshaCatalog';
import { sanitizeImageUrl } from '../../lib/configValidation';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import { CardFooterMeta, CardTitleContent, ShareDotsButton } from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `featured` display mode inset 16:9 media card:
 * `p-[14px]` padding, `rounded-[20px]` preview, `64px` bottom chin, and 3-dot Share button.
 * Uses custom photo when present, or the assigned/default pastel ToQGer Ressha illustration.
 */
export function FeaturedCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const visual = resolveItemThumbnail(item);
  const rawFirstMedia = item.mediaItems?.[0]?.imageUrl?.trim() || '';
  const firstMedia = rawFirstMedia ? sanitizeImageUrl(rawFirstMedia) ?? '' : '';
  const mediaSrc =
    visual.kind === 'photo'
      ? visual.imageUrl ?? ''
      : firstMedia || (visual.kind === 'ressha' ? visual.imageUrl ?? '' : '');
  const isResshaArtwork = visual.kind === 'ressha' && !firstMedia;

  return (
    <div
      data-display-mode="featured"
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="w-full block cursor-pointer bg-transparent text-center"
        >
          <div className="p-[14px] pb-0">
            <div className="aspect-video w-full rounded-[20px] overflow-hidden border border-[var(--color-border-default)]/70 bg-[#FFF8E2]">
              <SafeImage
                src={mediaSrc}
                fallbackSrc={visual.kind === 'photo' ? item.fallbackThumbnailUrl : undefined}
                alt=""
                fallbackLabel={item.title}
                fallbackIcon={
                  item.icon ? (
                    <PlatformIcon name={item.icon} className="w-10 h-10 opacity-80" />
                  ) : undefined
                }
                className={`w-full h-full ${isResshaArtwork ? 'object-contain p-2' : 'object-cover'}`}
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
