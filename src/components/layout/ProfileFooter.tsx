import { AlolanFoxFooterDivider } from '../icons/AlolanNinetalesArt';
import { AlolanCrestIcon } from '../icons/BrandIcons';

export interface ProfileFooterProps {
  displayName: string;
  snowEnabled: boolean;
  onOpenShare: () => void;
  onOpenQr: () => void;
  onToggleSnow: () => void;
  onOpenAbout: () => void;
}

/**
 * Personalized Buttercream Aurora card footer with Alolan Ninetales fox medallion divider,
 * Share CTA, compact utility actions, and understated #038 whisper (zero third-party branding).
 */
export function ProfileFooter({
  displayName,
  snowEnabled,
  onOpenShare,
  onOpenQr,
  onToggleSnow,
  onOpenAbout,
}: ProfileFooterProps) {
  const cleanName = displayName.trim();
  const shareLabel = cleanName ? `Share ${cleanName}'s Page` : 'Share Page';

  return (
    <footer className="mt-8 pb-2 flex flex-col items-center gap-4 text-center">
      <AlolanFoxFooterDivider />

      <button
        type="button"
        onClick={onOpenShare}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FFFDF7] hover:bg-gradient-to-r hover:from-[#FFF8E0] hover:to-[#EAF6FD] border border-[rgba(216,198,152,0.92)] shadow-[0_8px_22px_rgba(84,66,36,0.1)] hover:shadow-[0_10px_26px_rgba(84,66,36,0.14)] text-[14px] font-semibold text-[var(--ink-primary)] transition-all cursor-pointer"
      >
        <AlolanCrestIcon className="w-4 h-4 text-[#5B7E96]" aria-hidden="true" />
        <span>{shareLabel}</span>
      </button>

      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--ink-secondary)]">
        <button
          type="button"
          onClick={onOpenQr}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.4)] transition-colors cursor-pointer"
        >
          QR Code
        </button>
        <span aria-hidden="true" className="opacity-60">
          •
        </span>
        <button
          type="button"
          aria-pressed={snowEnabled}
          onClick={onToggleSnow}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.4)] transition-colors cursor-pointer"
        >
          Snowfall
        </button>
        <span aria-hidden="true" className="opacity-60">
          •
        </span>
        <button
          type="button"
          onClick={onOpenAbout}
          className="px-1.5 py-0.5 rounded-full hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.4)] transition-colors cursor-pointer"
        >
          About
        </button>
      </div>

      <p className="text-[11px] tracking-[0.08em] uppercase text-[var(--ink-secondary)]/75">
        #038 · Alolan Ninetales
      </p>
    </footer>
  );
}
