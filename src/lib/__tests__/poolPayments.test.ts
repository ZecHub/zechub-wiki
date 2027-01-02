import { POOLS, canPay, poolsPayableFrom } from "../poolPayments";

describe("which pool can pay into which since NU8", () => {
  // Rows pay, columns receive: transparent, sapling, orchard, ironwood.
  it.each([
    ["transparent", [true, false, false, true]],
    ["sapling", [true, true, false, true]],
    ["orchard", [true, false, false, true]],
    ["ironwood", [true, false, false, true]],
  ] as const)("from %s", (from, expected) => {
    expect(POOLS.map((to) => canPay(from, to))).toEqual(expected);
    expect(poolsPayableFrom(from)).toEqual(POOLS.filter((_, i) => expected[i]));
  });
});
