import { Trophy } from '../common/ChalkUiIcons';
import { getChalkMotifSpec, type ChalkMotifId } from '../../../shared/motifs';
import en from '../../i18n/en.json';
import { ChalkCloseIcon } from '../common/ChalkIcons';

export interface AdvancementPayload {
  id: string;
  tag?: string;
  title: string;
  description: string;
  motifId?: ChalkMotifId;
}

export interface AdvancementToastProps {
  advancement: AdvancementPayload | null;
  surface: 'overworld' | 'work';
  onDismiss: () => void;
  dismissLabel?: string;
  allowOnWorkTransition?: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Non-intrusive matte chalk Advancement toast.
 * Strictly suppressed on Work/Recruiter entry and under prefers-reduced-motion.
 */
export function AdvancementToast({
  advancement,
  surface,
  onDismiss,
  dismissLabel,
  allowOnWorkTransition = false,
}: AdvancementToastProps) {
  if (!advancement || (surface === 'work' && !allowOnWorkTransition) || prefersReducedMotion()) {
    return null;
  }

  const motifSpec = advancement.motifId ? getChalkMotifSpec(advancement.motifId) : null;

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="mc-voxel-panel mc-toast-enter fixed top-4 right-4 z-50 flex items-center gap-3 max-w-sm w-[calc(100vw-2rem)] p-3 border-[var(--mc-torch)] bg-[var(--chalk-card-elev)] text-[var(--chalk-white)]"
    >
      <span
        aria-hidden="true"
        className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--mc-torch)]"
      >
        {motifSpec ? (
          <img
            src={motifSpec.assetPath}
            alt=""
            className="w-7 h-7 object-contain select-none"
          />
        ) : (
          <Trophy className="w-5 h-5" weight="bold" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="mc-mono m-0 text-[11px] font-medium uppercase tracking-wider text-[var(--mc-torch)]">
          {advancement.tag ?? en.advancement.eyebrow}
        </p>
        <p className="m-0 text-sm font-semibold text-[var(--chalk-white)] truncate">
          {advancement.title}
        </p>
        <p className="m-0 text-xs text-[var(--chalk-dust)] leading-snug">
          {advancement.description}
        </p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel ?? en.advancement.dismiss}
        className="inline-flex items-center justify-center shrink-0 min-w-11 min-h-11 rounded-[var(--radius-voxel)] border border-transparent text-[var(--chalk-dust)] hover:border-[var(--chalk-line)] hover:bg-[var(--chalk-tile)] hover:text-[var(--chalk-white)] cursor-pointer transition-colors"
      >
        <ChalkCloseIcon className="w-4 h-4" />
      </button>
    </aside>
  );
}
