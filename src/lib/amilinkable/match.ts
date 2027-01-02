// Ported from Am I Linkable (github.com/Adeolu05/am-i-linkable, packages/core, MIT,
// (c) 2026 David Peluola), as it was in December 2026; see docs/MATCHING.md there
// for how the scoring works.
//
// That version counted every deposit within the fee band as a crowd to hide in.
// The fee of a withdrawal is public, though, so anyone can add it and look for
// deposits of exactly that size. Here only deposits equal to the amount plus a
// usual fee match, and the original does the same since January 2027. It tries
// slightly different fees, and here the other close deposits also decide how
// long a match stays telling.

// "Before you move": how linkable would withdrawing (unshielding) a given amount be?
//
// Pure and synchronous. The scoring is deliberately simple so every result can
// be explained in a sentence; docs/MATCHING.md describes it and its limits.

import { DUST_MESSAGE, isDust } from "./dust";
import type { Pool, ShieldEvent } from "./shields";
import { formatZec } from "./zat";

/**
 * A deposit (shield) of X followed by a withdrawal of P is suspicious when
 * 0 <= X - P <= FEE_BAND_ZAT: the pool paid out P plus the withdrawal fee (and
 * maybe a fee or two for shielded hops in between). 100,000 zat is the 99th
 * percentile of unshield fees observed over 30 days of mainnet data
 * (2026-10-14: median 15,000, p95 50,000, p99 100,000).
 */
export const FEE_BAND_ZAT = 100_000;
/**
 * Fees to try, besides none (the plan is the whole deposit). These four paid for
 * 74%, 83% and 85% of the withdrawals in three samples of five or six days each,
 * 13 December 2026 to 2 January 2027. Trying more fees adds more accidental
 * matches than real ones.
 */
export const USUAL_FEES_ZAT = [0, 3_000, 5_000, 6_000, 15_000];
/**
 * This one is common too (6% in the last two samples), but it only says something
 * in the first hour. After that, matches are no more common than accidents, and a
 * single deposit of 3.00004 ZEC would put a warning on everyone who takes out 3 ZEC.
 */
export const FIRST_HOUR_FEE_ZAT = 4_000;
const FEES_TO_TRY = [...USUAL_FEES_ZAT, FIRST_HOUR_FEE_ZAT];
/** At or above this many candidate deposits, a withdrawal blends in. */
export const COMMON_SET_SIZE = 10;
/** Candidates newer than this are "recent". */
export const RECENT_MS = 7 * 86_400_000;
/**
 * Suggested amounts are at least this much below the plan. In the first hour,
 * deposits up to 5% larger than a withdrawal are still more common than chance.
 */
const LEAVE_SHARE = 1 / 20;
/** Deposits shown and projected; matches the dataset window. */
export const WINDOW_DAYS = 30;

export type Risk = "high" | "medium" | "low";

export interface Match {
  time: number;
  ageMs: number;
  amountZat: number;
  pool: Pool;
  /** First 12 hex characters of the deposit's transaction id. */
  txidPrefix: string;
  /** "exact": same amount; "near": the deposit is larger, by differenceZat. */
  kind: "exact" | "near";
  differenceZat: number;
}

export interface CommonAmount {
  amountZat: number;
  /** Deposits this withdrawal would blend in with. */
  anonymitySet: number;
}

export interface Suggestions {
  /** Keep at least this much shielded, so that what comes out differs from what went in. */
  leaveZat?: number;
  /** How the risk level changes if you wait (only when waiting helps). */
  wait?: { afterDays: number; risk: Risk }[];
  /** Nearby lower amounts that blend in with many deposits. */
  commonAmounts?: CommonAmount[];
  /** Parts that each blend in; only offered when no single common amount is close. */
  split?: CommonAmount[];
}

export type CheckResult =
  | { kind: "dust"; message: string }
  | { kind: "no-data"; message: string }
  | {
      kind: "result";
      amountZat: number;
      risk: Risk;
      reasons: string[];
      /** Deposits that match: the anonymity set. */
      anonymitySet: number;
      /** Other deposits within [amount, amount + fee band]. They don't match. */
      similar: number;
      /** Old matches that say little: many others are close, or their fee only counts in the first hour. */
      onlyOlder: boolean;
      /** Newest first, at most 10. */
      matches: Match[];
      suggestions: Suggestions;
      caveat: string;
    };

const CAVEAT =
  "This is a risk indicator based on public amounts and timing, not proof. A low result does not guarantee privacy; a high result means a pattern exists, not that anyone has linked you.";

const HOUR = 3_600_000;
const DAY = 86_400_000;

/** Sorted amounts with counts, for fast range queries. */
export class ShieldIndex {
  readonly events: ShieldEvent[];
  private readonly amounts: number[];

