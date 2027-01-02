import type { Pool } from "./zip317";

export const POOLS: readonly Pool[] = ["transparent", "sapling", "orchard", "ironwood"];

/**
 * Whether nodes accept a payment from one pool to an address in another, by the
 * rules in force since NU8:
 *
 * - Orchard takes no payments. Since NU6.3 no value can enter the pool, and
 *   inside it funds can only go to an address whose spending key the sender
 *   holds, which is how change works (ZIP 2006).
 * - Sapling takes payments only from Sapling. Since NU8 no value can enter it
 *   from any other pool (ZIP 219).
 * - Transparent and Ironwood take payments from every pool.
 *
 * Sprout isn't here: its funds can't move at all since NU7 disallowed v4
 * transactions (ZIP 2003).
 */
export function canPay(from: Pool, to: Pool): boolean {
  if (to === "orchard") return false;
  if (to === "sapling") return from === "sapling";
  return true;
}

/** The pools a payment from `from` can go to. */
export const poolsPayableFrom = (from: Pool): Pool[] => POOLS.filter((to) => canPay(from, to));
