import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDictionary } from "@/lib/getDictionary";
import { i18n } from "@/i18n/config";
import russianMessages from "@/lib/russianUiMessages.json";

const canonical = (locale: string) => JSON.parse(
  readFileSync(join(process.cwd(), "dictionaries", `${locale}.json`), "utf8"),
);

function expectLeaves(actual: any, expected: any) {
  for (const [key, value] of Object.entries(expected)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      expectLeaves(actual[key], value);
    } else {
      expect(actual[key]).toEqual(value);
    }
  }
}

it("loads every Russian UI message without losing canonical dictionary siblings", async () => {
  const dictionary = await getDictionary("ru");
  expectLeaves(dictionary, canonical("ru"));
  expectLeaves(dictionary, russianMessages);
  expect(dictionary).toMatchObject({
    common: { selectLanguage: "Выбрать язык" },
    frontend: { drawer: { Bounties: "Задания за вознаграждение" } },
    articleUi: { zkDecoy: { atAGlance: "Краткое сравнение" } },
  });
});

it.each(i18n.locales.filter((locale) => locale !== "ru"))(
  "keeps %s identical to its canonical dictionary, without the Russian supplement",
  async (locale) => {
    expect(await getDictionary(locale)).toEqual(canonical(locale));
  },
);

it("keeps the shared English schema on the existing inline UI fallbacks", async () => {
  const english = await getDictionary("en");
  expect(english).not.toHaveProperty("articleUi");
  expect(english).not.toHaveProperty("appearance");
  expect(english).not.toHaveProperty("frontend");
});

it("keeps next-intl message keys valid and correction mappings as array values", () => {
  const checkKeys = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      expect(key).not.toContain(".");
      checkKeys(child);
    }
  };
  checkKeys(russianMessages);
  expect(Array.isArray(russianMessages.articleUi.ironwood)).toBe(true);
  expect(russianMessages.articleUi.ironwood).toEqual(expect.arrayContaining([
    expect.objectContaining({
      source: "Ironwood (NU6.3) for Node Operators",
      text: "Ironwood (NU6.3) для операторов узлов",
    }),
  ]));
});
