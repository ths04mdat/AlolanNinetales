import { SafeImage } from '../common/SafeImage';
import {
  CardBottomChin,
  CardFooterMeta,
  getSafeSubUrl,
  isResshaAssetUrl,
  RainbowLineFallback,
  resolveCardMediaItems,
} from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `grid` display mode bento/collage showcase:
 * renders the iconic 1-large-left + 2-stacked-right layout for 3 items,
 * scales cleanly to any unlimited count (`N` items) in a 2-column grid with zero truncation,
 * and falls back gracefully on sparse or empty media.
 */
export function GridBentoCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const tiles = resolveCardMediaItems(item);
  const count = tiles.length;

  const gridLayoutAttr =
    count === 3
      ? 'bento-3'
      : count === 2
        ? 'grid-2'
        : count === 1
          ? 'grid-1'
          : count >= 4
            ? 'grid-many'
            : 'fallback';

  const gridContainerClass =
    count === 3
      ? 'grid grid-cols-2 grid-rows-2 gap-2 h-[224px] sm:h-[264px]'
      : count === 2
        ? 'grid grid-cols-2 gap-2'
        : count === 1
          ? 'grid grid-cols-1 gap-2'
          : 'grid grid-cols-2 gap-2';

  return (
    <div
      data-display-mode="grid"
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="p-[14px] pb-0">
        {count === 0 ? (
          <button
            type="button"
            data-grid-fallback="true"
            onClick={() => onActivate(item)}
            aria-label={item.title}
            className="w-full aspect-[16/10] rounded-[20px] overflow-hidden border border-[var(--color-border-default)]/70 cursor-pointer block"
          >
            <RainbowLineFallback
              iconName={item.platformBadge || item.icon || 'crest'}
              label={item.title}
              variant="butter"
              className="w-full h-full"
            />
          </button>
        ) : (
          <div data-grid-layout={gridLayoutAttr} className={gridContainerClass}>
            {tiles.map((tile, idx) => {
              const safeTileUrl = getSafeSubUrl(tile.url);
              const isThreeHero = count === 3 && idx === 0;
              const isOddLast = count >= 5 && count % 2 === 1 && idx === count - 1;

              const tileSizeClass = isThreeHero
                ? 'row-span-2 col-span-1 h-full min-h-0'
                : count === 3
                  ? 'h-full min-h-0'
                  : count === 1
                    ? 'aspect-[16/10]'
                    : count === 2
                      ? 'aspect-square'
                      : isOddLast
                        ? 'col-span-2 aspect-[2/1]'
                        : 'aspect-[4/3]';

              return (
                <button
                  key={tile.id ?? `${item.id}-tile-${idx}`}
                  type="button"
                  data-grid-tile={idx}
                  onClick={() => onActivate(item, safeTileUrl)}
                  aria-label={tile.caption?.trim() || `${item.title} tile ${idx + 1}`}
                  className={`group relative w-full rounded-[18px] overflow-hidden border border-[rgba(216,198,152,0.55)] bg-[#FFFDF4] cursor-pointer text-left ${tileSizeClass}`}
                >
                  <SafeImage
                    src={tile.imageUrl}
                    fallbackSrc={idx === 0 && !item.mediaItems?.length ? item.fallbackThumbnailUrl : undefined}
                    alt=""
                    fallbackLabel={tile.caption || item.title}
                    className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.03] ${
                      isResshaAssetUrl(tile.imageUrl)
                        ? 'object-contain p-1.5 bg-[#FFF8E2]'
                        : 'object-cover'
                    }`}
                  />
                  {tile.caption?.trim() && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-[#211B14]/75 via-[#211B14]/40 to-transparent text-[#FFFDF4] text-[12px] font-medium truncate">
                      {tile.caption}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <CardBottomChin
        item={item}
        badgeText={badgeText}
        onActivate={() => onActivate(item)}
        onShare={() => onShare(item)}
      />

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
