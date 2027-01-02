/**
 * The fee calculator on /tools: turns the notes and UTXOs a person plans to
 * spend and create into a transaction, then prices it at a chosen marginal
 * fee. It asks the same rules as the practice wallet, in ./practice.
 *
 * The marginal fee is a parameter because it changed: ZIP 2009 lowers it from
 * 5,000 to 1,000 zatoshis per logical action from FEE_REDUCTION_HEIGHT on, and
 * wallets that have not adopted it yet still pay the old rate.
 * Spec: https://zips.z.cash/zip-2009
 */

import { actionsByPool, countActions } from "./practice/rules";
import { buildTransaction } from "./practice/transaction";
import type { ChainTransaction, PrivatePool } from "./practice/types";
import { GRACE_ACTIONS, type Pool } from "./zip317";

/**
 * Both rates are spelled out here rather than read from MARGINAL_FEE_ZATOSHIS,
 * so the "before ZIP 2009" option keeps meaning 5,000 whatever that constant
 * is set to.
 */
export const FEE_SCHEDULES = [
  {
    id: "zip2009",
    marginalFee: 1000,
    label: "1,000 zats",
    note: "ZIP 2009, from mainnet block 3,590,000",
  },
  {
    id: "zip317",
    marginalFee: 5000,
    label: "5,000 zats",
    note: "ZIP 317 before ZIP 2009; wallets that have not updated",
  },
] as const;

export type FeeScheduleId = (typeof FEE_SCHEDULES)[number]["id"];

/** Mainnet and testnet heights from which ZIP 2009's 1,000 zats apply. */
export const FEE_REDUCTION_HEIGHT = { mainnet: 3_590_000, testnet: 4_465_026 } as const;

export const ZATS_PER_ZEC = 100_000_000;

/** Upper bound for any one count, so a typo cannot produce a nonsense fee. */
export const MAX_COUNT = 10_000;

/** What a person knows about the transaction they are about to send. */
export interface TxShape {
  transparentInputs: number;
  transparentOutputs: number;
  saplingSpends: number;
  saplingOutputs: number;
  orchardSpends: number;
  orchardOutputs: number;
  ironwoodSpends: number;
  ironwoodOutputs: number;
}

export const EMPTY_SHAPE: TxShape = {
  transparentInputs: 0,
  transparentOutputs: 0,
  saplingSpends: 0,
  saplingOutputs: 0,
  orchardSpends: 0,
  orchardOutputs: 0,
  ironwoodSpends: 0,
  ironwoodOutputs: 0,
};

/** Reads a count field: whole, non-negative and capped; anything else is 0. */
export function parseCount(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 0;
  return Math.min(MAX_COUNT, Number(trimmed));
}

const count = (value: number) =>
  Number.isFinite(value) ? Math.min(MAX_COUNT, Math.max(0, Math.floor(value))) : 0;

/**
 * Builds the transaction the way wallets do. A shielded pool that is used at
 * all gets padded (Sapling to two outputs, Orchard and Ironwood to two
 * Actions), and that padding is billed. An Ironwood Action carries one spend
 * and one output. Since NU6.3 an Orchard Action carries only one of the two
 * (ZIP 326).
 */
export function shapeToTransaction(shape: TxShape): ChainTransaction {
  const s = Object.fromEntries(
    Object.entries(shape).map(([key, value]) => [key, count(value)]),
  ) as unknown as TxShape;
  // Only the counts matter for the fee, so the coins have no address or value.
  const open = (n: number) => Array.from({ length: n }, () => ({ address: "", zat: 0 }));
  const hidden = (pool: PrivatePool, n: number) => Array.from({ length: n }, () => ({ pool, zat: 0 }));

  return buildTransaction({
    id: "",
    height: 0,
    purpose: "payment",
    publicInputs: open(s.transparentInputs),
    publicOutputs: open(s.transparentOutputs),
    privateInputs: [
      ...hidden("sapling", s.saplingSpends),
      ...hidden("orchard", s.orchardSpends),
      ...hidden("ironwood", s.ironwoodSpends),
    ],
    privateOutputs: [
      ...hidden("sapling", s.saplingOutputs),
      ...hidden("orchard", s.orchardOutputs),
      ...hidden("ironwood", s.ironwoodOutputs),
    ],
  });
}

/**
 * The shape of a one-note payment: one note or UTXO spent from `from`, the
 * recipient paid in `to`, change back to `from`.
 */
export function transferShape(from: Pool, to: Pool): TxShape {
  const shape = { ...EMPTY_SHAPE };
  const spends: Record<Pool, keyof TxShape> = {
    transparent: "transparentInputs",
    sapling: "saplingSpends",
    orchard: "orchardSpends",
    ironwood: "ironwoodSpends",
  };
  const outputs: Record<Pool, keyof TxShape> = {
    transparent: "transparentOutputs",
    sapling: "saplingOutputs",
    orchard: "orchardOutputs",
    ironwood: "ironwoodOutputs",
  };
  shape[spends[from]] += 1;
  shape[outputs[to]] += 1;
  shape[outputs[from]] += 1; // change
  return shape;
}

/**
 * Why nodes would reject a transaction with these counts: outputs in a pool that
 * takes no new funds, with nothing in that pool to pay for them.
 */
export function rejectedBecause(shape: TxShape): string[] {
  const reasons: string[] = [];
  if (shape.saplingOutputs > 0 && shape.saplingSpends === 0)
    reasons.push("Since NU8, only Sapling spends can pay for Sapling outputs (ZIP 219).");
  if (shape.orchardOutputs > 0 && shape.orchardSpends === 0)
    reasons.push("Since NU6.3, no new funds can enter Orchard (ZIP 2006).");
  return reasons;
}

export interface FeeEstimate {
  transaction: ChainTransaction;
  /** Per pool, their sum, and what the fee is charged on. */
  actions: Record<Pool | "total" | "billed", number>;
  marginalFee: number;
  /** marginal_fee × max(grace_actions, logical_actions), in zatoshis. */
  feeZats: number;
}

export function estimateFee(shape: TxShape, marginalFee: number): FeeEstimate {
  const transaction = shapeToTransaction(shape);
  const total = countActions(transaction);
  const actions = { ...actionsByPool(transaction), total, billed: Math.max(GRACE_ACTIONS, total) };
  return { transaction, actions, marginalFee, feeZats: actions.billed * marginalFee };
}

/** Zatoshis as ZEC, exact, with trailing zeros trimmed. */
export function zatsToZec(zats: number): string {
  const whole = Math.floor(zats / ZATS_PER_ZEC);
  const frac = String(zats % ZATS_PER_ZEC).padStart(8, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}
