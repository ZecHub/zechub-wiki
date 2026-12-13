export type Locale = string;

export const i18n = {
  defaultLocale: 'en' as Locale,
  locales: ['en', 'es', 'fr', 'de', 'it', 'pt', 'ar', 'zh', 'hi', 'ru', 'ja', 'ko', 'tr', 'uk', 'sw', 'yo', 'ig', 'ak', 'ee', 'id', 'el', 'fa', 'ha'] as Locale[],
} as const;
