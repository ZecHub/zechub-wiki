/**
 * The fixture is trimmed from the current source page (ZecHub/zechub main,
 * site/Zcash_Tech/Zaino.md) and keeps the lines the rewrite replaces.
 */
import { rewriteZainoGuide } from "@/lib/pageOverrides/zainoGuide";

const source = [
  "# Zaino Indexer",
  "",
  "## TL;DR",
  "",
  "* Zaino is active infrastructure, but operators should check the official Zaino and Z3 documentation for current deployment details before running it in production.",
  "",
  "### How It Fits in the Current Zcash Stack",
  "",
  "In the default Z3 deployment, Zebra and Zallet run together. Zallet reaches Zebra directly, so an operator running only a local wallet stack does not need to start the standalone Zaino service.",
  "",
  "### Zaino and lightwalletd",
  "",
  "lightwalletd is the original light wallet server. Zaino is the Rust-based successor path for this role.",
  "",
].join("\n");

describe("rewriteZainoGuide", () => {
  const served = rewriteZainoGuide(source);

  it("says which release follows NU7 and which follows NU8", () => {
    expect(served).toContain("| 0.11.0 | December 4, 2026 | NU7 and Zebra 7 support |");
    expect(served).toContain("| 0.12.0 | December 16, 2026 | NU8 support.");
    expect(served).not.toMatch(/NU7 is not mentioned|None of the announcements mentions NU7/);
  });

  it("tells operators in the TL;DR to run 0.12.0 or later", () => {
    const tldr = served.slice(served.indexOf("## TL;DR"), served.indexOf("Release status"));
    expect(tldr).toContain("Zaino needs version 0.12.0 or later");
  });

  it("does not say that current Zallet embeds Zaino", () => {
    expect(served).toContain("Since 0.1.0-beta.4, Zallet reads Zebra's state database directly");
    expect(served).toContain("Versions up to 0.1.0-beta.3 had a Zaino backend");
    expect(served).not.toContain("Zallet embeds Zaino's indexer libraries");
  });
});
