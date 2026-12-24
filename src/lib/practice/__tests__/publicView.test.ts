import { matchingAmounts, publicView, showsMore } from "../publicView";
import { mainnet, toChainTransaction } from "../testing/mainnet";
import { buildTransaction, feeFor } from "../transaction";
import { ZAT_PER_ZEC, type PrivateCoin, type PublicCoin, type TransactionParts, type VisibleSide } from "../types";

const zec = (amount: number) => Math.round(amount * ZAT_PER_ZEC);
const height = 3_710_000;
const ironwood = (zat: number): PrivateCoin => ({ pool: "ironwood", zat });
const orchard = (zat: number): PrivateCoin => ({ pool: "orchard", zat });
const open = (address: string, zat: number): PublicCoin => ({ address, zat });
const address = (name: string, zat: number): VisibleSide => ({ kind: "address", address: name, zat });
const pool = (name: "sapling" | "orchard" | "ironwood", zat: number): VisibleSide => ({ kind: "pool", pool: name, zat });

function view(over: Partial<TransactionParts>, minedAt: number | null = height + 1) {
  const parts: TransactionParts = {
    id: "t1",
    height,
    purpose: "payment",
    publicInputs: [],
    publicOutputs: [],
    privateInputs: [],
    privateOutputs: [],
    ...over,
  };
  return publicView(buildTransaction(parts), minedAt);
}

const shield = (zat: number, minedAt: number, id = "in") =>
  view({ id, publicInputs: [open("t1me", zat)], privateOutputs: [ironwood(zat - 3000)] }, minedAt);
const payShop = (zat: number, minedAt: number, id = "out") =>
  view({ id, privateInputs: [ironwood(zec(5))], publicOutputs: [open("t1shop", zat)], privateOutputs: [ironwood(zec(5) - zat - 3000)] }, minedAt);

