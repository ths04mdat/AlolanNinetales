import { Trophy } from '../modals/modalIcons';
import { getChalkMotifSpec, type ChalkMotifId } from '../../../shared/motifs';
import { useI18n } from '../../lib/i18nContext';
import { ChalkCloseIcon } from '../common/ChalkIcons';

export interface AdvancementPayload {
  id: string;
  tag?: string;
  title: string;
  description: string;
  motifId?: ChalkMotifId;
  /** True for repeatable action feedback (e.g., Copy Link, Now Playing). */
  repeatable?: boolean;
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
 * Dusk Pale-Bark Minecraft Advancement Toast.
 * - Desktop: top-right corner (`sm:top-4 sm:right-4`).
 * - Mobile: safely below floating TopBar (`top-[4.5rem] left-1/2 -translate-x-1/2`).
 * - Suppressed on direct Work/Recruiter entry (unless explicit action feedback or portal transition).
 * - Under `prefers-reduced-motion`: suppresses explorer popups, renders repeatable action feedback statically.
 */
export function AdvancementToast({
  advancement,
  surface,
  onDismiss,
  dismissLabel,
  allowOnWorkTransition = false,
}: AdvancementToastProps) {
  const dict = useI18n();
  const reducedMotion = prefersReducedMotion();

  if (!advancement) return null;
  if (surface === 'work' && !allowOnWorkTransition && !advancement.repeatable) return null;
  if (reducedMotion && !advancement.repeatable) return null;

  const motifSpec = advancement.motifId ? getChalkMotifSpec(advancement.motifId) : null;

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`mc-dusk-pill ${
        reducedMotion ? '' : 'mc-toast-enter'
      } fixed top-[5.25rem] left-1/2 -translate-x-1/2 sm:top-4 sm:right-5 sm:left-auto sm:translate-x-0 z-50 flex items-center gap-3.5 w-[calc(100vw-1.5rem)] sm:w-auto sm:min-w-[340px] sm:max-w-[min(460px,calc(100vw-2rem))] px-3.5 py-3`.trim()}
    >
      <span
        aria-hidden="true"
        data-size="sm"
        className="mc-item-frame-mini w-11 h-11 text-[var(--mc-gold-heart-pastel)]"
      >
        {motifSpec ? (
          <img
            src={motifSpec.assetPath}
            alt=""
            className="w-full h-full object-contain select-none"
          />
        ) : (
          <Trophy className="w-5 h-5" weight="bold" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="mc-mono m-0 text-[11px] font-semibold uppercase tracking-wider text-[var(--mc-creaking-pastel)]">
          {advancement.tag ?? dict.advancement.eyebrow}
        </p>
        <p className="m-0 text-sm sm:text-[15px] font-semibold leading-snug text-[var(--ink-on-dusk)]">
          {advancement.title}
        </p>
        <p className="m-0 mt-0.5 text-xs text-[var(--ink-on-dusk)] opacity-85 leading-snug">
          {advancement.description}
        </p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel ?? dict.advancement.dismiss}
        className="inline-flex items-center justify-center shrink-0 min-w-11 min-h-11 rounded-[var(--radius-voxel)] border border-transparent text-[var(--ink-on-dusk)] opacity-80 hover:opacity-100 hover:border-[var(--mc-creaking-pastel)] hover:bg-[var(--hud-slot-inner)] cursor-pointer transition-colors"
      >
        <ChalkCloseIcon className="w-4 h-4" />
      </button>
    </aside>
  );
}
