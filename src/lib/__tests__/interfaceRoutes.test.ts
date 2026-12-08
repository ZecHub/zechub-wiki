import { manifest, matchRouteType } from "@/lib/interfaceRoutes";

jest.mock("@/i18n/routing", () => ({
  routing: {
    locales: [
      "en",
      "it",
      "fr",
      "es",
      "de",
      "pt",
      "ar",
      "zh",
      "hi",
      "ru",
      "ja",
      "ko",
      "tr",
      "uk",
      "sw",
      "yo",
      "ig",
      "ak",
      "ee",
      "id",
      "el",
      "fa",
    ],
    defaultLocale: "en",
  },
}));

describe("interface route classifier", () => {
  it("classifies the home route with and without a locale prefix", () => {
    expect(matchRouteType("/")).toBe("home");
    expect(matchRouteType("/en")).toBe("home");
  });

  it("classifies explicit pages with and without a locale prefix", () => {
    expect(matchRouteType("/governance-howto")).toBe("static");
    expect(matchRouteType("/en/governance-howto")).toBe("static");
    expect(matchRouteType("/es/governance-howto")).toBe("static");
    expect(matchRouteType("/ar/governance-howto")).toBe("static");
    expect(matchRouteType("/dao")).toBe("static");
  });

  it("classifies the catch-all content and content section routes", () => {
    const content = manifest.routes.find((route) => route.type === "content");
    const section = manifest.routes.find((route) => route.type === "content-section");
    expect(content).toBeDefined();
    expect(section).toBeDefined();
    if (content) expect(matchRouteType(content.path)).toBe("content");
    if (section) expect(matchRouteType(section.path)).toBe("content-section");
  });

  it("classifies embed, redirect, rewrite, handler, and metadata routes", () => {
    const redirect = manifest.routes.find((route) => route.type === "redirect");
    const rewrite = manifest.routes.find((route) => route.type === "rewrite");
    expect(matchRouteType("/embed/zcash")).toBe("embed");
    expect(redirect && matchRouteType(redirect.path)).toBe("redirect");
    expect(rewrite && matchRouteType(rewrite.path)).toBe("rewrite");
    expect(matchRouteType("/rss.xml")).toBe("route-handler");
    expect(matchRouteType("/sitemap.xml")).toBe("metadata");
    expect(matchRouteType("/robots.txt")).toBe("metadata");
  });

  it("returns content for an unknown path", () => {
    expect(matchRouteType("/this-page-does-not-exist")).toBe("content");
  });

  it("covers every route type at least once", () => {
    for (const type of manifest.types) {
      expect(manifest.routes.some((route) => route.type === type)).toBe(true);
    }
  });

  it("records the route surface counts and path sets", () => {
    expect(manifest.counts.explicitPages).toBe(manifest.staticPaths.length);
    expect(manifest.counts.contentPages).toBeGreaterThan(0);
    expect(manifest.counts.locales).toBeGreaterThan(1);
    expect(manifest.contentSections.length).toBeGreaterThan(0);
    expect(manifest.handlerPaths).toContain("/rss.xml");
    expect(manifest.metadataPaths).toEqual(["/sitemap.xml", "/robots.txt"]);
  });
});