  constructor(events: ShieldEvent[]) {
    this.events = events;
    this.amounts = events.map((e) => e.amountZat).sort((a, b) => a - b);
  }

  get size() {
    return this.events.length;
  }

  private lowerBound(x: number) {
    let lo = 0;
    let hi = this.amounts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.amounts[mid]! < x) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /** Number of deposits with amount in [lo, hi]. */
  countBetween(lo: number, hi: number) {
    return this.lowerBound(hi + 1) - this.lowerBound(lo);
  }

  /**
   * Crowd for withdrawing `p`: deposits in [p, p + fee band]. None if a usual fee
   * leads to just a few of them, because those stand out.
   */
  anonymitySet(p: number) {
    const standsOut = FEES_TO_TRY.some((fee) => {
      const n = this.countBetween(p + fee, p + fee);
      return n > 0 && n < COMMON_SET_SIZE;
    });
    return standsOut ? 0 : this.countBetween(p, p + FEE_BAND_ZAT);
  }

  /** Distinct deposit amounts in [lo, hi], ascending. */
  distinctAmountsBetween(lo: number, hi: number): number[] {
    const out: number[] = [];
    for (let i = this.lowerBound(lo); i < this.amounts.length && this.amounts[i]! <= hi; i++) {
      if (out[out.length - 1] !== this.amounts[i]) out.push(this.amounts[i]!);
    }
    return out;
  }
}

/** How long matching deposits count as recent, and when they stop telling anything. */
interface Clock {
  recentMs: number;
  endsMs: number;
}
// Measured on 9,883 withdrawals from December 2026, compared with amounts shifted
// a little, where every match is an accident. In a crowd, matches older than a day
// are no more common than accidents; without a usual fee, that takes an hour. For
// rare amounts even old matches are more common.
const RARE_AMOUNT: Clock = { recentMs: RECENT_MS, endsMs: Infinity };
const IN_A_CROWD: Clock = { recentMs: DAY, endsMs: RECENT_MS };
const FIRST_HOUR: Clock = { recentMs: HOUR, endsMs: HOUR };

/** The core rule, in one place. */
export function riskFor(anonymitySet: number, newestAgeMs: number | null, clock: Clock = RARE_AMOUNT): Risk {
  if (anonymitySet === 0 || newestAgeMs === null || newestAgeMs > clock.endsMs) return "low";
  if (anonymitySet >= COMMON_SET_SIZE) return "low";
  const recent = newestAgeMs <= clock.recentMs;
  if (anonymitySet <= 2) return recent ? "high" : "medium";
  return recent ? "medium" : "low";
}

interface Finding {
  risk: Risk;
  /** Matching deposits, newest first. */
  deposits: ShieldEvent[];
  /** The fee that makes them match; null if they are only close. */
  feeZat: number | null;
}

const SEVERITY: Record<Risk, number> = { low: 0, medium: 1, high: 2 };

/**
 * What an observer finds for a withdrawal of `p` at time `at`. The fee isn't known
 * yet, so this is the worst case over the usual ones.
 * `candidates`: deposits in [p, p + fee band], newest first.
 */
function findMatch(candidates: ShieldEvent[], p: number, at: number): Finding {
  const fits = FEES_TO_TRY.map((feeZat): Finding => {
    const deposits = candidates.filter((e) => e.amountZat === p + feeZat);
    const inACrowd = candidates.length - deposits.length >= COMMON_SET_SIZE;
    const clock = feeZat === FIRST_HOUR_FEE_ZAT ? FIRST_HOUR : inACrowd ? IN_A_CROWD : RARE_AMOUNT;
    return { risk: riskFor(deposits.length, deposits.length > 0 ? at - deposits[0]!.time : null, clock), deposits, feeZat };
  }).filter((f) => f.deposits.length > 0);
  // After its hour, that one fee only has a say if nothing else fits.
  const findings = fits.filter((f) => f.feeZat !== FIRST_HOUR_FEE_ZAT || f.risk !== "low");
  // Nothing fits a usual fee, but a rare amount that comes this close is telling for a short time.
  if (findings.length === 0 && candidates.length > 0) {
    const risk = riskFor(candidates.length, at - candidates[0]!.time, FIRST_HOUR);
    if (risk !== "low") return { risk, deposits: candidates, feeZat: null };
  }
  findings.sort((a, b) => SEVERITY[b.risk] - SEVERITY[a.risk] || a.deposits.length - b.deposits.length || b.deposits[0]!.time - a.deposits[0]!.time);
  return findings[0] ?? fits[0] ?? { risk: "low", deposits: [], feeZat: null };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function describeAge(ms: number): string {
  if (ms < 3_600_000) return plural(Math.max(1, Math.round(ms / 60_000)), "minute");
  if (ms < DAY) return plural(Math.round(ms / 3_600_000), "hour");
  return plural(Math.round(ms / DAY), "day");
}

/** Number of significant decimal places in ZEC (0 for whole ZEC, 8 for 1-zat precision). */
export function decimals(zat: number): number {
  let d = 8;
  let z = zat;
  while (d > 0 && z % 10 === 0) {
    z /= 10;
    d--;
  }
  return d;
}

/** Round amounts at or below p, e.g. 4.0, 4.9, 4.95, 4.99 for p = 4.9973. */
function roundCandidates(p: number): number[] {
  const out: number[] = [];
  for (const step of [1_000_000_000, 100_000_000, 50_000_000, 10_000_000, 5_000_000, 1_000_000, 500_000, 100_000]) {
    const top = Math.floor(p / step) * step;
    for (let k = 0; k < 3; k++) out.push(top - k * step);
  }
  return out;
}

/** 5% of the plan, rounded up to two digits so it is easy to remember. */
function leaveZat(p: number): number {
  const least = Math.round(p * LEAVE_SHARE);
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(least)) - 1);
  return Math.ceil(least / unit) * unit;
}

