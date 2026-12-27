/**
 * @jest-environment node
 */
import { GET } from "../route";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("GET /api/security-updates", () => {
  it("does not cache a total upstream failure as an empty feed", async () => {
    fetchMock.mockImplementation(async () => new Response("rate limited", { status: 403 }));
    const res = await GET();
    expect(await res.json()).toEqual({ items: [] });
    expect(res.headers.get("cache-control")).toBe("no-store");
    for (const call of fetchMock.mock.calls) {
      expect(call[1].signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("caches a genuinely empty feed normally", async () => {
    fetchMock.mockImplementation(async () => new Response("[]", { status: 200 }));
    const res = await GET();
    expect(await res.json()).toEqual({ items: [] });
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
  });

  it("short-caches a partial upstream failure", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("ZcashFoundation/zebra/releases")
        ? new Response(
            JSON.stringify([
              {
                tag_name: "v1",
                name: "Security fix",
                body: "security",
                draft: false,
                prerelease: false,
                published_at: "2026-12-01T00:00:00Z",
                html_url: "https://example.invalid/release",
              },
            ]),
            { status: 200 },
          )
        : new Response("down", { status: 502 }),
    );
    const res = await GET();
    const body = await res.json();
    expect(body.items).toHaveLength(1);
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=60");
  });
});
