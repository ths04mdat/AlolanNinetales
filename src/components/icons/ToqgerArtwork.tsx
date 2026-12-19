import { resolveAssetUrl } from '../../lib/configValidation';

export interface ToqgerArtworkProps {
  className?: string;
}

/**
 * Rounded pastel buttercream-gold ToQGer Express Locomotive crest emblem.
 * Used in TopBar, Footer CTA, section dividers, and Rainbow Line Studio header.
 */
export function ToqgerCrestIcon({ className = 'w-5 h-5' }: ToqgerArtworkProps) {
  return (
    <img
      src={resolveAssetUrl('./assets/toqger/crest-express.png')}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="eager"
      data-icon="toqger-express-crest"
      className={`object-contain select-none pointer-events-none ${className}`.trim()}
    />
  );
}

/**
 * Left desktop flanking illustration: pastel Red Steam + Golden Hyper carriage
 * gliding gently upward along a curved Rainbow Line track through cream clouds.
 */
export function ToqgerLeftFlankArt({ className = '' }: ToqgerArtworkProps) {
  return (
    <img
      src={resolveAssetUrl('./assets/toqger/flank-steam-express.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="lazy"
      data-toqger-art="flank-left"
      className={`pointer-events-none select-none object-contain ${className}`.trim()}
    />
  );
}

/**
 * Right desktop flanking illustration: pastel Blue & Mint express convoy
 * cruising along a curved Rainbow Line track with warm buttercream clouds.
 */
export function ToqgerRightFlankArt({ className = '' }: ToqgerArtworkProps) {
  return (
    <img
      src={resolveAssetUrl('./assets/toqger/flank-shinkansen-convoy.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="lazy"
      data-toqger-art="flank-right"
      className={`pointer-events-none select-none object-contain ${className}`.trim()}
    />
  );
}

/**
 * Symmetric pastel Rainbow Line station arch tucked softly behind the profile header avatar.
 */
export function ToqgerHeaderArchArt({ className = '' }: ToqgerArtworkProps) {
  return (
    <img
      src={resolveAssetUrl('./assets/toqger/header-rainbow-arch.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="eager"
      data-toqger-art="header-arch"
      className={`pointer-events-none select-none object-contain ${className}`.trim()}
    />
  );
}

/**
 * Charming miniature 3-car pastel express train centered between subtle
 * buttercream-gold hairline tracks above the footer Share CTA.
 */
export function ToqgerFooterTrainDivider({ className = '' }: ToqgerArtworkProps) {
  return (
    <div
      aria-hidden="true"
      data-toqger-art="footer-divider"
      className={`pointer-events-none select-none w-full max-w-[340px] flex items-center gap-3 ${className}`.trim()}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--color-border-default)] to-[var(--primitive-color-ressha-gold-mid)]/80" />
      <img
        src={resolveAssetUrl('./assets/toqger/footer-mini-train.webp')}
        alt=""
        draggable={false}
        loading="lazy"
        className="h-9 sm:h-10 w-auto shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(92,70,36,0.08)]"
      />
      <span className="h-px flex-1 bg-gradient-to-r from-[var(--primitive-color-ressha-gold-mid)]/80 via-[var(--color-border-default)] to-transparent" />
    </div>
  );
}

/**
 * Framed storybook Canva-vector illustration of the "Rainbow Line Grand Terminal"
 * showcased inside StationPassModal.
 */
export function ToqgerTerminalPortrait({ className = '' }: ToqgerArtworkProps) {
  return (
    <div
      aria-hidden="true"
      data-toqger-art="modal-portrait"
      className={`pointer-events-none select-none relative rounded-[20px] border border-[var(--color-border-default)] bg-gradient-to-b from-[#FFF8E2] via-[#FFFDF6] to-[#FAEDC8]/90 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(92,70,36,0.09)] overflow-hidden ${className}`.trim()}
    >
      <div className="relative rounded-[14px] border border-[var(--color-border-default)]/70 overflow-hidden aspect-[7/4] bg-[#FFF8E2]">
        <img
          src={resolveAssetUrl('./assets/toqger/about-rainbow-terminal.webp')}
          alt=""
          draggable={false}
          loading="lazy"
          className="w-full h-full object-cover block"
        />
      </div>
    </div>
  );
}
