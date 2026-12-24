import { judge, minimumFee, movePlan } from "../rules";
import { mainnet, toChainTransaction } from "../testing/mainnet";
import { buildTransaction, feeFor, feePaid, firstPieceHeight } from "../transaction";
import { ZAT_PER_ZEC, type PrivatePool, type TransactionParts } from "../types";

const zec = (amount: number) => Math.round(amount * ZAT_PER_ZEC);
const height = 3_710_000;
const coin = (pool: PrivatePool, zat: number) => ({ pool, zat });
const open = (address: string, zat: number) => ({ address, zat });

const parts = (over: Partial<TransactionParts>): TransactionParts => ({
  id: "t1",
  height,
  purpose: "payment",
  publicInputs: [],
  publicOutputs: [],
  privateInputs: [],
  privateOutputs: [],
  ...over,
});

const cases: readonly (readonly [string, number, TransactionParts])[] = [
  ["one public coin, shielded", 3000, parts({ publicInputs: [open("t1me", zec(5))], privateOutputs: [coin("ironwood", zec(5) - 3000)] })],
  ["private to private, one coin, with change", 2000, parts({ privateInputs: [coin("ironwood", zec(7.5))], privateOutputs: [coin("ironwood", zec(2)), coin("ironwood", zec(5.5) - 2000)] })],
  ["private to private, one coin, no change", 2000, parts({ privateInputs: [coin("ironwood", zec(2) + 2000)], privateOutputs: [coin("ironwood", zec(2))] })],
  ["private to private, five coins", 5000, parts({ privateInputs: Array.from({ length: 5 }, () => coin("ironwood", zec(1))), privateOutputs: [coin("ironwood", zec(4.5)), coin("ironwood", zec(0.5) - 5000)] })],
  ["private to a public address, with change", 3000, parts({ privateInputs: [coin("ironwood", zec(5))], publicOutputs: [open("t1shop", zec(1))], privateOutputs: [coin("ironwood", zec(4) - 3000)] })],
  ["public to a private address, change back to public", 3000, parts({ publicInputs: [open("t1me", zec(7.5))], publicOutputs: [open("t1me", zec(5.5) - 3000)], privateOutputs: [coin("ironwood", zec(2))] })],
  ["all of Orchard at once, one coin", 4000, parts({ privateInputs: [coin("orchard", zec(3.701))], privateOutputs: [coin("ironwood", zec(3.701) - 4000)] })],
  ["all of Sapling at once, one coin", 4000, parts({ privateInputs: [coin("sapling", zec(3))], privateOutputs: [coin("ironwood", zec(3) - 4000)] })],
  ["Orchard to a public address, with change in Orchard", 3000, parts({ privateInputs: [coin("orchard", zec(3))], publicOutputs: [open("t1shop", zec(1))], privateOutputs: [coin("orchard", zec(2) - 3000)] })],
  ["prepareMove", 16_000, parts({ purpose: "prepareMove", privateInputs: [coin("orchard", zec(3.701))], privateOutputs: [2, 1, 0.5, 0.2].map((n) => coin("orchard", zec(n) + 3000)).concat(coin("orchard", 72_000)) })],
  ["movePiece", 3000, parts({ purpose: "movePiece", privateInputs: [coin("orchard", zec(2) + 3000)], privateOutputs: [coin("ironwood", zec(2))] })],
];

describe("fees", () => {
  it.each(cases)("%s", (_name, fee, made) => {
    const tx = buildTransaction(made);
    expect(feeFor(made)).toBe(fee);
    expect(minimumFee(tx)).toBe(fee);
    expect(feePaid(tx)).toBe(fee);
    expect(judge(tx, { height: height + 1, ownAddresses: ["t1me"], paysSomeoneElse: false }).answer).not.toBe("refused");
  });

  it("needs only the counts, so the wallet can ask before it knows the change", () => {
    const zero = (list: readonly { zat: number }[]) => list.map((entry) => ({ ...entry, zat: 0 }));
    for (const [, fee, made] of cases) {
      const blank = Object.fromEntries(
        Object.entries(made).map(([key, value]) => [key, Array.isArray(value) ? zero(value) : value]),
      ) as unknown as TransactionParts;
      expect(feeFor(blank)).toBe(fee);
    }
  });

  it("is what the real transactions paid", () => {
    for (const row of mainnet) expect(feePaid(toChainTransaction(row))).toBe(row.feeZat ?? 0);
  });
});

