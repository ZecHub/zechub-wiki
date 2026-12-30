/** @jest-environment node */
import { fetchTreasuryFromSheet } from "../parseTreasurySheet";

type Row = Array<string | number | null>;

// A stand-in for the treasury workbook: one tab per year, newest first. Like Google, it answers a request for a tab
// that does not exist with the first tab instead of an error.
const serveWorkbook = (tabs: Record<string, Row[]>, order = Object.keys(tabs).sort().reverse()) =>
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const wanted = new URL(String(input)).searchParams.get("sheet") ?? "";
    const rows = (tabs[wanted] ?? tabs[order[0]]).map((values) => ({ c: values.map((v) => ({ v, f: String(v ?? "") })) }));
    return new Response(`/*O_o*/\ngoogle.visualization.Query.setResponse(${JSON.stringify({ status: "ok", table: { cols: [], rows } })});`);
  });

const tab = (updated: string, zecPrice: number): Row[] => [["Last Updated:", updated], ["Zcash Price", zecPrice]];
const requestedTabs = (spy: jest.SpyInstance) => spy.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("sheet"));

beforeEach(() => jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] }));
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("reads the new year's tab once the team has filled it in", async () => {
  jest.setSystemTime(new Date("2027-01-10T12:00:00Z"));
  const upstream = serveWorkbook({ "2026": tab("01/06/2027", 900), "2027": tab("01/09/2027", 950) });

  expect(await fetchTreasuryFromSheet()).toEqual([{ "Last Updated": "2027-01-09", "Zcash Price": "950" }]);
  expect(requestedTabs(upstream)).toEqual(["2027"]);
});

it("keeps last year's numbers while the new tab is still empty", async () => {
  jest.setSystemTime(new Date("2027-01-02T12:00:00Z"));
  const upstream = serveWorkbook({ "2026": tab("12/30/2026", 940), "2027": [["Last Updated:", null], ["Zcash Price", null]] });

  expect(await fetchTreasuryFromSheet()).toEqual([{ "Last Updated": "2026-12-30", "Zcash Price": "940" }]);
  expect(requestedTabs(upstream)).toEqual(["2027", "2026"]);
});

it("keeps last year's numbers while the new tab does not exist", async () => {
  jest.setSystemTime(new Date("2027-01-01T00:00:01Z"));
  serveWorkbook({ "2025": tab("01/06/2026", 1165), "2026": tab("12/30/2026", 940) });

  expect(await fetchTreasuryFromSheet()).toEqual([{ "Last Updated": "2026-12-30", "Zcash Price": "940" }]);
});
