import { readFileSync } from "node:fs";
import { join } from "node:path";
import sitemap from "@/app/sitemap";
import { navigations } from "@/constants/navigation";
import { searcher } from "@/constants/searcher";
import { SITE_LINKS } from "@/constants/siteLinks";
import { routing } from "@/i18n/routing";

// Every place that leads a reader or a search engine to /sapling.
jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/lib/authAndFetch", () => ({ getMenuTitlesCached: jest.fn(async () => ({})) }));

const NAME = "Sapling Pause";
const dictionary = (locale: string) => JSON.parse(readFileSync(join(process.cwd(), `dictionaries/${locale}.json`), "utf8"));

describe("the page about the Sapling pause can be found", () => {
  it("in the menu", () => {
    expect(JSON.stringify(navigations)).toContain(`"name":"${NAME}","path":"/sapling"`);
  });

  it("in the site search, by the words of somebody who is worried", () => {
    const entry = searcher.find(({ url }) => url === "/sapling");
    expect(entry).toMatchObject({ name: NAME });
    expect(entry?.aliases).toEqual(expect.arrayContaining(["old ZEC", "wallet.dat", "zs1", "frozen"]));
  });

  it("on the sitemap page", () => {
    expect(SITE_LINKS.flatMap(({ links }) => links)).toContainEqual({ label: NAME, href: "/sapling" });
  });

  it("in sitemap.xml, once for every language and with all the others next to it", async () => {
    for (const method of ["log", "warn"] as const) jest.spyOn(console, method).mockImplementation(() => {});
    const entries = (await sitemap()).filter(({ url }) => url.endsWith("/sapling") && !url.includes("zcash-tech"));
    jest.restoreAllMocks();
    const urls = routing.locales.map((locale) => `https://zechub.wiki${locale === "en" ? "" : `/${locale}`}/sapling`);
    expect(entries.map(({ url }) => url).sort()).toEqual([...urls].sort());
    for (const { alternates } of entries) {
      expect(alternates?.languages).toMatchObject({ "x-default": "https://zechub.wiki/sapling", de: "https://zechub.wiki/de/sapling" });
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
