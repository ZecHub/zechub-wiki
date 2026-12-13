import Page from "@/app/[locale]/[...slug]/page";
import { getAllMarkdownRecursively, getFileContentCached, getMenuTitlesCached, getRootCached } from "@/lib/authAndFetch";
import ResearchIndexGrid from "@/components/Research/ResearchIndexGrid";
import React from "react";
import { extractFirstContentImage, transformGithubFilePathToWikiLink } from "@/lib/helpers";

jest.mock("@/lib/authAndFetch", () => ({
  getAllMarkdownRecursively: jest.fn(),
  getRootCached: jest.fn(),
  getFileContentCached: jest.fn(),
  getMenuTitlesCached: jest.fn().mockResolvedValue({}),
}));
jest.mock("@/lib/getDictionary", () => ({ getDictionary: jest.fn().mockResolvedValue({}) }));
jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@/components/MdxContainer", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/Research/ResearchIndexGrid", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/SideMenu/SideMenu", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/SectionIndex/SectionIndex", () => ({ __esModule: true, default: () => null }));
jest.mock("@/i18n/navigation", () => ({ Link: () => null }));
jest.mock("@/i18n/routing", () => ({ routing: { defaultLocale: "en", locales: ["en"] } }));
jest.mock("@/lib/helpers", () => ({
  getDynamicRoute: () => "",
  getBanner: () => "",
  extractFirstContentImage: jest.fn(),
  transformGithubFilePathToWikiLink: jest.fn(),
}));
jest.mock("@/lib/localeCoverage", () => ({}));
jest.mock("next-mdx-remote/serialize", () => ({}));
jest.mock("next-mdx-remote/rsc", () => ({ MDXRemote: () => null }));
jest.mock("@/components/MdxReady", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/MdxComponents/MdxComponent", () => ({ __esModule: true, default: {} }));
jest.mock("remark-gfm", () => ({}));
jest.mock("rehype-raw", () => ({}));
jest.mock("unist-util-visit", () => ({}));

const params = (locale = "en") => Promise.resolve({ locale, slug: ["research", "zcash-foundations-series"] });
const listing = jest.mocked(getAllMarkdownRecursively);
const body = jest.mocked(getFileContentCached);
const rootListing = jest.mocked(getRootCached);
const image = jest.mocked(extractFirstContentImage);
const wikiLink = jest.mocked(transformGithubFilePathToWikiLink);
type GridProps = { roots: string[]; dynamicCovers: Record<string, { src: string; alt: string }> };

function findGrid(node: React.ReactNode): React.ReactElement<GridProps> | undefined {
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return;
  if (node.type === ResearchIndexGrid) return node as React.ReactElement<GridProps>;
  for (const child of React.Children.toArray(node.props.children)) {
    const grid = findGrid(child);
    if (grid) return grid;
  }
}

beforeEach(() => {
  listing.mockReset();
  body.mockReset();
  rootListing.mockReset();
  image.mockReset();
  wikiLink.mockReset();
});

it("propagates series listing failures to the route error boundary", async () => {
  const error = new Error("GitHub unavailable");
  listing.mockRejectedValue(error);
  await expect(Page({ params: params() })).rejects.toBe(error);
});

it.each(["en", "it"])("renders the shared article listing for %s even when covers fail", async (locale) => {
  const files = ["site/Research/zcash-foundations-series/article-0/intro.md"];
  listing.mockResolvedValue(files);
  body.mockRejectedValue(new Error("optional cover unavailable"));
  const page = await Page({ params: params(locale) });
  expect(listing).toHaveBeenCalledWith("site/Research/zcash-foundations-series");
  expect(findGrid(page)?.props.roots).toEqual(files);
});


it("passes successful thumbnail extraction to the series grid", async () => {
  const file = "site/Research/zcash-foundations-series/article-0/intro.md";
  const slug = "research/zcash-foundations-series/article-0/intro";
  listing.mockResolvedValue([file]);
  body.mockResolvedValue("# Intro\n![Cover](cover.png)");
  image.mockReturnValue("https://example.com/cover.png");
  wikiLink.mockReturnValue(slug);
  const page = await Page({ params: params() });
  expect(image).toHaveBeenCalledWith("# Intro\n![Cover](cover.png)", file);
  expect(wikiLink).toHaveBeenCalledWith(file.replace(/\.md$/, ""));
  expect(findGrid(page)?.props.dynamicCovers).toEqual({
    [slug]: { src: "https://example.com/cover.png", alt: "Article thumbnail" },
  });
});

it("gives a series card the local copy of a GitHub image the CSP would block", async () => {
  const file = "site/Research/zcash-formal-verification-series/article-1/article-1-the-orchard-bug.md";
  const slug = "research/zcash-formal-verification-series/article-1/article-1-the-orchard-bug";
  listing.mockResolvedValue([file]);
  body.mockResolvedValue("# The Orchard Bug\n![x](image-1.png)");
  image.mockReturnValue(
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Research/zcash-formal-verification-series/article-1/image-1.png",
  );
  wikiLink.mockReturnValue(slug);
  const page = await Page({ params: params() });
  expect(findGrid(page)?.props.dynamicCovers).toEqual({
    [slug]: {
      src: "/content-images/research-zcash-formal-verification-series-article-1-image-1.webp",
      alt: "Article thumbnail",
    },
  });
});

it("gives a research index card the local copy of a GitHub image the CSP would block", async () => {
  const article = "site/Research/What_25_Second_Blocks_Actually_Change.md";
  const slug = "research/what-25-second-blocks-actually-change";
  rootListing.mockResolvedValue([article]);
  body.mockResolvedValue("# ZIP 218\n![x](../Zcash_Tech/assets/nu7-block-timing.png)");
  image.mockReturnValue("https://raw.githubusercontent.com/ZecHub/zechub/main/site/Zcash_Tech/assets/nu7-block-timing.png");
  wikiLink.mockReturnValue(slug);
  const page = await Page({ params: Promise.resolve({ locale: "en", slug: ["research"] }) });
  expect(findGrid(page)?.props.dynamicCovers).toEqual({
    [slug]: { src: "/content-images/zcash-tech-assets-nu7-block-timing.webp", alt: "Article thumbnail" },
  });
});

it("renders the research index without fetching unused series trees", async () => {
  const article = "site/Research/Intro.md";
  rootListing.mockResolvedValue([article]);
  listing.mockRejectedValue(new Error("series tree unavailable"));
  body.mockResolvedValue(null);
  const page = await Page({ params: Promise.resolve({ locale: "en", slug: ["research"] }) });
  expect(rootListing).toHaveBeenCalledWith("/site/research");
  expect(findGrid(page)?.props.roots).toEqual([article]);
  expect(listing).not.toHaveBeenCalled();
});

// A rate-limited root listing must not 500 the research index: it degrades to
// the article files the English manifest knows about (series cards come from
// RESEARCH_SERIES and render regardless).
it("degrades the research index to manifest articles when the root listing fails", async () => {
  const manifest = {
    "Research/Intro.md": "Intro",
    "Research/zcash-foundations-series/article-0/intro.md": "Series intro",
    "Zcash_Tech/NU5.md": "NU5",
  };
  jest.mocked(getMenuTitlesCached).mockResolvedValueOnce(manifest).mockResolvedValueOnce(manifest);
  rootListing.mockRejectedValue(new Error("API rate limit exceeded"));
  const page = await Page({ params: Promise.resolve({ locale: "en", slug: ["research"] }) });
  expect(findGrid(page)?.props.roots).toEqual(["site/Research/Intro.md"]);
});

it("still renders the research index when both the listing and the manifest are down", async () => {
  rootListing.mockRejectedValue(new Error("API rate limit exceeded"));
  const page = await Page({ params: Promise.resolve({ locale: "en", slug: ["research"] }) });
  expect(findGrid(page)?.props.roots).toEqual([]);
});
