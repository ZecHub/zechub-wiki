/**
 * Tests for ZCG Sheets Server Action caching and rate-limit guard.
 *
 * Verifies that getZCGrantsData is wrapped in unstable_cache with a 3600s TTL:
 * - Once a result is saved, later calls (including 50 at once) reuse it.
 * - Upstream failures are not saved, so the next call retries.
 *
 * Like the real unstable_cache, the mock saves a result only once it resolves.
 * It does not merge simultaneous calls made before anything is saved: each of
 * those reads upstream. It does not model expiry or background refreshes.
 */

// Makes this file a module, so its names don't clash with authAndFetch.test.ts.
export {};

type CacheRec = {
  keyParts: string[];
  calls: unknown[][];
  options?: { revalidate?: number | false; tags?: string[] };
};

const cacheRecs: CacheRec[] = [];
const cacheStore = new Map<string, unknown>();

jest.mock("next/cache", () => ({
  unstable_cache: (
    fn: (...a: unknown[]) => unknown,
    keyParts: string[],
    options: CacheRec["options"],
  ) => {
    const rec: CacheRec = {
      keyParts: keyParts ?? [],
      calls: [],
      options,
    };
    cacheRecs.push(rec);

    return async (...args: unknown[]) => {
      rec.calls.push(args);
      const k = JSON.stringify([keyParts, args]);
      if (cacheStore.has(k)) {
        return cacheStore.get(k);
      }

      const result = await fn(...args);
      cacheStore.set(k, result);
      return result;
    };
  },
}));

const mockSpreadsheetsGet = jest.fn();

jest.mock("googleapis", () => ({
  google: {
    sheets: jest.fn(() => ({
      spreadsheets: {
        get: mockSpreadsheetsGet,
      },
    })),
  },
}));

// Loaded in beforeAll, not with a top-level import: imports are hoisted above
// `const cacheRecs`, and the action calls unstable_cache at module load, so a
// static import reaches the mock while cacheRecs is still uninitialized.
let getZCGrantsData: typeof import("@/app/[locale]/actions/google-sheets.action").getZCGrantsData;

beforeAll(async () => {
  ({ getZCGrantsData } = await import("@/app/[locale]/actions/google-sheets.action"));
});

describe("getZCGrantsData caching and quota protection", () => {
  const sampleSheetResponse = {
    data: {
      sheets: [
        {
          data: [
            {
              rowData: [
                {
                  values: [
                    { formattedValue: "Project" },
                    { formattedValue: "Grantee" },
                    { formattedValue: "Amount (USD)" },
                    { formattedValue: "Paid Out" },
                    { formattedValue: "Grant Status" },
                  ],
                },
                {
                  values: [
                    { formattedValue: "ZecHub Wiki Project" },
                    { formattedValue: "ZecHub Team" },
                    { formattedValue: "$10,000.00" },
                    { formattedValue: "Jan 1, 2024" },
                    { formattedValue: "Completed" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  };

  beforeEach(() => {
    cacheStore.clear();
    mockSpreadsheetsGet.mockReset();
    mockSpreadsheetsGet.mockResolvedValue(sampleSheetResponse);
  });

  it("registers unstable_cache with a 1-hour revalidation TTL and zcg-grants tag", () => {
    const zcgCache = cacheRecs.find((c) =>
      c.keyParts.includes("zcg-grants-sheets-data"),
    );
    expect(zcgCache).toBeDefined();
    expect(zcgCache?.options?.revalidate).toBe(3600);
    expect(zcgCache?.options?.tags).toContain("zcg-grants");
  });

  it("triggers exactly one upstream read for sequential invocations", async () => {
    const first = await getZCGrantsData();
    const second = await getZCGrantsData();

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(first).toEqual(second);
    expect(mockSpreadsheetsGet).toHaveBeenCalledTimes(1);
  });

  it("makes no more upstream reads for 50 simultaneous calls once data is saved", async () => {
    await getZCGrantsData();
    expect(mockSpreadsheetsGet).toHaveBeenCalledTimes(1);

    const requests = Array.from({ length: 50 }, () => getZCGrantsData());
    const results = await Promise.all(requests);

    expect(results).toHaveLength(50);
    expect(mockSpreadsheetsGet).toHaveBeenCalledTimes(1);
    for (const res of results) {
      expect(res).toEqual(results[0]);
    }
  });

  it("gracefully catches upstream failure without throwing, returning undefined", async () => {
    mockSpreadsheetsGet.mockRejectedValueOnce(
      new Error("Google Sheets API 429: Rate limit exceeded"),
    );

    const result = await getZCGrantsData();
    expect(result).toBeUndefined();
  });

  it("does not cache upstream errors, allowing subsequent requests to retry", async () => {
    mockSpreadsheetsGet.mockRejectedValueOnce(
      new Error("Temporary network glitch"),
    );

    const first = await getZCGrantsData();
    expect(first).toBeUndefined();
    expect(mockSpreadsheetsGet).toHaveBeenCalledTimes(1);

    // Second call should retry upstream rather than returning cached undefined
    mockSpreadsheetsGet.mockResolvedValueOnce(sampleSheetResponse);
    const second = await getZCGrantsData();
    expect(second).toBeDefined();
    expect(mockSpreadsheetsGet).toHaveBeenCalledTimes(2);
  });
});
