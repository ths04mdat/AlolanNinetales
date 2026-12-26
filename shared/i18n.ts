export const SUPPORTED_LOCALES = ['en', 'vi', 'de'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export type OptionalTranslations = Partial<Record<'vi' | 'de', string>>;

export function resolveLocalizedText(
  base: string,
  translations?: OptionalTranslations,
  locale: Locale = 'en',
): string {
  if (locale === 'en' || !translations) {
    return base;
  }
  const candidate = translations[locale];
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate;
  }
  return base;
}
