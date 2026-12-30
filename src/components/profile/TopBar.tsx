import { Suspense, lazy } from 'react';
import type { Locale } from '../../../shared/i18n';
import { useI18n } from '../../lib/i18nContext';
import { PortalSwitch } from '../minecraft/PortalSwitch';

const LocaleSwitcher = lazy(() =>
  import('../common/LocaleSwitcher').then((m) => ({ default: m.LocaleSwitcher })),
);

export interface TopBarProps {
  surface: 'overworld' | 'work';
  showPortalSwitch?: boolean;
  onSwitchSurface?: (next: 'overworld' | 'work') => void;
  locale?: Locale;
  availableLocales?: readonly Locale[];
  onChangeLocale?: (locale: Locale) => void;
  onShareProfile?: () => void;
  onOpenQr?: () => void;
  soundEnabled?: boolean;
  showSoundToggle?: boolean;
  onToggleSound?: () => void;
  sticky?: boolean;
  className?: string;
}

/**
 * Dedicated floating Blue Chalk Minecraft Bossbar header.
 * Sound, QR, and Share actions live in ProfileFooter so the header stays
 * focused on the full-width Boss encounter switcher.
 */
export function TopBar({
  surface,
  showPortalSwitch = true,
  onSwitchSurface,
  locale = 'en',
  availableLocales = ['en'],
  onChangeLocale,
  soundEnabled = false,
  sticky = true,
  className = '',
}: TopBarProps) {
  const dict = useI18n();
  const hasLocaleSwitch = Boolean(onChangeLocale && availableLocales.length > 1);

  return (
    <header
      className={`${sticky ? 'sticky top-0 z-30' : 'relative'} w-full px-3 sm:px-4 pt-2.5 ${className}`.trim()}
    >
      <div className="mc-voxel-panel mc-glass-sky mc-bossbar-shell mx-auto w-full max-w-[var(--layout-feed-max-width)] px-2.5 sm:px-3.5 py-2 flex items-center justify-center gap-2">
        <div className="flex items-center flex-1 min-w-0">
          {showPortalSwitch && onSwitchSurface ? (
            <PortalSwitch
              surface={surface}
              soundEnabled={soundEnabled}
              onSwitch={onSwitchSurface}
            />
          ) : (
            <span className="mc-mono text-xs text-[var(--mc-boss-blue-ink)] px-2 mx-auto truncate">
              ths04.id.vn
            </span>
          )}
        </div>

        {hasLocaleSwitch && onChangeLocale && (
          <div className="shrink-0">
            <Suspense fallback={null}>
              <LocaleSwitcher
                locale={locale}
                availableLocales={availableLocales}
                onChange={onChangeLocale}
                label={dict.locale.label}
                className="inline-flex"
              />
            </Suspense>
          </div>
        )}
      </div>
    </header>
  );
}
