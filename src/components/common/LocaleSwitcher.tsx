import type { Locale } from '../../../shared/i18n';

export interface LocaleSwitcherProps {
  locale: Locale;
  availableLocales: readonly Locale[];
  onChange: (locale: Locale) => void;
  label?: string;
  className?: string;
}

const LOCALE_LABELS: Record<Locale, string> = {
  en: 'EN',
  vi: 'VI',
  de: 'DE',
};

/**
 * Compact `EN | VI | DE` switcher that stays completely hidden until more than one locale is enabled.
 */
export function LocaleSwitcher({
  locale,
  availableLocales,
  onChange,
  label = 'Language',
  className = '',
}: LocaleSwitcherProps) {
  if (availableLocales.length <= 1) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex items-center gap-1 p-1 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border border-[var(--chalk-line)] ${className}`.trim()}
    >
      {availableLocales.map((item) => {
        const active = item === locale;
        return (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-pressed={active}
            className={`min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center mc-mono text-xs font-semibold rounded-[var(--radius-voxel)] transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)]'
                : 'bg-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)] border border-transparent'
            }`}
          >
            {LOCALE_LABELS[item]}
          </button>
        );
      })}
    </div>
  );
}
