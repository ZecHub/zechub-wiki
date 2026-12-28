import { useLocale } from "next-intl";
import { use } from "react";
import { NOBODY, type Case } from "@/lib/followTheMoney/cases";
import english from "./messages/en.json";

/** The texts of the game in one language. */
export type Copy = typeof english;

const loaded = new Map<string, Promise<Copy>>();

/** Only the language somebody reads is loaded, and only with this lesson. */
function load(locale: string): Promise<Copy> {
  const known = loaded.get(locale);
  if (known) return known;
  // As on the rest of the site, a language without a translation shows English.
  const copy = import(`./messages/${locale}.json`).then((file): Copy => file.default, () => english);
  loaded.set(locale, copy);
  return copy;
}

export function useCopy(): Copy {
  const locale = useLocale();
  return locale === "en" ? english : use(load(locale));
}

/** 805000000 as "8.05", or "8,05" where people write it like that. */
export const formatAmount = (zat: number, copy: Copy) =>
  (zat / 100_000_000).toFixed(8).replace(/\.?0+$/, "").replace(".", copy.decimal);

export const formatZec = (zat: number, copy: Copy) => `${formatAmount(zat, copy)}\u00a0ZEC`;

/** Puts the values in. The marks around them keep numbers in order in Arabic and Persian. */
export const fill = (text: string, values: { [name: string]: string | number }) =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? `\u2068${values[name]}\u2069` : match));

/** The values that the texts of a case may mention. */
export function caseValues(c: Case, copy: Copy): { [name: string]: string } {
  const own = c.ledger.find((tx) => tx.inputs.some((coin) => coin.address === c.alice));
  const amount =
    c.id === "salary" ? Number(c.answer)
    : c.id === "shortcut" ? own!.inputs[0].zat
    // The rest that came back from her first payment, which no price list ever had.
    : c.id === "change" ? Math.max(...own!.outputs.map((coin) => coin.zat))
    : 0;
  return { alice: c.alice, answer: c.answer, amount: formatZec(amount, copy), fee: formatZec(own?.fee ?? 0, copy) };
}

/** The first words after an answer. A lucky guess is no solution. */
export function verdict(c: Case, choice: string): { good: boolean; text: keyof Copy["verdict"] } {
  if (c.answer !== NOBODY) {
    if (choice === c.answer) return { good: true, text: "solved" };
    return { good: false, text: choice === NOBODY ? "canBeTold" : "notThatOne" };
  }
  if (choice === NOBODY) return { good: true, text: "nobody" };
  return { good: false, text: choice === c.truth ? "luckyGuess" : "unluckyGuess" };
}
