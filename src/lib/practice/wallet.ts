import { ADDRESSES } from "./addresses";
import {
  confirmations,
  mine,
  newChain,
  submit,
  submitLater,
  type Chain,
} from "./chain";
import { publicView, showsMore } from "./publicView";
import { CONFIRMATIONS, judge, movePlan } from "./rules";
import { buildTransaction, feeFor, firstPieceHeight } from "./transaction";
import type {
  ChainTransaction,
  NetworkReason,
  PrivatePool,
  PublicView,
  TransactionParts,
  Verdict,
  WalletReason,
  Zat,
} from "./types";

// The reader's wallet. Every action is first a proposal: it says what would
// happen and what everyone would see, and changes nothing. Its `next` is the
// world after the reader agrees.

export type PersonId = "ana" | "shop" | "ben";
export type MessageId = "trip" | "birthday" | "thanks";
export const MESSAGES: readonly MessageId[] = ["trip", "birthday", "thanks"];

/** What each person can be paid at. Ben still gives out an old Sapling address. */
export const PEOPLE: Record<
  PersonId,
  { address: string; takes: "private" | "public" | "sapling" }
> = {
  ana: { address: ADDRESSES.ana, takes: "private" },
  shop: { address: ADDRESSES.shop, takes: "public" },
  ben: { address: ADDRESSES.ben, takes: "sapling" },
};

export type Action =
  | { type: "receive"; address: "private" | "public" }
  | { type: "shield" }
  | {
      type: "pay";
      to: PersonId;
      zat: Zat;
      from: "private" | "public";
      message: MessageId | null;
    }
  | { type: "move"; how: "now" | "pieces" };

export interface Coin {
  id: string;
  pool: "public" | PrivatePool;
  zat: Zat;
  /** Money from others needs more confirmations than your own change. */
  origin: keyof typeof CONFIRMATIONS;
  /** Null for coins that were there long before the exercise began. */
  txId: string | null;
}

/** One line of "What you see". */
export interface Entry {
  kind: "received" | "paid" | "shielded" | "moved";
  /** Without the fee. */
  zat: Zat;
  /** Zero when somebody else paid it. */
  fee: Zat;
  person: PersonId | "exchange" | "thief" | null;
  message: MessageId | null;
  address: "private" | "public" | null;
  txIds: readonly string[];
}

export interface World {
  chain: Chain;
  coins: readonly Coin[];
  entries: readonly Entry[];
}

export interface Balance {
  private: Zat;
  public: Zat;
  /** Private coins in the old pools. */
  old: Zat;
  /** Not enough confirmations yet. */
  waiting: Zat;
}

export type Problem =
  | { problem: "noAmount" }
  | { problem: "notEnough"; most: Zat }
  | { problem: "stillWaiting" }
  | { problem: "nothingToShield" }
  | { problem: "nothingToMove" }
  | { problem: "tooSmallToSplit" }
  | { problem: "refused"; reason: NetworkReason }
  | { problem: "unwise"; reason: WalletReason };

export interface Proposal {
  action: Action;
  /** What the reader pays, all transactions together. */
  fee: Zat;
  views: readonly PublicView[];
  /** True when it shows more than a fully private payment does. */
  asks: boolean;
  verdict: Verdict;
  /** Only for a move in pieces: how much goes when, in blocks from now. */
  pieces: readonly { zat: Zat; inBlocks: number }[];
  next: World;
}

const START_HEIGHT = 3_720_000;
const RECEIVED: Zat = 100_000_000;
const ANAS_COIN: Zat = 620_000_000;

/**
 * Blocks between the pieces of a private move. ZIP 318 draws them at random, 198
 * on average. These are fixed, so that everyone gets the same exercise.
 */
const PIECE_GAPS = [131, 254, 87, 301, 176, 239, 198];
/** The turn of each piece, largest first. ZIP 318 shuffles them. */
const PIECE_TURNS = [9, 4, 12, 1, 7, 13, 3, 10, 0, 6, 11, 2, 8, 5];

const sum = (list: readonly { zat: Zat }[]) =>
  list.reduce((total, item) => total + item.zat, 0);

export function newWorld(coins: {
  ironwood?: readonly Zat[];
  orchard?: readonly Zat[];
  public?: readonly Zat[];
}): World {
  const pools = ["ironwood", "orchard", "public"] as const;
  return {
    chain: newChain(START_HEIGHT),
    coins: pools.flatMap((pool) =>
      (coins[pool] ?? []).map((zat, i) => ({
        id: `${pool}${i}`,
        pool,
        zat,
        origin: "others" as const,
        txId: null,
      })),
    ),
    entries: [],
  };
}

