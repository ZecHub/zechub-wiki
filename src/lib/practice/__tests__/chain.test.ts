import { confirmations, mine, newChain, submit, submitLater } from "../chain";
import { buildTransaction } from "../transaction";
import type { TransactionParts } from "../types";

const parts = (over: Partial<TransactionParts> = {}): TransactionParts => ({
  id: "a",
  height: 100,
  purpose: "payment",
  publicInputs: [],
  publicOutputs: [],
  privateInputs: [{ pool: "ironwood", zat: 500_000_000 }],
  privateOutputs: [{ pool: "ironwood", zat: 499_998_000 }],
  ...over,
});

describe("the pretend chain", () => {
  it("puts a waiting transaction into the next block", () => {
    let chain = submit(newChain(100), buildTransaction(parts()));
    expect(confirmations(chain, "a")).toBe(0);
    chain = mine(chain, 1);
    expect(chain.height).toBe(101);
    expect(chain.entries[0].minedAt).toBe(101);
    expect(confirmations(chain, "a")).toBe(1);
  });

  it("counts one confirmation for every block since", () => {
    const chain = mine(submit(newChain(100), buildTransaction(parts())), 10);
    expect(chain.height).toBe(110);
    expect(confirmations(chain, "a")).toBe(10);
  });

  it("knows nothing about a transaction it never saw", () => {
    expect(confirmations(newChain(100), "nope")).toBe(0);
  });

  it("refuses new money for the old private pools", () => {
    const old = buildTransaction(
      parts({ privateOutputs: [{ pool: "orchard", zat: 499_996_000 }] }),
    );
    expect(() => submit(newChain(100), old)).toThrow("orchardClosed");
  });

  it("refuses the same transaction twice", () => {
    const chain = submit(newChain(100), buildTransaction(parts()));
    expect(() => submit(chain, buildTransaction(parts()))).toThrow(
      "alreadyThere",
    );
  });

  it("sends a planned transaction when its block comes", () => {
    let chain = submitLater(newChain(100), buildTransaction(parts()), 105);
    expect(chain.entries).toHaveLength(0);
    chain = mine(chain, 4);
    expect(chain.entries).toHaveLength(0);
    chain = mine(chain, 3);
    expect(chain.entries[0].minedAt).toBe(105);
    expect(confirmations(chain, "a")).toBe(3);
    expect(chain.later).toHaveLength(0);
  });

  it("never changes a chain it was given", () => {
    const before = newChain(100);
    mine(submit(before, buildTransaction(parts())), 3);
    expect(before).toEqual(newChain(100));
  });
});
