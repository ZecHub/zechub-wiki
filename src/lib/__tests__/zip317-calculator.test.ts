import { POOLS, poolsPayableFrom } from "../poolPayments";
import { conventionalFee, simpleTransfer } from "../zip317";
import {
  EMPTY_SHAPE,
  FEE_REDUCTION_HEIGHT,
  FEE_SCHEDULES,
  MAX_COUNT,
  estimateFee,
  parseCount,
  rejectedBecause,
  shapeToTransaction,
  transferShape,
  zatsToZec,
} from "../zip317-calculator";

const fee = (id: string) => FEE_SCHEDULES.find((s) => s.id === id)!.marginalFee;

describe("fee schedules", () => {
  it("offers ZIP 2009's 1,000 zats and ZIP 317's original 5,000 zats", () => {
    expect(fee("zip2009")).toBe(1000);
    expect(fee("zip317")).toBe(5000);
  });

  it("uses the ZIP 2009 activation heights", () => {
    expect(FEE_REDUCTION_HEIGHT).toEqual({ mainnet: 3_590_000, testnet: 4_465_026 });
  });
});

describe("estimateFee", () => {
  // ZIP 317: a minimal transaction pays grace_actions × marginal_fee, which is
  // the original conventional fee of 10,000 zatoshis. ZIP 2009 cuts it to 2,000.
  it("prices a minimal transaction at the grace actions", () => {
    expect(estimateFee(EMPTY_SHAPE, fee("zip317")).feeZats).toBe(10_000);
    expect(estimateFee(EMPTY_SHAPE, fee("zip2009")).feeZats).toBe(2_000);
  });

  it("charges the larger side of a transparent sweep", () => {
    const sweep = { ...EMPTY_SHAPE, transparentInputs: 10, transparentOutputs: 1 };
    const estimate = estimateFee(sweep, fee("zip317"));

    expect(estimate.actions.transparent).toBe(10);
    expect(estimate.feeZats).toBe(50_000);
    expect(estimateFee(sweep, fee("zip2009")).feeZats).toBe(10_000);
  });

  it("adds one contribution per pool", () => {
    const shielding = { ...EMPTY_SHAPE, transparentInputs: 3, orchardOutputs: 1 };
    const estimate = estimateFee(shielding, fee("zip2009"));

    expect(estimate.actions).toMatchObject({ transparent: 3, orchard: 2, total: 5, billed: 5 });
    expect(estimate.feeZats).toBe(5_000);
  });
});

describe("the rules since NU8", () => {
  const now = (shape: Partial<typeof EMPTY_SHAPE>) => estimateFee({ ...EMPTY_SHAPE, ...shape }, fee("zip2009"));

  // ZIP 326: an Orchard Action spends a note or creates one, never both.
  it.each([
    [1, 4_000],
    [2, 5_000],
    [3, 6_000],
    [10, 13_000],
  ])("charges for %i Orchard notes and their change", (orchardSpends, zats) => {
    expect(now({ orchardSpends, orchardOutputs: 1, ironwoodOutputs: 1 }).feeZats).toBe(zats);
  });

  it("still charges Ironwood for its busier side only", () => {
    expect(now({ ironwoodSpends: 10, ironwoodOutputs: 2 }).feeZats).toBe(10_000);
  });

  // ZIP 317 Revision 3. A real one with 22 inputs paid 23,000 zats:
  // 2cf68565eaf0caae36bc02483ac964502a9f74fc8c52165b426a3f3b6a9878b8
  it("counts 160 bytes of transparent inputs as one action", () => {
    expect(now({ transparentInputs: 22, ironwoodOutputs: 1 })).toMatchObject({
      actions: { transparent: 21, ironwood: 2, total: 23 },
      feeZats: 23_000,
    });
    expect(now({ transparentInputs: 1, ironwoodOutputs: 1 }).feeZats).toBe(3_000);
  });
});

