/**
 * Next runs generateMetadata separately from Page, so Page's early 404 does not
 * stop it reading content. A read that misses lists the page's folder through
 * GitHub's metered contents API, so made-up folders must not be read here.
 */
import React from "react";
import { generateMetadata } from "@/app/[locale]/[...slug]/page";
import {
  getLocalizedFileContentCached,
  getMenuTitlesCached,
  getRootCached,
} from "@/lib/authAndFetch";

jest.mock("@/lib/authAndFetch", () => ({
  getAllMarkdownRecursively: jest.fn(),
  getRootCached: jest.fn(),
  getFileContentCached: jest.fn(),
  getLocalizedFileContentCached: jest.fn(),
  getMenuTitlesCached: jest.fn(),
}));
jest.mock("@/lib/getDictionary", () => ({ getDictionary: jest.fn().mockResolvedValue({}) }));
jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@/components/MdxContainer", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/Research/ResearchIndexGrid", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/SideMenu/SideMenu", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/SectionIndex/SectionIndex", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ locale: "en" }),
  LanguageProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("next-intl", () => ({
  useLocale: () => "en",
}));
jest.mock("@/i18n/navigation", () => ({ Link: () => null }));
jest.mock("@/i18n/routing", () => ({ routing: { defaultLocale: "en", locales: ["en", "es"] } }));
jest.mock("@/lib/helpers", () => ({
  getDynamicRoute: (slug: string[]) => `/site/${slug.join("/")}.md`,
  getBanner: () => "",
  genMetadata: (meta: unknown) => meta,
  getName: (name: string) => name,
  getSectionDescription: () => "",
  resolveResearchArticleContentUrl: (slug: string[]) => `/site/${slug.join("/")}.md`,
  extractArticleMeta: () => ({ headline: "Article", description: "", image: "" }),
  extractFirstContentImage: jest.fn(),
  transformGithubFilePathToWikiLink: jest.fn(),
}));
jest.mock("@/lib/localeCoverage", () => ({
  localesForPath: jest.fn().mockResolvedValue(["en"]),
  buildAlternates: () => ({}),
}));
jest.mock("next-mdx-remote/serialize", () => ({}));
jest.mock("next-mdx-remote/rsc", () => ({ MDXRemote: () => null }));
jest.mock("@/components/MdxReady", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/MdxComponents/MdxComponent", () => ({ __esModule: true, default: {} }));
jest.mock("remark-gfm", () => ({}));
jest.mock("rehype-raw", () => ({}));
jest.mock("unist-util-visit", () => ({}));

const read = jest.mocked(getLocalizedFileContentCached);
const listing = jest.mocked(getRootCached);
const manifest = jest.mocked(getMenuTitlesCached);

const metadataFor = (slug: string[], locale = "en") =>
  generateMetadata({ params: Promise.resolve({ slug, locale }) });

beforeEach(() => {
  read.mockReset().mockResolvedValue(null);
  listing.mockReset().mockResolvedValue([]);
  manifest.mockReset().mockResolvedValue({
    "Zcash_Tech/NU5.md": "NU5",
    "Glossary_and_FAQs/Gallery.md": "Gallery",
    "Research/Some_Article.md": "Some Article",
  });
});

describe("generateMetadata content reads", () => {
  it.each([
    [["junk", "page"], "en"],
    [["junk", "page"], "es"],
    [["zcash-tech", "made-up", "page"], "en"],
    [["research", "made-up", "page"], "en"],
  ])("does not read or list anything for %j (%s)", async (slug, locale) => {
    await metadataFor(slug, locale);
    expect(read).not.toHaveBeenCalled();
    expect(listing).not.toHaveBeenCalled();
  });

  it.each([
    [["zcash-tech", "nu5"]],
    [["glossary-and-faqs", "gallery", "infographics"]],
  ])("still reads %j", async (slug) => {
    await metadataFor(slug);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads every path when the manifest cannot be loaded", async () => {
    manifest.mockRejectedValue(new Error("GitHub is down"));
    await metadataFor(["junk", "page"]);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe("generateMetadata title for URLs that Page answers with 404", () => {
  it.each([
    [["zcash-tech", "made-up"], "en"],
    [["zcash-tech", "made-up"], "es"],
    [["junk", "page"], "en"],
    [["junk"], "en"],
  ])("returns Not Found for %j (%s), not a title made from the URL", async (slug, locale) => {
    await expect(metadataFor(slug, locale)).resolves.toMatchObject({ title: "Not Found | ZecHub" });
  });

  it("keeps the section title for a known section and a known page whose read fails", async () => {
    await expect(metadataFor(["zcash-tech"])).resolves.toMatchObject({ title: "Zcash Tech | ZecHub" });
    await expect(metadataFor(["zcash-tech", "nu5"])).resolves.toMatchObject({ title: "Zcash Tech | ZecHub" });
  });

  it("keeps the article title when a page the manifest omits is read", async () => {
    read.mockResolvedValue("# Infographics");
    await expect(metadataFor(["glossary-and-faqs", "gallery", "infographics"])).resolves.toMatchObject({
      title: "Article | ZecHub",
    });
  });

  it("keeps the section title when the manifest cannot be loaded", async () => {
    manifest.mockRejectedValue(new Error("GitHub is down"));
    await expect(metadataFor(["zcash-tech", "made-up"])).resolves.toMatchObject({ title: "Zcash Tech | ZecHub" });
  });
});