function isReady(world: World, coin: Coin): boolean {
  return (
    coin.txId === null ||
    confirmations(world.chain, coin.txId) >= CONFIRMATIONS[coin.origin]
  );
}

const inPool = (world: World, pool: Coin["pool"]) =>
  world.coins.filter((coin) => coin.pool === pool);

const ready = (world: World, pool: Coin["pool"]) =>
  inPool(world, pool).filter((coin) => isReady(world, coin));

const hasWaiting = (world: World, pool: Coin["pool"]) =>
  inPool(world, pool).some((coin) => !isReady(world, coin));

export function balance(world: World): Balance {
  return {
    private: sum(ready(world, "ironwood")),
    public: sum(ready(world, "public")),
    old: sum(ready(world, "orchard")) + sum(ready(world, "sapling")),
    waiting: sum(world.coins.filter((coin) => !isReady(world, coin))),
  };
}

/** How many blocks until everything the reader started is confirmed. */
export function blocksToSettle(world: World): number {
  const { chain } = world;
  const left = world.entries.flatMap((entry) => {
    const need = CONFIRMATIONS[entry.kind === "received" ? "others" : "own"];
    return entry.txIds.map((id) => {
      const planned = chain.later.find((e) => e.tx.id === id);
      return planned
        ? planned.at - chain.height + need - 1
        : need - confirmations(chain, id);
    });
  });
  return Math.max(0, ...left);
}

/** Whether pieces of a move still go out later, by themselves. */
export const hasPiecesToCome = ({ chain, entries }: World): boolean =>
  entries.some((entry) =>
    chain.later.some((planned) => entry.txIds.includes(planned.tx.id)),
  );

/** Skips ahead until everything is confirmed, or longer if asked. */
export function wait(world: World, atLeast = 0): World {
  const blocks = Math.max(blocksToSettle(world), atLeast);
  return { ...world, chain: mine(world.chain, blocks) };
}

/** What everyone else sees, newest first. */
export function publicRecords(world: World): PublicView[] {
  const at = (view: PublicView) => view.minedAt ?? Number.POSITIVE_INFINITY;
  return world.chain.entries
    .map(({ tx, minedAt }) => publicView(tx, minedAt))
    .reverse()
    .sort((a, b) => (at(a) === at(b) ? 0 : at(b) - at(a)));
}

type Parts = Omit<TransactionParts, "id" | "height" | "purpose"> &
  Partial<Pick<TransactionParts, "purpose">>;

const nothing: Parts = {
  publicInputs: [],
  publicOutputs: [],
  privateInputs: [],
  privateOutputs: [],
};

const complete = (
  parts: Parts,
  id: string,
  height: number,
): TransactionParts => ({
  purpose: "payment",
  ...parts,
  id,
  height,
});

const feeOf = (parts: Parts) => feeFor(complete(parts, "fee", START_HEIGHT));

const nextId = (world: World, ahead = 0) =>
  `tx${world.entries.flatMap((entry) => entry.txIds).length + 1 + ahead}`;

const newCoin = (
  id: string,
  pool: Coin["pool"],
  zat: Zat,
  origin: Coin["origin"],
): Coin => ({
  id: `${id}-${pool}-${zat}`,
  pool,
  zat,
  origin,
  txId: id,
});

/** The world after one ordinary transaction. */
function after(
  world: World,
  tx: ChainTransaction,
  spent: readonly Coin[],
  created: readonly Coin[],
  entry: Omit<Entry, "txIds">,
): World {
  return {
    chain: submit(world.chain, tx),
    coins: [...world.coins.filter((coin) => !spent.includes(coin)), ...created],
    entries: [...world.entries, { ...entry, txIds: [tx.id] }],
  };
}

function finish(
  action: Action,
  next: World,
  transactions: readonly ChainTransaction[],
  fee: Zat,
  verdict: Verdict = { answer: "fine" },
  pieces: Proposal["pieces"] = [],
): Proposal {
  const views = transactions.map((tx) => publicView(tx, null));
  return {
    action,
    fee,
    views,
    asks: views.some(showsMore),
    verdict,
    pieces,
    next,
  };
}

