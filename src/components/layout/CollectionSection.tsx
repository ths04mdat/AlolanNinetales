import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getStationLineColorForIndex,
  RESSHA_LINE_META,
  resolveItemThumbnail,
} from '../../data/resshaCatalog';
import { sanitizeImageUrl } from '../../lib/configValidation';
import type { CollectionLayout, LinkItem, Section } from '../../types/config';
import {
  ContentItemRenderer,
  createContentItemHandlers,
  type ContentItemHandlers,
} from '../cards/ContentItemRenderer';
import {
  CardBadgePill,
  CardFooterMeta,
  RainbowLineFallback,
  ShareDotsButton,
} from '../cards/cardShared';
import {
  getContentBadgeText,
  renderContentFooterMeta,
} from '../cards/UniversalBlockCard';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';

export interface CollectionSectionProps {
  section: Section;
  sectionIndex?: number;
  fallbackOwnerName?: string;
  isUnlocked: boolean;
  onOpenEmbed: (item: LinkItem) => void;
  onOpenFilePreview: (item: LinkItem) => void;
  onShare: (item: LinkItem) => void;
  onCopyToast: (message: string) => void;
}

function isNonCardBlock(item: LinkItem): boolean {
  return item.contentType === 'divider' || item.contentType === 'text';
}

interface CollectionItemTileProps {
  item: LinkItem;
  actions: ContentItemHandlers;
  onShare: (item: LinkItem) => void;
  className?: string;
}

/**
 * Compact rounded Rainbow Line collection tile used by `grid`, `carousel`,
 * and `showcase` shelf layouts, preserving all item actions and isolated 3-dot Share.
 */
