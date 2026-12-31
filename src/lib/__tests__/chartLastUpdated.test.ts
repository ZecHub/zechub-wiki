import { DATE_URL } from "@/lib/chart/data-url";
import { getCommitUrlForTab, getLatestDataDateForTab } from "@/lib/chart/helpers";

const DAY = 24 * 60 * 60 * 1000;
const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

// issuance.json writes "2031-07-02 00:00:00"; difficulty.json writes "11/14/2026".
const issuanceDate = (t: number) => `${isoDay(t)} 00:00:00`;
const mdy = (t: number) => {
  const [y, m, d] = isoDay(t).split("-");
  return `${m}/${d}/${y}`;
};

const serve = (rows: unknown[]) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => rows,
  }) as unknown as typeof fetch;
};

describe("getLatestDataDateForTab", () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
  });

  it("does not report the projected schedule in issuance.json as its last update", async () => {
    // Daily rows from a month ago to five years ahead, like the real file.
    const start = Date.now() - 30 * DAY;
    serve(
      Array.from({ length: 5 * 365 }, (_, i) => ({
        Date: issuanceDate(start + i * DAY),
        "ZEC Issuance": "1800",
      })),
    );

    // null makes the footer fall back to the file's commit date.
    await expect(getLatestDataDateForTab("issuance")).resolves.toBeNull();
    expect(global.fetch).toHaveBeenCalledWith("/data/zcash/issuance.json", expect.anything());
  });

  it("ignores a row dated in the future and keeps the latest past one", async () => {
    const last = Date.now() - 2 * DAY;
    serve([
      { Date: mdy(last - DAY), Difficulty: "1" },
      { Date: mdy(last), Difficulty: "2" },
      { Date: mdy(Date.now() + 400 * DAY), Difficulty: "3" },
    ]);

    await expect(getLatestDataDateForTab("difficulty")).resolves.toBe(
      `${isoDay(last)}T00:00:00.000Z`,
    );
  });

  it("returns the newest date of a file that ends in the past", async () => {
    const last = Date.now() - 3 * DAY;
    serve([
      { Date: mdy(last - 7 * DAY), Difficulty: "1" },
      { Date: mdy(last), Difficulty: "2" },
    ]);

    await expect(getLatestDataDateForTab("difficulty")).resolves.toBe(
      `${isoDay(last)}T00:00:00.000Z`,
    );
  });

  it("dates the NSM tab from its own file", async () => {
    const last = Date.now() - 12 * DAY;
    serve([
      { Date: mdy(last - DAY), nsm: 415.84761494 },
      { Date: mdy(last), nsm: 416.66032452 },
    ]);

    // null would make the footer show when shielded_supply.json was committed.
    await expect(getLatestDataDateForTab("nsm")).resolves.toBe(
      `${isoDay(last)}T00:00:00.000Z`,
    );
    expect(global.fetch).toHaveBeenCalledWith("/data/zcash/nsm.json", expect.anything());
  });

  // Each list is what the tab's chart loads after switching to testnet.
  it.each([
    [
      "supply",
      ["sprout_supply", "sapling_supply", "orchard_supply", "ironwood_supply"],
    ],
    ["total supply", ["total_supply"]],
    ["transparent", ["transparent_supply"]],
    ["transparent split", ["transparent_split_series"]],
  ])("dates the %s tab from its testnet files on testnet", async (tab, files) => {
    const last = Date.now() - 12 * DAY;
    serve([{ supply: 1, close: mdy(last) }]);

    await expect(getLatestDataDateForTab(tab, undefined, "testnet")).resolves.toBe(
      `${isoDay(last)}T00:00:00.000Z`,
    );
    expect((global.fetch as jest.Mock).mock.calls.map(([url]) => url)).toEqual(
      files.map((file) => `/data/zcash/testnet/${file}.json`),
    );
  });

  it("keeps the mainnet file for a tab that has no testnet data", async () => {
    serve([{ Date: mdy(Date.now() - DAY), Difficulty: "1" }]);

    await getLatestDataDateForTab("difficulty", undefined, "testnet");
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith("/data/zcash/difficulty.json", expect.anything());
  });
});

it("falls back to the commit date of the PQ / TU file for the PQ / TU view", () => {
  expect(getCommitUrlForTab("transparent split")).toBe(DATE_URL.transparentSplitUrl);
});
