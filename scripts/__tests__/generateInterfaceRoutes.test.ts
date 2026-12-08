import assert from "node:assert/strict";
import test from "node:test";
import { buildManifest, scanPagePaths } from "../generate-interface-routes.mjs";
import { keyToWikiPath } from "../../src/lib/wikiPaths";

const fixture = {
  pagePaths: [
    "/",
    "/dao",
    "/developers",
    "/embed/zcash",
    "/governance-howto",
    "/tools",
  ],
  contentTitles: {
    "site/Guides/Free2Z_Live.md": "Free2Z Live",
    "site/Guides/Akash.md": "Akash",
    "site/Using_Zcash/Shielded_Pools.md": "Shielded Pools",
  },
  redirects: [
    {
      source: "/using-zcash/centralizedswaps",
      destination: "/using-zcash/centralized-swaps",
      permanent: true,
    },
    {
      source: "/:locale/using-zcash/centralizedswaps",
      destination: "/:locale/using-zcash/centralized-swaps",
      permanent: true,
    },
  ],
  rewrites: [
    {
      source: "/start-here/network-upgrades",
      destination: "/zcash-evolution",
    },
    {
      source: "/rss.xml",
      destination: "/en/rss.xml",
    },
  ],
  locales: ["en", "es", "ar"],
  defaultLocale: "en",
  handlerPaths: ["/rss.xml", "/api/content-md"],
  metadataPaths: ["/sitemap.xml", "/robots.txt"],
  keyToWikiPath,
};

test("builds a deterministic manifest with every route type", () => {
  const manifest = buildManifest(fixture);
  assert.deepEqual(manifest.types, [
    "home",
    "static",
    "content",
    "content-section",
    "not-found",
    "redirect",
    "rewrite",
    "embed",
    "route-handler",
    "metadata",
  ]);
  for (const type of manifest.types) {
    assert.ok(
      manifest.routes.some((route) => route.type === type),
      `${type} has a representative route`,
    );
  }
  assert.equal(
    JSON.stringify(manifest),
    JSON.stringify(buildManifest(fixture)),
  );
});

test("keeps every explicit page in the classifier path set", () => {
  const manifest = buildManifest(fixture);
  assert.deepEqual(manifest.staticPaths, [...fixture.pagePaths].sort());
  assert.equal(manifest.counts.explicitPages, fixture.pagePaths.length);
  assert.ok(manifest.staticPaths.includes("/dao"));
  assert.ok(manifest.staticPaths.includes("/embed/zcash"));
});

test("derives content sections and one content sample per section", () => {
  const manifest = buildManifest(fixture);
  assert.deepEqual(manifest.contentSections, ["/guides", "/using-zcash"]);
  assert.ok(
    manifest.routes.some(
      (route) => route.type === "content" && route.path === "/guides/akash",
    ),
  );
  assert.ok(
    manifest.routes.some(
      (route) =>
        route.type === "content" &&
        route.path === "/using-zcash/shielded-pools",
    ),
  );
  assert.equal(manifest.counts.contentPages, 3);
});

test("marks redirects skip, rewrites wrap, and handlers skip", () => {
  const manifest = buildManifest(fixture);
  const redirect = manifest.routes.find(
    (route) => route.type === "redirect",
  );
  const rewrite = manifest.routes.find((route) => route.type === "rewrite");
  const handler = manifest.routes.find(
    (route) => route.type === "route-handler",
  );
  assert.equal(redirect?.path, "/using-zcash/centralizedswaps");
  assert.equal(redirect?.target, "/using-zcash/centralized-swaps");
  assert.equal(redirect?.shell, "skip");
  assert.equal(rewrite?.path, "/start-here/network-upgrades");
  assert.equal(rewrite?.target, "/zcash-evolution");
  assert.equal(rewrite?.shell, "wrap");
  assert.equal(handler?.path, "/rss.xml");
  assert.equal(handler?.shell, "skip");
});

test("adds localized and feature representatives", () => {
  const manifest = buildManifest(fixture);
  const ar = manifest.routes.find(
    (route) => route.type === "static" && route.locale === "ar",
  );
  const es = manifest.routes.find(
    (route) => route.type === "static" && route.locale === "es",
  );
  const client = manifest.routes.find((route) =>
    route.features.includes("client-heavy"),
  );
  assert.equal(ar?.url, "/ar/governance-howto");
  assert.ok(ar?.features.includes("rtl"));
  assert.equal(es?.url, "/es/governance-howto");
  assert.equal(client?.path, "/tools");
});

test("throws when a route type has no representative", () => {
  assert.throws(
    () => buildManifest({ ...fixture, contentTitles: {} }),
    /route type content has no representative path/,
  );
});

test("scans the app tree and skips dynamic segments", () => {
  const pages = scanPagePaths();
  assert.ok(pages.includes("/"));
  assert.ok(pages.includes("/governance-howto"));
  assert.ok(pages.includes("/embed/zcash"));
  assert.ok(!pages.includes("/[...slug]"));
});
