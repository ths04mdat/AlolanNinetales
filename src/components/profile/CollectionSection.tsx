import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { CaretLeft, CaretRight } from '../common/ChalkUiIcons';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import { BIOME_META, getChalkMotifSpec } from '../../../shared/motifs';
import { isItemScheduledVisible } from '../../../shared/schedule';
import type { AudienceScope, Section } from '../../../shared/schema';
import { useI18n } from '../../lib/i18nContext';
import { ContentItemRenderer } from '../cards/ContentItemRenderer';
import { resolveBiomeGlassClass, resolveSafeTokenVar, type CardActionHandlers } from '../cards/cardShared';

function matchesSurface(audience: AudienceScope, surface: 'overworld' | 'work'): boolean {
  if (audience === 'both') return true;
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
  const dict = useI18n();
  const [carouselIndex, setCarouselIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const visibleItems = useMemo(() => {
    if (!matchesSurface(section.audience, surface)) return [];
    const referenceNow = now ?? new Date();
    return section.items.filter((item) => {
      if (!matchesSurface(item.audience, surface)) return false;
      if (!isItemScheduledVisible(item, referenceNow)) return false;
      if (activeEffectId) {
        if (item.contentType === 'divider') return false;
        return item.statusEffectIds.includes(activeEffectId);
      }
      return true;
    });
  }, [activeEffectId, now, section.audience, section.items, surface]);

  if (!section.enabled || !matchesSurface(section.audience, surface) || visibleItems.length === 0) {
    return null;
  }

  const biome = BIOME_META[section.biome] ?? BIOME_META.overworld;
  const motif = getChalkMotifSpec(biome.defaultMotif);
  const safeBiomeVar = resolveSafeTokenVar(biome.tokenVar, '--mc-portal');
  const biomeStyle = { '--biome-color': `var(${safeBiomeVar})` } as CSSProperties;
  const headerGlassClass = resolveBiomeGlassClass(section.biome, 0);
  const rawTitle = resolveLocalizedText(section.title, section.titleTranslations, locale);
  const title = rawTitle.replace(/\s+[—–]\s+.*$/, '').trim() || rawTitle;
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

  const indicator = dict.cards.slideIndicator
    .replace('{current}', String(activeSlide + 1))
    .replace('{total}', String(total));

  return (
    <section
      aria-labelledby={headingId}
      style={biomeStyle}
      className={`flex flex-col gap-3 w-full ${className}`.trim()}
    >
      <div className="flex items-center gap-2">
        <div className={`mc-collection-pill ${headerGlassClass} inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 min-w-0 max-w-full`}>
          <span
            aria-hidden="true"
            data-size="sm"
            className="mc-item-frame-mini w-10 h-10"
          >
            <img
              src={motif.assetPath}
              alt=""
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain select-none"
            />
          </span>
          <h2
            id={headingId}
            className="relative z-[1] m-0 mc-display text-2xl sm:text-[26px] leading-normal py-0.5 text-[var(--chalk-white)] truncate"
          >
            {title}
          </h2>
        </div>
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
              <div key={item.id} className="w-[88%] sm:w-[76%] shrink-0 snap-center">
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
                aria-label={dict.cards.previousSlide}
                onClick={() => scrollToSlide((activeSlide - 1 + total) % total)}
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-border)] bg-[var(--glass-stained-white)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
              >
                <CaretLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <span aria-live="polite" className="mc-mono text-xs px-2.5 py-1 rounded-[var(--radius-voxel)] bg-[var(--glass-stained-white)] text-[var(--chalk-dust)]">
                {indicator}
              </span>

              <button
                type="button"
                aria-label={dict.cards.nextSlide}
                onClick={() => scrollToSlide((activeSlide + 1) % total)}
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-border)] bg-[var(--glass-stained-white)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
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
