import { useEffect, useState, type ReactNode } from 'react';
import { sanitizeImageUrl } from '../../../shared/sanitize';

export interface SafeImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: ReactNode;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
}

function getInitials(label: string): string {
  const words = label
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  if (words.length === 0) {
    return '?';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

/**
 * Renders validated images with an automatic `primary -> fallbackSrc -> monogram/icon` cascade.
 */
export function SafeImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  fallbackLabel,
  fallbackIcon,
  loading = 'lazy',
  decoding = 'async',
}: SafeImageProps) {
  const safePrimary = src ? sanitizeImageUrl(src) : null;
  const safeFallback = fallbackSrc ? sanitizeImageUrl(fallbackSrc) : null;

  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>(() => {
    if (safePrimary) {
      return 'primary';
    }
    if (safeFallback) {
      return 'fallback';
    }
    return 'empty';
  });

  useEffect(() => {
    if (safePrimary) {
      setStage('primary');
    } else if (safeFallback) {
      setStage('fallback');
    } else {
      setStage('empty');
    }
  }, [safePrimary, safeFallback]);

  const activeSrc =
    stage === 'primary' ? safePrimary : stage === 'fallback' ? safeFallback : null;

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        className={className}
        onError={() => {
          if (stage === 'primary' && safeFallback && safeFallback !== safePrimary) {
            setStage('fallback');
          } else {
            setStage('empty');
          }
        }}
      />
    );
  }

  const label = fallbackLabel ?? alt;
  const initials = getInitials(label);
  const decorative = alt.trim().length === 0;

  return (
    <span
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : alt}
      aria-hidden={decorative ? true : undefined}
      className={`inline-flex items-center justify-center select-none bg-[var(--chalk-tile)] text-[var(--chalk-white)] border border-[var(--chalk-line)] font-semibold ${className}`.trim()}
    >
      {fallbackIcon ?? <span className="mc-mono text-xs tracking-wider">{initials}</span>}
    </span>
  );
}
