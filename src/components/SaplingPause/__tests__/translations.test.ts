import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";
import { fillDates, formatDay, inEnglishWhereMissing, type SaplingCopy } from "../text";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const copyIn = (locale: string): SaplingCopy =>
  JSON.parse(readFileSync(join(process.cwd(), `dictionaries/${locale}.json`), "utf8")).sapling;

/** Every text with the way to it, for example ["answers.key.steps.0", "Set up a new wallet …"]. */
function texts(part: unknown, path = ""): [string, string][] {
  if (typeof part === "string") return [[path.slice(1), part]];
  return Object.entries(part as object).flatMap(([key, value]) => texts(value, `${path}.${key}`));
}

const english = texts(copyIn("en"));
const others = routing.locales.filter((locale) => locale !== "en");
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

// What somebody has to find in an app or type exactly as it stands, so nobody may translate it.
const EXACT = [
  "Pool Balances", "Note Migration", "Menu", "No thanks, skip donation", "wallet.dat", "secret-extended-key", "419200",
  "zs1", "u1", "t1", "t3", "Sapling", "Orchard", "Ironwood", "Sprout", "FROST", "ZODL", "Zkool", "Zingo", "Argos", "zcashd", "Zecwallet Lite",
];

describe.each(others)("the texts in %s", (locale) => {
  const translated = texts(copyIn(locale));

  it("are all there", () => {
    expect(translated.map(([path]) => path)).toEqual(english.map(([path]) => path));
    expect(translated.filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("are translated", () => {
    const left = translated.filter(([, text], index) => text === english[index][1] && text.split(" ").length > 3 && !/ZODL|Ledger|Coinbase/.test(text));
    expect(left).toEqual([]);
  });

  it("keep the dates and the version", () => {
    for (const [index, [path, text]] of translated.entries())
      expect([path, placeholders(text)]).toEqual([path, placeholders(english[index][1])]);
  });

  it("keep the names of wallets, pools and buttons", () => {
    const lost = translated.flatMap(([path, text], index) =>
      EXACT.filter((name) => english[index][1].includes(name) && !text.includes(name)).map((name) => `${path}: ${name}`),
    );
    expect(lost).toEqual([]);
  });
});

describe("the dates", () => {
  it("are written as in the language, with the digits and the calendar of the site", () => {
    expect(formatDay("2027-01-12", "en")).toBe("12 January 2027");
    expect(formatDay("2027-01-12", "de")).toBe("12. Januar 2027");
    expect(formatDay("2027-01-12", "ja")).toBe("2027年1月12日");
    expect(formatDay("2027-01-12", "ru")).toBe("12 января 2027");
    expect(formatDay("2027-01-12", "fa")).toMatch(/^12 .+ 2027$/);
    expect(formatDay("2027-01-12", "ar")).toMatch(/^12 .+ 2027$/);
  });

  it.each([...routing.locales])("are filled in everywhere (%s)", (locale) => {
    const filled = texts(fillDates(copyIn(locale), locale));
    expect(new Set(filled.flatMap(([, text]) => placeholders(text)))).toEqual(new Set(["{version}"]));
    expect(filled.find(([path]) => path === "answers.key.verdict")?.[1]).toContain(formatDay("2027-01-12", locale));
  });
});

describe("a text that a language misses", () => {
  it("shows in English, also in the middle of a list", () => {
    const list = { title: "Title", points: ["One", "Two"] };
    expect(inEnglishWhereMissing(list, { points: ["Eins"] })).toEqual({ title: "Title", points: ["Eins", "Two"] });
    expect(inEnglishWhereMissing(list, undefined)).toEqual(list);
    expect(inEnglishWhereMissing(list, { title: "", points: { 1: "Zwei" } })).toEqual({ title: "Title", points: ["One", "Zwei"] });
  });
});
