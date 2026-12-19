import { ShareIcon, ToqgerCrestIcon } from '../icons/BrandIcons';

export interface TopBarProps {
  onOpenAbout: () => void;
  onOpenShare: () => void;
  className?: string;
}

/**
 * Floating 2-button top bar positioned over the profile card top corners:
 * left pastel ToQGer Express crest (`About & Theme`) + right circular Share button.
 */
export function TopBar({
  onOpenAbout,
  onOpenShare,
  className = 'pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between px-3.5 pt-4 sm:px-6 sm:pt-5',
}: TopBarProps) {
  return (
    <div className={className}>
      <button
        type="button"
        onClick={onOpenAbout}
        aria-label="About & Theme"
        title="About & Theme"
        style={{ backgroundColor: 'var(--crest-btn-bg)' }}
        className="pointer-events-auto tq-glass-btn w-10 h-10 rounded-[16px] flex items-center justify-center cursor-pointer"
      >
        <ToqgerCrestIcon className="w-6 h-6" />
      </button>

      <button
        type="button"
        onClick={onOpenShare}
        aria-label="Share profile"
        title="Share profile"
        className="pointer-events-auto tq-glass-btn w-10 h-10 rounded-full flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
      >
        <ShareIcon className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}
