jest.mock("../authAndFetch", () => ({ getRootCached: jest.fn() }));

import { manifestFileForSlug } from "../contentPaths";
import { getDynamicRoute } from "../helpers";
import { keyToWikiPath } from "../wikiPaths";

// Real menu-titles keys (translation/menu-titles/en.json, 2026-12-11). The
// first five sit in folders that are not Title_Case, and their pages 404 on
// zechub.wiki while the sitemap and side menu link to them.
const brokenKeys = [
  "archive/coinholder_log_parser/help.md",
  "archive/multisigdemo/MultiSigDemo.md",
  "archive/workshops/zcashContributorWorkshopDay3.md",
  "tutorials/shieldedNewsletter/readme.md",
  "tutorials/zenithserver/zenithBeta.md",
];
const keys = [
  ...brokenKeys,
  "Zcash_Tech/Lightwallet_Nodes.md",
  "Using_Zcash/Spend_Zcash/Top_10_Places_to_spend_ZEC.md",
  "guides/frostdemo/ywallet-frost-demo.md",
  "Research/zcash-foundations-series/article-0/article-0-shielded-transaction.md",
];

const slugOf = (key: string) => keyToWikiPath(key).slice(1).split("/");

describe("manifestFileForSlug", () => {
  it("maps each broken URL to its exact file", () => {
    expect(
      manifestFileForSlug(["archive", "coinholder-log-parser", "help"], keys),
    ).toBe("/site/archive/coinholder_log_parser/help.md");
    expect(manifestFileForSlug(["archive", "multisigdemo", "multisigdemo"], keys)).toBe(
      "/site/archive/multisigdemo/MultiSigDemo.md",
    );
    expect(
      manifestFileForSlug(["archive", "workshops", "zcashcontributorworkshopday3"], keys),
    ).toBe("/site/archive/workshops/zcashContributorWorkshopDay3.md");
    expect(manifestFileForSlug(["tutorials", "shieldednewsletter", "readme"], keys)).toBe(
      "/site/tutorials/shieldedNewsletter/readme.md",
    );
    expect(manifestFileForSlug(["tutorials", "zenithserver", "zenithbeta"], keys)).toBe(
      "/site/tutorials/zenithserver/zenithBeta.md",
    );
  });

  it("covers what the old guess got wrong (the bug this fixes)", () => {
    for (const key of brokenKeys) {
      const slug = slugOf(key);
      expect(getDynamicRoute(slug)).not.toBe(`/site/${key}`);
      expect(manifestFileForSlug(slug, keys)).toBe(`/site/${key}`);
    }
  });

  it("round-trips every manifest key, so sitemap URLs always resolve", () => {
    for (const key of keys) {
      expect(manifestFileForSlug(slugOf(key), keys)).toBe(`/site/${key}`);
    }
  });

  it("agrees with the old route for Title_Case pages", () => {
    const slug = ["zcash-tech", "lightwallet-nodes"];
    expect(manifestFileForSlug(slug, keys)).toBe(getDynamicRoute(slug));
  });

  it("matches URLs case-insensitively and accepts a site/ prefix on keys", () => {
    expect(
      manifestFileForSlug(["Archive", "Coinholder-Log-Parser", "HELP"], keys),
    ).toBe("/site/archive/coinholder_log_parser/help.md");
    expect(manifestFileForSlug(["zcash-tech", "nu5"], ["site/Zcash_Tech/NU5.md"])).toBe(
      "/site/Zcash_Tech/NU5.md",
    );
  });

  it("returns null when the manifest has no such page, so callers keep their fallback", () => {
    expect(manifestFileForSlug(["archive", "nope"], keys)).toBeNull();
    expect(manifestFileForSlug(["archive"], keys)).toBeNull(); // a folder, not a file
    expect(manifestFileForSlug(["archive", "coinholder-log-parser", "help"], [])).toBeNull();
    expect(manifestFileForSlug([], keys)).toBeNull();
    expect(manifestFileForSlug(["archive", "x"], ["archive/x.sh"])).toBeNull();
  });
});
