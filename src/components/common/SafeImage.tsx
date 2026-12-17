import { useEffect, useState, type ReactNode } from 'react';
import { resolveAssetUrl, sanitizeImageUrl } from '../../lib/configValidation';

export interface SafeImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: ReactNode;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
}

function getMonogram(source: string): string {
  const words = source
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'AN';
  if (words.length === 1) {
    const chars = Array.from(words[0]);
    return (chars[0] ?? 'A').toLocaleUpperCase();
  }

  const first = Array.from(words[0])[0] ?? '';
  const second = Array.from(words[1])[0] ?? '';
  return `${first}${second}`.toLocaleUpperCase();
}

/**
 * Renders an image using sanitized + base-resolved URLs, falling back seamlessly to
 * `fallbackSrc` (e.g., local `./assets/media/...`) and then to a Buttercream Aurora monogram or icon.
 */
export function SafeImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  fallbackLabel,
  fallbackIcon,
  loading = 'lazy',
  draggable,
}: SafeImageProps) {
  const safePrimary = typeof src === 'string' ? sanitizeImageUrl(src) : null;
  const resolvedPrimary = safePrimary ? resolveAssetUrl(safePrimary) : null;

  const safeFallback = typeof fallbackSrc === 'string' ? sanitizeImageUrl(fallbackSrc) : null;
  const resolvedFallbackRaw = safeFallback ? resolveAssetUrl(safeFallback) : null;
  const resolvedFallback =
    resolvedFallbackRaw && resolvedFallbackRaw !== resolvedPrimary ? resolvedFallbackRaw : null;

  const [primaryError, setPrimaryError] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  useEffect(() => {
    setPrimaryError(false);
    setFallbackError(false);
  }, [resolvedPrimary, resolvedFallback]);

  const activeSrc =
    resolvedPrimary && !primaryError
      ? resolvedPrimary
      : resolvedFallback && !fallbackError
        ? resolvedFallback
        : null;

  if (!activeSrc) {
    const monogram = getMonogram(fallbackLabel || alt || 'AN');
    const decorative = alt.trim().length === 0;

    return (
      <div
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : alt}
        aria-hidden={decorative ? true : undefined}
        data-fallback="true"
        className={`flex items-center justify-center overflow-hidden select-none bg-gradient-to-br from-[#FFF8E0] via-[#FFFDF4] to-[#D6EEFC] text-[#4A6B82] ${className}`.trim()}
      >
        {fallbackIcon ?? (
          <span
            aria-hidden="true"
            className="font-semibold tracking-tight leading-none text-xs sm:text-sm"
          >
            {monogram}
          </span>
        )}
      </div>
    );
  }

  const usingFallback = activeSrc === resolvedFallback;

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      draggable={draggable}
      className={className}
      onError={() => {
        if (!usingFallback && resolvedPrimary) {
          setPrimaryError(true);
        } else {
          setFallbackError(true);
        }
      }}
    />
  );
}
