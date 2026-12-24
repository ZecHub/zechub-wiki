/**
 * Sapling takes no new value since NU8 (block 3,685,000, 17 December 2026, ZIP 219),
 * and Sprout funds can't be moved since NU7. These pages and visualizer steps used to
 * say otherwise. Sources are trimmed to the lines each rewrite's guard looks for.
 */

import { rewriteDonationsGuide } from "@/lib/pageOverrides/donationsGuide";
import { rewriteShieldedPoolsGuide } from "@/lib/pageOverrides/shieldedPoolsGuide";
import { POOLS, STAGES } from "@/components/visualizer/zcash-pool-visualizer/types";

describe("Sapling is exit-only since NU8", () => {
  it("Shielded Pools says so, and no longer tells readers to move Sprout funds", () => {
    const source = "# Zcash Value Pools \n\n## TL;DR\n\nold text\n";
    const served = rewriteShieldedPoolsGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("is **exit-only** since NU8 on 17 December 2026");
    expect(served).not.toMatch(/Sapling is unaffected|it still accepts funds|is still accepted/);
    expect(served).not.toMatch(/move them into a newer pool/i);
  });

  it("Receive Donations tells readers not to publish a zs address", () => {
    const source = "# Receive Donations Privately with Zcash\n\nold text\n";
    const served = rewriteDonationsGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("Do not publish an older address starting with `zs`");
    expect(served).not.toContain("still work");
  });

  it("the pool visualizer doesn't shield funds into a closed pool", () => {
    const targets = STAGES.filter((s) => s.type === "transaction").map((s) => s.transactionTo);
    expect(targets).toEqual(["ironwood"]);
    expect(POOLS.sapling.description).toContain("Exit-only since NU8");
  });
});
