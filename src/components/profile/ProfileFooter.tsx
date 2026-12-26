import type { Locale } from '../../../shared/i18n';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import en from '../../i18n/en.json';
import {
  ChalkArrowUpIcon,
  ChalkPlatformIcon,
  ChalkQrIcon,
  ChalkShareIcon,
  ChalkSoundOffIcon,
  ChalkSoundOnIcon,
} from '../common/ChalkIcons';
import { LocaleSwitcher } from '../common/LocaleSwitcher';

export interface ProfileFooterProps {
  onShare: () => void;
  onOpenQr: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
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
  contactEmail = DEFAULT_CONTACT_EMAIL,
  locale = 'en',
  availableLocales = ['en'],
  onChangeLocale,
  className = '',
}: ProfileFooterProps) {
  const safeMailto =
    sanitizeExternalUrl(`mailto:${contactEmail}`) ?? `mailto:${DEFAULT_CONTACT_EMAIL}`;

  const handleBackToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      className={`w-full mt-8 pt-6 pb-10 border-t border-[var(--chalk-line)] flex flex-col items-center gap-4 text-center ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onShare}
          className="min-h-11 px-4 inline-flex items-center gap-2 text-sm font-medium rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] cursor-pointer transition-colors"
        >
          <ChalkShareIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{en.topbar.shareProfile}</span>
        </button>

        <button
          type="button"
          onClick={onOpenQr}
          className="min-h-11 px-4 inline-flex items-center gap-2 text-sm font-medium rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] cursor-pointer transition-colors"
        >
          <ChalkQrIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{en.footer.qrToggle}</span>
        </button>

        <button
          type="button"
          aria-pressed={soundEnabled}
          aria-label={en.footer.soundToggle}
          onClick={onToggleSound}
          className="min-h-11 px-4 inline-flex items-center gap-2 text-sm font-medium rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] cursor-pointer transition-colors"
        >
          {soundEnabled ? (
            <ChalkSoundOnIcon className="w-4 h-4 text-[var(--mc-torch)] shrink-0" aria-hidden={true} />
          ) : (
            <ChalkSoundOffIcon className="w-4 h-4 text-[var(--chalk-dust)] shrink-0" aria-hidden={true} />
          )}
          <span>{soundEnabled ? en.topbar.soundOn : en.topbar.soundOff}</span>
        </button>

        <button
          type="button"
          onClick={handleBackToTop}
          aria-label={en.topbar.backToTop}
          className="min-h-11 min-w-11 px-3 inline-flex items-center gap-1.5 text-sm font-medium rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
        >
          <ChalkArrowUpIcon className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{en.footer.backToTop}</span>
        </button>
      </div>

      {onChangeLocale && availableLocales.length > 1 && (
        <LocaleSwitcher
          locale={locale}
          availableLocales={availableLocales}
          onChange={onChangeLocale}
          label={en.locale.label}
        />
      )}

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--chalk-dust)]">
        <a
          href={safeMailto}
          target="_blank"
          rel="noopener noreferrer me"
          className="min-h-11 inline-flex items-center gap-1.5 px-2 text-[var(--mc-torch)] hover:underline underline-offset-2"
        >
          <ChalkPlatformIcon name="email" className="w-4 h-4 shrink-0" />
          <span>{contactEmail}</span>
        </a>
        <span>{en.footer.privacyNote}</span>
      </div>

      <p className="m-0 text-xs text-[var(--chalk-faint)] max-w-[56ch]">
        {en.footer.madeBy}
      </p>

      <p className="m-0 text-[11px] leading-relaxed text-[var(--chalk-faint)] max-w-[56ch]">
        {en.footer.disclaimer}
      </p>
    </footer>
  );
}
