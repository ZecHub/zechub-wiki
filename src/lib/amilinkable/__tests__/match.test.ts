// Am I Linkable's own matching tests (packages/core/src/match.test.ts), adapted
// where this copy looks for exact fits, plus tests for that rule.
import { decodeShields, type Pool, type ShieldEvent } from "../shields";
import { checkWithdrawal, COMMON_SET_SIZE, decimals, FEE_BAND_ZAT, FIRST_HOUR_FEE_ZAT, riskFor, ShieldIndex, USUAL_FEES_ZAT } from "../match";
import { DUST_MESSAGE } from "../dust";
import { formatZec, parseZecToZat } from "../zat";

const NOW = Date.parse("2026-10-14T12:00:00Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZEC = 100_000_000;

let seq = 0;
function shield(amountZat: number, ageMs: number, pool: ShieldEvent["pool"] = "ironwood"): ShieldEvent {
  seq++;
  return { time: NOW - ageMs, amountZat, pool, txidPrefix: seq.toString(16).padStart(12, "0") };
}

/** Background noise: deposits far from the amounts under test. */
const noise = Array.from({ length: 50 }, (_, i) => shield(7 * ZEC + i * 3_333_337, (i + 1) * DAY / 3));

const result = (zat: bigint | number, events: ShieldEvent[]) => {
  const r = checkWithdrawal(BigInt(zat), NOW, events);
  if (r.kind !== "result") throw new Error(`expected a result, got ${r.kind}`);
  return r;
};

describe("parseZecToZat", () => {
  it("converts exactly, without floating point", () => {
    expect(parseZecToZat("1")).toEqual({ ok: true, zat: BigInt(100_000_000) });
    expect(parseZecToZat("0.1")).toEqual({ ok: true, zat: BigInt(10_000_000) });
    expect(parseZecToZat("0.3")).toEqual({ ok: true, zat: BigInt(30_000_000) }); // 0.1 + 0.2 trap
    expect(parseZecToZat("0.00000001")).toEqual({ ok: true, zat: BigInt(1) });
    expect(parseZecToZat("1.23456789")).toEqual({ ok: true, zat: BigInt(123_456_789) });
    expect(parseZecToZat(".5")).toEqual({ ok: true, zat: BigInt(50_000_000) });
    expect(parseZecToZat("2.")).toEqual({ ok: true, zat: BigInt(200_000_000) });
    expect(parseZecToZat(" 1,000.5 ")).toEqual({ ok: true, zat: BigInt(100_050_000_000) });
    expect(parseZecToZat("21000000")).toEqual({ ok: true, zat: BigInt(2_100_000_000_000_000) });
  });

  it("rejects bad input with a readable error", () => {
    for (const bad of ["", " ", ".", "abc", "1.2.3", "-1", "1e5", "1,00", "0x10", "1.123456789", "0", "0.00000000", "21000000.00000001"]) {
      const r = parseZecToZat(bad);
      expect({ input: bad, ok: r.ok }).toEqual({ input: bad, ok: false });
    }
    expect(parseZecToZat("1.123456789")).toMatchObject({ error: expect.stringMatching(/8 decimal places/) });
  });

  it("round-trips through formatZec", () => {
    expect(formatZec(BigInt(123_456_789))).toBe("1.23456789");
    expect(formatZec(100_000_000)).toBe("1.0");
    expect(formatZec(985_000)).toBe("0.00985");
    expect(formatZec(BigInt(100_050_000_000))).toBe("1,000.5");
  });
});

describe("riskFor", () => {
  it("follows the documented table", () => {
    expect(riskFor(0, null)).toBe("low");
    expect(riskFor(1, HOUR)).toBe("high");
    expect(riskFor(2, 6 * DAY)).toBe("high");
    expect(riskFor(1, 8 * DAY)).toBe("medium");
    expect(riskFor(5, DAY)).toBe("medium");
    expect(riskFor(5, 8 * DAY)).toBe("low");
    expect(riskFor(COMMON_SET_SIZE, HOUR)).toBe("low");
  });
});

describe("checkWithdrawal", () => {
  it("unique exact match from a few hours ago is high", () => {
    const target = 2 * ZEC + 34_567_891;
    const r = result(target, [...noise, shield(target, 3 * HOUR, "sapling")]);
    expect(r.risk).toBe("high");
    expect(r.anonymitySet).toBe(1);
    expect(r.similar).toBe(0);
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]).toMatchObject({ kind: "exact", pool: "sapling", differenceZat: 0 });
    expect(r.reasons.join(" ")).toMatch(/may be linkable/);
    expect(r.reasons.join(" ")).not.toMatch(/is linked/);
    expect(r.reasons.join(" ")).toMatch(/3 hours ago/);
  });

  it("a common amount is low", () => {
    const common = 99_985_000;
    const crowd = Array.from({ length: 40 }, (_, i) => shield(common, (i + 1) * HOUR));
    const r = result(common, [...noise, ...crowd]);
    expect(r.risk).toBe("low");
    expect(r.anonymitySet).toBe(40);
    expect(r.suggestions).toEqual({});
  });

  it("an old unique match is lower than a fresh one", () => {
    const target = 3 * ZEC + 1_234_567;
    const fresh = result(target, [...noise, shield(target, 2 * HOUR)]);
    const old = result(target, [...noise, shield(target, 20 * DAY)]);
    expect(fresh.risk).toBe("high");
    expect(old.risk).toBe("medium");
    expect(old.reasons.join(" ")).toMatch(/20 days ago/);
  });

  it("flags a near match inside the fee band, but not one outside it", () => {
    const deposit = 5 * ZEC + 777_777;
    const inBand = result(deposit - 15_000, [...noise, shield(deposit, 5 * HOUR)]);
    expect(inBand.risk).toBe("high");
    expect(inBand.matches[0]).toMatchObject({ kind: "near", differenceZat: 15_000 });
    expect(inBand.reasons.join(" ")).toMatch(/plus a typical fee \(0\.00015 ZEC\)/);

    const outside = result(deposit - FEE_BAND_ZAT - 1, [...noise, shield(deposit, 5 * HOUR)]);
    expect(outside.anonymitySet).toBe(0);
    expect(outside.risk).toBe("low");

    // A deposit smaller than the withdrawal cannot have funded it.
    const smaller = result(deposit + 1, [...noise, shield(deposit, 5 * HOUR)]);
    expect(smaller.anonymitySet).toBe(0);
  });

  it("returns the dust message at or below 0.001 ZEC", () => {
    expect(checkWithdrawal(BigInt(100_000), NOW, noise)).toEqual({ kind: "dust", message: DUST_MESSAGE });
    expect(checkWithdrawal(BigInt(1), NOW, noise)).toEqual({ kind: "dust", message: DUST_MESSAGE });
    expect(checkWithdrawal(BigInt(100_001), NOW, noise).kind).toBe("result");
  });

  it("handles empty data honestly", () => {
    expect(checkWithdrawal(BigInt(5) * BigInt(ZEC), NOW, [])).toMatchObject({ kind: "no-data" });
  });

  it("no match at all is low", () => {
    const r = result(123_456_789_012, noise);
    expect(r).toMatchObject({ risk: "low", anonymitySet: 0, matches: [] });
  });

  it("suggests waiting only when it lowers the risk, and shows the projection", () => {
    const target = 4 * ZEC + 4_444_444;
    const r = result(target, [...noise, shield(target, DAY)]);
    expect(r.suggestions.wait?.find((s) => s.afterDays === 7)?.risk).toBe("medium");
    expect(r.suggestions.wait?.[0]).toEqual({ afterDays: 1, risk: "high" });
  });

  it("suggests nearby common amounts below the plan", () => {
    const common = 2 * ZEC - 15_000; // 1.99985
    const crowd = Array.from({ length: 25 }, (_, i) => shield(common, (i + 2) * HOUR));
    const target = 2 * ZEC + 12_345_678; // unique, recent
    const r = result(target, [...noise, ...crowd, shield(target, HOUR)]);
    expect(r.risk).toBe("high");
    const amounts = r.suggestions.commonAmounts?.map((c) => c.amountZat) ?? [];
    // One suggestion covers the crowd: an amount at most one fee band below it (a rounder one is preferred).
    expect(amounts.some((a) => a <= common && common - a <= FEE_BAND_ZAT)).toBe(true);
    for (const c of r.suggestions.commonAmounts ?? []) {
      expect(c.amountZat).toBeLessThanOrEqual(target);
      expect(c.anonymitySet).toBeGreaterThanOrEqual(COMMON_SET_SIZE);
    }
  });

  it("offers distinct, round suggestions rather than near-duplicates", () => {
    // A crowd of slightly different deposits around 0.9996 ZEC.
    const crowd = Array.from({ length: 60 }, (_, i) => shield(99_960_000 + (i % 7) * 1_111, (i + 2) * HOUR));
    const target = 1 * ZEC + 53_804_745; // 1.53804745, unique and recent
    const r = result(target, [...noise, ...crowd, shield(target, HOUR)]);
    const picks = r.suggestions.commonAmounts ?? [];
    expect(picks.length).toBeGreaterThan(0);
    for (let i = 0; i < picks.length; i++)
      for (let j = i + 1; j < picks.length; j++) expect(Math.abs(picks[i]!.amountZat - picks[j]!.amountZat)).toBeGreaterThan(FEE_BAND_ZAT);
    // The roundest amount in the crowd's range is preferred over 0.99961111-style values.
    expect(decimals(picks[0]!.amountZat)).toBeLessThanOrEqual(4);
  });

  it("offers a split only when no single common amount is close", () => {
    const a = 3 * ZEC; // crowd of 30
    const b = 2 * ZEC; // crowd of 30
    const crowds = [...Array.from({ length: 30 }, (_, i) => shield(a, (i + 2) * HOUR)), ...Array.from({ length: 30 }, (_, i) => shield(b, (i + 3) * HOUR))];
    const target = 5 * ZEC; // unique deposit of exactly 5 ZEC an hour ago
    const r = result(target, [...noise, ...crowds, shield(target, HOUR)]);
    expect(r.risk).toBe("high");
    expect(r.suggestions.split?.map((s) => s.amountZat).sort()).toEqual([b, a].sort());

    // If a common amount within 10% exists, no split is offered.
    const near = Array.from({ length: 20 }, (_, i) => shield(target - 30 * 1_000_000, (i + 2) * HOUR)); // 4.7 ZEC
    const r2 = result(target, [...noise, ...crowds, ...near, shield(target, HOUR)]);
    expect(r2.suggestions.split).toBeUndefined();
  });

  it("ignores deposits in the future relative to now", () => {
    const target = 6 * ZEC + 1;
    const r = result(target, [...noise, { ...shield(target, 0), time: NOW + HOUR }]);
    expect(r.anonymitySet).toBe(0);
  });
});

