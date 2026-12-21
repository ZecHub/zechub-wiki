import { rewriteMerchantGuide } from "@/lib/pageOverrides/merchantGuide";

describe("merchant guide", () => {
  it("gives the block time of today's chain (25 s since NU7, ZIP 218)", () => {
    const served = rewriteMerchantGuide("# Accept Payments as a Merchant\n");
    expect(served).toContain("Zcash produces a block about every 25 seconds.");
    expect(served).not.toContain("75 seconds");
  });
});
