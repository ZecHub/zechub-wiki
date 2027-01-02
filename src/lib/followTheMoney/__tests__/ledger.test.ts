import { changeAddress, fittingWithdrawals, regularIncome, sameOwner, type Tx } from "../ledger";

const ZEC = 100_000_000;
const tx = (id: string, over: Partial<Tx>): Tx => ({ id, time: 0, fee: 0, inputs: [], outputs: [], ...over });
const coin = (address: string, zec: number) => ({ address, zat: Math.round(zec * ZEC) });

it("finds what somebody gets again and again from the same payer", () => {
  const pay = (id: string, from: string, zec: number) => tx(id, { inputs: [coin(from, zec)], outputs: [coin("me", zec)] });
  expect(regularIncome([pay("1", "boss", 4), pay("2", "boss", 4), pay("3", "boss", 4), pay("4", "aunt", 1)], "me")).toEqual([4 * ZEC]);
  expect(regularIncome([pay("1", "boss", 4), pay("2", "aunt", 4), pay("3", "boss", 4)], "me")).toEqual([]);
});

it("takes the uneven part to a new address for change", () => {
  const paid = tx("1", { inputs: [coin("me", 7.4518)], outputs: [coin("shop", 1.2), coin("new", 6.25178)] });
  expect(changeAddress(paid, [paid])).toBe("new");
});

it("doesn't guess when both parts or none look like change", () => {
  const even = tx("1", { inputs: [coin("me", 3)], outputs: [coin("a", 1), coin("b", 2)] });
  const uneven = tx("2", { inputs: [coin("me", 3)], outputs: [coin("a", 1.234567), coin("b", 1.765433)] });
  expect(changeAddress(even, [even])).toBeNull();
  expect(changeAddress(uneven, [uneven])).toBeNull();
  // The uneven part went to an address that was used before, so it isn't fresh change.
  const before = tx("0", { inputs: [coin("x", 1)], outputs: [coin("new", 1)] });
  const paid = tx("3", { inputs: [coin("me", 7.4518)], outputs: [coin("shop", 1.2), coin("new", 6.25178)] });
  expect(changeAddress(paid, [before, paid])).toBeNull();
});

it("puts addresses together that paid together, over several steps", () => {
  const ledger = [
    tx("1", { inputs: [coin("a", 1), coin("b", 1)], outputs: [coin("shop", 2)] }),
    tx("2", { inputs: [coin("b", 1), coin("c", 1)], outputs: [coin("shop", 2)] }),
    tx("3", { inputs: [coin("d", 1)], outputs: [coin("a", 1)] }),
  ];
  expect(sameOwner(ledger, "a")).toEqual(["a", "b", "c"]);
  expect(sameOwner(ledger, "d")).toEqual(["d"]);
});

it("connects a deposit only with later withdrawals of the same amount", () => {
  const deposit = tx("d", { time: 10, inputs: [coin("me", 2)], toPool: 2 * ZEC - 3000, fee: 3000 });
  const out = (id: string, time: number, zat: number) => tx(id, { time, fromPool: zat, outputs: [{ address: id, zat: zat - 3000 }], fee: 3000 });
  const ledger = [out("early", 5, 2 * ZEC - 3000), deposit, out("fits", 20, 2 * ZEC - 3000), out("near", 30, 2 * ZEC - 4000)];
  expect(fittingWithdrawals(deposit, ledger).map((t) => t.id)).toEqual(["fits"]);
});
