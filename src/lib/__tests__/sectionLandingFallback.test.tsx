/**
 * Runs the real Page with GitHub listings failing (getRootCached returns []).
 * A section landing must stay up with a working side menu, without turning
 * URLs that were 404s into empty pages.
 */
import React from "react";
import Page from "@/app/[locale]/[...slug]/page";
import MdxContainer from "@/components/MdxContainer";
import SideMenu from "@/components/SideMenu/SideMenu";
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
  transformUri: (name: string) => name,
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

jest.mock("@/lib/breadcrumbs", () => ({ buildBreadcrumbs: () => [] }));
jest.mock("@/lib/liveHero", () => ({ getLiveHero: jest.fn().mockResolvedValue(null) }));

const read = jest.mocked(getLocalizedFileContentCached);
const listing = jest.mocked(getRootCached);
const manifest = jest.mocked(getMenuTitlesCached);

type ContainerProps = {
  hasSideMenu: boolean;
  sideMenu: React.ReactElement<{ roots: string[] }> | null;
};

const open = async (...slug: string[]) => {
  const page = await Page({ params: Promise.resolve({ locale: "en", slug }) });
  const container = page as React.ReactElement<ContainerProps>;
  expect(container.type).toBe(MdxContainer);
  return container.props;
};
const expect404 = (...slug: string[]) =>
  expect(
    Page({ params: Promise.resolve({ locale: "en", slug }) }),
  ).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });

beforeEach(() => {
  read.mockReset().mockResolvedValue(null);
  listing.mockReset().mockResolvedValue([]);
  manifest.mockReset().mockResolvedValue({
    "Zcash_Tech/NU5.md": "NU5",
    "Zcash_Tech/Halo.md": "Halo",
    "tutorials/shieldedNewsletter/readme.md": "Shielded Newsletters",
  });
});

it("shows the section's pages in the side menu when the listing fails", async () => {
  const { hasSideMenu, sideMenu } = await open("zcash-tech");
  expect(hasSideMenu).toBe(true);
  expect(sideMenu?.type).toBe(SideMenu);
  expect(sideMenu?.props.roots).toEqual([
    "site/Zcash_Tech/NU5.md",
    "site/Zcash_Tech/Halo.md",
  ]);
});

it("uses the real listing when there is one", async () => {
  listing.mockResolvedValue(["site/Zcash_Tech/Only.md"]);
  const { sideMenu } = await open("zcash-tech");
  expect(sideMenu?.props.roots).toEqual(["site/Zcash_Tech/Only.md"]);
});

it("keeps a section with no pages of its own a 404", async () => {
  await expect404("tutorials");
  await expect404("tutorials", "shieldednewsletter");
});

it("does not show a section page in place of an article it cannot read", async () => {
  await expect404("zcash-tech", "nu5");
});

it("404s a made-up section without listing or reading anything", async () => {
  await expect404("wp-admin");
  expect(listing).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
});

it("404s when neither the listing nor the manifest loads", async () => {
  manifest.mockResolvedValue({});
  await expect404("zcash-tech");
});