describe("buildTransaction", () => {
  const build = (name: string) => buildTransaction(cases.find(([label]) => label === name)![2]);

  it("puts on the chain what a real wallet does", () => {
    expect(build("private to private, one coin, with change")).toEqual({
      id: "t1",
      version: 6,
      expiryHeight: height + 120,
      anchorHeight: height - 2,
      publicInputs: [],
      publicOutputs: [],
      saplingSpends: 0,
      saplingOutputs: 0,
      orchardActions: 0,
      ironwoodActions: 2,
      leavesPool: { sapling: 0, orchard: 0, ironwood: 2000 },
    });
  });

  it("hides whether there is change", () => {
    const { leavesPool: _a, ...withChange } = build("private to private, one coin, with change");
    const { leavesPool: _b, ...without } = build("private to private, one coin, no change");
    expect(withChange).toEqual(without);
  });

  it("shows the shape that is most common on the real chain", () => {
    const shape = (tx: ReturnType<typeof build>) => [tx.saplingSpends, tx.saplingOutputs, tx.orchardActions, tx.ironwoodActions];
    expect(shape(build("all of Orchard at once, one coin"))).toEqual([0, 0, 2, 2]);
    expect(shape(build("all of Sapling at once, one coin"))).toEqual([1, 2, 0, 2]);
    expect(shape(build("prepareMove"))).toEqual([0, 0, 16, 0]);
    expect(shape(build("movePiece"))).toEqual([0, 0, 2, 1]);
  });

  it("counts Orchard spends plus outputs, because no action does both", () => {
    const three = parts({ privateInputs: [coin("orchard", 9), coin("orchard", 9)], privateOutputs: [coin("orchard", 1)] });
    expect(buildTransaction(three).orchardActions).toBe(3);
  });

  it("uses an anchor that contains a coin with three confirmations", () => {
    // Its own block is the first confirmation, the newest block is the third.
    expect(build("one public coin, shielded").anchorHeight).toBe(height - 2);
  });

  it("has no anchor when it touches no private pool", () => {
    const both = parts({ publicInputs: [open("t1me", 9000)], publicOutputs: [open("t1shop", 7000)] });
    expect(buildTransaction(both).anchorHeight).toBeNull();
  });

  it("gives the steps of a private move the shared expiry of ZIP 318", () => {
    for (const name of ["prepareMove", "movePiece"]) {
      const { expiryHeight } = build(name);
      expect(expiryHeight % 103_680).toBe(0);
      expect(expiryHeight - height).toBeGreaterThan(103_680);
      expect(expiryHeight - height).toBeLessThanOrEqual(2 * 103_680);
    }
  });

  it("refuses to prepare a move that doesn't fit into 16 actions", () => {
    const made = parts({ purpose: "prepareMove", privateInputs: [coin("orchard", 1)], privateOutputs: Array.from({ length: 16 }, () => coin("orchard", 0)) });
    expect(() => buildTransaction(made)).toThrow(RangeError);
  });

  it("pays for every step of a move plan with nothing left over", () => {
    const plan = movePlan(zec(3.701));
    const prepare = parts({
      purpose: "prepareMove",
      privateInputs: [coin("orchard", zec(3.701))],
      privateOutputs: [...plan.pieces.map((piece) => coin("orchard", piece + plan.pieceFee)), coin("orchard", plan.stays)],
    });
    expect(feePaid(buildTransaction(prepare))).toBe(plan.prepareFee);
    for (const piece of plan.pieces) {
      const move = parts({ purpose: "movePiece", privateInputs: [coin("orchard", piece + plan.pieceFee)], privateOutputs: [coin("ironwood", piece)] });
      expect(feePaid(buildTransaction(move))).toBe(plan.pieceFee);
    }
  });
});

describe("firstPieceHeight", () => {
  const anchorAt = (at: number) => buildTransaction(parts({ height: at, purpose: "movePiece", privateInputs: [coin("orchard", 1)], privateOutputs: [coin("ironwood", 1)] })).anchorHeight!;

  it.each([3_710_000, 3_710_015, 3_710_016, 3_710_017])("is the first moment a piece from block %i can go", (preparedAt) => {
    const first = firstPieceHeight(preparedAt);
    expect(anchorAt(first)).toBeGreaterThanOrEqual(preparedAt);
    expect(anchorAt(first - 1)).toBeLessThan(preparedAt);
    // Between three and six hours.
    expect(first - preparedAt).toBeGreaterThanOrEqual(432);
    expect(first - preparedAt).toBeLessThan(2 * 432 + 3);
  });

  it("anchors to a block that all wallets share", () => {
    expect(anchorAt(3_710_000) % 432).toBe(0);
  });
});
