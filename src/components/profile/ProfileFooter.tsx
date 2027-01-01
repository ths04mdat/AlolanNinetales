import { Suspense, lazy } from 'react';
import type { Locale } from '../../../shared/i18n';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';
import {
  ChalkArrowUpIcon,
  ChalkPlatformIcon,
  ChalkQrIcon,
  ChalkShareIcon,
  ChalkSoundOffIcon,
  ChalkSoundOnIcon,
} from '../common/ChalkIcons';

const LocaleSwitcher = lazy(() =>
  import('../common/LocaleSwitcher').then((m) => ({ default: m.LocaleSwitcher })),
);

export interface ProfileFooterProps {
  onShare: () => void;
  onOpenQr: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenOfficialOst?: () => void;
  contactEmail?: string;
  locale?: Locale;
  availableLocales?: readonly Locale[];
  onChangeLocale?: (locale: Locale) => void;
  className?: string;
}

const DEFAULT_CONTACT_EMAIL = 'contact@ths04.id.vn';

export function ProfileFooter({
  onShare,
  onOpenQr,
  soundEnabled,
  onToggleSound,
  onOpenOfficialOst,
  contactEmail = DEFAULT_CONTACT_EMAIL,
  locale = 'en',
  availableLocales = ['en'],
  onChangeLocale,
  className = '',
}: ProfileFooterProps) {
  const dict = useI18n();
  const safeMailto =
    sanitizeExternalUrl(`mailto:${contactEmail}`) ?? `mailto:${DEFAULT_CONTACT_EMAIL}`;

  const handleBackToTop = () => {
    playChalkTap('pageFlip', soundEnabled);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      className={`w-full mt-4 pb-40 sm:pb-44 flex flex-col items-center text-center ${className}`.trim()}
    >
      <div className="mc-voxel-panel mc-glass-lilac w-full px-4 py-5 flex flex-col items-center gap-3.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onShare}
            className="mc-stained-chip mc-glass-pink min-h-11 px-3.5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-[var(--radius-voxel)] text-[var(--chalk-white)] hover:border-[var(--mc-redstone)] cursor-pointer transition-colors"
          >
            <ChalkShareIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span className="relative z-[1]">{dict.topbar.shareProfile}</span>
          </button>

          <button
            type="button"
            onClick={onOpenQr}
            className="mc-stained-chip mc-glass-sky min-h-11 px-3.5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-[var(--radius-voxel)] text-[var(--chalk-white)] hover:border-[var(--mc-diamond)] cursor-pointer transition-colors"
          >
            <ChalkQrIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span className="relative z-[1]">{dict.footer.qrToggle}</span>
          </button>

          <button
            type="button"
            aria-pressed={soundEnabled}
            aria-label={dict.footer.soundToggle}
            onClick={onToggleSound}
            className="mc-stained-chip mc-glass-amber min-h-11 px-3.5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-[var(--radius-voxel)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
          >
            {soundEnabled ? (
              <ChalkSoundOnIcon className="w-4 h-4 text-[var(--mc-torch)] shrink-0" aria-hidden={true} />
            ) : (
              <ChalkSoundOffIcon className="w-4 h-4 text-[var(--chalk-dust)] shrink-0" aria-hidden={true} />
            )}
            <span className="relative z-[1]">{soundEnabled ? dict.topbar.soundOn : dict.topbar.soundOff}</span>
          </button>

          {onOpenOfficialOst && (
            <button
              type="button"
              onClick={onOpenOfficialOst}
              className="mc-stained-chip mc-glass-soul min-h-11 pl-2 pr-3.5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-[var(--radius-voxel)] text-[var(--mc-diamond)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
            >
              <span aria-hidden="true" data-size="xs" className="mc-item-frame-mini w-6 h-6">
                <img src="/assets/chalk/motifs/jukebox-disc.webp" alt="" className="w-full h-full object-contain" />
              </span>
              <span className="relative z-[1]">{dict.hotbar.openOfficialOst}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleBackToTop}
            aria-label={dict.topbar.backToTop}
            className="mc-stained-chip mc-glass-lime min-h-11 min-w-11 px-3 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold rounded-[var(--radius-voxel)] text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:border-[var(--mc-grass)] cursor-pointer transition-colors"
          >
            <ChalkArrowUpIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span className="relative z-[1]">{dict.footer.backToTop}</span>
          </button>
        </div>

        {onChangeLocale && availableLocales.length > 1 && (
          <Suspense fallback={null}>
            <LocaleSwitcher
              locale={locale}
              availableLocales={availableLocales}
              onChange={onChangeLocale}
              label={dict.locale.label}
            />
          </Suspense>
        )}

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--chalk-dust)]">
          <a
            href={safeMailto}
            target="_blank"
            rel="noopener noreferrer me"
            className="min-h-11 inline-flex items-center gap-1.5 px-2 font-semibold text-[var(--mc-torch)] hover:underline underline-offset-2"
          >
            <ChalkPlatformIcon name="email" className="w-4 h-4 shrink-0" />
            <span>{contactEmail}</span>
          </a>
          <span>{dict.footer.privacyNote}</span>
        </div>

        <p className="m-0 text-xs text-[var(--chalk-faint)] max-w-[56ch]">
          {dict.footer.madeBy}
        </p>

        <p className="m-0 text-[11px] leading-relaxed text-[var(--chalk-faint)] max-w-[56ch]">
          {dict.footer.disclaimer}
        </p>
      </div>
    </footer>
  );
}
