// Archive and tutorials pages are not served (the catch-all page route 404s them since 7f60ba05). Every place that
// lists pages from the menu-titles manifest must skip them too, or it hands readers and crawlers dead links.
import type { ContentSectionDef, SiteLinkSection } from "@/constants/siteLinks";
import { searcher } from "@/constants/searcher";
import { buildSearchIndex } from "@/lib/searchIndex";
import { buildSitemapSections } from "@/lib/sitemapSections";
import { isHiddenContentPath } from "@/lib/wikiPaths";

const englishTitles: Record<string, string> = {
  "Using_Zcash/Memos.md": "Memos",
  "archive/coinholder_log_parser/help.md": "Help",
  "archive/workshops/ZcashContributorWorkshopDay3.md": "Workshop day 3",
  "tutorials/zenithserver/zenithbeta.md": "Zenith beta",
  "tutorials/shieldedNewsletter/README.md": "Shielded newsletter",
};

jest.mock("@/lib/authAndFetch", () => ({
  getMenuTitlesCached: jest.fn(async (locale: string) => (locale === "en" ? englishTitles : {})),
}));
// sitemap.ts only reads SITE_LINKS; an empty list keeps this test about manifest pages (and free of icon imports).
jest.mock("@/constants/siteLinks", () => ({ SITE_LINKS: [] }));
jest.mock("@/i18n/routing", () => ({ routing: { locales: ["en", "es"], defaultLocale: "en" } }));

const hiddenHref = (href: string) => /^\/(archive|tutorials)(\/|$)/i.test(href);

describe("isHiddenContentPath", () => {
  it.each<[string, boolean]>([
    ["/archive/multisigdemo/multisigdemo", true],
    ["archive/coinholder_log_parser/help.md", true],
    ["/tutorials", true],
    ["/Tutorials/zenithserver/zenithbeta", true],
    ["/zechub-tutorials", false],
    ["/zcash-community/zcon-archive", false],
    ["/using-zcash/memos", false],
    ["/", false],
  ])("%s -> %s", (path, hidden) => {
    expect(isHiddenContentPath(path)).toBe(hidden);
  });
});

describe("page listings skip archive/ and tutorials/", () => {
  it("the /sitemap page lists only served pages", () => {
    const Icon = (() => null) as unknown as ContentSectionDef["icon"];
    const staticSections: SiteLinkSection[] = [{ title: "Pages", icon: Icon, links: [{ label: "Home", href: "/" }] }];
    const sections = buildSitemapSections({ englishTitles, staticSections, sectionDefs: [] });
    const hrefs = sections.flatMap((s) => [...s.links, ...(s.subsections ?? []).flatMap((x) => x.links)]).map((l) => l.href);
    expect(hrefs).toContain("/using-zcash/memos");
    expect(hrefs.filter(hiddenHref)).toEqual([]);
    expect(sections.map((s) => s.title)).not.toEqual(expect.arrayContaining(["Archive", "Tutorials"]));
  });

  it("site search offers only served pages", () => {
    const index = buildSearchIndex({ englishTitles, staticEntries: [] });
    const urls = index.map((e) => e.url);
    expect(urls).toContain("/using-zcash/memos");
    expect(urls.filter(hiddenHref)).toEqual([]);
  });

  it("no curated search entry points into a hidden folder", () => {
    expect(searcher.map((e) => e.url).filter(hiddenHref)).toEqual([]);
  });

  it("the curated tutorials entry keeps the old names searchable", () => {
    const entry = searcher.find((e) => e.url === "/zechub-tutorials");
    expect(entry?.aliases).toEqual(expect.arrayContaining(["Wallet Tutorials", "Full Node Tutorials", "Shielding ZEC"]));
  });

  it("sitemap.xml lists only served pages", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const entries = await sitemap();
    log.mockRestore();
    const paths = entries.map((e) => new URL(e.url).pathname);
    expect(paths).toContain("/using-zcash/memos");
    expect(paths.filter(hiddenHref)).toEqual([]);
  });
});