const NOT_COUNTED_YET =
  "Did you put this money in during the last few minutes? Then it may not be counted yet, and the risk is higher than shown. Check again in a few minutes.";

describe("an exact fit in a crowd of similar amounts", () => {
  const MINUTE = 60_000;
  const deposit = 5 * ZEC;
  /** Deposits close to 5 ZEC; none equals a withdrawal under test plus a usual fee. */
  const similar = Array.from({ length: 39 }, (_, i) => shield(deposit + 20_011 + i * 1_013, (i + 1) * 5 * HOUR));
  const fits = (count: number, ageMs: number) => Array.from({ length: count }, (_, i) => shield(deposit, ageMs + i * MINUTE));

  it.each([0, 3_000, 4_000, 5_000, 6_000, 15_000])("is high risk half an hour after the deposit, with a fee of %i zatoshis", (fee) => {
    const r = result(deposit - fee, [...noise, ...similar, ...fits(1, 30 * MINUTE)]);
    expect(r.risk).toBe("high");
    expect(r.anonymitySet).toBe(1);
    expect(r.similar).toBe(39);
    expect(r.matches.map((m) => m.amountZat)).toEqual([deposit]);
    expect(r.reasons.join(" ")).toMatch(/39 other deposits are close to this amount.*the fee is public/);
  });

  it.each([
    [1, 23 * HOUR, "high"],
    [2, 23 * HOUR, "high"],
    [1, 2 * DAY, "medium"],
    [1, 8 * DAY, "low"],
    [3, 5 * HOUR, "medium"],
    [3, 2 * DAY, "low"],
    [COMMON_SET_SIZE, HOUR, "low"],
  ])("%i fitting deposits, the newest %i ms old: %s", (count, age, risk) => {
    expect(result(deposit - 15_000, [...noise, ...similar, ...fits(count, age)]).risk).toBe(risk);
  });

  it("needs ten other close deposits for a crowd; the fitting one doesn't count", () => {
    const at = (others: number) => result(deposit - 15_000, [...noise, ...similar.slice(0, others), ...fits(1, 2 * DAY)]);
    expect(at(COMMON_SET_SIZE - 1)).toMatchObject({ risk: "high", similar: 9 });
    expect(at(COMMON_SET_SIZE)).toMatchObject({ risk: "medium", similar: 10 });
  });

  it("names what weakens a medium result", () => {
    const why = (count: number, age: number) => result(deposit - 15_000, [...noise, ...similar, ...fits(count, age)]).reasons.at(-1);
    expect(why(2, 2 * DAY)).toBe("A withdrawal of 4.99985 ZEC may be linkable to them, though the time gap weakens the link.");
    expect(why(3, 5 * HOUR)).toBe("A withdrawal of 4.99985 ZEC may be linkable to them, though the small crowd weakens the link.");
  });

  it("marks a low result that rests on age, not on a crowd that fits", () => {
    const at = (count: number, age: number) => result(deposit - 15_000, [...noise, ...similar, ...fits(count, age)]).onlyOlder;
    expect(at(1, 8 * DAY)).toBe(true);
    expect(at(3, 2 * DAY)).toBe(true);
    expect(at(1, 2 * DAY)).toBe(false);
    expect(at(COMMON_SET_SIZE, HOUR)).toBe(false);
    // A rare amount: low because all three are more than a week old, not because of a crowd.
    expect(result(deposit - 15_000, [...noise, ...similar.slice(0, 5), ...fits(3, 8 * DAY)])).toMatchObject({ risk: "low", onlyOlder: false });
  });

  it("explains the match first, then why the close deposits don't help", () => {
    expect(result(deposit - 15_000, [...noise, ...similar, ...fits(1, 30 * MINUTE)]).reasons).toEqual([
      "Only 1 deposit in the last 30 days matches 4.99985 ZEC plus a typical fee (0.00015 ZEC).",
      "The most recent was 30 minutes ago.",
      "39 other deposits are close to this amount, but the fee is public, so anyone can rule them out.",
      "Withdrawing 4.99985 ZEC soon may be linkable to that deposit by amount and timing.",
    ]);
  });

  it("says why an old match in a crowd is low", () => {
    expect(result(deposit - 15_000, [...noise, ...similar, ...fits(1, 8 * DAY)]).reasons.slice(1)).toEqual([
      "The most recent was 8 days ago.",
      "With 39 other deposits this close, older matches are often a coincidence, so this one says little.",
      NOT_COUNTED_YET,
    ]);
  });

  it("says why three old matches of a rare amount are low, without a crowd that isn't there", () => {
    expect(result(deposit - 15_000, [...noise, ...fits(3, 8 * DAY)]).reasons).toEqual([
      "Only 3 deposits in the last 30 days match 4.99985 ZEC plus a typical fee (0.00015 ZEC).",
      "The most recent was 8 days ago.",
      "Older matches are often a coincidence, so these say little.",
      NOT_COUNTED_YET,
    ]);
  });

  it("warns that a deposit from the last minutes may be missing, unless many deposits match anyway", () => {
    const last = (events: ShieldEvent[]) => result(deposit - 15_000, [...noise, ...events]).reasons.at(-1);
    expect(last([])).toBe(NOT_COUNTED_YET);
    expect(last(similar)).toBe(NOT_COUNTED_YET);
    expect(last(fits(1, HOUR))).not.toBe(NOT_COUNTED_YET);
    expect(last(fits(COMMON_SET_SIZE, HOUR))).not.toBe(NOT_COUNTED_YET);
  });

  it("is low when many deposits are close but none fits", () => {
    const r = result(deposit - 15_000, [...noise, ...similar]);
    expect(r).toMatchObject({ risk: "low", anonymitySet: 0, similar: 39, matches: [] });
    expect(r.reasons.join(" ")).toMatch(/No deposit/);
    expect(r.reasons.join(" ")).toMatch(/39 are close, but none fits/);
  });

  it("reports the fee with the worst result", () => {
    const crowdAtLowFee = Array.from({ length: 12 }, (_, i) => shield(deposit + 3_000, (i + 1) * HOUR));
    const r = result(deposit, [...noise, ...crowdAtLowFee, shield(deposit + 15_000, 2 * HOUR)]);
    expect(r).toMatchObject({ risk: "high", anonymitySet: 1, similar: 12 });
    expect(r.matches[0]).toMatchObject({ differenceZat: 15_000 });
  });

  it("does not count similar deposits from the future", () => {
    const later = Array.from({ length: 20 }, () => ({ ...shield(deposit + 40_000, 0), time: NOW + HOUR }));
    expect(result(deposit - 15_000, [...noise, ...later, ...fits(1, 2 * DAY)])).toMatchObject({ risk: "high", similar: 0 });
  });
});

