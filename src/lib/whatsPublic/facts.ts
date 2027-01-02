/*
 * Turns ZecBlock's answers into the few facts "What the world sees" talks about.
 *
 * It shows people what their own address gives away. It isn't meant for looking at
 * others, so addresses never get past this file: only counts, amounts, and the
 * names of services that are public anyway.
 */

export type FirstFrom = { kind: "service"; name: string } | { kind: "mining" | "address" | "hidden" };

export interface AddressFacts {
  balanceZat: number;
  /** In the transactions that were read, without the change that came back. */
  receivedZat: number;
  sentZat: number;
  transactions: number;
  firstSeen: number | null;
  lastSeen: number | null;
  firstFrom: FirstFrom | null;
  /** How many of the newest transactions the facts below come from. */
  read: number;
  /** Payments received. Everybody who paid once can see all the others. */
  incoming: number;
  toPrivate: { count: number; zat: number };
  fromPrivate: { count: number; zat: number };
  /** Payments that went into the private pool and to a public address at once, mostly as change. */
  partlyPrivate: number;
  /** Full hours in UTC, `to` is not included. */
  activeHours: { from: number; to: number } | null;
  /** Addresses that signed a payment together with this one. */
  sameOwner: { others: number; service: boolean } | null;
  /** Null when this part couldn't be loaded. */
  services: string[] | null;
  otherAddresses: number | null;
}

export type TransactionType =
  | "private"
  | "into-private"
  | "out-of-private"
  | "partly-private"
  | "between-pools"
  | "public"
  | "mining";

export interface TransactionFacts {
  type: TransactionType;
  /** Null while no block has it. */
  time: number | null;
  feeZat: number | null;
  /** What visibly crossed the border of the private pools. */
  privateZat: number;
  /** Without what went straight back to a paying address. */
  publicInZat: number;
  publicOutZat: number;
  senders: number;
  receivers: number;
  /** The one deposit or withdrawal that fits this one. Undefined when it couldn't be checked. */
  match?: { zat: number; seconds: number } | null;
}

type Json = Record<string, unknown>;

/** Larger groups belong to exchanges, pools and swap services. No person has that many. */
const SERVICE_SIZE = 200;
const MIN_PAYMENTS = 20;
const MIN_DAYS = 7;
const HABIT_SHARE = 0.9;
const LONGEST_HABIT = 12;

function object(value: unknown): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Unexpected answer");
  return value as Json;
}

function list(value: unknown): Json[] {
  if (!Array.isArray(value)) throw new Error("Unexpected answer");
  return value.map(object);
}

/** Zatoshis arrive as decimal strings. All the ZEC there will ever be fits in a safe integer. */
function whole(value: unknown): number {
  const number = typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : value;
  if (typeof number !== "number" || !Number.isSafeInteger(number)) throw new Error("Unexpected answer");
  return number;
}

const wholeOrNull = (value: unknown) => (value === null || value === undefined ? null : whole(value));
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const sum = (moves: Json[]) => ({ count: moves.length, zat: moves.reduce((zat, m) => zat + Math.abs(whole(m.netChange)), 0) });

function firstFrom(funding: unknown): FirstFrom | null {
  if (!funding) return null;
  const { isCoinbase, funderLabel, funderAddress } = object(funding);
  if (isCoinbase) return { kind: "mining" };
  const name = text(funderLabel);
  if (name) return { kind: "service", name };
  return { kind: funderAddress ? "address" : "hidden" };
}

/** The shortest stretch of the day that holds nearly all payments, if there is one. */
function activeHours(times: number[]): AddressFacts["activeHours"] {
  const days = new Set(times.map((time) => Math.floor(time / 86_400)));
  if (times.length < MIN_PAYMENTS || days.size < MIN_DAYS) return null;
  const perHour = new Array<number>(24).fill(0);
  for (const time of times) perHour[Math.floor((time % 86_400) / 3600)]++;
  for (let length = 1; length <= LONGEST_HABIT; length++) {
    for (let from = 0; from < 24; from++) {
      let inside = 0;
      for (let k = 0; k < length; k++) inside += perHour[(from + k) % 24];
      if (inside >= times.length * HABIT_SHARE) return { from, to: (from + length) % 24 };
    }
  }
  return null;
}

