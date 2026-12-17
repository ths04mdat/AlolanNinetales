import { useEffect, useState, type ReactNode } from 'react';
import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';

export interface SafeImageProps {
  src?: string | null;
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
 * Renders an image using sanitized + base-resolved URLs and falls back cleanly
 * to a Buttercream Aurora monogram or custom icon if missing, unsafe, or errored.
 */
export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackIcon,
  loading = 'lazy',
  draggable,
}: SafeImageProps) {
  const safeSrc = typeof src === 'string' ? sanitizeExternalUrl(src) : null;
  const resolvedSrc = safeSrc ? resolveAssetUrl(safeSrc) : null;
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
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

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      draggable={draggable}
      className={className}
      onError={() => setHasError(true)}
    />
  );
}
