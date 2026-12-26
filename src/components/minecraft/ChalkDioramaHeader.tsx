export interface ChalkDioramaHeaderProps {
  surface: 'overworld' | 'work';
  intensity: 'full' | 'subtle' | 'off';
  className?: string;
}

/**
 * Surface-aware chalk diorama accent:
 * - Overworld + full: powdery-chalk floating island banner.
 * - Subtle or Work: minimal voxel corner chalk ticks only.
 * - Off: renders nothing.
 */
export function ChalkDioramaHeader({
  surface,
  intensity,
  className = '',
}: ChalkDioramaHeaderProps) {
  if (intensity === 'off') {
    return null;
  }

  if (surface === 'overworld' && intensity === 'full') {
    return (
      <div
        aria-hidden="true"
        className={`relative w-full overflow-hidden rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-card)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] ${className}`.trim()}
      >
        <img
          src="/assets/chalk/diorama-overworld.webp"
          alt=""
          loading="eager"
          decoding="async"
          className="block w-full h-36 sm:h-44 object-cover object-center select-none pointer-events-none"
        />
        <span
          data-chalk-tick="tl"
          className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-[var(--mc-torch)]"
        />
        <span
          data-chalk-tick="tr"
          className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-[var(--mc-torch)]"
        />
      </div>
    );
  }

  const tickColor =
    surface === 'work' ? 'border-[var(--chalk-border)]' : 'border-[var(--mc-torch)]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative w-full h-6 ${className}`.trim()}
    >
      <span
        data-chalk-tick="tl"
        className={`absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 ${tickColor}`}
      />
      <span
        data-chalk-tick="tr"
        className={`absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 ${tickColor}`}
      />
      <span
        data-chalk-tick="bl"
        className={`absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l ${tickColor} opacity-75`}
      />
      <span
        data-chalk-tick="br"
        className={`absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r ${tickColor} opacity-75`}
      />
    </div>
  );
}
