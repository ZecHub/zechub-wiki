import { rewriteMonetaryPolicyGuide } from "@/lib/pageOverrides/monetaryPolicyGuide";

const economicsHeading = "## What are the economics of Zcash?";
const oldRate =
  "Every 75 seconds, a new [block](https://zcash.readthedocs.io/) is mined to the Zcash blockchain and a block reward of 1.5625 ZEC comes into circulation.";
const currentRate =
  "Every 25 seconds on average (75 seconds before NU7), a new block is mined and a block reward of 0.52083333 ZEC comes into circulation.";

describe("monetary policy guide", () => {
  it("preserves the updated guide including its historical subsidy table", () => {
    const source = [
      "# Zcash Monetary Policy",
      economicsHeading,
      currentRate,
      "### New ZEC per day, era by era",
      "| Second halving | 75 seconds | 1.5625 ZEC | 1,800 |",
      "The next halving is set for block 6,132,390.",
    ].join("\n\n");
    expect(rewriteMonetaryPolicyGuide(source)).toBe(source);
  });

  it("preserves the first post-NU7 revision with the old title", () => {
    const source = [
      "# Zcash Basics",
      economicsHeading,
      currentRate + " Before NU7 the reward was 1.5625 ZEC per block.",
    ].join("\n\n");
    expect(rewriteMonetaryPolicyGuide(source)).toBe(source);
  });

  it("preserves the new guide when it quotes the old description", () => {
    const source = ["# Zcash Monetary Policy", economicsHeading, currentRate, `> ${oldRate}`].join("\n\n");
    expect(rewriteMonetaryPolicyGuide(source)).toBe(source);
  });

  it("still rewrites the pre-NU7 guide and preserves its preamble", () => {
    const prefix = "<!-- source metadata -->\n\n";
    const source = prefix + ["# Zcash Basics", economicsHeading, oldRate].join("\n\n");
    const result = rewriteMonetaryPolicyGuide(source);
    expect(result).toMatch(/^<!-- source metadata -->\n\n# Zcash Monetary Policy/);
    expect(result).toContain("0.52083333 ZEC");
    expect(result).not.toContain(oldRate);
  });
});