/** Amounts that share the crowd of deposit `x`: the same one, and rounder ones just below it. */
const inCrowdOf = (x: number) => [x, ...[100_000, 50_000, 10_000].map((step) => Math.floor(x / step) * step)];

/**
 * Lower amounts that blend in. Candidates are deposit amounts between half the
 * plan and the plan, rounder amounts just below each of them, and round numbers;
 * never an amount that only a few deposits fit (see anonymitySet). Candidates
 * within one fee band of each other describe the same crowd, so each group
 * contributes one suggestion: the roundest amount that keeps at least 80% of the
 * group's best crowd.
 */
function commonAmounts(index: ShieldIndex, p: number, limit = 3): CommonAmount[] {
  const seen = new Set<number>();
  const all: CommonAmount[] = [];
  const consider = (a: number) => {
    if (a > p * (1 - LEAVE_SHARE) || a < p / 2 || isDust(BigInt(a)) || seen.has(a)) return;
    seen.add(a);
    const n = index.anonymitySet(a);
    if (n >= COMMON_SET_SIZE) all.push({ amountZat: a, anonymitySet: n });
  };
  for (const x of index.distinctAmountsBetween(Math.ceil(p / 2), p + FEE_BAND_ZAT)) {
    inCrowdOf(x).forEach(consider);
  }
  roundCandidates(p).forEach(consider);

  all.sort((a, b) => a.amountZat - b.amountZat);
  const groups: CommonAmount[][] = [];
  for (const c of all) {
    const last = groups[groups.length - 1];
    if (last && c.amountZat - last[last.length - 1]!.amountZat <= FEE_BAND_ZAT) last.push(c);
    else groups.push([c]);
  }
  const picks = groups.map((g) => {
    const best = Math.max(...g.map((c) => c.anonymitySet));
    const good = g.filter((c) => c.anonymitySet >= best * 0.8);
    good.sort((a, b) => decimals(a.amountZat) - decimals(b.amountZat) || b.anonymitySet - a.anonymitySet);
    return { pick: good[0]!, best };
  });
  // Biggest crowds first, then the amount closest to the plan.
  picks.sort((a, b) => b.best - a.best || b.pick.amountZat - a.pick.amountZat);
  return picks.slice(0, limit).map((x) => x.pick);
}

/** Up to three parts, each blending in, covering at least 95% of the plan. */
function splitPlan(index: ShieldIndex, p: number): CommonAmount[] | undefined {
  const pool: CommonAmount[] = [];
  const seen = new Set<number>();
  for (const x of index.distinctAmountsBetween(Math.ceil(p * 0.05), p)) {
    for (const a of inCrowdOf(x)) {
      if (a <= 0 || a > p || isDust(BigInt(a)) || seen.has(a)) continue;
      seen.add(a);
      const n = index.anonymitySet(a);
      if (n >= COMMON_SET_SIZE) pool.push({ amountZat: a, anonymitySet: n });
    }
  }
  if (pool.length === 0) return undefined;
  // Keep the search small and favour well-populated amounts.
  const top = pool.sort((a, b) => b.anonymitySet - a.anonymitySet).slice(0, 150).sort((a, b) => a.amountZat - b.amountZat);
  const target = p * 0.95;
  let best: { parts: CommonAmount[]; total: number } | undefined;
  const consider = (parts: CommonAmount[]) => {
    const total = parts.reduce((s, x) => s + x.amountZat, 0);
    if (total > p || total < target) return;
    if (!best || parts.length < best.parts.length || (parts.length === best.parts.length && total > best.total)) best = { parts, total };
  };
  for (let i = 0; i < top.length; i++) {
    for (let j = i; j < top.length; j++) {
      consider([top[j]!, top[i]!]);
      if (best && best.parts.length === 2) continue;
      for (let k = j; k < top.length; k++) consider([top[k]!, top[j]!, top[i]!]);
    }
  }
  return best?.parts;
}

