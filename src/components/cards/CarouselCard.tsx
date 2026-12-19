import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import {
  CardBottomChin,
  CardFooterMeta,
  getSafeSubUrl,
  isResshaAssetUrl,
  RainbowLineFallback,
  resolveCardMediaItems,
} from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `carousel` display mode (Pro unlocked):
 * horizontal peeking slide track with accessible Prev/Next buttons,
 * interactive pagination dots (`aria-current="true"`), unlimited slides, and individual slide URLs.
 */
export function CarouselCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const slides = resolveCardMediaItems(item);
  const [activeIndex, setActiveIndex] = useState(0);
  const slideRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveIndex((prev) => (slides.length > 0 ? Math.min(prev, slides.length - 1) : 0));
  }, [slides.length]);

  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;

  const goToSlide = (nextIndex: number) => {
    if (slides.length === 0) return;
    const wrapped = ((nextIndex % slides.length) + slides.length) % slides.length;
    setActiveIndex(wrapped);
    const targetEl = slideRefs.current[wrapped];
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  return (
    <div
      data-display-mode="carousel"
      data-active-index={safeIndex}
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="relative pt-[14px]">
        {slides.length === 0 ? (
          <div className="px-[14px]">
            <button
              type="button"
              data-carousel-fallback="true"
              onClick={() => onActivate(item)}
              aria-label={item.title}
              className="w-full aspect-[16/10] rounded-[20px] overflow-hidden border border-[var(--color-border-default)]/70 cursor-pointer block"
            >
              <RainbowLineFallback
                iconName={item.platformBadge || item.icon || 'crest'}
                label={item.title}
                variant="rainbow"
                className="w-full h-full"
              />
            </button>
          </div>
        ) : (
          <div className="relative">
            <div
              role="region"
              aria-label={`${item.title} slides`}
              className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-[14px] scroll-smooth"
              style={{ scrollbarWidth: 'none' }}
            >
              {slides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                const safeSlideUrl = getSafeSubUrl(slide.url);

                return (
                  <button
                    key={slide.id ?? `${item.id}-slide-${idx}`}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    type="button"
                    data-carousel-slide={idx}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => {
                      setActiveIndex(idx);
                      onActivate(item, safeSlideUrl);
                    }}
                    aria-label={slide.caption?.trim() || `${item.title} slide ${idx + 1}`}
                    className={`shrink-0 snap-center rounded-[20px] overflow-hidden border bg-[#FFFDF4] cursor-pointer text-left transition-all duration-300 ${
                      slides.length === 1 ? 'w-full' : 'w-[82%] sm:w-[84%]'
                    } ${
                      isActive
                        ? 'border-[rgba(216,198,152,0.95)] shadow-sm opacity-100 scale-100'
                        : 'border-[rgba(216,198,152,0.55)] opacity-85 scale-[0.98]'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#FFF8E2]">
                      <SafeImage
                        src={slide.imageUrl}
                        fallbackSrc={idx === 0 && !item.mediaItems?.length ? item.fallbackThumbnailUrl : undefined}
                        alt=""
                        fallbackLabel={slide.caption || item.title}
                        className={`w-full h-full ${
                          isResshaAssetUrl(slide.imageUrl) ? 'object-contain p-1.5' : 'object-cover'
                        }`}
                      />
                    </div>
                    {slide.caption?.trim() && (
                      <div className="px-3 py-2 bg-[#FFFDF4]/95 border-t border-[rgba(216,198,152,0.35)] text-[13px] font-medium text-[var(--ink-primary)] truncate">
                        {slide.caption}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => goToSlide(safeIndex - 1)}
                  className="tq-glass-btn absolute left-5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => goToSlide(safeIndex + 1)}
                  className="tq-glass-btn absolute right-5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {slides.length > 1 && (
        <div
          className="px-4 pt-2.5 flex items-center justify-center gap-1.5"
          role="group"
          aria-label="Carousel pagination"
        >
          {slides.map((slide, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={slide.id ?? `${item.id}-dot-${idx}`}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => goToSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  isActive
                    ? 'w-5 bg-[var(--ink-primary)]'
                    : 'w-2 bg-[rgba(102,91,76,0.34)] hover:bg-[rgba(102,91,76,0.58)]'
                }`}
              />
            );
          })}
        </div>
      )}

      <CardBottomChin
        item={item}
        badgeText={badgeText}
        onActivate={() => onActivate(item)}
        onShare={() => onShare(item)}
      />

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
