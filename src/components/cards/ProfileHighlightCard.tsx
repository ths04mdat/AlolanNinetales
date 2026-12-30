import { SealCheck } from '../common/ChalkUiIcons';
import { resolveLocalizedText } from '../../../shared/i18n';
import { useI18n } from '../../lib/i18nContext';
import { ChalkPlatformIcon } from '../common/ChalkIcons';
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

export function ProfileHighlightCard({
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
  const connected = item.connectedAccount;

  return (
    <article
      data-display-mode="profile"
      className={`mc-voxel-card flex items-center gap-1 pr-1.5 ${glassTint} ${highlightClass}`.trim()}
    >
      <CardPrimaryTrigger
        item={item}
        effectiveAction={effectiveAction}
        handlers={handlers}
        className="relative z-[2] flex-1 min-w-0 flex items-center gap-3.5 px-4 py-3.5 text-[var(--chalk-white)]"
      >
        <CardVisualThumb
          item={item}
          biome={biome}
          className="w-14 h-14 shrink-0"
        />

        <span className="flex-1 min-w-0 flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="mc-display text-xl leading-none text-[var(--chalk-white)] truncate">
              {title}
            </span>
            {connected?.confirmed && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--mc-emerald)] text-[var(--mc-emerald)]">
                <SealCheck className="w-3 h-3" weight="fill" aria-hidden="true" />
                <span>{connected.verifiedLabel ?? dict.cards.verified}</span>
              </span>
            )}
          </span>

          {(connected?.handle || subtitle) && (
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[var(--chalk-dust)] truncate">
              {connected?.platform && (
                <ChalkPlatformIcon
                  name={connected.platform}
                  className="w-3.5 h-3.5 shrink-0 text-[var(--mc-torch)]"
                />
              )}
              <span className="truncate">
                {connected?.handle ? `@${connected.handle.replace(/^@/, '')}` : subtitle}
              </span>
            </span>
          )}

          {connected?.handle && subtitle && (
            <span className="text-xs text-[var(--chalk-faint)] truncate">{subtitle}</span>
          )}

          {item.eventMeta && <EventFooterMeta eventMeta={item.eventMeta} className="mt-1" />}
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