function CollectionItemTile({
  item,
  actions,
  onShare,
  className = '',
}: CollectionItemTileProps) {
  const visual = resolveItemThumbnail(item);
  const rawFirstMedia = item.mediaItems?.[0]?.imageUrl?.trim() || '';
  const firstMedia = rawFirstMedia ? sanitizeImageUrl(rawFirstMedia) ?? '' : '';
  const thumbSrc =
    visual.kind === 'photo'
      ? visual.imageUrl ?? ''
      : firstMedia || (visual.kind === 'ressha' ? visual.imageUrl ?? '' : '');
  const hasThumbnail = thumbSrc.length > 0;
  const isResshaArtwork = visual.kind === 'ressha' && !firstMedia;
  const hasIcon = typeof item.icon === 'string' && item.icon.trim().length > 0;
  const badgeText = getContentBadgeText(item);
  const footerMeta = renderContentFooterMeta(item, {
    onActivate: actions.handleActivate,
    onCopy: actions.handleCopy,
    onDownloadVCard: actions.handleDownloadVCard,
    onDownloadIcs: actions.handleDownloadIcs,
  });

  return (
    <div
      data-collection-item={item.id}
      className={`tq-item-surface relative rounded-[24px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden flex flex-col justify-between ${className}`.trim()}
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => actions.handleActivate(item)}
          className="w-full block cursor-pointer bg-transparent text-left"
        >
          <div className="p-2.5 pb-0">
            <div className="aspect-[4/3] w-full rounded-[18px] overflow-hidden border border-[var(--color-border-default)]/70 bg-[#FFF8E2]">
              {hasThumbnail ? (
                <SafeImage
                  src={thumbSrc}
                  fallbackSrc={visual.kind === 'photo' ? item.fallbackThumbnailUrl : undefined}
                  alt=""
                  fallbackLabel={item.title}
                  fallbackIcon={
                    hasIcon ? (
                      <PlatformIcon name={item.icon} className="w-8 h-8 opacity-80" />
                    ) : undefined
                  }
                  className={`w-full h-full ${isResshaArtwork ? 'object-contain p-1.5' : 'object-cover'}`}
                />
              ) : (
                <RainbowLineFallback
                  iconName={item.icon || item.platformBadge || item.contentType || 'crest'}
                  variant="butter"
                  className="w-full h-full"
                />
              )}
            </div>
          </div>

          <div className="min-h-[58px] pl-3.5 pr-11 py-2.5 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[13px] sm:text-[14px] font-semibold tracking-[-0.2px] leading-[1.3] text-[var(--ink-primary)] line-clamp-2 break-words">
                {item.title}
              </span>
              {badgeText && <CardBadgePill text={badgeText} />}
            </div>
            {item.subtitle && (
              <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] sm:text-[12px] text-[var(--ink-secondary)] leading-[1.35] max-w-full">
                {item.platformBadge && (
                  <PlatformIcon name={item.platformBadge} className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{item.subtitle}</span>
              </span>
            )}
          </div>
        </button>

        <div className="absolute right-1.5 bottom-2.5 z-10">
          <ShareDotsButton title={item.title} onClick={() => onShare(item)} />
        </div>
      </div>

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}

/**
 * Renders a Section (Collection) using any of the 4 unlocked Collection layouts:
 * `list` (default), `grid`, `carousel`, or `showcase`.
 */
export function CollectionSection({
  section,
  sectionIndex = 0,
  fallbackOwnerName = '',
  isUnlocked,
  onOpenEmbed,
  onOpenFilePreview,
  onShare,
  onCopyToast,
}: CollectionSectionProps) {
  const layout: CollectionLayout = section.layout ?? 'list';
  const visibleItems = section.items.filter((item) => item.enabled !== false);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState(0);
  const carouselRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    setActiveCarouselIdx((prev) =>
      visibleItems.length > 0 ? Math.min(prev, visibleItems.length - 1) : 0,
    );
  }, [visibleItems.length]);

  if (visibleItems.length === 0 && !isUnlocked) {
    return null;
  }

  const actions = createContentItemHandlers({
    fallbackOwnerName,
    onOpenEmbed,
    onOpenFilePreview,
    onCopyToast,
  });

  const headingId = `section-heading-${section.id}`;
  const hasTitle = section.title.trim().length > 0;
  const safeCarouselIdx =
    visibleItems.length > 0 ? Math.min(activeCarouselIdx, visibleItems.length - 1) : 0;

  const goToCarouselIndex = (nextIndex: number) => {
    if (visibleItems.length === 0) return;
    const wrapped =
      ((nextIndex % visibleItems.length) + visibleItems.length) % visibleItems.length;
    setActiveCarouselIdx(wrapped);
    const targetEl = carouselRefs.current[wrapped];
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const renderTileOrBlock = (item: LinkItem, wrapperClass = '') => {
    if (isNonCardBlock(item)) {
      return (
        <div key={item.id} data-collection-item={item.id} className={wrapperClass}>
          <ContentItemRenderer
            item={item}
            fallbackOwnerName={fallbackOwnerName}
            onOpenEmbed={onOpenEmbed}
            onOpenFilePreview={onOpenFilePreview}
            onShare={onShare}
            onCopyToast={onCopyToast}
          />
        </div>
      );
    }

    return (
      <CollectionItemTile
        key={item.id}
        item={item}
        actions={actions}
        onShare={onShare}
        className={wrapperClass}
      />
    );
  };

  const renderLayoutBody = () => {
    if (visibleItems.length === 0) {
      return (
        <p className="rounded-[22px] border border-dashed border-[rgba(216,198,152,0.8)] bg-[#FFFDF7]/65 py-5 px-4 text-center text-[13px] text-[var(--ink-secondary)]">
          No visible links in this collection yet.
        </p>
      );
    }

    if (layout === 'grid') {
      return (
        <div data-collection-track="grid" className="grid grid-cols-2 gap-3">
          {visibleItems.map((item) =>
            renderTileOrBlock(item, isNonCardBlock(item) ? 'col-span-2' : ''),
          )}
        </div>
      );
    }

    if (layout === 'carousel') {
      const isSingle = visibleItems.length === 1;
      return (
        <div className="space-y-2.5">
          <div
            data-collection-track="carousel"
            role="region"
            aria-label={hasTitle ? `${section.title} carousel` : 'Collection carousel'}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1"
            style={{ scrollbarWidth: 'none' }}
          >
            {visibleItems.map((item, idx) => (
              <div
                key={item.id}
                ref={(el) => {
                  carouselRefs.current[idx] = el;
                }}
                data-carousel-collection-card={idx}
                data-active={idx === safeCarouselIdx ? 'true' : 'false'}
                className={`shrink-0 snap-start ${isSingle ? 'w-full' : 'w-[76%] sm:w-[66%]'}`}
              >
                {renderTileOrBlock(item, isNonCardBlock(item) ? '' : 'h-full')}
              </div>
            ))}
          </div>

          {visibleItems.length > 1 && (
            <div className="flex items-center justify-between gap-2 pt-0.5 px-1">
              <button
                type="button"
                aria-label="Previous item"
                onClick={() => goToCarouselIndex(safeCarouselIdx - 1)}
                className="tq-glass-btn w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <span
                aria-live="polite"
                data-carousel-counter="true"
                className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[var(--station-pill-bg)] border border-[var(--station-pill-border)] text-[var(--ink-secondary)]"
              >
                {safeCarouselIdx + 1} / {visibleItems.length}
              </span>

              <button
                type="button"
                aria-label="Next item"
                onClick={() => goToCarouselIndex(safeCarouselIdx + 1)}
                className="tq-glass-btn w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      );
    }

    if (layout === 'showcase') {
      const heroRaw = visibleItems[0];
      const restItems = visibleItems.slice(1);
      const heroRenderItem: LinkItem =
        !isNonCardBlock(heroRaw) && heroRaw.displayMode === 'classic'
          ? { ...heroRaw, displayMode: 'featured' }
          : heroRaw;
      const preserveOriginalHero = (candidate: LinkItem): LinkItem => {
        if (candidate.id !== heroRaw.id) return candidate;
        if (candidate === heroRenderItem) return heroRaw;
        return { ...candidate, displayMode: heroRaw.displayMode };
      };

      return (
        <div className="space-y-3">
          <div data-showcase-hero="true">
            <ContentItemRenderer
              item={heroRenderItem}
              fallbackOwnerName={fallbackOwnerName}
              onOpenEmbed={(it) => onOpenEmbed(preserveOriginalHero(it))}
              onOpenFilePreview={(it) => onOpenFilePreview(preserveOriginalHero(it))}
              onShare={(it) => onShare(preserveOriginalHero(it))}
              onCopyToast={onCopyToast}
            />
          </div>

          {restItems.length > 0 && (
            <div data-showcase-shelf="true" className="grid grid-cols-2 gap-3">
              {restItems.map((item) =>
                renderTileOrBlock(item, isNonCardBlock(item) ? 'col-span-2' : ''),
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div data-collection-track="list" className="flex flex-col gap-[14px]">
        {visibleItems.map((item) => (
          <ContentItemRenderer
            key={item.id}
            item={item}
            fallbackOwnerName={fallbackOwnerName}
            onOpenEmbed={onOpenEmbed}
            onOpenFilePreview={onOpenFilePreview}
            onShare={onShare}
            onCopyToast={onCopyToast}
          />
        ))}
      </div>
    );
  };

  return (
    <section
      aria-labelledby={hasTitle ? headingId : undefined}
      data-collection-layout={layout}
      className="flex flex-col gap-[14px]"
    >
      {hasTitle && (() => {
        const resolvedLineColor = getStationLineColorForIndex(sectionIndex, section.lineColor);
        const lineMeta = RESSHA_LINE_META[resolvedLineColor];
        return (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {section.lineCode?.trim() && (
              <span
                data-station-line-badge={section.lineCode.trim()}
                data-line-color={resolvedLineColor}
                style={{
                  backgroundColor: lineMeta.softBg,
                  borderColor: lineMeta.border,
                  color: lineMeta.ink,
                }}
                className="tq-station-badge inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold uppercase border"
              >
                LINE {section.lineCode.trim()}
              </span>
            )}
            <h3
              id={headingId}
              className="text-[14px] sm:text-[16px] font-bold text-center text-[var(--ink-primary)] tracking-[-0.01em]"
            >
              {section.title}
            </h3>
          </div>
        );
      })()}

      {renderLayoutBody()}
    </section>
  );
}
