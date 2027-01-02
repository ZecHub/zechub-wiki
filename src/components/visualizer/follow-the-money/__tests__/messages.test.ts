/** @jest-environment node */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";
import { visualizerCardCopy } from "../../visualizerCardCopy";
import { VISUALIZER_MODULES } from "../../visualizerModules";
import english from "../messages/en.json";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const flat = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string"
    ? [[path, value]]
    : Object.entries(value ?? {}).flatMap(([key, child]) => flat(child, path ? `${path}.${key}` : key));

const source = flat(english);
const all = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).sort().join(" ");
/** What has to be written the same way in every language. */
const NAMES = ["ZEC", "Linkability Check"];

describe.each(routing.locales.filter((locale) => locale !== "en"))("the game in %s", (locale) => {
  const file = join(__dirname, `../messages/${locale}.json`);
  const texts = Object.fromEntries(existsSync(file) ? flat(JSON.parse(readFileSync(file, "utf8"))) : []);

  it("has every text, and none that English doesn't have", () => {
    expect(Object.keys(texts).sort()).toEqual(source.map(([key]) => key).sort());
    expect(Object.entries(texts).filter(([, text]) => !text || text !== text.trim())).toEqual([]);
    expect([".", ","]).toContain(texts.decimal);
  });

  it("keeps the values, the links and the names", () => {
    const problems = source.flatMap(([key, text]) => {
      const translated = texts[key] ?? "";
      return [
        all(text, /\{\w+\}/g) !== all(translated, /\{\w+\}/g) && "values",
        all(text, /<\/?link>/g) !== all(translated, /<\/?link>/g) && "link",
        /<\/link>.*<link>/.test(translated) && "link order",
        NAMES.some((name) => text.includes(name) && !translated.includes(name)) && "names",
        /\d/.test(translated) && "a number that English doesn't have",
      ].flatMap((what) => (what ? [`${key}, ${what}: ${translated}`] : []));
    });
    expect(problems).toEqual([]);
  });

  it("isn't left in English", () => {
    const same = source.filter(([key, text]) => key.startsWith("cases.") && texts[key] === text).map(([key]) => key);
    expect(same).toEqual([]);
  });
});

describe("the lesson's card", () => {
  const card = VISUALIZER_MODULES.find(({ id }) => id === "follow-the-money")!;

  it.each(routing.locales)("is translated in %s and has the game's title", (locale) => {
    const read = (path: string) => JSON.parse(readFileSync(join(__dirname, path), "utf8"));
    const copy = visualizerCardCopy(read(`../../../../../dictionaries/${locale}.json`), card);
    expect(copy.title).toBe(read(`../messages/${locale}.json`).title);
    if (locale !== "en") expect(copy.description).not.toBe(card.description);
  });
});
