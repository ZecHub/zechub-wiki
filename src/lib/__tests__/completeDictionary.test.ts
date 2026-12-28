import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fillWithEnglish, getCompleteDictionary } from "@/lib/completeDictionary";
import { getDictionary } from "@/lib/getDictionary";
import { i18n } from "@/i18n/config";

const paths = (value: unknown, prefix = ""): string[] =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, child]) => paths(child, `${prefix}/${key}`))
    : [prefix];

describe("texts the server sends with a page", () => {
  it("fills what a translation doesn't have with English, at any depth", () => {
    const english = { menu: { learn: "Learn", use: "Use", more: { faq: "FAQ" } }, title: "Wiki", steps: ["one", "two"] };
    const translated = { menu: { learn: "Lernen", more: {} }, title: null, steps: ["eins"] };

    expect(fillWithEnglish(english, translated)).toEqual({
      menu: { learn: "Lernen", use: "Use", more: { faq: "FAQ" } },
      title: "Wiki",
      steps: ["eins"],
    });
    // The imported files are shared by all requests and must stay as they are.
    expect(translated).toEqual({ menu: { learn: "Lernen", more: {} }, title: null, steps: ["eins"] });
    expect(english.menu.learn).toBe("Learn");
  });

  it.each(i18n.locales)("has every English text or its translation in %s", async (locale) => {
    const [english, own, complete] = await Promise.all([
      getDictionary("en"),
      getDictionary(locale),
      getCompleteDictionary(locale),
    ]);
    const have = new Set(paths(complete));
    expect(paths(english).filter((path) => !have.has(path))).toEqual([]);
    expect(complete.common).toMatchObject(own.common as object);
    // Another object with the same texts would be written into the page a second time.
    if (paths(english).every((path) => paths(own).includes(path))) expect(complete).toBe(own);
  });

  it("sends English for the texts of an unfinished translation", async () => {
    jest.resetModules();
    jest.doMock("@/lib/getDictionary", () => ({
      getDictionary: async (locale: string) => (locale === "en" ? { menu: { learn: "Learn", use: "Use" } } : { menu: { learn: "Lernen" } }),
    }));
    const { getCompleteDictionary: complete } = await import("@/lib/completeDictionary");
    expect(await complete("de")).toEqual({ menu: { learn: "Lernen", use: "Use" } });
  });

  it("isn't in the code of the browser a second time", () => {
    const src = join(process.cwd(), "src");
    const again = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"))
      .filter((file) => {
        const code = readFileSync(join(src, file), "utf8");
        return /^\s*["']use client["']/m.test(code) && /^import (?!type).*dictionaries\/\w+\.json/m.test(code);
      });
    expect(again).toEqual([]);
  });
});
