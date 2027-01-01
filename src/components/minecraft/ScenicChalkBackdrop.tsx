import { useEffect, useRef } from 'react';

export interface ScenicChalkBackdropProps {
  surface: 'overworld' | 'work';
  intensity: 'full' | 'subtle' | 'off';
  isPreview?: boolean;
}

const AMBIENT_MOTES: ReadonlyArray<{
  left: string;
  top: string;
  delay: string;
  variant: 'creaking' | 'soul' | 'pale';
}> = [
  { left: '9%', top: '30%', delay: '0s', variant: 'creaking' },
  { left: '19%', top: '56%', delay: '-2.4s', variant: 'pale' },
  { left: '14%', top: '74%', delay: '-5.1s', variant: 'creaking' },
  { left: '84%', top: '24%', delay: '-1.7s', variant: 'soul' },
  { left: '90%', top: '52%', delay: '-3.8s', variant: 'soul' },
  { left: '78%', top: '70%', delay: '-6.2s', variant: 'pale' },
  { left: '28%', top: '18%', delay: '-4.3s', variant: 'pale' },
  { left: '70%', top: '40%', delay: '-7.4s', variant: 'soul' },
  { left: '6%', top: '46%', delay: '-3.1s', variant: 'creaking' },
  { left: '93%', top: '36%', delay: '-8.5s', variant: 'pale' },
];

/**
 * Full-bleed Pale Garden Sunset pastel-chalk backdrop with direct GPU parallax
 * (disabled on Gecko/Firefox so WebRender keeps its static backdrop cache hot during scroll),
 * surface-aware sunlit mist veil, bottom HUD scrim, and lightweight compositor-only motes.
 */
export function ScenicChalkBackdrop({
  surface,
  intensity,
  isPreview = false,
}: ScenicChalkBackdropProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (isPreview || typeof window === 'undefined') return;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isGecko = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-moz-appearance', 'none');
    if (reducedMotion || isGecko) return;

    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const shift = Math.min(28, Math.max(0, window.scrollY * 0.032));
      if (imgRef.current) {
        imgRef.current.style.transform = `translate3d(0, -${shift.toFixed(1)}px, 0) scale(1.035)`;
      }
    };

    const onScroll = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(syncScroll);
    };

    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [isPreview]);

  const posClass = isPreview ? 'absolute' : 'fixed';
  const showMotes = surface === 'overworld' && intensity !== 'off';

  return (
    <>
      <div aria-hidden="true" className={`mc-scenic-backdrop ${posClass}`}>
        <picture>
          <source media="(max-width: 768px)" srcSet="/assets/chalk/scenic-pale-garden-mobile.webp" />
          <img
            ref={imgRef}
            src="/assets/chalk/scenic-pale-garden-desktop.webp"
            alt=""
            loading="eager"
            decoding="async"
            className="mc-scenic-img select-none"
          />
        </picture>
      </div>

      <div aria-hidden="true" className={`mc-scenic-veil ${posClass}`} />

      {showMotes && (
        <div aria-hidden="true" className={`mc-ambient-motes ${posClass}`}>
          {AMBIENT_MOTES.map((mote, idx) => (
            <span
              key={idx}
              className={`mc-mote ${
                mote.variant === 'soul'
                  ? 'mc-mote-soul'
                  : mote.variant === 'pale'
                    ? 'mc-mote-pale'
                    : ''
              }`.trim()}
              style={{ left: mote.left, top: mote.top, animationDelay: mote.delay }}
            />
          ))}
        </div>
      )}

      {!isPreview && <div aria-hidden="true" className="mc-hud-bottom-scrim fixed" />}
    </>
  );
}
