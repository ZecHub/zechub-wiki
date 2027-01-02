import { cache } from "react";
import { getDictionary } from "@/lib/getDictionary";
import type { Locale } from "@/i18n/config";

type Texts = Record<string, unknown>;

const isGroup = (value: unknown): value is Texts =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The translation, with English for every text it doesn't have. What is complete
 * stays the same object: the dashboard gets the whole translation as well, and
 * the page only holds it once if both are the same.
 */
export function fillWithEnglish(english: unknown, translated: unknown): unknown {
  if (translated === undefined || translated === null) return english;
  if (!isGroup(translated) || !isGroup(english)) return translated;
  let filled = translated;
  for (const [key, text] of Object.entries(english)) {
    const value = fillWithEnglish(text, translated[key]);
    if (value !== translated[key]) filled = { ...filled, [key]: value };
  }
  return filled;
}

/**
 * All interface texts of a language, ready to use. The server sends them with
 * the page, so the browser only needs this when somebody switches the language.
 *
 * `cache` hands the layout and next-intl (src/i18n/request.ts) the same object
 * within a request. Two equal ones would both be written into the page.
 */
export const getCompleteDictionary = cache(async (locale: Locale): Promise<Texts> => {
  if (locale === "en") return getDictionary("en");
  const [english, translated] = await Promise.all([getDictionary("en"), getDictionary(locale)]);
  return fillWithEnglish(english, translated) as Texts;
});
