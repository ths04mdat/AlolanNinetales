import type { Locale } from '../../../shared/i18n';
import en from '../../i18n/en.json';
import { ChalkQrIcon, ChalkShareIcon, ChalkSoundOffIcon, ChalkSoundOnIcon } from '../common/ChalkIcons';
import { LocaleSwitcher } from '../common/LocaleSwitcher';
import { PortalSwitch } from '../minecraft/PortalSwitch';

export interface TopBarProps {
  surface: 'overworld' | 'work';
  showPortalSwitch?: boolean;
  onSwitchSurface?: (next: 'overworld' | 'work') => void;
  locale?: Locale;
  availableLocales?: readonly Locale[];
  onChangeLocale?: (locale: Locale) => void;
  onShareProfile: () => void;
  onOpenQr?: () => void;
  soundEnabled?: boolean;
  showSoundToggle?: boolean;
  onToggleSound?: () => void;
  sticky?: boolean;
  className?: string;
}

export function TopBar({
  surface,
  showPortalSwitch = true,
  onSwitchSurface,
  locale = 'en',
  availableLocales = ['en'],
  onChangeLocale,
  onShareProfile,
  onOpenQr,
  soundEnabled = false,
  showSoundToggle = false,
  onToggleSound,
  sticky = true,
  className = '',
}: TopBarProps) {
  return (
    <header
      className={`${sticky ? 'sticky top-0 z-30' : 'relative'} w-full bg-[var(--chalk-board)] border-b border-[var(--chalk-line)] ${className}`.trim()}
    >
      <div className="mx-auto w-full max-w-[var(--layout-feed-max-width)] px-4 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center min-w-0">
          {showPortalSwitch && onSwitchSurface ? (
            <PortalSwitch
              surface={surface}
              soundEnabled={soundEnabled}
              onSwitch={onSwitchSurface}
            />
          ) : (
            <span className="mc-mono text-xs text-[var(--chalk-dust)] truncate">
              ths04.id.vn
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onChangeLocale && availableLocales.length > 1 && (
            <LocaleSwitcher
              locale={locale}
              availableLocales={availableLocales}
              onChange={onChangeLocale}
              label={en.locale.label}
              className="hidden sm:inline-flex"
            />
          )}

          {showSoundToggle && onToggleSound && (
            <button
              type="button"
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? en.topbar.soundOn : en.topbar.soundOff}
              title={soundEnabled ? en.topbar.soundOn : en.topbar.soundOff}
              onClick={onToggleSound}
              className="min-w-11 min-h-11 w-11 h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
            >
              {soundEnabled ? (
                <ChalkSoundOnIcon className="w-5 h-5 text-[var(--mc-torch)]" aria-hidden={true} />
              ) : (
                <ChalkSoundOffIcon className="w-5 h-5" aria-hidden={true} />
              )}
            </button>
          )}

          {onOpenQr && (
            <button
              type="button"
              aria-label={en.topbar.qrCard}
              title={en.topbar.qrCard}
              onClick={onOpenQr}
              className="min-w-11 min-h-11 w-11 h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
            >
              <ChalkQrIcon className="w-5 h-5" aria-hidden={true} />
            </button>
          )}

          <button
            type="button"
            aria-label={en.topbar.shareProfile}
            title={en.topbar.shareProfile}
            onClick={onShareProfile}
            className="min-w-11 min-h-11 w-11 h-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] text-[var(--chalk-white)] hover:border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] cursor-pointer transition-colors"
          >
            <ChalkShareIcon className="w-5 h-5" aria-hidden={true} />
          </button>
        </div>
      </div>
    </header>
  );
}