function receive(
  world: World,
  action: Extract<Action, { type: "receive" }>,
): Proposal {
  const id = nextId(world);
  const toPrivate = action.address === "private";
  const parts = (change: Zat): Parts => ({
    ...nothing,
    privateInputs: [{ pool: "ironwood", zat: ANAS_COIN }],
    publicOutputs: toPrivate
      ? []
      : [{ address: ADDRESSES.youPublic, zat: RECEIVED }],
    privateOutputs: [
      ...(toPrivate ? [{ pool: "ironwood" as const, zat: RECEIVED }] : []),
      { pool: "ironwood", zat: change },
    ],
  });
  const change = ANAS_COIN - RECEIVED - feeOf(parts(0));
  const tx = buildTransaction(complete(parts(change), id, world.chain.height));
  const coin = newCoin(
    id,
    toPrivate ? "ironwood" : "public",
    RECEIVED,
    "others",
  );
  const next = after(world, tx, [], [coin], {
    kind: "received",
    zat: RECEIVED,
    fee: 0,
    person: "ana",
    message: null,
    address: action.address,
  });
  return finish(action, next, [tx], 0);
}

function shield(world: World, action: Action): Proposal | Problem {
  const coins = ready(world, "public");
  const id = nextId(world);
  const parts = (zat: Zat): Parts => ({
    ...nothing,
    publicInputs: coins.map((coin) => ({
      address: ADDRESSES.youPublic,
      zat: coin.zat,
    })),
    privateOutputs: [{ pool: "ironwood", zat }],
  });
  const fee = feeOf(parts(0));
  const zat = sum(coins) - fee;
  if (zat <= 0) {
    return {
      problem: hasWaiting(world, "public") ? "stillWaiting" : "nothingToShield",
    };
  }
  const tx = buildTransaction(complete(parts(zat), id, world.chain.height));
  const next = after(world, tx, coins, [newCoin(id, "ironwood", zat, "own")], {
    kind: "shielded",
    zat,
    fee,
    person: null,
    message: null,
    address: null,
  });
  return finish(action, next, [tx], fee);
}

function pay(
  world: World,
  action: Extract<Action, { type: "pay" }>,
): Proposal | Problem {
  const { to, from, zat } = action;
  if (!Number.isSafeInteger(zat) || zat <= 0) return { problem: "noAmount" };
  const person = PEOPLE[to];
  const pool = from === "private" ? "ironwood" : "public";
  const parts = (coins: readonly Coin[], change: Zat | null): Parts => {
    const back = change === null ? [] : [{ zat: change }];
    const own = back.map((c) => ({ ...c, address: ADDRESSES.youPublic }));
    const ownPrivate = back.map((c) => ({ ...c, pool: "ironwood" as const }));
    return {
      publicInputs:
        pool === "public"
          ? coins.map((coin) => ({
              address: ADDRESSES.youPublic,
              zat: coin.zat,
            }))
          : [],
      privateInputs:
        pool === "ironwood"
          ? coins.map((coin) => ({ pool: "ironwood", zat: coin.zat }))
          : [],
      publicOutputs: [
        ...(person.takes === "public"
          ? [{ address: person.address, zat }]
          : []),
        ...(pool === "public" ? own : []),
      ],
      privateOutputs: [
        ...(person.takes === "private"
          ? [{ pool: "ironwood" as const, zat }]
          : []),
        ...(person.takes === "sapling"
          ? [{ pool: "sapling" as const, zat }]
          : []),
        ...(pool === "ironwood" ? ownPrivate : []),
      ],
    };
  };

  // The largest coins first, until they cover the amount and their own fee.
  const largest = (coins: readonly Coin[]) =>
    [...coins]
      .sort((a, b) => b.zat - a.zat)
      .map((_coin, i, sorted) => sorted.slice(0, i + 1));
  const canPay = (coins: readonly Coin[]) =>
    sum(coins) - feeOf(parts(coins, 0));
  const spent = largest(ready(world, pool)).find((c) => canPay(c) >= zat);
  if (!spent) {
    // A tiny coin can cost more than it adds, so not always all of them.
    const most = Math.max(0, ...largest(inPool(world, pool)).map(canPay));
    return most >= zat
      ? { problem: "stillWaiting" }
      : { problem: "notEnough", most };
  }

  const fee = feeOf(parts(spent, 0));
  const change = sum(spent) - zat - fee;
  const id = nextId(world);
  const tx = buildTransaction(
    complete(parts(spent, change || null), id, world.chain.height),
  );
  const verdict = judge(tx, {
    height: world.chain.height + 1,
    ownAddresses: [ADDRESSES.youPublic],
    paysSomeoneElse: person.takes !== "public",
  });
  if (verdict.answer === "refused")
    return { problem: "refused", reason: verdict.reason };
  if (verdict.answer === "unwise" && verdict.reason !== "paysFromPublic") {
    return { problem: "unwise", reason: verdict.reason };
  }
  const next = after(
    world,
    tx,
    spent,
    change ? [newCoin(id, pool, change, "own")] : [],
    {
      kind: "paid",
      zat,
      fee,
      person: to,
      // A public address has no room for a message.
      message: person.takes === "public" ? null : action.message,
      address: null,
    },
  );
  return finish(action, next, [tx], fee, verdict);
}

