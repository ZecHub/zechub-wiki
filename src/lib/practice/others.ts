import { STRANGERS } from "./addresses";
import { submitLater } from "./chain";
import { buildTransaction, feeFor } from "./transaction";
import type { TransactionParts, Zat } from "./types";
import type { World } from "./wallet";

// Other people's transactions, so that the reader isn't alone on the record.

export type Other = { inBlocks: number } & (
  | { does: "shields" | "paysOut" | "movesPiece"; zat: Zat }
  | { does: "paysPrivately" }
);

type Parts = Omit<TransactionParts, "id" | "height">;

const nothing: Parts = {
  purpose: "payment",
  publicInputs: [],
  publicOutputs: [],
  privateInputs: [],
  privateOutputs: [],
};

/** What they have. It never shows, so the size doesn't matter. */
const HIDDEN: Zat = 5_000_000_000;

function partsOf(other: Other, address: string, fee: Zat): Parts {
  const has = [{ pool: "ironwood" as const, zat: HIDDEN }];
  const gets = (zat: Zat) => [{ pool: "ironwood" as const, zat }];
  switch (other.does) {
    case "shields":
      return {
        ...nothing,
        publicInputs: [{ address, zat: other.zat }],
        privateOutputs: gets(other.zat - fee),
      };
    case "paysOut":
      return {
        ...nothing,
        privateInputs: has,
        publicOutputs: [{ address, zat: other.zat }],
        privateOutputs: gets(HIDDEN - other.zat - fee),
      };
    case "paysPrivately":
      return { ...nothing, privateInputs: has, privateOutputs: gets(HIDDEN - fee) };
    case "movesPiece":
      return {
        ...nothing,
        purpose: "movePiece",
        privateInputs: [{ pool: "orchard", zat: other.zat + fee }],
        privateOutputs: gets(other.zat),
      };
  }
}

export function withOthers(world: World, others: readonly Other[]): World {
  const { height } = world.chain;
  const chain = others.reduce((all, other, i) => {
    const at = height + other.inBlocks;
    const made = (fee: Zat) => ({
      ...partsOf(other, STRANGERS[i % STRANGERS.length], fee),
      id: `other${i + 1}`,
      height: at - 1,
    });
    return submitLater(all, buildTransaction(made(feeFor(made(0)))), at);
  }, world.chain);
  return { ...world, chain };
}
