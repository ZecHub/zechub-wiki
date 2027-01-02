import { isRecentDeposits, parseDepositPage, withRecent, type RecentDeposits } from "../recent";
import type { ShieldEvent } from "../shields";

const NOW = 1_800_000_000; // unix seconds
const MINUTE = 60;
const id = (c: string) => c.repeat(64);

/** One deposit the way ZecBlock sends it. */
const deposit = (over: Record<string, unknown> = {}) => ({
  txid: id("a"),
  blockHeight: 3_722_000,
  blockTime: NOW - MINUTE,
  flowType: "shield",
  amountZec: 1.25,
  pool: "ironwood",
  addresses: ["t1example"],
  ...over,
});
const page = (data: unknown, nextCursor: unknown = null) => ({ data, meta: { page: { nextCursor } } });

/** One deposit from the 30-day list. */
const listed = (minutesAgo: number, txidPrefix: string, amountZat = 500_000_000): ShieldEvent => ({
  time: (NOW - minutesAgo * MINUTE) * 1000,
  amountZat,
  pool: "ironwood",
  txidPrefix,
});

describe("parseDepositPage", () => {
  it("keeps time, amount, pool and the start of the transaction id, and nothing else", () => {
    expect(parseDepositPage(page([deposit()], "next"))).toEqual({
      rows: [[NOW - MINUTE, 125_000_000, "ironwood", "aaaaaaaaaaaa"]],
      oldest: NOW - MINUTE,
      next: "next",
    });
  });

  it("turns ZEC into whole zatoshis without rounding errors", () => {
    const zec = [0.29, 1.1, 18.46804813, 4567.00000001, 123456.78901234];
    const rows = parseDepositPage(page(zec.map((amountZec) => deposit({ amountZec }))))!.rows;
    expect(rows.map((r) => r[1])).toEqual([29_000_000, 110_000_000, 1_846_804_813, 456_700_000_001, 12_345_678_901_234]);
  });

  it("leaves out dust and deposits into two pools at once, but still counts how far back the page goes", () => {
    const body = page([deposit(), deposit({ amountZec: 0.001 }), deposit({ pool: "mixed", blockTime: NOW - 90 * MINUTE })]);
    expect(parseDepositPage(body)).toMatchObject({ rows: [[NOW - MINUTE, 125_000_000, "ironwood", "aaaaaaaaaaaa"]], oldest: NOW - 90 * MINUTE });
  });

  it.each([
    ["no list", {}],
    ["an empty list", page([])],
    ["a withdrawal", page([deposit({ flowType: "deshield" })])],
    ["a missing time", page([deposit({ blockTime: null })])],
    ["a missing amount", page([deposit({ amountZec: undefined })])],
    ["a negative amount", page([deposit({ amountZec: -1 })])],
    ["a broken transaction id", page([deposit({ txid: "abc" })])],
  ])("refuses a page with %s", (_name, body) => {
    expect(parseDepositPage(body)).toBeNull();
  });
});

describe("withRecent", () => {
  const list = [listed(300, "111111111111"), listed(40, "222222222222")];
  const recent = (rows: RecentDeposits["rows"], sinceMinutesAgo = 180): RecentDeposits => ({ v: 1, since: NOW - sinceMinutesAgo * MINUTE, rows });

  it("adds the deposits the list does not have yet", () => {
    const { events, countedTo, upToDate } = withRecent(list, recent([[NOW - 2 * MINUTE, 700_000_000, "sapling", "333333333333"]]), NOW * 1000);
    expect(events).toHaveLength(3);
    expect(events[2]).toEqual({ time: (NOW - 2 * MINUTE) * 1000, amountZat: 700_000_000, pool: "sapling", txidPrefix: "333333333333" });
    expect(countedTo).toBe((NOW - 2 * MINUTE) * 1000);
    expect(upToDate).toBe(true);
  });

  it("counts a deposit that is in both only once", () => {
    const { events } = withRecent(list, recent([[NOW - 40 * MINUTE, 500_000_000, "ironwood", "222222222222"]]), NOW * 1000);
    expect(events).toHaveLength(2);
  });

  it("says so when the newest deposits are missing", () => {
    expect(withRecent(list, null, NOW * 1000)).toEqual({ events: list, countedTo: (NOW - 40 * MINUTE) * 1000, upToDate: false });
  });

  it("says so when there is a hole between the list and the newest deposits", () => {
    const result = withRecent(list, recent([[NOW - 2 * MINUTE, 700_000_000, "ironwood", "333333333333"]], 30), NOW * 1000);
    expect(result.events).toHaveLength(3);
    expect(result).toMatchObject({ countedTo: (NOW - 40 * MINUTE) * 1000, upToDate: false });
  });

  it("says so when both sources stopped", () => {
    expect(withRecent(list, recent([[NOW - 50 * MINUTE, 700_000_000, "ironwood", "333333333333"]]), (NOW + 10 * MINUTE) * 1000).upToDate).toBe(false);
  });
});

describe("isRecentDeposits", () => {
  it("knows its own format and nothing else", () => {
    expect(isRecentDeposits({ v: 1, since: NOW, rows: [] })).toBe(true);
    expect(isRecentDeposits({ v: 1, since: NOW, rows: [[NOW, 1, "ironwood", "aaaaaaaaaaaa"]] })).toBe(true);
    // The 30-day list: same version number, other rows.
    expect(isRecentDeposits({ v: 1, baseTime: NOW, pools: ["ironwood"], rows: [[0, 1, 0, "aaaaaaaaaaaa"]] })).toBe(false);
    expect(isRecentDeposits({ v: 1, since: NOW, rows: [null] })).toBe(false);
    expect(isRecentDeposits({ v: 1, since: NOW, rows: [{ time: NOW }] })).toBe(false);
    expect(isRecentDeposits({ error: "ZecBlock did not respond." })).toBe(false);
    expect(isRecentDeposits(null)).toBe(false);
  });
});
