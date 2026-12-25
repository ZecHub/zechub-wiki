import type { LockBox, SupplyData } from "./types";

/** A file that did not load is null or has no rows. */
export type PoolFiles = Record<
  "sprout" | "sapling" | "orchard" | "ironwood",
  SupplyData[] | null
>;

/** ZEC per calendar day, keyed "2026-12-20". */
export type ByDay = Map<string, number>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Past this many days, no figure is better than an old one. */
const MAX_DAYS_AWAY = 3;

/** The pool files write "12/20/2026", the weekly file "2026/12/20". */
function toDay(date: string): string | null {
  const text = String(date);
  const mdy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const ymd = text.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!mdy && !ymd) return null;
  const [year, month, day] = mdy ? [mdy[3], mdy[1], mdy[2]] : ymd!.slice(1);
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** The files gain several rows a day, in order, so the last row of a day wins. */
function lastRowOfEachDay(rows: [date: string, zec: number][]): ByDay {
  const byDay: ByDay = new Map();
  for (const [date, zec] of rows) {
    const day = toDay(date);
    if (day && Number.isFinite(zec)) byDay.set(day, zec);
  }
  return byDay;
}

/**
 * Shielded ZEC per day: Sprout + Sapling + Orchard + Ironwood, and nothing else.
 * The lockbox and the development lockbox that came with NU8 are public
 * reserves, not shielded funds.
 *
 * Only days that every pool has are used. ZEC moves between the pools, so adding
 * up readings from different days would count a transfer twice or lose it.
 */
export function shieldedSupplyByDay(files: PoolFiles): ByDay {
  const poolRows = Object.values(files).map((rows) => rows ?? []);
  const pools = poolRows.map((rows) =>
    lastRowOfEachDay(rows.map((row) => [row.close, row.supply])),
  );
  const total: ByDay = new Map();
  // A pool file that did not load must not pass for an empty pool.
  if (pools.some((pool) => pool.size === 0)) return total;

  // The day a pool opened, if its file goes back to when the pool was empty. A
  // file that starts with ZEC in the pool has lost its older rows.
  const opened = poolRows.map((rows, i) =>
    rows[0].supply === 0
      ? [...pools[i]].filter(([, zec]) => zec > 0).map(([day]) => day).sort()[0]
      : "",
  );
  const days = new Set(pools.flatMap((pool) => [...pool.keys()]));
  for (const day of [...days].sort()) {
    // Before a pool's first ZEC, a missing row means the same as an empty pool.
    const complete = pools.every((pool, i) => pool.has(day) || !(day >= opened[i]));
    if (!complete) continue;
    total.set(day, pools.reduce((sum, pool) => sum + (pool.get(day) ?? 0), 0));
  }
  return total;
}

export function lockboxByDay(rows: LockBox[]): ByDay {
  return lastRowOfEachDay(rows.map((row) => [row.Date, row.lockbox]));
}

/** The figure for a date, or for the closest day when that date has none. */
export function valueNear(byDay: ByDay, date: string): number | null {
  const day = toDay(date);
  if (!day) return null;
  for (let away = 0; away <= MAX_DAYS_AWAY; away++) {
    for (const days of [-away, away]) {
      const near = new Date(Date.parse(day) + days * DAY_MS);
      const value = byDay.get(near.toISOString().slice(0, 10));
      if (value !== undefined) return value;
    }
  }
  return null;
}

/** The newest shielded total, in the shape of a pool file row. */
export function latestShieldedSupply(files: PoolFiles): SupplyData | null {
  const latest = [...shieldedSupplyByDay(files)].pop();
  if (!latest) return null;
  const [year, month, day] = latest[0].split("-");
  return { close: `${month}/${day}/${year}`, supply: latest[1] };
}