describe("a fee that only counts in the first hour", () => {
  const MINUTE = 60_000;
  const amount = 3 * ZEC;
  const fits = (count: number, ageMs: number) => Array.from({ length: count }, (_, i) => shield(amount + FIRST_HOUR_FEE_ZAT, ageMs + i * MINUTE));
  const similar = Array.from({ length: 39 }, (_, i) => shield(amount + 20_011 + i * 1_013, (i + 2) * 5 * HOUR));

  it.each([
    [1, 59 * MINUTE, "high"],
    [3, 50 * MINUTE, "medium"],
    [1, 61 * MINUTE, "low"],
    [3, 61 * MINUTE, "low"],
    [COMMON_SET_SIZE, 20 * MINUTE, "low"],
  ])("%i fitting deposits, the newest %i ms old: %s", (count, age, risk) => {
    for (const others of [[], similar]) expect(result(amount, [...noise, ...others, ...fits(count, age)]).risk).toBe(risk);
  });

  it("doesn't warn everyone who takes out 3 ZEC because of one deposit of 3.00004 ZEC, but shows it", () => {
    const r = result(amount, [...noise, ...similar, ...fits(1, 2 * HOUR)]);
    expect(r).toMatchObject({ risk: "low", anonymitySet: 1, similar: 39, onlyOlder: true, matches: [{ differenceZat: FIRST_HOUR_FEE_ZAT }] });
    expect(r.reasons).toEqual([
      "Only 1 deposit in the last 30 days matches 3.0 ZEC plus a typical fee (0.00004 ZEC).",
      "The most recent was 2 hours ago.",
      "With 39 other deposits this close, older matches are often a coincidence, so this one says little.",
      NOT_COUNTED_YET,
    ]);
  });

  it("shows a crowd that fits another fee instead of its own old match", () => {
    const crowd = Array.from({ length: 12 }, (_, i) => shield(amount, (i + 1) * 7 * HOUR));
    expect(result(amount, [...noise, ...crowd, ...fits(1, 2 * HOUR)])).toMatchObject({ risk: "low", anonymitySet: 12, similar: 1, onlyOlder: false });
  });

  it("leaves the result to another fee, or to a fresh close deposit, when its own match is too old", () => {
    const old = fits(1, 2 * HOUR);
    expect(result(amount, [...noise, ...similar, ...old, shield(amount + 15_000, 3 * HOUR)])).toMatchObject({ risk: "high", matches: [{ differenceZat: 15_000 }] });
    expect(result(amount, [...noise, ...old, shield(amount + 20_000, 20 * MINUTE)]).risk).toBe("high");
  });

  it("says that waiting a day is enough", () => {
    expect(result(amount, [...noise, ...similar, ...fits(1, 30 * MINUTE)]).suggestions.wait?.[0]).toEqual({ afterDays: 1, risk: "low" });
  });
});

