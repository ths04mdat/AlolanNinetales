import { Suspense } from 'react';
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

export function ClassicCard({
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
  const effectiveAction = resolveEffectiveAction(item);
  const highlightClass = resolveHighlightClass(item.highlight);
  const glassTint = resolveBiomeGlassClass(biome, index);

  return (
    <article
      data-display-mode="classic"
      className={`mc-voxel-card flex items-center gap-1 pr-1.5 ${glassTint} ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="relative z-[2] flex-1 min-w-0 min-h-14 flex items-center gap-3 px-3 py-2.5 text-[var(--chalk-white)] rounded-[var(--radius-voxel)]"
      >
        <CardVisualThumb
          item={item}
          biome={biome}
          className="w-12 h-12 rounded-[var(--radius-voxel)] shrink-0"
        />

        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="flex items-center gap-2 min-w-0">
            <span className="font-medium text-sm sm:text-base text-[var(--chalk-white)] truncate">
              {title}
            </span>
            {item.badge && (
              <span className="mc-mono shrink-0 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-torch)]">
                {item.badge}
              </span>
            )}
          </span>

          {subtitle && (
            <span className="text-xs sm:text-sm text-[var(--chalk-dust)] truncate">
              {subtitle}
            </span>
          )}

          {item.actionType === 'embed' &&
            !(
              subtitle?.toLowerCase().includes('play inline') ||
              subtitle?.toLowerCase().includes(dict.cards.playInline.toLowerCase())
            ) && (
            <span className="text-[11px] font-semibold text-[var(--mc-diamond)]">
              {item.embedProvider ? `${item.embedProvider} · ${dict.cards.playInline}` : dict.cards.playInline}
            </span>
          )}

          {item.eventMeta && (
            <Suspense fallback={null}>
              <LazyEventFooterMeta eventMeta={item.eventMeta} className="mt-1" />
            </Suspense>
          )}
        </span>

        <CardActionCue action={effectiveAction} />
      </CardPrimaryTrigger>

      <ShareDotsButton
        title={title}
        onClick={() => handlers.onShareItem?.(item)}
      />
    </article>
  );
}