describe("publicView", () => {
  it("shows neither sides nor amounts of a private payment", () => {
    expect(view({ privateInputs: [ironwood(zec(7.5))], privateOutputs: [ironwood(zec(2)), ironwood(zec(5.5) - 2000)] })).toEqual({
      id: "t1",
      minedAt: height + 1,
      from: [],
      to: [],
      fee: 2000,
      mayHideMessage: true,
      details: { actions: 2, version: 6, expiryHeight: height + 120, anchorHeight: height - 2, pools: ["ironwood"] },
    });
  });

  it("still shows nothing more when the payment takes five coins", () => {
    const five = view({ privateInputs: Array.from({ length: 5 }, () => ironwood(zec(1))), privateOutputs: [ironwood(zec(2)), ironwood(zec(3) - 5000)] });
    expect(five.from).toEqual([]);
    expect(five.to).toEqual([]);
    expect(five.fee).toBe(5000);
    expect(five.details.actions).toBe(5);
    expect(showsMore(five)).toBe(false);
  });

  it("shows who shields and how much", () => {
    const seen = shield(zec(5), height);
    expect(seen.from).toEqual([address("t1me", zec(5))]);
    expect(seen.to).toEqual([pool("ironwood", zec(4.99997))]);
    expect(showsMore(seen)).toBe(true);
  });

  it("shows the amount and what is left when paying a friend from a public address", () => {
    const seen = view({ publicInputs: [open("t1me", zec(7.5))], publicOutputs: [open("t1me", zec(5.49997))], privateOutputs: [ironwood(zec(2))] });
    expect(seen.from).toEqual([address("t1me", zec(7.5))]);
    expect(seen.to).toEqual([pool("ironwood", zec(2)), address("t1me", zec(5.49997))]);
  });

  it("shows a shop's address and amount, but not who paid or what is left", () => {
    const seen = payShop(zec(1), height);
    expect(seen.from).toEqual([pool("ironwood", zec(1) + 3000)]);
    expect(seen.to).toEqual([address("t1shop", zec(1))]);
  });

  it("shows the amount that changes pools", () => {
    const all = view({ privateInputs: [orchard(zec(3.701))], privateOutputs: [ironwood(zec(3.701) - 4000)] });
    expect(all.from).toEqual([pool("orchard", zec(3.701))]);
    expect(all.to).toEqual([pool("ironwood", zec(3.70096))]);
    expect(all.details.pools).toEqual(["orchard", "ironwood"]);
  });

  it("hides the first step of a private move", () => {
    const seen = view({ purpose: "prepareMove", privateInputs: [orchard(zec(3.701))], privateOutputs: [orchard(zec(2)), orchard(zec(1.701) - 16_000)] });
    expect(showsMore(seen)).toBe(false);
    expect(seen.fee).toBe(16_000);
    expect(seen.details.actions).toBe(16);
  });

  it("adds up several coins on one address", () => {
    const seen = view({ publicInputs: [open("t1me", zec(2)), open("t1me", zec(3)), open("t1other", zec(1))], privateOutputs: [ironwood(zec(6) - 5000)] });
    expect(seen.from).toEqual([address("t1me", zec(5)), address("t1other", zec(1))]);
  });

  it("says that a message is possible only when something private is made", () => {
    expect(view({ publicInputs: [open("t1me", 9000)], publicOutputs: [open("t1shop", 7000)] }).mayHideMessage).toBe(false);
    expect(shield(zec(5), height).mayHideMessage).toBe(true);
  });

  it("is not mined until a block has it", () => {
    expect(view({ privateInputs: [ironwood(9000)], privateOutputs: [ironwood(7000)] }, null).minedAt).toBeNull();
  });

  it("never repeats anything secret, whatever the wallet hands over", () => {
    const secret = { name: "Ana", message: "For the concert ticket", address: "u1practiceana" };
    const seen = view({
      privateInputs: [{ ...ironwood(zec(7.5)), ...secret }],
      privateOutputs: [{ ...ironwood(zec(2)), ...secret }, { ...ironwood(zec(5.5) - 2000), ...secret }],
      publicInputs: [],
      ...secret,
    });
    const text = JSON.stringify(seen);
    for (const value of Object.values(secret)) expect(text).not.toContain(value);
    expect(text).not.toContain(String(zec(2)));
    expect(text).not.toContain(String(zec(7.5)));
  });

  it("copies only the address and the amount of a public coin", () => {
    const labelled = { ...open("t1me", zec(5)), label: "My savings" };
    expect(JSON.stringify(view({ publicInputs: [labelled], privateOutputs: [ironwood(zec(5) - 3000)] }))).not.toContain("My savings");
  });
});

describe("real transactions since NU8", () => {
  it.each(mainnet.map((row) => [`${row.kind} ${row.txid.slice(0, 8)}`, row] as const))("%s", (_name, row) => {
    const seen = publicView(toChainTransaction(row), row.height);
    const total = (sides: readonly VisibleSide[], kind: VisibleSide["kind"]) =>
      sides.filter((side) => side.kind === kind).reduce((zat, side) => zat + side.zat, 0);
    const leaves = Object.values(row.leavesPoolZat);
    const into = leaves.filter((zat) => zat < 0).reduce((a, b) => a - b, 0);

    expect(seen.fee).toBe(row.feeZat ?? 0);
    expect(seen.details.actions).toBe(row.logicalActions);
    expect(total(seen.from, "address")).toBe(row.transparentInZat);
    // Nobody pays for a coinbase transaction: its money is new.
    if (row.coinbase) expect(seen.from).toEqual([]);
    expect(total(seen.to, "address")).toBe(row.transparentOutZat);
    expect(total(seen.to, "pool")).toBe(into);
    // "same pool" is the only kind that shows nothing but its fee.
    expect(showsMore(seen)).toBe(!row.kind.endsWith("to same pool"));
    if (showsMore(seen)) expect(total(seen.from, "pool")).toBe(leaves.filter((zat) => zat > 0).reduce((a, b) => a + b, 0));
  });
});

