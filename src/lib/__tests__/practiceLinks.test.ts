import { readFileSync } from "node:fs";
import { join } from "node:path";
import sitemap from "@/app/sitemap";
import { searcher } from "@/constants/searcher";
import { SITE_LINKS } from "@/constants/siteLinks";
import { routing } from "@/i18n/routing";

// Every place that leads a reader or a search engine to /practice.
jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/lib/authAndFetch", () => ({ getMenuTitlesCached: jest.fn(async () => ({})) }));

const NAME = "Practice Wallet";
const dictionary = (locale: string) =>
  JSON.parse(readFileSync(join(process.cwd(), `dictionaries/${locale}.json`), "utf8"));

describe("the practice wallet can be found", () => {
  it("in the site search, also by other words for it", () => {
    const entry = searcher.find(({ url }) => url === "/practice");
    expect(entry).toMatchObject({ name: NAME });
    expect(entry?.aliases).toEqual(expect.arrayContaining(["demo wallet", "test wallet", "simulator"]));
  });

  it("on the sitemap page", () => {
    expect(SITE_LINKS.flatMap(({ links }) => links)).toContainEqual({ label: NAME, href: "/practice" });
  });

  it("in sitemap.xml, once for every language and with all the others next to it", async () => {
    for (const method of ["log", "warn"] as const) jest.spyOn(console, method).mockImplementation(() => {});
    const entries = (await sitemap()).filter(({ url }) => url.endsWith("/practice"));
    jest.restoreAllMocks();
    const urls = routing.locales.map((locale) => `https://zechub.wiki${locale === "en" ? "" : `/${locale}`}/practice`);
    expect(entries.map(({ url }) => url).sort()).toEqual([...urls].sort());
    for (const { alternates } of entries) {
      expect(alternates?.languages).toMatchObject({ "x-default": "https://zechub.wiki/practice", de: "https://zechub.wiki/de/practice" });
      expect(Object.keys(alternates!.languages!)).toHaveLength(routing.locales.length + 1);
    }
  });

  it.each([...routing.locales])("with the same translated name in the menu and on the sitemap page (%s)", (locale) => {
    const { menuLabels, pages } = dictionary(locale);
    expect(menuLabels[NAME]).toBeTruthy();
    expect(pages.sitemap.links[NAME]).toBe(menuLabels[NAME]);
    if (locale !== "en") expect(menuLabels[NAME]).not.toBe(NAME);
  });
});
