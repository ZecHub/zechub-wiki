import { BLOCK_SECONDS } from "@/lib/practice/rules";
import { ZAT_PER_ZEC, type Zat } from "@/lib/practice/types";
import type english from "../../../dictionaries/en.json";

/** The texts of this page in one language. The page hands them down. */
export type PracticeCopy = (typeof english)["practice"];

const NO_BREAK = "\u00a0";
const DECIMALS = 8;
/** 9,999,999 ZEC still fits into a safe integer, and nobody practices with more. */
const WHOLE_DIGITS = 7;

export function formatZec(zat: Zat, separator: string): string {
  const whole = Math.floor(zat / ZAT_PER_ZEC);
  const rest = String(zat % ZAT_PER_ZEC).padStart(DECIMALS, "0").replace(/0+$/, "");
  return rest ? `${whole}${separator}${rest}` : String(whole);
}

/** Arabic and Persian digits, from keyboards that type them. */
const latinDigits = (text: string) =>
  text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, ".");

/**
 * Keeps only digits and the first separator. So nobody can type or paste a
 * word into the wallet's only text field.
 */
export function cleanAmount(typed: string): string {
  const text = latinDigits(typed).replace(/[^\d.,]/g, "");
  const at = text.search(/[.,]/);
  if (at < 0) return text.slice(0, WHOLE_DIGITS);
  const decimals = text.slice(at + 1).replace(/[.,]/g, "").slice(0, DECIMALS);
  return text.slice(0, at).slice(0, WHOLE_DIGITS) + text[at] + decimals;
}

export function toZat(amount: string): Zat {
  const [whole, decimals = ""] = amount.split(/[.,]/);
  return Number(whole || 0) * ZAT_PER_ZEC + Number(decimals.padEnd(DECIMALS, "0"));
}

/** How long blocks take on the real network, rounded the more there are. */
export function duration(
  blocks: number,
  units: { seconds: string; minutes: string; hours: string },
): string {
  const seconds = blocks * BLOCK_SECONDS;
  const parts =
    seconds < 600
      ? { hours: 0, minutes: Math.floor(seconds / 60), seconds: seconds % 60 }
      : seconds < 36_000
        ? {
            hours: Math.floor(seconds / 3600),
            minutes: Math.floor((seconds % 3600) / 60),
            seconds: 0,
          }
        : { hours: Math.round(seconds / 3600), minutes: 0, seconds: 0 };
  return (["hours", "minutes", "seconds"] as const)
    .filter((unit) => parts[unit] > 0)
    .map((unit) => units[unit].replace("{n}", String(parts[unit])).replace(" ", NO_BREAK))
    .join(" ");
}

/** As on the rest of the site, a text that a language misses shows in English. */
export function inEnglishWhereMissing<Texts>(inEnglish: Texts, translated: unknown): Texts {
  if (typeof inEnglish === "string") return (translated || inEnglish) as Texts;
  const own = (translated ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(inEnglish as object).map(([key, text]) => [key, inEnglishWhereMissing(text, own[key])]),
  ) as Texts;
}

/**
 * Keeps "3.7 ZEC" on one line, in every text at once. Arabic and Persian would
 * turn it into "ZEC 3.7", so there it is marked as running from left to right.
 */
export function keepAmountsTogether(copy: PracticeCopy, rightToLeft = false): PracticeCopy {
  const [start, end] = rightToLeft ? ["\u2066", "\u2069"] : ["", ""];
  const amounts = /(\d[\d.,]*|\{\w+\}) ZEC/g;
  return JSON.parse(JSON.stringify(copy).replace(amounts, `${start}$1${NO_BREAK}ZEC${end}`));
}

/** Text from right to left needs its numbers and names wrapped, or they jump. */
export function fill(
  text: string,
  values: Record<string, string | number>,
  rightToLeft = false,
): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!(name in values)) return match;
    return rightToLeft ? `\u2068${values[name]}\u2069` : String(values[name]);
  });
}
