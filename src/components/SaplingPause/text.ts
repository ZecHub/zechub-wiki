import { routing } from "@/i18n/routing";
import { getDictionary } from "@/lib/getDictionary";
import { NU8_DAY, SAPLING_PAUSE, type Shown } from "@/lib/saplingPause/status";
import type english from "../../../dictionaries/en.json";

/** The texts about the pause in one language, with the dates filled in. */
export type SaplingCopy = (typeof english)["sapling"];

/** As on the rest of the site, a text that a language misses shows in English. */
export function inEnglishWhereMissing<Texts>(inEnglish: Texts, translated: unknown): Texts {
  if (typeof inEnglish === "string") return (typeof translated === "string" && translated ? translated : inEnglish) as Texts;
  const own = (translated ?? {}) as Record<string, unknown>;
  const texts = Object.entries(inEnglish as object).map(([key, text]) => [key, inEnglishWhereMissing(text, own[key])]);
  return (Array.isArray(inEnglish) ? texts.map(([, text]) => text) : Object.fromEntries(texts)) as Texts;
}

/** "12 January 2027". Digits and calendar are the ones the site uses everywhere. */
export function formatDay(day: string, locale: string): string {
  const parts = new Intl.DateTimeFormat(`${locale === "en" ? "en-GB" : locale}-u-ca-gregory-nu-latn`, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(new Date(day));
  // Russian and Ukrainian add "г." and "р." after the year, which would end a sentence twice.
  if (/\.$/.test(parts.at(-1)!.value)) parts.pop();
  return parts.map(({ value }) => value).join("");
}

export function fillDates(copy: SaplingCopy, locale: string): SaplingCopy {
  const days: Record<string, string> = {
    date: SAPLING_PAUSE.pause,
    votes: SAPLING_PAUSE.votesEnd,
    checked: SAPLING_PAUSE.checked,
    upgrade: NU8_DAY,
  };
  return JSON.parse(
    JSON.stringify(copy).replace(/\{(date|votes|checked|upgrade)\}/g, (_, name: string) => formatDay(days[name], locale)),
  );
}

/** The one sentence that says it all: under the title, in search results and in the calendar. */
export const leadOf = ({ intro, status }: SaplingCopy, stage: Shown) => (stage === "proposed" ? intro : status.text[stage]);

export async function getSaplingCopy(locale: string): Promise<SaplingCopy> {
  const [english, own] = await Promise.all([getDictionary(routing.defaultLocale), getDictionary(locale)]);
  return fillDates(inEnglishWhereMissing(english.sapling as SaplingCopy, own.sapling), locale);
}
