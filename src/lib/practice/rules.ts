import {
  ZAT_PER_ZEC,
  type ChainTransaction,
  type JudgeContext,
  type MovePlan,
  type NetworkReason,
  type Verdict,
  type WalletReason,
  type Zat,
} from "./types";

// The rules after NU8 (block 3,685,000). The ZIP behind each one is named next
// to it. ZIPs 219, 315, 318 and 326 are still drafts.

/** ZIP 218, since NU7. */
export const BLOCK_SECONDS = 25;
/** ZIP 203 and ZIP 218: about 50 minutes. */
export const EXPIRY_BLOCKS = 120;
/** ZIP 315: 10 blocks for money from others, 3 for your own change. */
export const CONFIRMATIONS = { others: 10, own: 3 } as const;

// ZIP 317, Revisions 2 and 3.
const MARGINAL_FEE: Zat = 1000;
const GRACE_ACTIONS = 2;
const INPUT_BYTES = 160;
const OUTPUT_BYTES = 34;
/** A Bonsai input byte weighs a fifth of any other input byte (ZIP 273). */
const BONSAI_WEIGHT = 5;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const zats = (coins: readonly { zat: Zat }[]) => sum(coins.map((coin) => coin.zat));
const bytes = (coins: readonly { bytes: number }[]) => sum(coins.map((coin) => coin.bytes));

/** The logical actions of ZIP 317, by where they come from. */
export function actionsByPool(tx: ChainTransaction) {
  const inputs = bytes(tx.publicInputs) * BONSAI_WEIGHT + (tx.bonsaiInputBytes ?? 0);
  return {
    transparent: Math.max(
      Math.ceil(inputs / (INPUT_BYTES * BONSAI_WEIGHT)),
      Math.ceil(bytes(tx.publicOutputs) / OUTPUT_BYTES),
    ),
    sapling: Math.max(tx.saplingSpends, tx.saplingOutputs),
    orchard: tx.orchardActions,
    ironwood: tx.ironwoodActions,
  };
}

/** All logical actions, before the minimum of two. */
export const countActions = (tx: ChainTransaction): number => sum(Object.values(actionsByPool(tx)));

/** The fee that every wallet pays by default. Zero for a coinbase transaction. */
export function minimumFee(tx: ChainTransaction): Zat {
  return tx.coinbase ? 0 : MARGINAL_FEE * Math.max(GRACE_ACTIONS, countActions(tx));
}

/** What the inputs leave after everything is paid out: the fee. */
export function moneyLeft(tx: ChainTransaction): Zat {
  const { sapling, orchard, ironwood } = tx.leavesPool;
  return zats(tx.publicInputs) - zats(tx.publicOutputs) + sapling + orchard + ironwood - (tx.burned ?? 0);
}

function refusal(tx: ChainTransaction, height: number): NetworkReason | null {
  if (tx.leavesPool.sapling < 0) return "saplingClosed"; // ZIP 219
  if (tx.leavesPool.orchard < 0) return "orchardClosed"; // ZIP 2006
  if (!tx.coinbase && moneyLeft(tx) < 0) return "notEnoughMoney";
  if (tx.expiryHeight > 0 && height > tx.expiryHeight) return "expired"; // ZIP 203
  return null;
}

// ZIP 315, sections "Allowed transfers", "Linkability of transactions or
// addresses" and "Information leakage for transfers between pools".
function warning(tx: ChainTransaction, context: JudgeContext): WalletReason | null {
  const paying = new Set(tx.publicInputs.map((coin) => coin.address));
  if (paying.size > 0) {
    if (tx.publicOutputs.some((coin) => !context.ownAddresses.includes(coin.address))) return "publicToPublic";
    if (context.paysSomeoneElse) return "paysFromPublic";
    if (paying.size > 1) return "linksAddresses";
  }
  const poolsPaying = Object.values(tx.leavesPool).filter((zat) => zat > 0).length;
  return poolsPaying + (paying.size > 0 ? 1 : 0) > 1 ? "mixesPools" : null;
}

/** `context.height` is the block that would contain the transaction. */
export function judge(tx: ChainTransaction, context: JudgeContext): Verdict {
  const refused = refusal(tx, context.height);
  if (refused) return { answer: "refused", reason: refused };
  const unwise = warning(tx, context);
  return unwise ? { answer: "unwise", reason: unwise } : { answer: "fine" };
}

// ZIP 318. The first transaction cuts the coins inside Orchard and always has
// 16 actions. Each of the others spends one coin (two Orchard actions) and
// makes one Ironwood coin (one action).
export const PREPARE_ACTIONS = 16;
const PIECE_ACTIONS = 3;
const SMALLEST_PIECE: Zat = ZAT_PER_ZEC / 100;
const PIECES: readonly Zat[] = [10_000, 1000, 100, 10, 1, 0.1, 0.01].flatMap((place) =>
  (place === 10_000 ? [1] : [5, 2, 1]).map((digit) => Math.round(digit * place * ZAT_PER_ZEC)),
);
/** One action spends the coin and one makes the coin that stays behind. */
const MOST_PIECES = PREPARE_ACTIONS - 2;

/** Splits one Orchard coin into round pieces, with the fees on top of them. */
export function movePlan(orchard: Zat): MovePlan {
  const prepareFee = PREPARE_ACTIONS * MARGINAL_FEE;
  const pieceFee = PIECE_ACTIONS * MARGINAL_FEE;
  if (orchard < SMALLEST_PIECE + pieceFee + prepareFee) {
    return { pieces: [], prepareFee: 0, pieceFee: 0, stays: orchard };
  }

  const pieces: Zat[] = [];
  let left = orchard - prepareFee;
  for (const piece of PIECES) {
    while (left >= piece + pieceFee) {
      pieces.push(piece);
      left -= piece + pieceFee;
    }
  }
  if (pieces.length > MOST_PIECES) {
    throw new RangeError("This balance needs more than one preparing transaction.");
  }
  return { pieces, prepareFee, pieceFee, stays: left };
}
