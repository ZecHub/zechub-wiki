import { CASE_ORDER, NOBODY, evidence, newCase, type Case, type CaseId } from "../cases";
import { changeAddress, fittingWithdrawals, regularIncome, sameOwner, type Tx } from "../ledger";

const GAMES = 400;
const each = (id: CaseId, check: (c: Case, seed: number) => void) => {
  for (let seed = 1; seed <= GAMES; seed++) check(newCase(id, seed), seed);
};
const deposits = (c: Case) => c.ledger.filter((tx) => tx.toPool);
const withdrawals = (c: Case) => c.ledger.filter((tx) => tx.fromPool);
const sum = (coins: { zat: number }[]) => coins.reduce((zat, coin) => zat + coin.zat, 0);

describe("every case", () => {
  it.each(CASE_ORDER)("%s is the same for the same seed, and different for another", (id) => {
    expect(newCase(id, 7)).toEqual(newCase(id, 7));
    expect(newCase(id, 7).ledger).not.toEqual(newCase(id, 8).ledger);
  });

  it.each(CASE_ORDER)("%s has books that balance", (id) => {
    each(id, (c) => {
      for (const tx of c.ledger) {
        if (tx.private) expect([...tx.inputs, ...tx.outputs]).toEqual([]);
        else expect(sum(tx.inputs) + (tx.fromPool ?? 0)).toBe(sum(tx.outputs) + (tx.toPool ?? 0) + tx.fee);
        for (const coin of [...tx.inputs, ...tx.outputs]) expect(coin.zat).toBeGreaterThan(0);
      }
    });
  });

  it.each(CASE_ORDER)("%s never spends money that isn't there yet", (id) => {
    each(id, (c) => {
      const balance = new Map<string, number>();
      for (const tx of c.ledger) {
        for (const { address, zat } of tx.inputs) {
          // Money from before the case began is fine, but only as a whole and only once.
          if (balance.has(address)) expect(zat).toBeLessThanOrEqual(balance.get(address)!);
          balance.set(address, Math.max(0, (balance.get(address) ?? zat) - zat));
        }
        for (const { address, zat } of tx.outputs) balance.set(address, (balance.get(address) ?? 0) + zat);
      }
    });
  });

  it.each(CASE_ORDER)("%s is in order of time and has the answer among its options once", (id) => {
    each(id, (c) => {
      const times = c.ledger.map((tx) => tx.time);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(new Set(c.ledger.map((tx) => tx.id)).size).toBe(c.ledger.length);
      const ids = c.options.map((option) => option.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(new Set(c.options.map(({ zat, address, line }) => [zat, address, line].join())).size).toBe(ids.length);
      expect(ids).toContain(c.answer);
      expect(ids).toContain(c.truth);
      expect(ids.at(-1)).toBe(NOBODY);
    });
  });

  it.each(CASE_ORDER)("%s doesn't always hide the answer in the same place", (id) => {
    const places = new Set<number>();
    each(id, (c) => places.add(c.options.findIndex((option) => option.id === c.truth)));
    expect(places.size).toBeGreaterThanOrEqual(3);
  });
});

describe("a spy can solve", () => {
  it("the salary: one amount comes from the same payer every month", () => {
    each("salary", (c) => {
      expect(regularIncome(c.ledger, c.alice)).toEqual([Number(c.answer)]);
      // Colleagues get theirs from the same payer, so the wrong answers come from the same ledger.
      expect(c.options.length).toBeGreaterThanOrEqual(5);
    });
  });

  it("the change: the uneven part of each payment stays with her", () => {
    each("change", (c) => {
      let address = c.alice;
      for (const tx of c.ledger) if (tx.inputs[0].address === address) address = changeAddress(tx, c.ledger) ?? address;
      expect(address).toBe(c.answer);
      expect(address).not.toBe(c.alice);
    });
  });

  it("two wallets: only one other address ever paid together with hers", () => {
    each("together", (c) => {
      const owned = sameOwner(c.ledger, c.alice).filter((address) => address !== c.alice);
      expect(owned).toEqual([c.answer]);
    });
  });

  it("the shortcut: one withdrawal is her deposit minus the fee", () => {
    each("shortcut", (c) => {
      const hers = deposits(c).find((tx) => tx.inputs[0].address === c.alice)!;
      expect(fittingWithdrawals(hers, c.ledger).map((tx) => tx.id)).toEqual([c.answer]);
      expect(withdrawals(c).length).toBeGreaterThanOrEqual(5);
    });
  });
});

describe("nobody can solve", () => {
  it("the patient one: no withdrawal fits, and at least four could be hers in the same way", () => {
    each("patient", (c) => {
      expect(c.answer).toBe(NOBODY);
      const hers = deposits(c).find((tx) => tx.inputs[0].address === c.alice)!;
      expect(fittingWithdrawals(hers, c.ledger)).toEqual([]);
      const truth = c.ledger.find((tx) => tx.id === c.truth)!;
      const twins = withdrawals(c).filter((tx) => tx.fromPool === truth.fromPool && tx.time > hers.time);
      expect(twins.length).toBeGreaterThanOrEqual(4);
      // Every one of them goes to an address without a past, like hers.
      for (const twin of twins) expect(occurrences(c.ledger, twin.outputs[0].address)).toBe(1);
      expect(c.candidates.sort()).toEqual(twins.map((tx) => tx.id).sort());
    });
  });

  it("the private one: every line looks the same", () => {
    each("private", (c) => {
      expect(c.answer).toBe(NOBODY);
      const lines = c.ledger.map(({ id: _id, time: _time, ...rest }) => JSON.stringify(rest));
      expect(new Set(lines).size).toBe(1);
      expect(c.ledger.length).toBeGreaterThanOrEqual(6);
    });
  });
});

it("points at the lines that prove the answer", () => {
  const lines = { salary: 3, change: 3, together: 1, shortcut: 2, private: 0 };
  for (const [id, n] of Object.entries(lines)) each(id as CaseId, (c) => expect(evidence(c)).toHaveLength(n));
  each("patient", (c) => expect(evidence(c)).toHaveLength(1 + c.candidates.length));
  each("shortcut", (c) => expect(evidence(c)).toContain(c.answer));
});

function occurrences(ledger: Tx[], address: string) {
  return ledger.filter((tx) => [...tx.inputs, ...tx.outputs].some((coin) => coin.address === address)).length;
}
