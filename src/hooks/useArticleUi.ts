"use client";

import { useLanguage } from "@/context/LanguageContext";

/** Shared labels for article widgets; untranslated locales retain English. */
export function useArticleUi() {
  const { t, locale } = useLanguage();
  const ui = (key: string, fallback: string, values: Record<string, string | number> = {}) => {
    let label: string = t.articleUi?.labels?.[key] ?? fallback;
    for (const [name, value] of Object.entries(values)) {
      label = label.replaceAll(`{${name}}`, String(value));
    }
    return label;
  };
  return { ui, locale };
}
