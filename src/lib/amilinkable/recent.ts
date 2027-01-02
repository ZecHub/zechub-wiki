// The newest deposits, straight from ZecBlock, added to Am I Linkable's 30-day
// list. That list is rebuilt every 30 minutes at most, and it matters most in
// exactly those minutes: of the withdrawals that fit only one or two deposits
// from the day before, half follow within three minutes.

import { isDust } from "./dust";
import { TXID_PREFIX_LENGTH, type Pool, type ShieldEvent } from "./shields";

/** Unix seconds, zatoshis, pool, first characters of the transaction id. */
export type RecentRow = [number, number, Pool, string];

/** What GET /api/zecblock/deposits answers. */
export interface RecentDeposits {
  v: 1;
  /** Unix seconds. Every deposit after this moment is in `rows`. */
  since: number;
  rows: RecentRow[];
}

export interface Deposits {
  events: ShieldEvent[];
  /** Unix milliseconds. No deposit up to this moment is missing. */
  countedTo: number;
  /** False when the newest deposits are missing, so a result may look safer than it is. */
  upToDate: boolean;
}

/** In December 2026 the longest quiet time between two deposits was 26 minutes. */
const QUIET_MS = 45 * 60_000;

const POOLS = new Set<unknown>(["sprout", "sapling", "orchard", "ironwood"]);
const TXID = /^[0-9a-f]{64}$/;

/** One page of ZecBlock's deposits, newest first. Returns null if anything is off. */
export function parseDepositPage(body: unknown): { rows: RecentRow[]; oldest: number; next: string | null } | null {
  const page = body as { data?: unknown; meta?: { page?: { nextCursor?: unknown } } } | null;
  if (!Array.isArray(page?.data) || page.data.length === 0) return null;
  const rows: RecentRow[] = [];
  let oldest = Infinity;
  for (const d of page.data as Record<string, unknown>[]) {
    const time = Number(d?.blockTime ?? NaN);
    const amountZat = Math.round(Number(d?.amountZec ?? NaN) * 1e8);
    if (d?.flowType !== "shield" || !Number.isSafeInteger(time) || !Number.isSafeInteger(amountZat) || amountZat <= 0) return null;
    if (typeof d.txid !== "string" || !TXID.test(d.txid)) return null;
    oldest = Math.min(oldest, time);
    // A deposit into two pools at once comes as one sum. The 30-day list has it per pool a little later.
    if (isDust(BigInt(amountZat)) || !POOLS.has(d.pool)) continue;
    rows.push([time, amountZat, d.pool as Pool, d.txid.slice(0, TXID_PREFIX_LENGTH)]);
  }
  const next = page.meta?.page?.nextCursor;
  return { rows, oldest, next: typeof next === "string" && next ? next : null };
}

export function isRecentDeposits(body: unknown): body is RecentDeposits {
  const b = body as Partial<RecentDeposits> | null;
  return b?.v === 1 && Number.isSafeInteger(b.since) && Array.isArray(b.rows) && b.rows.every((r) => Array.isArray(r) && r.length === 4);
}

const newest = (events: ShieldEvent[]) => events.reduce((latest, e) => Math.max(latest, e.time), 0);

/** The 30-day list plus every newer deposit it does not have yet. */
export function withRecent(list: ShieldEvent[], recent: RecentDeposits | null, now: number): Deposits {
  const listEnd = newest(list);
  if (!recent) return { events: list, countedTo: listEnd, upToDate: false };
  const known = new Set(list.map((e) => e.txidPrefix));
  const added = recent.rows
    .filter(([, , , txidPrefix]) => !known.has(txidPrefix))
    .map(([time, amountZat, pool, txidPrefix]) => ({ time: time * 1000, amountZat, pool, txidPrefix }));
  const events = [...list, ...added];
  // If the two do not overlap, the deposits in between are missing.
  const overlap = recent.since * 1000 <= listEnd;
  const countedTo = overlap ? newest(events) : listEnd;
  return { events, countedTo, upToDate: overlap && now - countedTo <= QUIET_MS };
}
