import { Suspense } from 'react';
import { SealCheck } from '../common/ChalkUiIcons';
import { resolveLocalizedText } from '../../../shared/i18n';
import { useI18n } from '../../lib/i18nContext';
import {
  CardActionCue,
  CardPrimaryTrigger,
  CardVisualThumb,
  LazyEventFooterMeta,
  ShareDotsButton,
  resolveBiomeGlassClass,
  resolveEffectiveAction,
  resolveHighlightClass,
  type BaseCardProps,
} from './cardShared';

export function FeaturedCard({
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

  return (
    <article
      data-display-mode="featured"
      className={`mc-voxel-card relative overflow-hidden ${glassTint} ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="relative z-[2] block w-full text-[var(--chalk-white)]"
      >
        <div className="relative w-full aspect-[16/9] bg-[var(--chalk-tile)] border-b border-[var(--chalk-line)] overflow-hidden">
          <CardVisualThumb
            item={item}
            biome={biome}
            alt=""
            className="w-full h-full border-0 rounded-none"
            imgClassName="w-full h-full object-cover"
          />
        </div>

        <div className="p-4 pr-14 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mc-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--glass-stained-amber)] border border-[var(--mc-torch)] text-[var(--mc-torch)]">
              {item.badge ?? dict.cards.featured}
            </span>
            {item.connectedAccount?.confirmed && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--mc-emerald)]">
                <SealCheck className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                <span>{item.connectedAccount.verifiedLabel ?? dict.cards.verified}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="mc-display text-xl sm:text-2xl leading-snug text-[var(--chalk-white)]">
              {title}
            </span>
            <CardActionCue action={effectiveAction} />
          </div>

          {subtitle && (
            <span className="text-sm text-[var(--chalk-dust)]">{subtitle}</span>
          )}
          {body && (
            <span className="text-xs sm:text-sm text-[var(--chalk-faint)] line-clamp-2">
              {body}
            </span>
          )}
          {item.eventMeta && (
            <Suspense fallback={null}>
              <LazyEventFooterMeta eventMeta={item.eventMeta} className="mt-1" />
            </Suspense>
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