function move(
  world: World,
  action: Extract<Action, { type: "move" }>,
): Proposal | Problem {
  const coins = ready(world, "orchard");
  const nothingYet: Problem = {
    problem: hasWaiting(world, "orchard") ? "stillWaiting" : "nothingToMove",
  };
  if (!coins.length) return nothingYet;
  const id = nextId(world);
  const inputs = coins.map((coin) => ({
    pool: "orchard" as const,
    zat: coin.zat,
  }));
  const height = world.chain.height;
  const entry = {
    kind: "moved",
    person: null,
    message: null,
    address: null,
  } as const;

  if (action.how === "now") {
    const parts = (zat: Zat): Parts => ({
      ...nothing,
      privateInputs: inputs,
      privateOutputs: [{ pool: "ironwood", zat }],
    });
    const fee = feeOf(parts(0));
    const zat = sum(coins) - fee;
    if (zat <= 0) return nothingYet;
    const tx = buildTransaction(complete(parts(zat), id, height));
    const next = after(
      world,
      tx,
      coins,
      [newCoin(id, "ironwood", zat, "own")],
      {
        ...entry,
        zat,
        fee,
      },
    );
    return finish(action, next, [tx], fee);
  }

  const plan = movePlan(sum(coins));
  if (!plan.pieces.length) return { problem: "tooSmallToSplit" };
  const first = buildTransaction(
    complete(
      {
        ...nothing,
        purpose: "prepareMove",
        privateInputs: inputs,
        privateOutputs: [
          ...plan.pieces.map((zat) => zat + plan.pieceFee),
          plan.stays,
        ]
          .filter((zat) => zat > 0)
          .map((zat) => ({ pool: "orchard", zat })),
      },
      id,
      height,
    ),
  );
  let chain = submit(world.chain, first);
  // The waits start when the first piece can go, as ZIP 318 asks.
  let at = firstPieceHeight(height + 1);
  const created: Coin[] = plan.stays
    ? [newCoin(id, "orchard", plan.stays, "own")]
    : [];
  const transactions = [first];
  const shuffled = plan.pieces
    .map((zat, i) => ({ zat, turn: PIECE_TURNS[i] }))
    .sort((a, b) => a.turn - b.turn);
  const pieces = shuffled.map(({ zat }, i) => {
    at += PIECE_GAPS[i % PIECE_GAPS.length];
    const pieceId = nextId(world, i + 1);
    const tx = buildTransaction(
      complete(
        {
          ...nothing,
          purpose: "movePiece",
          privateInputs: [{ pool: "orchard", zat: zat + plan.pieceFee }],
          privateOutputs: [{ pool: "ironwood", zat }],
        },
        pieceId,
        at - 1,
      ),
    );
    chain = submitLater(chain, tx, at);
    transactions.push(tx);
    created.push(newCoin(pieceId, "ironwood", zat, "own"));
    return { zat, inBlocks: at - height };
  });
  const fee = plan.prepareFee + plan.pieceFee * plan.pieces.length;
  const next: World = {
    chain,
    coins: [...world.coins.filter((coin) => !coins.includes(coin)), ...created],
    entries: [
      ...world.entries,
      {
        ...entry,
        zat: sum(pieces),
        fee,
        txIds: transactions.map((tx) => tx.id),
      },
    ],
  };
  return finish(action, next, transactions, fee, undefined, pieces);
}

export function propose(world: World, action: Action): Proposal | Problem {
  switch (action.type) {
    case "receive":
      return receive(world, action);
    case "shield":
      return shield(world, action);
    case "pay":
      return pay(world, action);
    case "move":
      return move(world, action);
  }
}
