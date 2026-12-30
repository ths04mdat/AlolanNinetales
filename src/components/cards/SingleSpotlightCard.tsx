import { resolveLocalizedText } from '../../../shared/i18n';
import { useI18n } from '../../lib/i18nContext';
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

export function SingleSpotlightCard({
  item,
  biome,
  locale = 'en',
  handlers,
  index = 0,
}: BaseCardProps) {
  const dict = useI18n();
  const title = resolveLocalizedText(item.title, item.titleTranslations, locale);
  const subtitle = item.subtitle
    ? resolveLocalizedText(item.subtitle, item.subtitleTranslations, locale)
    : undefined;
  const body = item.body
    ? resolveLocalizedText(item.body, item.bodyTranslations, locale)
    : undefined;
  const effectiveAction = resolveEffectiveAction(item);
  const highlightClass = resolveHighlightClass(item.highlight);
  const glassTint = resolveBiomeGlassClass(biome, index);
  const ctaText =
    item.ctaLabel ??
    (effectiveAction.kind === 'embed'
      ? dict.cards.playInline
      : effectiveAction.kind === 'vault'
        ? dict.cards.viewDocument
        : dict.cards.openExternal);

  return (
    <article
      data-display-mode="single"
      className={`mc-voxel-card relative overflow-hidden ${glassTint} ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="flex flex-col sm:flex-row w-full text-[var(--chalk-white)]"
      >
        <div className="relative w-full sm:w-44 shrink-0 aspect-[16/10] sm:aspect-square bg-[var(--chalk-tile)] border-b sm:border-b-0 sm:border-r border-[var(--chalk-line)] overflow-hidden">
          <CardVisualThumb
            item={item}
            biome={biome}
            alt=""
            className="w-full h-full border-0 rounded-none"
            imgClassName="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0 p-4 pr-14 flex flex-col justify-between gap-3">
          <div className="flex flex-col gap-1">
            {item.badge && (
              <span className="mc-mono self-start px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--mc-torch)] text-[var(--mc-torch)]">
                {item.badge}
              </span>
            )}
            <span className="mc-display text-2xl leading-tight text-[var(--chalk-white)]">
              {title}
            </span>
            {subtitle && (
              <span className="text-sm text-[var(--chalk-dust)]">{subtitle}</span>
            )}
            {body && (
              <span className="text-xs sm:text-sm text-[var(--chalk-faint)]">{body}</span>
            )}
            {item.eventMeta && <EventFooterMeta eventMeta={item.eventMeta} className="mt-1" />}
          </div>

          {effectiveAction.kind !== 'none' && (
            <span className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-border)] text-[var(--chalk-white)]">
              <span>{ctaText}</span>
              <CardActionCue action={effectiveAction} />
            </span>
          )}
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