export function checkWithdrawal(amountZat: bigint, now: number, shields: ShieldEvent[] | ShieldIndex): CheckResult {
  if (isDust(amountZat)) return { kind: "dust", message: DUST_MESSAGE };
  const index = shields instanceof ShieldIndex ? shields : new ShieldIndex(shields);
  if (index.size === 0) {
    return { kind: "no-data", message: "Recent deposit data is not available right now, so this amount cannot be checked." };
  }
  const p = Number(amountZat);

  const candidates = index.events
    .filter((e) => e.amountZat >= p && e.amountZat - p <= FEE_BAND_ZAT && e.time <= now)
    .sort((a, b) => b.time - a.time);
  const { risk, deposits, feeZat } = findMatch(candidates, p, now);
  const matches: Match[] = deposits.slice(0, 10).map((e) => ({
    time: e.time,
    ageMs: now - e.time,
    amountZat: e.amountZat,
    pool: e.pool,
    txidPrefix: e.txidPrefix,
    kind: e.amountZat === p ? "exact" : "near",
    differenceZat: e.amountZat - p,
  }));
  const n = deposits.length;
  const similar = candidates.length - n;
  const newestAge = n > 0 ? now - deposits[0]!.time : null;
  const onlyOlder = risk === "low" && n > 0 && n < COMMON_SET_SIZE && (similar >= COMMON_SET_SIZE || feeZat === FIRST_HOUR_FEE_ZAT);

  const amount = `${formatZec(p)} ZEC`;
  const withFee = feeZat ? ` plus a typical fee (${formatZec(feeZat)} ZEC)` : "";
  const reasons: string[] = [];
  if (n === 0) {
    reasons.push(`No deposit into the shielded pools in the last ${WINDOW_DAYS} days matches ${amount}, or ${amount} plus a typical fee.`);
    if (similar > 0) reasons.push(`${similar} ${similar === 1 ? "is close, but doesn't fit" : "are close, but none fits"}.`);
  } else if (n >= COMMON_SET_SIZE) {
    reasons.push(`${plural(n, "recent deposit")} match ${amount}${withFee}, so a withdrawal of this size blends in with many others.`);
  } else {
    reasons.push(
      feeZat === null
        ? `Only ${plural(n, "deposit")} in the last ${WINDOW_DAYS} days ${n === 1 ? "is" : "are"} close to ${amount}.`
        : `Only ${plural(n, "deposit")} in the last ${WINDOW_DAYS} days ${n === 1 ? "matches" : "match"} ${amount}${withFee || " exactly"}.`,
    );
    reasons.push(`The most recent was ${describeAge(newestAge!)} ago.`);
    if (similar > 0 && !onlyOlder) {
      reasons.push(`${plural(similar, "other deposit")} ${similar === 1 ? "is" : "are"} close to this amount, but the fee is public, so anyone can rule ${similar === 1 ? "it" : "them"} out.`);
    }
    if (risk === "high") reasons.push(`Withdrawing ${amount} soon may be linkable to ${n === 1 ? "that deposit" : "those deposits"} by amount and timing.`);
    else if (risk === "medium") reasons.push(`A withdrawal of ${amount} may be linkable to ${n === 1 ? "it" : "them"}, though ${n > 2 ? "the small crowd" : "the time gap"} weakens the link.`);
    else reasons.push(`${similar >= COMMON_SET_SIZE ? `With ${similar} other deposits this close, older` : "Older"} matches are often a coincidence, so ${n === 1 ? "this one says" : "these say"} little.`);
  }
  // Someone who just made the deposit would be a fresh match, but the list can't know it yet.
  if (risk === "low" && n < COMMON_SET_SIZE) {
    reasons.push("Did you put this money in during the last few minutes? Then it may not be counted yet, and the risk is higher than shown. Check again in a few minutes.");
  }

  const suggestions: Suggestions = {};
  if (risk !== "low" && newestAge !== null) {
    const steps = [1, 3, 7, 14, 30].map((d) => ({ afterDays: d, risk: findMatch(candidates, p, now + d * DAY).risk }));
    const firstBetter = steps.find((s) => s.risk !== risk);
    if (firstBetter) suggestions.wait = steps;
    suggestions.leaveZat = leaveZat(p);
    const common = commonAmounts(index, p);
    if (common.length > 0) suggestions.commonAmounts = common;
    // Splitting only helps if no single common amount gets close to the plan.
    const closeEnough = common.some((c) => c.amountZat >= p * 0.9);
    if (!closeEnough) {
      const split = splitPlan(index, p);
      if (split) suggestions.split = split;
    }
  }

  return { kind: "result", amountZat: p, risk, reasons, anonymitySet: n, similar, onlyOlder, matches, suggestions, caveat: CAVEAT };
}