describe("a close deposit that fits no usual fee", () => {
  const MINUTE = 60_000;
  const amount = 6 * ZEC + 13_579_113;
  const close = (count: number, ageMs: number) => Array.from({ length: count }, (_, i) => shield(amount + 20_000 + i * 7_001, ageMs + i * MINUTE));

  it.each([
    [1, 20 * MINUTE, "high"],
    [2, 20 * MINUTE, "high"],
    [3, 20 * MINUTE, "medium"],
    [1, 5 * HOUR, "low"],
    [3, 5 * HOUR, "low"],
  ])("%i close deposits, the newest %i ms old: %s", (count, age, risk) => {
    const r = result(amount, [...noise, ...close(count, age)]);
    expect(r.risk).toBe(risk);
    expect(r.anonymitySet).toBe(risk === "low" ? 0 : count);
  });
});

describe("advice", () => {
  const MINUTE = 60_000;

  it("does not only say wait for a rare amount two days after the deposit", () => {
    const deposit = 7 * ZEC + 41_820_000;
    const r = result(deposit - 15_000, [shield(deposit, 2 * DAY)]);
    expect(r.risk).toBe("high");
    expect(r.suggestions.leaveZat).toBe(38_000_000); // 5% of 7.41805 ZEC, rounded up to two digits
    expect(r.suggestions.wait?.[0]).toEqual({ afterDays: 1, risk: "high" });
  });

  it("says what waiting does in a crowd: medium after a day, low after a week", () => {
    const deposit = 5 * ZEC;
    const similar = Array.from({ length: 39 }, (_, i) => shield(deposit + 20_011 + i * 1_013, (i + 1) * 5 * HOUR));
    const r = result(deposit - 15_000, [...similar, shield(deposit, 30 * MINUTE)]);
    expect(r.suggestions.wait?.map((s) => s.risk)).toEqual(["medium", "medium", "low", "low", "low"]);
    expect(r.suggestions.leaveZat).toBe(25_000_000);
  });

  it.each([FIRST_HOUR_FEE_ZAT, 15_000])("never suggests an amount that one deposit fits (fee %i), or one within 5%% of the plan", (oneFee) => {
    const deposit = 5 * ZEC + 1_234_567;
    // Two crowds: one around 4.5 ZEC with a single deposit fitting the round amount, one just under the plan.
    const around = Array.from({ length: 30 }, (_, i) => shield(450_010_011 + i * 1_013, (i + 1) * HOUR));
    const justUnder = Array.from({ length: 30 }, (_, i) => shield(495_010_011 + i * 1_013, (i + 1) * HOUR));
    const events = [...noise, ...around, ...justUnder, shield(450_000_000 + oneFee, HOUR), shield(deposit, HOUR)];
    const index = new ShieldIndex(events);
    const picks = result(deposit, events).suggestions.commonAmounts ?? [];
    expect(picks.length).toBeGreaterThan(0);
    for (const { amountZat } of picks) {
      expect(amountZat).toBeLessThanOrEqual(deposit * 0.95);
      expect(result(amountZat, events).risk).toBe("low");
      for (const fee of [...USUAL_FEES_ZAT, FIRST_HOUR_FEE_ZAT]) {
        const n = index.countBetween(amountZat + fee, amountZat + fee);
        expect(n === 0 || n >= COMMON_SET_SIZE).toBe(true);
      }
    }
  });
});

