import { EXPIRY_BLOCKS, CONFIRMATIONS, minimumFee, moneyLeft, PREPARE_ACTIONS } from "./rules";
import type { ChainTransaction, PrivatePool, TransactionParts, Zat } from "./types";

// Turns what a wallet decides into what the chain shows, with the same padding
// that real wallets add so that the counts give away as little as possible.

const VERSION = 6;
/** A normal public input and output, in bytes. */
const INPUT_BYTES = 148;
const OUTPUT_BYTES = 34;

// ZIP 318, in blocks of 25 seconds. The steps of a private move use heights
// that all wallets share: an anchor every 3 hours, an expiry every 30 days.
const ANCHOR_EVERY = 432;
const EXPIRY_EVERY = 103_680;

/**
 * The newest block whose coins have three confirmations, counting the block a
 * coin is in as the first. librustzcash uses the same one.
 */
const settledBlock = (height: number) => height - (CONFIRMATIONS.own - 1);

/**
 * The shared block before the most recent one. ZIP 318 goes back one to four of
 * them at random, most often one. It is fixed here, so that everyone gets the
 * same exercise.
 */
const sharedAnchor = (height: number) =>
  (Math.floor(settledBlock(height) / ANCHOR_EVERY) - 1) * ANCHOR_EVERY;

const sharedExpiry = (height: number) => (Math.floor(height / EXPIRY_EVERY) + 2) * EXPIRY_EVERY;

/** The earliest height at which a piece of a move prepared in this block can go. */
export const firstPieceHeight = (preparedAt: number) =>
  (Math.ceil(preparedAt / ANCHOR_EVERY) + 1) * ANCHOR_EVERY + (CONFIRMATIONS.own - 1);

const pad = (count: number, least: number) => (count > 0 ? Math.max(count, least) : 0);

export function buildTransaction(parts: TransactionParts): ChainTransaction {
  const { height, purpose } = parts;
  const spent = (pool: PrivatePool) => parts.privateInputs.filter((coin) => coin.pool === pool);
  const made = (pool: PrivatePool) => parts.privateOutputs.filter((coin) => coin.pool === pool);
  const leaves = (pool: PrivatePool) =>
    spent(pool).reduce((zat, coin) => zat + coin.zat, 0) - made(pool).reduce((zat, coin) => zat + coin.zat, 0);

  const saplingSpends = spent("sapling").length;
  const saplingOutputs = saplingSpends + made("sapling").length > 0 ? Math.max(2, made("sapling").length) : 0;
  // ZIP 326: an Orchard action spends a coin or makes one, never both.
  const orchard = spent("orchard").length + made("orchard").length;
  if (purpose === "prepareMove" && orchard > PREPARE_ACTIONS) {
    throw new RangeError("One preparing transaction has room for 16 coins.");
  }
  const orchardActions = pad(orchard, purpose === "prepareMove" ? PREPARE_ACTIONS : 2);
  // ZIP 318 leaves the single Ironwood action of a piece without padding.
  const ironwoodActions = pad(
    Math.max(spent("ironwood").length, made("ironwood").length),
    purpose === "movePiece" ? 1 : 2,
  );
  const isPrivate = saplingOutputs + orchardActions + ironwoodActions > 0;

  return {
    id: parts.id,
    version: VERSION,
    expiryHeight: purpose === "payment" ? height + EXPIRY_BLOCKS : sharedExpiry(height),
    anchorHeight: !isPrivate ? null : purpose === "movePiece" ? sharedAnchor(height) : settledBlock(height),
    publicInputs: parts.publicInputs.map((coin) => ({ ...coin, bytes: INPUT_BYTES })),
    publicOutputs: parts.publicOutputs.map((coin) => ({ ...coin, bytes: OUTPUT_BYTES })),
    saplingSpends,
    saplingOutputs,
    orchardActions,
    ironwoodActions,
    leavesPool: { sapling: leaves("sapling"), orchard: leaves("orchard"), ironwood: leaves("ironwood") },
  };
}

/** The fee to pay. Only the number of coins matters, so amounts may still be 0. */
export const feeFor = (parts: TransactionParts): Zat => minimumFee(buildTransaction(parts));

/** The fee that was paid, from what everyone can see. */
export const feePaid = (tx: ChainTransaction): Zat => (tx.coinbase ? 0 : moneyLeft(tx));
