import { ToqgerCrestIcon } from '../icons/BrandIcons';
import { ToqgerFooterTrainDivider } from '../icons/ToqgerArtwork';

export interface ProfileFooterProps {
  displayName: string;
  atmosphereEnabled: boolean;
  onOpenShare: () => void;
  onOpenQr: () => void;
  onToggleAtmosphere: () => void;
  onOpenAbout: () => void;
}

/**
 * Personalized Buttercream Rainbow Line footer with miniature 3-car express train divider,
 * Share CTA, compact utility actions, and understated Super Sentai #36 whisper.
 */
export function ProfileFooter({
  displayName,
  atmosphereEnabled,
  onOpenShare,
  onOpenQr,
  onToggleAtmosphere,
  onOpenAbout,
}: ProfileFooterProps) {
  const cleanName = displayName.trim();
  const shareLabel = cleanName ? `Share ${cleanName}'s Page` : 'Share Page';

  return (
    <footer className="mt-8 pb-2 flex flex-col items-center gap-4 text-center">
      <ToqgerFooterTrainDivider />

      <button
        type="button"
        onClick={onOpenShare}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FFFDF6] hover:bg-gradient-to-r hover:from-[#FFF8E2] hover:to-[#FADCE7]/60 border border-[var(--color-border-default)] shadow-[0_8px_22px_rgba(92,70,36,0.1)] hover:shadow-[0_10px_26px_rgba(92,70,36,0.14)] text-[14px] font-semibold text-[var(--ink-primary)] transition-all cursor-pointer"
      >
        <ToqgerCrestIcon className="w-5 h-5" />
        <span>{shareLabel}</span>
      </button>

      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--ink-secondary)]">
        <button
          type="button"
          onClick={onOpenQr}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/50 transition-colors cursor-pointer"
        >
          QR Code
        </button>
        <span aria-hidden="true" className="opacity-60">
          •
        </span>
        <button
          type="button"
          aria-pressed={atmosphereEnabled}
          onClick={onToggleAtmosphere}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/50 transition-colors cursor-pointer"
        >
          Steam
        </button>
        <span aria-hidden="true" className="opacity-60">
          •
        </span>
        <button
          type="button"
          onClick={onOpenAbout}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/50 transition-colors cursor-pointer"
        >
          About
        </button>
      </div>

      <p className="tq-station-badge text-[10px] sm:text-[11px] uppercase text-[var(--ink-secondary)]/80">
        Rainbow Line #36 · Ressha Express
      </p>
    </footer>
  );
}