function sameOwner(address: Json, cluster: unknown): AddressFacts["sameOwner"] {
  // A t3 address can belong to several people, so signing together proves nothing there.
  if (!cluster || !/^t(1|u1)/.test(String(address.address))) return null;
  const members = whole(object(cluster).memberCount);
  if (members < 2) return null;
  return { others: members - 1, service: members > SERVICE_SIZE };
}

/** `graph` may be null: then the page says what it couldn't check. */
export function addressFacts(answer: unknown, graph: unknown): AddressFacts {
  const address = object(answer);
  const moves = list(address.transactions);
  const isPrivate = (m: Json) => Boolean(m.hasSapling || m.hasOrchard || m.hasIronwood);
  const incoming = moves.filter((m) => whole(m.netChange) > 0);
  const outgoing = moves.filter((m) => whole(m.netChange) < 0);
  const partners = graph === null ? null : list(object(graph).counterparties);

  return {
    balanceZat: whole(address.balanceZat),
    // ZecBlock's own totals count change that returns to the same address as income.
    receivedZat: sum(incoming).zat,
    sentZat: sum(outgoing).zat,
    transactions: whole(address.txCount),
    firstSeen: wholeOrNull(address.firstSeen),
    lastSeen: wholeOrNull(address.lastSeen),
    firstFrom: firstFrom(address.firstFunding),
    read: moves.length,
    incoming: incoming.length,
    toPrivate: sum(outgoing.filter((m) => isPrivate(m) && whole(m.recipientCount) === 0)),
    fromPrivate: sum(incoming.filter((m) => isPrivate(m) && whole(m.senderCount) === 0)),
    partlyPrivate: outgoing.filter((m) => isPrivate(m) && whole(m.recipientCount) > 0).length,
    activeHours: activeHours(outgoing.map((m) => whole(m.blockTime))),
    sameOwner: graph === null ? null : sameOwner(address, object(graph).cluster),
    services: partners && [...new Set(partners.map((p) => text(p.label)).filter((name) => name !== null))],
    otherAddresses: partners && partners.filter((p) => !text(p.label)).length,
  };
}

const POOLS = ["Sprout", "Sapling", "Orchard", "Ironwood"];
/** Without notes, which are outputs that have no address. */
const addresses = (coins: Json[]) => new Set(coins.map((coin) => text(coin.address)).filter((address) => address !== null));

function transactionType(coinbase: boolean, inputs: number, outputs: number, crossing: number, pools: number): TransactionType {
  if (coinbase) return "mining";
  // Without a pool it is public, even when everything went back to the payer.
  if (inputs && !crossing) return "public";
  if (inputs) return outputs ? "partly-private" : "into-private";
  if (outputs) return "out-of-private";
  return pools > 1 ? "between-pools" : "private";
}

export function transactionFacts(answer: unknown, linkability: unknown): TransactionFacts {
  const tx = object(answer);
  const inputs = list(tx.inputs);
  const payers = addresses(inputs);
  // A note next to a payment is an output with neither an address nor a value.
  const coins = list(tx.outputs).filter((coin) => text(coin.address) || whole(coin.value) > 0);
  const [change, outputs] = [true, false].map((back) => coins.filter((coin) => payers.has(String(coin.address)) === back));
  const changeZat = change.reduce((zat, coin) => zat + whole(coin.value), 0);
  // Positive: value leaves the pool. The fee of a private payment leaves it too.
  const balances = POOLS.map((pool) => whole(tx[`valueBalance${pool}Zat`])).filter((zat) => zat !== 0);
  const crossing = Math.max(
    balances.filter((zat) => zat > 0).reduce((a, b) => a + b, 0),
    -balances.filter((zat) => zat < 0).reduce((a, b) => a + b, 0),
  );
  const best = linkability === null ? null : list(object(linkability).linkedTransactions)[0];
  return {
    type: transactionType(tx.isCoinbase === true, inputs.length, outputs.length, crossing, balances.length),
    time: wholeOrNull(tx.blockTime),
    feeZat: wholeOrNull(tx.feeZat),
    privateZat: crossing,
    publicInZat: whole(tx.totalInputZat) - changeZat,
    publicOutZat: whole(tx.totalOutputZat) - changeZat,
    senders: payers.size,
    receivers: addresses(outputs).size,
    match:
      linkability === null ? undefined
      : best?.warningLevel === "HIGH" ? { zat: whole(best.amountZat), seconds: whole(best.timeDeltaSeconds) }
      : null,
  };
}
