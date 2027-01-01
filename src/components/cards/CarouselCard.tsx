import { useState } from 'react';
import { CaretLeft, CaretRight } from '../common/ChalkUiIcons';
import { resolveLocalizedText } from '../../../shared/i18n';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';
import { SafeImage } from '../common/SafeImage';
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

export function CarouselCard({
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
  const slides = item.mediaItems ?? [];
  const totalSlides = slides.length;
  const [slideIndex, setSlideIndex] = useState(0);
  const activeIndex = totalSlides > 0 ? slideIndex % totalSlides : 0;
  const activeSlide = totalSlides > 0 ? slides[activeIndex] : null;

  const soundEnabled = Boolean(handlers.soundEnabled);

  const goPrev = () => {
    if (totalSlides <= 1) return;
    playChalkTap('pageFlip', soundEnabled);
    setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNext = () => {
    if (totalSlides <= 1) return;
    playChalkTap('pageFlip', soundEnabled);
    setSlideIndex((prev) => (prev + 1) % totalSlides);
  };

  const indicator =
    totalSlides > 0
      ? dict.cards.slideIndicator
          .replace('{current}', String(activeIndex + 1))
          .replace('{total}', String(totalSlides))
      : null;

  return (
    <article
      data-display-mode="carousel"
      className={`mc-voxel-card relative overflow-hidden ${glassTint} ${highlightClass}`.trim()}
    >
      <div className="relative w-full aspect-[16/9] bg-[var(--chalk-tile)] border-b border-[var(--chalk-line)] overflow-hidden">
        {activeSlide ? (
          <SafeImage
            src={activeSlide.imageUrl}
            alt={activeSlide.alt ?? title}
            fallbackLabel={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <CardVisualThumb
            item={item}
            biome={biome}
            alt=""
            className="w-full h-full border-0 rounded-none"
            imgClassName="w-full h-full object-cover"
          />
        )}

        {activeSlide?.caption && (
          <span className="mc-mono absolute bottom-2 left-2 px-2 py-0.5 text-[11px] rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border border-[var(--chalk-line)] text-[var(--chalk-white)]">
            {activeSlide.caption}
          </span>
        )}
      </div>

      {totalSlides > 1 && (
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[var(--chalk-card-elev)] border-b border-[var(--chalk-line)]">
          <button
            type="button"
            onClick={goPrev}
            aria-label={dict.cards.previousSlide}
            className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
          >
            <CaretLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1" role="group" aria-label={indicator ?? undefined}>
            {slides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={dict.cards.slideIndicator
                    .replace('{current}', String(idx + 1))
                    .replace('{total}', String(totalSlides))}
                  aria-pressed={isCurrent}
                  onClick={() => {
                    if (idx !== activeIndex) playChalkTap('pageFlip', soundEnabled);
                    setSlideIndex(idx);
                  }}
                  className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-[2px] border transition-colors ${
                      isCurrent
                        ? 'bg-[var(--mc-torch)] border-[var(--mc-torch)]'
                        : 'bg-[var(--chalk-tile)] border-[var(--chalk-border)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            aria-label={dict.cards.nextSlide}
            className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
          >
            <CaretRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1 pr-1.5">
        <CardPrimaryTrigger
          item={item}
          effectiveAction={effectiveAction}
          handlers={handlers}
          className="flex-1 min-w-0 min-h-14 flex items-center justify-between gap-3 px-4 py-3 text-[var(--chalk-white)]"
        >
          <span className="min-w-0 flex flex-col gap-0.5">
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-base text-[var(--chalk-white)] truncate">
                {title}
              </span>
              {indicator && totalSlides > 1 && (
                <span aria-live="polite" className="mc-mono shrink-0 text-[10px] text-[var(--chalk-faint)]">
                  {indicator}
                </span>
              )}
            </span>
            {subtitle && (
              <span className="text-xs sm:text-sm text-[var(--chalk-dust)] truncate">
                {subtitle}
              </span>
            )}
            {item.eventMeta && <EventFooterMeta eventMeta={item.eventMeta} className="mt-1" />}
          </span>
          <CardActionCue action={effectiveAction} />
        </CardPrimaryTrigger>

        <ShareDotsButton
          title={title}
          onClick={() => handlers.onShareItem?.(item)}
        />
      </div>
    </article>
  );
}