describe("shapeToTransaction", () => {
  it("pads a used Sapling bundle to two outputs and leaves unused pools empty", () => {
    expect(shapeToTransaction({ ...EMPTY_SHAPE, saplingSpends: 1 })).toMatchObject({
      publicInputs: [],
      publicOutputs: [],
      saplingSpends: 1,
      saplingOutputs: 2,
      orchardActions: 0,
      ironwoodActions: 0,
    });
  });

  it("needs an Orchard Action for every spend and output, and an Ironwood one for the busier side", () => {
    const tx = shapeToTransaction({ ...EMPTY_SHAPE, orchardSpends: 5, orchardOutputs: 2, ironwoodOutputs: 1 });

    expect(tx.orchardActions).toBe(7);
    expect(tx.ironwoodActions).toBe(2);
  });

  it("sizes transparent counts as standard P2PKH", () => {
    const tx = shapeToTransaction({ ...EMPTY_SHAPE, transparentInputs: 2, transparentOutputs: 3 });
    expect(tx.publicInputs.map((input) => input.bytes)).toEqual([148, 148]);
    expect(tx.publicOutputs.map((output) => output.bytes)).toEqual([34, 34, 34]);
  });

  it("ignores negative, fractional and oversized counts", () => {
    const tx = shapeToTransaction({ ...EMPTY_SHAPE, saplingSpends: -4, orchardSpends: 2.7, ironwoodOutputs: 1e9 });

    expect(tx.saplingSpends).toBe(0);
    expect(tx.orchardActions).toBe(2);
    expect(tx.ironwoodActions).toBe(MAX_COUNT);
  });
});

describe("transferShape", () => {
  // With one note, change or no change, the wallet model in zip317.ts still holds.
  it.each(POOLS.flatMap((from) => poolsPayableFrom(from).map((to) => [from, to] as const)))(
    "costs the same as simpleTransfer for %s to %s",
    (from, to) => {
      expect(estimateFee(transferShape(from, to), fee("zip2009")).feeZats).toBe(conventionalFee(simpleTransfer(from, to)));
    },
  );
});

describe("parseCount", () => {
  it("accepts whole numbers only", () => {
    expect(parseCount(" 7 ")).toBe(7);
    expect(parseCount("")).toBe(0);
    expect(parseCount("-1")).toBe(0);
    expect(parseCount("1.5")).toBe(0);
    expect(parseCount("1e3")).toBe(0);
    expect(parseCount("999999")).toBe(MAX_COUNT);
  });
});

describe("zatsToZec", () => {
  it("converts exactly and trims trailing zeros", () => {
    expect(zatsToZec(10_000)).toBe("0.0001");
    expect(zatsToZec(2_000)).toBe("0.00002");
    expect(zatsToZec(100_000_000)).toBe("1");
    expect(zatsToZec(150_000_001)).toBe("1.50000001");
  });
});

describe("rejectedBecause", () => {
  it("names the closed pool when nothing in that pool funds its outputs", () => {
    expect(rejectedBecause({ ...EMPTY_SHAPE, ironwoodSpends: 1, saplingOutputs: 1 })).toEqual([
      expect.stringContaining("Sapling"),
    ]);
    expect(rejectedBecause({ ...EMPTY_SHAPE, transparentInputs: 1, orchardOutputs: 1 })).toEqual([
      expect.stringContaining("Orchard"),
    ]);
    expect(rejectedBecause({ ...EMPTY_SHAPE, ironwoodSpends: 1, saplingOutputs: 1, orchardOutputs: 1 })).toHaveLength(2);
  });

  it("accepts change inside a closed pool and payments out of it", () => {
    expect(rejectedBecause({ ...EMPTY_SHAPE, saplingSpends: 1, saplingOutputs: 2 })).toEqual([]);
    expect(rejectedBecause({ ...EMPTY_SHAPE, orchardSpends: 1, orchardOutputs: 1, ironwoodOutputs: 1 })).toEqual([]);
    expect(rejectedBecause(EMPTY_SHAPE)).toEqual([]);
  });
});
