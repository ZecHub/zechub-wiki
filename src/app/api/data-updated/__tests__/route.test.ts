/**
 * @jest-environment node
 */
import { GET } from "../route";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const req = (path: string) =>
  ({ nextUrl: new URL(`https://zechub.wiki/api/data-updated?path=${encodeURIComponent(path)}`) }) as never;
const ALLOWED = "public/data/zcash/shielded_supply.json";

describe("GET /api/data-updated", () => {
  it("does not cache an upstream failure as an empty commit list", async () => {
    fetchMock.mockResolvedValue(new Response("rate limited", { status: 403 }));
    const res = await GET(req(ALLOWED));
    expect(await res.json()).toEqual([]);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("does not cache a network failure either", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    const res = await GET(req(ALLOWED));
    expect(await res.json()).toEqual([]);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("still caches a successful lookup", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([{ commit: { committer: { date: "2026-12-01T00:00:00Z" } } }]), { status: 200 }),
    );
    const res = await GET(req(ALLOWED));
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
  });

  it("rejects a path the app does not request without calling upstream", async () => {
    const res = await GET(req("public/data/nope.json"));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
