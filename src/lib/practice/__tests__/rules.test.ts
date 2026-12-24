import {
  BLOCK_SECONDS,
  CONFIRMATIONS,
  countActions,
  EXPIRY_BLOCKS,
  judge,
  minimumFee,
  movePlan,
} from "../rules";
import { ZAT_PER_ZEC, type ChainTransaction, type JudgeContext } from "../types";
import { mainnet, toChainTransaction } from "../testing/mainnet";

const zec = (amount: number) => Math.round(amount * ZAT_PER_ZEC);

const nothing: ChainTransaction = {
  id: "t",
  version: 6,
  expiryHeight: 3_710_120,
  anchorHeight: null,
  publicInputs: [],
  publicOutputs: [],
  saplingSpends: 0,
  saplingOutputs: 0,
  orchardActions: 0,
  ironwoodActions: 0,
  leavesPool: { sapling: 0, orchard: 0, ironwood: 0 },
};
const tx = (over: Partial<ChainTransaction>): ChainTransaction => ({ ...nothing, ...over });
const input = (zat: number, address = "mine") => ({ address, zat, bytes: 148 });
const output = (zat: number, address: string) => ({ address, zat, bytes: 34 });

const context: JudgeContext = { height: 3_710_001, ownAddresses: ["mine", "mine2"], paysSomeoneElse: false };

const shield = tx({
  publicInputs: [input(zec(5))],
  ironwoodActions: 2,
  leavesPool: { sapling: 0, orchard: 0, ironwood: 3000 - zec(5) },
});

describe("the numbers readers see", () => {
  it("uses the block time, expiry and waiting times since NU7", () => {
    expect(BLOCK_SECONDS).toBe(25);
    expect(EXPIRY_BLOCKS).toBe(120);
    expect(CONFIRMATIONS).toEqual({ others: 10, own: 3 });
  });
});

describe("real transactions since NU8", () => {
  it("has all of them", () => {
    expect(mainnet).toHaveLength(87);
    expect(new Set(mainnet.map((row) => row.kind)).size).toBe(36);
  });

  it.each(mainnet.map((row) => [`${row.kind} ${row.txid.slice(0, 8)}`, row] as const))("%s", (_name, row) => {
    const real = toChainTransaction(row);
    expect(countActions(real)).toBe(row.logicalActions);
    expect(judge(real, { height: row.height, ownAddresses: [], paysSomeoneElse: false }).answer).not.toBe("refused");
    // A coinbase transaction collects fees and pays none.
    expect(minimumFee(real)).toBe(row.minimumFeeZat ?? 0);
  });
});

describe("minimumFee", () => {
  it("charges for two actions even when there is less to do", () => {
    expect(minimumFee(tx({ publicInputs: [input(1)], publicOutputs: [output(1, "shop")] }))).toBe(2000);
  });

  it("counts the bytes of all public inputs together, 160 to an action", () => {
    // 22 inputs of 148 bytes are 3,256 bytes: 21 actions, plus 2 for Ironwood.
    const many = tx({ publicInputs: Array.from({ length: 22 }, () => input(1)), ironwoodActions: 2 });
    expect(minimumFee(many)).toBe(23_000);
  });

  it("takes the larger side in Sapling, and every action in Orchard and Ironwood", () => {
    expect(countActions(tx({ saplingSpends: 5, saplingOutputs: 2 }))).toBe(5);
    expect(countActions(tx({ orchardActions: 16 }))).toBe(16);
    expect(countActions(tx({ orchardActions: 2, ironwoodActions: 1 }))).toBe(3);
  });
});

describe("what the network refuses", () => {
  const into = (pool: "sapling" | "orchard") =>
    tx({
      publicInputs: [input(zec(1))],
      saplingOutputs: pool === "sapling" ? 2 : 0,
      orchardActions: pool === "orchard" ? 2 : 0,
      leavesPool: { sapling: 0, orchard: 0, ironwood: 0, [pool]: 3000 - zec(1) },
    });

  it("lets no money into Sapling or Orchard", () => {
    expect(judge(into("sapling"), context)).toEqual({ answer: "refused", reason: "saplingClosed" });
    expect(judge(into("orchard"), context)).toEqual({ answer: "refused", reason: "orchardClosed" });
  });

  it("lets no more money out than in", () => {
    const tooMuch = tx({ ironwoodActions: 2, publicInputs: [input(zec(1))], leavesPool: { sapling: 0, orchard: 0, ironwood: -zec(1) - 1 } });
    expect(judge(tooMuch, context)).toEqual({ answer: "refused", reason: "notEnoughMoney" });
  });

  it("counts burned money as spent", () => {
    const burns = tx({ ironwoodActions: 2, burned: 1001, leavesPool: { sapling: 0, orchard: 0, ironwood: 1000 } });
    expect(judge(burns, context)).toEqual({ answer: "refused", reason: "notEnoughMoney" });
  });

  it("takes a transaction up to and including its expiry block", () => {
    expect(judge(shield, { ...context, height: shield.expiryHeight })).toEqual({ answer: "fine" });
    expect(judge(shield, { ...context, height: shield.expiryHeight + 1 })).toEqual({ answer: "refused", reason: "expired" });
  });

  it("never expires a transaction without an expiry block", () => {
    expect(judge(tx({ ...shield, expiryHeight: 0 }), { ...context, height: 9_000_000 })).toEqual({ answer: "fine" });
  });
});

