import { resolveLocalizedText } from '../../../shared/i18n';
import { SafeImage } from '../common/SafeImage';
import {
  CardActionCue,
  CardPrimaryTrigger,
  CardVisualThumb,
  EventFooterMeta,
  ShareDotsButton,
  resolveEffectiveAction,
  resolveHighlightClass,
  type BaseCardProps,
} from './cardShared';

export function CardsFanCard({
  item,
  biome,
  locale = 'en',
  handlers,
}: BaseCardProps) {
  const title = resolveLocalizedText(item.title, item.titleTranslations, locale);
  const subtitle = item.subtitle
    ? resolveLocalizedText(item.subtitle, item.subtitleTranslations, locale)
    : undefined;
  const effectiveAction = resolveEffectiveAction(item);
  const highlightClass = resolveHighlightClass(item.highlight);
  const fanSlides = item.mediaItems && item.mediaItems.length > 0 ? item.mediaItems.slice(0, 3) : null;

  return (
    <article
      data-display-mode="cards"
      className={`mc-voxel-card relative overflow-hidden ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="block w-full p-4 pr-14 text-[var(--chalk-white)]"
      >
        <div className="relative flex items-center justify-center h-36 sm:h-40 mb-3">
          {fanSlides && fanSlides.length >= 2 ? (
            <>
              {fanSlides[1] && (
                <span
                  aria-hidden="true"
                  className="absolute w-28 h-28 sm:w-32 sm:h-32 -translate-x-10 -rotate-6 overflow-hidden rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]"
                >
                  <SafeImage
                    src={fanSlides[1].imageUrl}
                    alt=""
                    fallbackLabel={title}
                    className="w-full h-full object-cover"
                  />
                </span>
              )}
              {fanSlides[2] && (
                <span
                  aria-hidden="true"
                  className="absolute w-28 h-28 sm:w-32 sm:h-32 translate-x-10 rotate-6 overflow-hidden rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]"
                >
                  <SafeImage
                    src={fanSlides[2].imageUrl}
                    alt=""
                    fallbackLabel={title}
                    className="w-full h-full object-cover"
                  />
                </span>
              )}
              <span className="relative z-10 w-32 h-32 sm:w-36 sm:h-36 overflow-hidden rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-border)] bg-[var(--chalk-card-elev)] shadow-[4px_4px_0_var(--chalk-shadow-hard)]">
                <SafeImage
                  src={fanSlides[0].imageUrl}
                  alt=""
                  fallbackLabel={title}
                  className="w-full h-full object-cover"
                />
              </span>
            </>
          ) : (
            <span className="relative inline-flex items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute w-28 h-28 -translate-x-3 translate-y-1 -rotate-3 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)]"
              />
              <span
                aria-hidden="true"
                className="absolute w-28 h-28 translate-x-3 translate-y-1 rotate-3 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-card-elev)]"
              />
              <CardVisualThumb
                item={item}
                biome={biome}
                className="relative z-10 w-32 h-32 rounded-[var(--radius-voxel)] shadow-[4px_4px_0_var(--chalk-shadow-hard)]"
              />
            </span>
          )}
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="flex items-center gap-2 min-w-0">
              <span className="mc-display text-xl text-[var(--chalk-white)] truncate">
                {title}
              </span>
              {item.badge && (
                <span className="mc-mono shrink-0 px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-diamond)]">
                  {item.badge}
                </span>
              )}
            </span>
            {subtitle && (
              <span className="text-xs sm:text-sm text-[var(--chalk-dust)] truncate">
                {subtitle}
              </span>
            )}
            {item.eventMeta && <EventFooterMeta eventMeta={item.eventMeta} className="mt-1" />}
          </div>
          <CardActionCue action={effectiveAction} />
        </div>
      </CardPrimaryTrigger>

      <ShareDotsButton
        title={title}
        onClick={() => handlers.onShareItem?.(item)}
        className="absolute bottom-2.5 right-2.5"
      />
    </article>
  );
}
