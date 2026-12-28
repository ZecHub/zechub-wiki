/** Runs the real Page: the "Edit" badge at the top of an article becomes the page's own edit link. */
import React from "react";
import Page from "@/app/[locale]/[...slug]/page";
import { MDXRemote } from "@/components/MDXRemote";
import EditPageLink from "@/components/EditPageLink";
import { getLocalizedFileContentCached } from "@/lib/authAndFetch";

jest.mock("next-intl", () => ({ useLocale: () => "en" }));
jest.mock("@/lib/authAndFetch", () => ({
  getAllMarkdownRecursively: jest.fn(),
  getFileContentCached: jest.fn(),
  getLocalizedFileContentCached: jest.fn(),
  getMenuTitlesCached: jest.fn().mockResolvedValue({}),
  getRootCached: jest.fn().mockResolvedValue(["site/guides/Keystone_Zashi.md"]),
}));
jest.mock("@/lib/getDictionary", () => ({ getDictionary: jest.fn().mockResolvedValue({}) }));
jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@/i18n/navigation", () => ({ Link: () => null }));
jest.mock("@/i18n/routing", () => ({ routing: { defaultLocale: "en", locales: ["en", "zh"] } }));
jest.mock("@/lib/localeCoverage", () => ({}));
jest.mock("@/components/MdxContainer", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/MdxReady", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/SideMenu/SideMenu", () => ({ __esModule: true, default: () => null }));
jest.mock("next-mdx-remote/serialize", () => ({}));
jest.mock("next-mdx-remote/rsc", () => ({}));
jest.mock("remark-gfm", () => ({}));
jest.mock("rehype-raw", () => ({}));
jest.mock("unist-util-visit", () => ({}));

function find(node: React.ReactNode, type: unknown): React.ReactElement<any> | undefined {
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return undefined;
  if (node.type === type) return node;
  for (const child of React.Children.toArray(node.props.children)) {
    const hit = find(child, type);
    if (hit) return hit;
  }
  return undefined;
}

const EDIT = "https://github.com/zechub/zechub/edit/main/site/guides/Keystone_Zashi.md";

it.each([
  ["as it is in every article", ""],
  ["with a word that a translation left inside the link", " (Bluetooth)"],
])("takes the badge out of the article %s", async (_name, word) => {
  jest.mocked(getLocalizedFileContentCached).mockResolvedValue(
    `<a href="${EDIT}" target="_blank">${word}\n  <img src="https://img.shields.io/badge/Edit-blue" alt="编辑页面"/>\n</a>\n\n# Keystone Zodl\n\n[Wallets](/wallets)`,
  );
  const page = await Page({ params: Promise.resolve({ locale: "zh", slug: ["guides", "keystone-zashi"] }) });

  expect(find(page, EditPageLink)?.props.href).toBe(EDIT);
  expect(find(page, MDXRemote)?.props.source.trim()).toBe("# Keystone Zodl\n\n[Wallets](/wallets)");
});
