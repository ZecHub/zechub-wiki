import { formatBalanceAmount } from "@/lib/penumbra/format";

// Exponents from the Penumbra registry (prax-wallet/registry, penumbra-1):
// UM 6, BCH 8, DAI 18.
describe("Penumbra balance amount", () => {
  it("uses the asset's display exponent", () => {
    expect(formatBalanceAmount({ lo: BigInt(12500000), hi: BigInt(0) }, 6)).toBe("12.5");
    expect(formatBalanceAmount({ lo: BigInt(50000000), hi: BigInt(0) }, 8)).toBe("0.5");
    expect(formatBalanceAmount({ lo: BigInt("1000000000000000000"), hi: BigInt(0) }, 18)).toBe("1");
  });

  it("includes the high 64 bits of the amount", () => {
    // 20 DAI = 2e19 base units, above 2^64.
    expect(
      formatBalanceAmount({ lo: BigInt("1553255926290448384"), hi: BigInt(1) }, 18)
    ).toBe("20");
  });

  it("stays exact above 2^53", () => {
    // 1 DAI + 1 base unit.
    expect(formatBalanceAmount({ lo: BigInt("1000000000000000001"), hi: BigInt(0) }, 18)).toBe(
      "1.000000000000000001"
    );
    // 2^64 + 1 base units at exponent 18 = 18.446744073709551617.
    expect(formatBalanceAmount({ lo: BigInt(1), hi: BigInt(1) }, 18)).toBe("18.446744073709551617");
    expect(formatBalanceAmount({ lo: BigInt(1), hi: BigInt(0) }, 6)).toBe("0.000001");
  });

  it("falls back to 6 decimals when the exponent is unknown", () => {
    expect(formatBalanceAmount({ lo: BigInt(1000000) }, undefined)).toBe("1");
    expect(formatBalanceAmount(undefined)).toBe("0");
  });
});
