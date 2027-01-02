import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";
import english from "../../../../dictionaries/en.json";
import type { PracticeCopy } from "../text";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

type Dictionary = { practice: PracticeCopy; menuLabels: Record<string, string> };
const dictionary = (locale: string): Dictionary =>
  JSON.parse(readFileSync(join(process.cwd(), `dictionaries/${locale}.json`), "utf8"));

const flat = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string"
    ? [[path, value]]
    : Object.entries(value ?? {}).flatMap(([key, child]) => flat(child, path ? `${path}.${key}` : key));

const source = flat(english.practice);
const same = (text: string, other: string, pattern: RegExp) => {
  const [one, two] = [text, other].map((each) => (each.match(pattern) ?? []).sort().join(" "));
  return one === two;
};

/** True when no match of the text is missing. "3.7 public ZEC" may become "3,7 ZEC pubblici". */
const keeps = (text: string, other: string, pattern: RegExp) => {
  const left: string[] = other.match(pattern) ?? [];
  return (text.match(pattern) ?? []).every((each) => left.includes(each) && left.splice(left.indexOf(each), 1));
};

/** Japanese, Chinese and Korean write March as "3月" and "3월". */
const withoutMonth = (text: string) => text.replace(/(2025\D{1,3})3(?=\s?[月월])/, "$1");

/** What has to read the same in every language, or it's another word or place. */
const NAMES = ["Zcash", "Orchard", "Ironwood", "Sapling", "t1", "zs1", "u1", "pebble", "teapot", "lantern"];

describe.each(routing.locales.filter((locale) => locale !== "en"))("the practice wallet in %s", (locale) => {
  const { practice, menuLabels } = dictionary(locale);
  const texts = Object.fromEntries(flat(practice));
  const { decimal } = practice?.units ?? {};

  it("has every text, and no text that English doesn't have", () => {
    expect(Object.keys(texts).sort()).toEqual(source.map(([key]) => key).sort());
    expect(Object.entries(texts).filter(([, text]) => !text || text !== text.trim())).toEqual([]);
  });

  it("is called what the menu calls it", () => {
    expect(texts.title).toBe(menuLabels["Practice Wallet"]);
  });

  it("keeps the values, the numbers and the names", () => {
    expect([".", ","]).toContain(decimal);
    const number = /\d+(?:[.,]\d+)?/g;
    const problems = source.flatMap(([key, text]) => {
      const translated = texts[key] ?? "";
      const written = text.replace(/(\d)\.(\d)/g, `$1${decimal}$2`);
      return [
        !same(text, translated, /\{\w+\}/g) && "values",
        !same(written, withoutMonth(translated), number) && "numbers",
        !keeps(text, translated, /[\d}] ZEC/g) && "amounts",
        NAMES.some((name) => text.includes(name) && !translated.includes(name)) && "names",
      ].flatMap((what) => (what ? [`${key}, ${what}: ${translated}`] : []));
    });
    expect(problems).toEqual([]);
  });
});
