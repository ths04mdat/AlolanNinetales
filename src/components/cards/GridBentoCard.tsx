import { resolveLocalizedText } from '../../../shared/i18n';
import {
  CardActionCue,
  CardPrimaryTrigger,
  CardVisualThumb,
  EventFooterMeta,
  ShareDotsButton,
  resolveBiomeGlassClass,
  resolveEffectiveAction,
  resolveHighlightClass,
  type BaseCardProps,
} from './cardShared';

export function GridBentoCard({
  item,
  biome,
  locale = 'en',
  handlers,
  index = 0,
}: BaseCardProps) {
  const title = resolveLocalizedText(item.title, item.titleTranslations, locale);
  const subtitle = item.subtitle
    ? resolveLocalizedText(item.subtitle, item.subtitleTranslations, locale)
    : undefined;
  const effectiveAction = resolveEffectiveAction(item);
  const highlightClass = resolveHighlightClass(item.highlight);
  const glassTint = resolveBiomeGlassClass(biome, index);

  return (
    <article
      data-display-mode="grid"
      className={`mc-voxel-card relative flex flex-col h-full overflow-hidden ${glassTint} ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="flex flex-col flex-1 w-full h-full text-[var(--chalk-white)]"
      >
        <div className="relative w-full aspect-[4/3] bg-[var(--chalk-tile)] border-b border-[var(--chalk-line)] overflow-hidden">
          <CardVisualThumb
            item={item}
            biome={biome}
            alt=""
            className="w-full h-full border-0 rounded-none"
            imgClassName="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col flex-1 justify-between gap-2 p-3 pr-12">
          <div className="min-w-0 flex flex-col gap-0.5">
            {item.badge && (
              <span className="mc-mono self-start mb-0.5 px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-torch)]">
                {item.badge}
              </span>
            )}
            <span className="font-medium text-sm sm:text-base text-[var(--chalk-white)] line-clamp-2">
              {title}
            </span>
            {subtitle && (
              <span className="text-xs text-[var(--chalk-dust)] line-clamp-1">
                {subtitle}
              </span>
            )}
            {item.eventMeta && <EventFooterMeta eventMeta={item.eventMeta} className="mt-1" />}
          </div>
          <span className="inline-flex items-center justify-end">
            <CardActionCue action={effectiveAction} />
          </span>
        </div>
      </CardPrimaryTrigger>

      <ShareDotsButton
        title={title}
        onClick={() => handlers.onShareItem?.(item)}
        className="absolute bottom-1.5 right-1.5"
      />
    </article>
  );
}
