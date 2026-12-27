/**
 * @jest-environment node
 */
import { GET } from "../route";

const NOW = 1_800_000_000; // unix seconds
const HOUR = 3600;
const fetchMock = jest.fn();
const get = (query = "") => GET(new Request(`https://zechub.wiki/api/zecblock/deposits${query}`));

/** A page of deposits, `hoursAgo` old each, the way ZecBlock sends it. */
const page = (hoursAgo: number[], nextCursor: string | null = null) =>
  Response.json({
    data: hoursAgo.map((h, i) => ({
      txid: `${Math.round(h * 100)}${i}`.padStart(64, "0"),
      blockTime: NOW - h * HOUR,
      flowType: "shield",
      amountZec: 1.25,
      pool: "ironwood",
      addresses: ["t1example"],
    })),
    meta: { page: { nextCursor } },
  });

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Date, "now").mockReturnValue(NOW * 1000);
});
afterEach(() => jest.restoreAllMocks());

describe("GET /api/zecblock/deposits", () => {
  it("asks ZecBlock itself for deposits only", async () => {
    fetchMock.mockResolvedValue(page([0.1, 4]));
    const res = await get();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.zecblock.com/v1/transactions/shielded?flow_type=shield&min_zec=0.00100001&limit=100");
    expect(init.cache).toBe("no-store");
    expect(res.status).toBe(200);
  });

  it("goes back three hours, page by page, and says how far it got", async () => {
    fetchMock.mockResolvedValueOnce(page([0.1, 1.5], "second page")).mockResolvedValueOnce(page([2, 3.5], "third page"));
    const body = await (await get()).json();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toMatch(/&limit=100&cursor=second%20page$/);
    expect(body.v).toBe(1);
    expect(body.since).toBe(NOW - 3.5 * HOUR);
    expect(body.rows).toHaveLength(4);
    expect(JSON.stringify(body)).not.toContain("t1example");
  });

  it("stops after four pages, however busy it was", async () => {
    fetchMock.mockImplementation(async () => page([0.1, 0.2], "more"));
    const body = await (await get()).json();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(body.since).toBe(NOW - 0.2 * HOUR);
  });

  it("gives all pages together one deadline", async () => {
    fetchMock.mockResolvedValueOnce(page([0.1, 1.5], "second page")).mockResolvedValueOnce(page([2, 3.5]));
    await get();
    const [first, second] = fetchMock.mock.calls.map(([, init]) => init.signal);
    expect(first).toBeInstanceOf(AbortSignal);
    expect(second).toBe(first);
  });

  it("keeps the first page when a later one fails", async () => {
    fetchMock.mockResolvedValueOnce(page([0.1, 1.5], "second page")).mockRejectedValueOnce(new Error("timeout"));
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ since: NOW - 1.5 * HOUR, rows: [expect.anything(), expect.anything()] });
  });

  it("is kept for seconds only, and never handed out after that", async () => {
    fetchMock.mockResolvedValue(page([0.1, 4]));
    expect((await get()).headers.get("Cache-Control")).toBe("public, max-age=0, s-maxage=20");
  });

  it("answers 502 when ZecBlock fails or sends something unexpected", async () => {
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    expect((await get()).status).toBe(502);
    fetchMock.mockResolvedValueOnce(new Response("slow down", { status: 429 }));
    expect((await get()).status).toBe(502);
    fetchMock.mockResolvedValueOnce(Response.json({ data: [{ txid: "abc" }] }));
    expect((await get()).status).toBe(502);
  });

  it("refuses a query string, so it cannot be used to flood ZecBlock past the cache", async () => {
    expect((await get("?x=1")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
