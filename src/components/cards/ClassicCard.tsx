import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import { CardFooterMeta, CardTitleContent, ShareDotsButton } from './cardShared';
import type { DisplayCardProps } from './types';

export type { DisplayCardProps } from './types';

/**
 * Standard Linktree-parity `classic` pill row (`min-h-[64px]`, `rounded-[28px]`)
 * with left 48x48 circular thumbnail or 24x24 monochrome SVG icon, centered title,
 * optional badge/subtitle, and an isolated right-aligned 3-dot Share button.
 */
export function ClassicCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const hasThumbnail =
    typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.trim().length > 0;
  const hasIcon = typeof item.icon === 'string' && item.icon.trim().length > 0;

  return (
    <div
      data-display-mode="classic"
      className="an-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)]"
    >
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => onActivate(item)}
          className="relative w-full min-h-[64px] py-2.5 px-16 flex flex-col items-center justify-center text-center rounded-[28px] cursor-pointer bg-transparent"
        >
          {hasThumbnail ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full overflow-hidden border border-[rgba(216,198,152,0.55)] bg-[#FFFDF4] shrink-0"
            >
              <SafeImage
                src={item.thumbnailUrl}
                fallbackSrc={item.fallbackThumbnailUrl}
                alt=""
                fallbackLabel={item.title}
                fallbackIcon={
                  hasIcon ? <PlatformIcon name={item.icon} className="w-6 h-6" /> : undefined
                }
                className="w-full h-full object-cover"
              />
            </span>
          ) : hasIcon ? (
            <span
              aria-hidden="true"
              data-classic-icon={item.icon}
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center text-[var(--ink-primary)] shrink-0"
            >
              <PlatformIcon name={item.icon} className="w-6 h-6" />
            </span>
          ) : null}

          <CardTitleContent
            title={item.title}
            subtitle={item.subtitle}
            platformBadge={item.platformBadge}
            badgeText={badgeText}
          />
        </button>

        <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
          <ShareDotsButton title={item.title} onClick={() => onShare(item)} />
        </div>
      </div>

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