describe("matchingAmounts", () => {
  it("connects 3.7 in with 3.7 out later", () => {
    expect(matchingAmounts([shield(zec(3.7), height), payShop(zec(3.7), height + 144)])).toEqual([{ into: "in", outOf: "out", zat: zec(3.7) }]);
  });

  it("doesn't depend on the order of the list", () => {
    expect(matchingAmounts([payShop(zec(3.7), height + 144), shield(zec(3.7), height)])).toHaveLength(1);
  });

  it("finds nothing when the money comes out first, or the amount differs", () => {
    expect(matchingAmounts([payShop(zec(3.7), height), shield(zec(3.7), height + 144)])).toEqual([]);
    expect(matchingAmounts([shield(zec(3.7), height), payShop(zec(3.6), height + 144)])).toEqual([]);
  });

  it("connects a payment of everything that was shielded, because only the fees are missing", () => {
    const everything = view({ id: "out", privateInputs: [ironwood(zec(3.7) - 3000)], publicOutputs: [open("t1shop", zec(3.7) - 6000)] }, height + 144);
    expect(matchingAmounts([shield(zec(3.7), height), everything])).toEqual([{ into: "in", outOf: "out", zat: zec(3.7) - 3000 }]);
  });

  it("looks at what went in, not at the public change", () => {
    const partly = view({ id: "in", publicInputs: [open("t1me", zec(7.5))], publicOutputs: [open("t1me", zec(5.49997))], privateOutputs: [ironwood(zec(2))] }, height);
    expect(matchingAmounts([partly, payShop(zec(2), height + 144)])).toEqual([{ into: "in", outOf: "out", zat: zec(2) }]);
    expect(matchingAmounts([partly, payShop(zec(4.5), height + 144)])).toEqual([]);
  });

  it("doesn't use the whole coin when part of it came back as public change", () => {
    const partly = view({ id: "in", publicInputs: [open("t1me", zec(4.5))], publicOutputs: [open("t1me", zec(2.49997))], privateOutputs: [ironwood(zec(2))] }, height);
    expect(matchingAmounts([partly, payShop(zec(4.5), height + 144)])).toEqual([]);
  });

  it("connects nothing across different pools", () => {
    const fromOrchard = view({ id: "out", privateInputs: [orchard(zec(5))], publicOutputs: [open("t1shop", zec(3.7))], privateOutputs: [orchard(zec(1.3) - 4000)] }, height + 144);
    expect(matchingAmounts([shield(zec(3.7), height), fromOrchard])).toEqual([]);
  });

  it("connects nothing that stays public, or that only changes pools", () => {
    const publicly = (id: string, minedAt: number) => view({ id, publicInputs: [open("t1me", zec(3.7) + 2000)], publicOutputs: [open("t1shop", zec(3.7))] }, minedAt);
    expect(matchingAmounts([publicly("in", height), payShop(zec(3.7), height + 144)])).toEqual([]);
    expect(matchingAmounts([shield(zec(3.7), height), publicly("out", height + 144)])).toEqual([]);
    const moved = view({ id: "out", privateInputs: [orchard(zec(3.7))], privateOutputs: [ironwood(zec(3.7) - 4000)] }, height + 144);
    expect(matchingAmounts([shield(zec(3.7), height), moved])).toEqual([]);
  });

  it("ignores private payments and transactions that still wait", () => {
    const privately = view({ privateInputs: [ironwood(zec(3.7))], privateOutputs: [ironwood(zec(3.7) - 2000)] }, height + 10);
    expect(matchingAmounts([shield(zec(3.7), height), privately])).toEqual([]);
    const waiting = { ...payShop(zec(3.7), height + 144), minedAt: null };
    expect(matchingAmounts([shield(zec(3.7), height), waiting])).toEqual([]);
  });

  it("doesn't call moving coins between pools a match with itself", () => {
    const moved = view({ id: "move", privateInputs: [orchard(zec(2) + 4000)], privateOutputs: [ironwood(zec(2))] });
    expect(matchingAmounts([moved])).toEqual([]);
  });
});

it("feeFor agrees with what everyone sees", () => {
  const parts: TransactionParts = { id: "x", height, purpose: "payment", publicInputs: [], publicOutputs: [], privateInputs: [ironwood(zec(1))], privateOutputs: [ironwood(zec(1) - 2000)] };
  expect(publicView(buildTransaction(parts), null).fee).toBe(feeFor(parts));
});