describe("what a good wallet avoids", () => {
  const friend = { ...context, paysSomeoneElse: true };
  const unwise = (reason: string) => ({ answer: "unwise", reason });

  it("finds nothing wrong with shielding your own money", () => {
    expect(judge(shield, context)).toEqual({ answer: "fine" });
  });

  it("finds nothing wrong with paying from one private pool", () => {
    const privately = tx({ ironwoodActions: 2, leavesPool: { sapling: 0, orchard: 0, ironwood: 2000 } });
    expect(judge(privately, friend)).toEqual({ answer: "fine" });
    const toShop = tx({ ironwoodActions: 2, publicOutputs: [output(zec(2), "shop")], leavesPool: { sapling: 0, orchard: 0, ironwood: zec(2) + 3000 } });
    expect(judge(toShop, friend)).toEqual({ answer: "fine" });
  });

  it("avoids public to someone else's public address", () => {
    const pays = tx({ publicInputs: [input(zec(3))], publicOutputs: [output(zec(2), "shop"), output(zec(1) - 2000, "mine")] });
    expect(judge(pays, friend)).toEqual(unwise("publicToPublic"));
  });

  it("avoids paying a private address from a public one, but allows public change", () => {
    const change = { ...shield, publicOutputs: [output(zec(3), "mine")], leavesPool: { sapling: 0, orchard: 0, ironwood: 3000 - zec(2) } };
    expect(judge(change, friend)).toEqual(unwise("paysFromPublic"));
    expect(judge(change, context)).toEqual({ answer: "fine" });
  });

  it("avoids shielding two public addresses together, but not two coins on one", () => {
    const two = (second: string) => ({ ...shield, publicInputs: [input(zec(2)), input(zec(3), second)] });
    expect(judge(two("mine2"), context)).toEqual(unwise("linksAddresses"));
    expect(judge(two("mine"), context)).toEqual({ answer: "fine" });
  });

  it("avoids spending from two places at once", () => {
    const pools = tx({ orchardActions: 2, ironwoodActions: 2, publicOutputs: [output(zec(3), "shop")], leavesPool: { sapling: 0, orchard: zec(1) + 5000, ironwood: zec(2) } });
    expect(judge(pools, friend)).toEqual(unwise("mixesPools"));
    const publicToo = { ...shield, saplingSpends: 1, saplingOutputs: 2, leavesPool: { sapling: 6000, orchard: 0, ironwood: -zec(5) } };
    expect(judge(publicToo, context)).toEqual(unwise("mixesPools"));
  });
});

describe("movePlan", () => {
  const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

  it("splits 3.701 ZEC the way exercise 6 shows it", () => {
    expect(movePlan(370_100_000)).toEqual({ pieces: [2, 1, 0.5, 0.2].map(zec), prepareFee: 16_000, pieceFee: 3000, stays: 72_000 });
  });

  it("gives the example in ZIP 318 when the fees come on top", () => {
    expect(movePlan(12_345_037_000)).toEqual({ pieces: [100, 20, 2, 1, 0.2, 0.2, 0.05].map(zec), prepareFee: 16_000, pieceFee: 3000, stays: 0 });
  });

  it("can't make round pieces out of exactly 3.7 ZEC, because of the fees", () => {
    expect(movePlan(zec(3.7)).pieces).toEqual([2, 1, 0.5, 0.1, 0.05, 0.02, 0.02].map(zec));
  });

  it("leaves a balance alone when no piece fits", () => {
    const smallest = zec(0.01) + 3000 + 16_000;
    expect(movePlan(smallest - 1)).toEqual({ pieces: [], prepareFee: 0, pieceFee: 0, stays: smallest - 1 });
    expect(movePlan(smallest).pieces).toEqual([zec(0.01)]);
    expect(movePlan(0)).toEqual({ pieces: [], prepareFee: 0, pieceFee: 0, stays: 0 });
  });

  it("loses nothing, and leaves less than one more piece, for any balance up to 100 ZEC", () => {
    const allowed = new Set([1, 2, 5].flatMap((n) => [6, 7, 8, 9].map((k) => n * 10 ** k)));
    for (let balance = 0; balance <= zec(100); balance += 7_654_321) {
      const plan = movePlan(balance);
      expect(sum(plan.pieces) + plan.pieces.length * plan.pieceFee + plan.prepareFee + plan.stays).toBe(balance);
      expect(plan.pieces.every((piece) => allowed.has(piece))).toBe(true);
      expect([...plan.pieces].sort((a, b) => b - a)).toEqual(plan.pieces);
      if (plan.pieces.length) expect(plan.stays).toBeLessThan(zec(0.01) + 3000);
      // One coin in, every piece and the rest out: it has to fit the 16 actions.
      expect(1 + plan.pieces.length + 1).toBeLessThanOrEqual(16);
    }
  });

  it("doesn't take a piece whose fee no longer fits", () => {
    const plan = movePlan(zec(1) + 16_000 + 2999);
    expect(plan.pieces[0]).toBe(zec(0.5));
    expect(plan.stays).toBeGreaterThanOrEqual(0);
    expect(movePlan(zec(1) + 16_000 + 3000)).toEqual({ pieces: [zec(1)], prepareFee: 16_000, pieceFee: 3000, stays: 0 });
  });

  it("moves the digits of the amount, as ZIP 318 writes them out", () => {
    const parts: Record<string, number[]> = { 0: [], 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [5], 6: [5, 1], 7: [5, 2], 8: [5, 2, 1], 9: [5, 2, 2] };
    const digits = (zat: number) =>
      [...String(zat)].flatMap((digit, i, all) => parts[digit].map((n) => n * 10 ** (all.length - 1 - i)));
    for (let balance = 0; balance <= zec(100); balance += 1_234_567) {
      const { pieces } = movePlan(balance);
      expect(pieces).toEqual(digits(sum(pieces)));
    }
  });

  it("refuses a balance that needs a second preparing transaction", () => {
    expect(() => movePlan(zec(9999.9999))).toThrow(RangeError);
  });
});
