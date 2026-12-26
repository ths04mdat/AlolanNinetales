import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { CaretLeft, CaretRight } from '../common/ChalkUiIcons';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import { BIOME_META } from '../../../shared/motifs';
import { isItemScheduledVisible } from '../../../shared/schedule';
import type { AudienceScope, Section } from '../../../shared/schema';
import en from '../../i18n/en.json';
import { ContentItemRenderer } from '../cards/ContentItemRenderer';
import { resolveSafeTokenVar, type CardActionHandlers } from '../cards/cardShared';

function matchesSurface(audience: AudienceScope, surface: 'overworld' | 'work'): boolean {
  if (audience === 'both') {
    return true;
  }
  return surface === 'overworld' ? audience === 'personal' : audience === 'work';
}

export interface CollectionSectionProps {
  section: Section;
  surface: 'overworld' | 'work';
  locale?: Locale;
  activeEffectId?: string | null;
  now?: Date;
  handlers: CardActionHandlers;
  className?: string;
}

export function CollectionSection({
  section,
  surface,
  locale = 'en',
  activeEffectId = null,
  now,
  handlers,
  className = '',
}: CollectionSectionProps) {
  const [carouselIndex, setCarouselIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const visibleItems = useMemo(() => {
    if (!matchesSurface(section.audience, surface)) {
      return [];
    }
    const referenceNow = now ?? new Date();
    return section.items.filter((item) => {
      if (!matchesSurface(item.audience, surface)) {
        return false;
      }
      if (!isItemScheduledVisible(item, referenceNow)) {
        return false;
      }
      if (activeEffectId) {
        if (item.contentType === 'divider') {
          return false;
        }
        return item.statusEffectIds.includes(activeEffectId);
      }
      return true;
    });
  }, [activeEffectId, now, section.audience, section.items, surface]);

  if (!section.enabled || !matchesSurface(section.audience, surface) || visibleItems.length === 0) {
    return null;
  }

  const biome = BIOME_META[section.biome] ?? BIOME_META.overworld;
  const safeBiomeVar = resolveSafeTokenVar(biome.tokenVar, '--mc-grass');
  const biomeStyle = { '--biome-color': `var(${safeBiomeVar})` } as CSSProperties;
  const title = resolveLocalizedText(section.title, section.titleTranslations, locale);
  const description = section.description
    ? resolveLocalizedText(section.description, section.descriptionTranslations, locale)
    : undefined;
  const headingId = `section-heading-${section.id}`;
  const total = visibleItems.length;
  const activeSlide = total > 0 ? carouselIndex % total : 0;

  const scrollToSlide = (nextIdx: number) => {
    setCarouselIndex(nextIdx);
    const track = trackRef.current;
    const child = track?.children.item(nextIdx);
    if (child && typeof (child as HTMLElement).scrollIntoView === 'function') {
      (child as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const indicator = en.cards.slideIndicator
    .replace('{current}', String(activeSlide + 1))
    .replace('{total}', String(total));

  return (
    <section
      aria-labelledby={headingId}
      style={biomeStyle}
      className={`flex flex-col gap-3 w-full ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--chalk-line)]">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h2
            id={headingId}
            className="m-0 mc-display text-2xl sm:text-[26px] leading-tight text-[var(--chalk-white)]"
          >
            {title}
          </h2>
          {description && (
            <p className="m-0 text-xs sm:text-sm text-[var(--chalk-faint)]">
              {description}
            </p>
          )}
        </div>

        <span className="mc-mono shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border border-[var(--biome-color)] text-[var(--biome-color)]">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-[2px] bg-[var(--biome-color)]"
          />
          <span>{biome.label}</span>
        </span>
      </div>

      {section.layout === 'list' && (
        <div data-layout="list" className="flex flex-col gap-3">
          {visibleItems.map((item, idx) => (
            <ContentItemRenderer
              key={item.id}
              item={item}
              biome={section.biome}
              locale={locale}
              handlers={handlers}
              index={idx}
            />
          ))}
        </div>
      )}

      {section.layout === 'grid' && (
        <div
          data-layout="grid"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch"
        >
          {visibleItems.map((item, idx) => (
            <ContentItemRenderer
              key={item.id}
              item={item}
              biome={section.biome}
              locale={locale}
              handlers={handlers}
              index={idx}
            />
          ))}
        </div>
      )}

      {section.layout === 'showcase' && (
        <div
          data-layout="showcase"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch"
        >
          {visibleItems.map((item, idx) => (
            <div key={item.id} className={idx === 0 ? 'sm:col-span-2' : ''}>
              <ContentItemRenderer
                item={item}
                biome={section.biome}
                locale={locale}
                handlers={handlers}
                index={idx}
              />
            </div>
          ))}
        </div>
      )}

      {section.layout === 'carousel' && (
        <div data-layout="carousel" className="flex flex-col gap-2.5">
          <div
            ref={trackRef}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2"
          >
            {visibleItems.map((item, idx) => (
              <div
                key={item.id}
                className="w-[88%] sm:w-[76%] shrink-0 snap-center"
              >
                <ContentItemRenderer
                  item={item}
                  biome={section.biome}
                  locale={locale}
                  handlers={handlers}
                  index={idx}
                />
              </div>
            ))}
          </div>

          {total > 1 && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label={en.cards.previousSlide}
                onClick={() => scrollToSlide((activeSlide - 1 + total) % total)}
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
              >
                <CaretLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <span aria-live="polite" className="mc-mono text-xs text-[var(--chalk-dust)]">
                {indicator}
              </span>

              <button
                type="button"
                aria-label={en.cards.nextSlide}
                onClick={() => scrollToSlide((activeSlide + 1) % total)}
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
              >
                <CaretRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