describe("ShieldIndex and the wire format", () => {
  it("counts amounts in a range", () => {
    const idx = new ShieldIndex([shield(10, 1), shield(10, 2), shield(20, 3), shield(30, 4)]);
    expect(idx.countBetween(10, 20)).toBe(3);
    expect(idx.countBetween(11, 29)).toBe(1);
    expect(idx.distinctAmountsBetween(0, 100)).toEqual([10, 20, 30]);
  });

  it("decodes the compact wire format", () => {
    const payload = {
      v: 1 as const,
      generatedAt: "2026-10-14T12:00:00.000Z",
      tipHeight: 3_517_499,
      windowDays: 30,
      baseTime: 1_792_000_000,
      pools: ["sprout", "sapling", "orchard", "ironwood"] as Pool[],
      rows: [[0, 985_000, 1, "abababababab"], [3600, 99_975_000, 3, "cdcdcdcdcdcd"]] as [number, number, number, string][],
    };
    expect(decodeShields(payload)).toEqual([
      { time: 1_792_000_000_000, amountZat: 985_000, pool: "sapling", txidPrefix: "abababababab" },
      { time: 1_792_003_600_000, amountZat: 99_975_000, pool: "ironwood", txidPrefix: "cdcdcdcdcdcd" },
    ]);
    expect(() => decodeShields({ ...payload, rows: [[0, 1, 9, "abababababab"]] })).toThrow("unknown pool index");
  });
});
