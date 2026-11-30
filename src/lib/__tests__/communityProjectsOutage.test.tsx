/**
 * Community Projects when its source cannot be loaded and Next has no saved
 * copy. fetch is replaced, so Next's cache (which serves a saved copy during an
 * outage) is not exercised; the cache option that enables it is asserted.
 */

import React from "react";
import Page from "@/app/[locale]/zcash-community/community-projects/page";

jest.mock("@/lib/getDictionary", () => ({
  getDictionary: jest.fn().mockResolvedValue({}),
}));
jest.mock("@/lib/communityProjectImages", () => ({
  attachImages: (p: unknown[]) => p,
}));
// Only used for metadata; next-intl's routing module is ESM, which Jest cannot
// load as CommonJS.
jest.mock("@/i18n/routing", () => ({
  routing: { defaultLocale: "en", locales: ["en"] },
}));
jest.mock("@/lib/helpers", () => ({
  genMetadata: jest.fn(),
  getBanner: () => "",
}));
jest.mock("@/lib/localeCoverage", () => ({
  buildAlternatesAllLocales: () => ({}),
}));
jest.mock("@/app/[locale]/zcash-community/community-projects/ClientPage", () => ({
  __esModule: true,
  default: () => null,
}));

const MARKDOWN =
  "## Wallets\n### Example\nA wallet.\n[Visit](https://example.com)\n";

const originalFetch = global.fetch;
const fetchMock = jest.fn();

async function renderedProjects(): Promise<unknown[]> {
  const element = (await Page()) as React.ReactElement<{
    projects: unknown[];
  }>;
  return element.props.projects;
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("Community Projects source", () => {
  it("shows an empty list instead of failing when the request fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(renderedProjects()).resolves.toEqual([]);
  });

  it("does not parse the body of an error response", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => MARKDOWN,
    });
    await expect(renderedProjects()).resolves.toEqual([]);
  });

  it("parses the source and keeps Next's one-hour fetch cache", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => MARKDOWN,
    });
    await expect(renderedProjects()).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/main/site/Zcash_Community/Community_Projects.md"),
      { next: { revalidate: 3600 } },
    );
  });
});
