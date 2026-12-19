import { resolveItemThumbnail } from '../../data/resshaCatalog';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import {
  CardFooterMeta,
  CardTitleContent,
  RainbowLineFallback,
  ShareDotsButton,
} from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `cards` display mode matching the fanned `bière` collage:
 * front center card plus `-7deg` left and `7deg` right fanned layers with hover spring spread,
 * graceful Rainbow Line fallback side cards for sparse media, and an isolated Share button.
 */
export function CardsFanCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const mediaList = Array.isArray(item.mediaItems) ? item.mediaItems : [];
  const visual = resolveItemThumbnail(item);
  const frontSrc =
    mediaList[0]?.imageUrl ||
    (visual.kind === 'photo' || visual.kind === 'ressha' ? visual.imageUrl ?? '' : '');
  const leftSrc = mediaList[1]?.imageUrl || '';
  const rightSrc = mediaList[2]?.imageUrl || '';
  const extraCount = mediaList.length > 3 ? mediaList.length - 3 : 0;

  return (
    <div
      data-display-mode="cards"
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="w-full block cursor-pointer bg-transparent text-center"
        >
          <div className="px-6 pt-5 pb-2 flex items-center justify-center">
            <div className="tq-fan-stage w-[184px] sm:w-[216px] h-[160px] sm:h-[178px] mx-auto flex items-center justify-center">
              <div className="tq-fan-card tq-fan-right absolute w-[144px] sm:w-[164px] h-[144px] sm:h-[164px] rounded-[20px] overflow-hidden border border-[var(--color-border-default)] shadow-md bg-[#FFF8E2]">
                {rightSrc ? (
                  <SafeImage
                    src={rightSrc}
                    alt=""
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div data-fallback-side="right" className="w-full h-full">
                    <RainbowLineFallback
                      iconName={item.platformBadge || item.icon || 'crest'}
                      variant="rainbow"
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>

              <div className="tq-fan-card tq-fan-left absolute w-[144px] sm:w-[164px] h-[144px] sm:h-[164px] rounded-[20px] overflow-hidden border border-[var(--color-border-default)] shadow-md bg-[#FAEDC8]">
                {leftSrc ? (
                  <SafeImage
                    src={leftSrc}
                    alt=""
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div data-fallback-side="left" className="w-full h-full">
                    <RainbowLineFallback
                      iconName={item.platformBadge || item.icon || 'crest'}
                      variant="butter"
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>

              <div className="tq-fan-card tq-fan-front relative w-[156px] sm:w-[176px] h-[156px] sm:h-[176px] rounded-[20px] overflow-hidden border-2 border-[#FFFDF6] shadow-lg bg-[#FFF8E2]">
                <SafeImage
                  src={frontSrc}
                  fallbackSrc={!mediaList[0]?.imageUrl ? item.fallbackThumbnailUrl : undefined}
                  alt=""
                  fallbackLabel={item.title}
                  fallbackIcon={
                    item.icon ? (
                      <PlatformIcon name={item.icon} className="w-10 h-10 opacity-80" />
                    ) : undefined
                  }
                  className="w-full h-full object-cover"
                />
                {extraCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#211B14]/75 text-[#FFFDF4] backdrop-blur-sm"
                  >
                    +{extraCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="min-h-[64px] px-14 pt-2 pb-3.5 flex flex-col items-center justify-center text-center">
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
