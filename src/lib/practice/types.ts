// Shared types of the practice wallet (/practice).
//
// Everything in src/lib/practice runs in the browser with pretend ZEC. It has
// no keys, no proofs and no network access.

/** Amounts are whole zats: 1 ZEC is 100,000,000 zats. */
export type Zat = number;

export const ZAT_PER_ZEC = 100_000_000;

/** The private pools. Sapling and Orchard still pay out but take no new money. */
export type PrivatePool = "sapling" | "orchard" | "ironwood";

export interface PublicCoin {
  address: string;
  zat: Zat;
}

export interface PrivateCoin {
  pool: PrivatePool;
  zat: Zat;
}

/** What a wallet puts into a transaction. Only the wallet knows all of it. */
export interface TransactionParts {
  id: string;
  /** The newest block when the wallet makes the transaction. */
  height: number;
  /**
   * "payment" is every ordinary transaction, shielding included. The other two
   * are the steps of a private move out of an old pool (ZIP 318).
   */
  purpose: "payment" | "prepareMove" | "movePiece";
  publicInputs: readonly PublicCoin[];
  publicOutputs: readonly PublicCoin[];
  privateInputs: readonly PrivateCoin[];
  privateOutputs: readonly PrivateCoin[];
}

/** What anyone can read about a transaction. Nothing in here is secret. */
export interface ChainTransaction {
  id: string;
  version: number;
  expiryHeight: number;
  /** Null when the transaction touches no private pool. */
  anchorHeight: number | null;
  publicInputs: readonly (PublicCoin & { bytes: number })[];
  publicOutputs: readonly (PublicCoin & { bytes: number })[];
  saplingSpends: number;
  saplingOutputs: number;
  orchardActions: number;
  ironwoodActions: number;
  /** What leaves each private pool. Negative when money goes in. */
  leavesPool: Readonly<Record<PrivatePool, Zat>>;
  /** Only real transactions have these. The practice wallet never sets them. */
  bonsaiInputBytes?: number;
  burned?: Zat;
  coinbase?: boolean;
}

/** One side of a transaction that shows. Who is behind a pool never does. */
export type VisibleSide =
  | { kind: "address"; address: string; zat: Zat }
  | { kind: "pool"; pool: PrivatePool; zat: Zat };

/** A transaction as everyone else sees it, worked out from its fields alone. */
export interface PublicView {
  id: string;
  /** Null until a block contains the transaction. */
  minedAt: number | null;
  /** Empty when nobody can see who paid or how much. */
  from: readonly VisibleSide[];
  /** Empty when nobody can see who was paid or how much. */
  to: readonly VisibleSide[];
  fee: Zat;
  /**
   * True when the transaction has private outputs. Each one has room for a
   * message, and nobody else can tell whether one was written.
   */
  mayHideMessage: boolean;
  /** Every transaction shows these, even a fully private one. */
  details: {
    actions: number;
    version: number;
    expiryHeight: number;
    anchorHeight: number | null;
    pools: readonly PrivatePool[];
  };
}

/** Money that goes into a private pool and the same amount that comes out later. */
export interface AmountMatch {
  into: string;
  outOf: string;
  zat: Zat;
}

/** Why the network refuses a transaction. */
export type NetworkReason =
  | "saplingClosed"
  | "orchardClosed"
  | "notEnoughMoney"
  | "expired";

/** Why a good wallet avoids a transaction that the network would accept. */
export type WalletReason =
  | "publicToPublic"
  | "paysFromPublic"
  | "linksAddresses"
  | "mixesPools";

export type Verdict =
  | { answer: "fine" }
  | { answer: "refused"; reason: NetworkReason }
  | { answer: "unwise"; reason: WalletReason };

export interface JudgeContext {
  height: number;
  /** The reader's own public addresses. Every other one is someone else's. */
  ownAddresses: readonly string[];
  /** Whether a private output pays someone else. The chain can't show it. */
  paysSomeoneElse: boolean;
}

/** How coins leave an old pool in round pieces (ZIP 318). */
export interface MovePlan {
  /** Largest first. Empty when the balance is too small to move this way. */
  pieces: readonly Zat[];
  /** Fee of the first transaction, which cuts the coins inside the old pool. */
  prepareFee: Zat;
  /** Fee of each transaction that moves one piece. */
  pieceFee: Zat;
  /** What stays in the old pool after all fees. */
  stays: Zat;
}
