import { useEffect, useState } from 'react';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import {
  CardBottomChin,
  CardFooterMeta,
  getSafeSubUrl,
  isResshaAssetUrl,
  resolveCardMediaItems,
} from './cardShared';
import type { DisplayCardProps } from './types';

/**
 * `single` display mode (Pro unlocked):
 * centered 1:1 spotlight media viewport with interactive dot pager when multiple posts
 * are attached, dynamic caption/title chin, and isolated 3-dot Share button.
 */
export function SingleSpotlightCard({
  item,
  onActivate,
  onShare,
  badgeText,
  footerMeta,
}: DisplayCardProps) {
  const posts = resolveCardMediaItems(item);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex((prev) => (posts.length > 0 ? Math.min(prev, posts.length - 1) : 0));
  }, [posts.length]);

  const safeIndex = posts.length > 0 ? Math.min(activeIndex, posts.length - 1) : 0;
  const currentPost = posts[safeIndex];
  const currentSubUrl = getSafeSubUrl(currentPost?.url);

  return (
    <div
      data-display-mode="single"
      data-active-index={safeIndex}
      className="tq-item-surface relative rounded-[28px] border-[var(--item-border)] bg-[var(--item-bg)] overflow-hidden"
    >
      <div className="p-[14px] pb-1.5 flex flex-col items-center">
        <button
          type="button"
          data-spotlight-viewport="true"
          onClick={() => onActivate(item, currentSubUrl)}
          className="w-full max-w-[320px] aspect-square mx-auto rounded-[20px] overflow-hidden border border-[rgba(216,198,152,0.72)] bg-[#FFFDF4] shadow-sm cursor-pointer block"
        >
          <SafeImage
            src={currentPost?.imageUrl ?? ''}
            fallbackSrc={safeIndex === 0 && !item.mediaItems?.length ? item.fallbackThumbnailUrl : undefined}
            alt={currentPost?.caption || item.title}
            fallbackLabel={currentPost?.caption || item.title}
            fallbackIcon={
              item.icon ? (
                <PlatformIcon name={item.icon} className="w-10 h-10 opacity-80" />
              ) : undefined
            }
            className={`w-full h-full ${
              isResshaAssetUrl(currentPost?.imageUrl) ? 'object-contain p-2 bg-[#FFF8E2]' : 'object-cover'
            }`}
          />
        </button>
      </div>

      {posts.length > 1 && (
        <div className="px-4 pt-1 flex items-center justify-center">
          <div
            role="group"
            aria-label="Spotlight post pagination"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[rgba(255,253,247,0.88)] border border-[rgba(216,198,152,0.72)]"
          >
            {posts.map((post, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={post.id ?? `${item.id}-post-${idx}`}
                  type="button"
                  aria-label={`View post ${idx + 1}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    isActive
                      ? 'w-5 bg-[var(--ink-primary)]'
                      : 'w-2 bg-[rgba(102,91,76,0.34)] hover:bg-[rgba(102,91,76,0.58)]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      <CardBottomChin
        item={item}
        subtitleOverride={currentPost?.caption?.trim() || item.subtitle}
        badgeText={badgeText}
        onActivate={() => onActivate(item, currentSubUrl)}
        onShare={() => onShare(item)}
      />

      <CardFooterMeta footerMeta={footerMeta} />
    </div>
  );
}
