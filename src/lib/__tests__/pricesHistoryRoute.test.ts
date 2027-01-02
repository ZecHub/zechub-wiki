/** @jest-environment node */
import { NextRequest } from "next/server";

const VALID_PAYLOAD_7D = {
  prices: [
    [1_798_070_400_000, 42.5],
    [1_798_156_800_000, 45.25],
  ],
  market_caps: [[1_798_070_400_000, 700_000_000]],
  total_volumes: [[1_798_070_400_000, 90_000_000]],
};

const VALID_PAYLOAD_30D = {
  prices: [
    [1_795_564_800_000, 38.1],
    [1_798_156_800_000, 45.25],
  ],
};

function get(query = "") {
  const qs = query ? `?${query}` : "";
  return new NextRequest(`http://localhost/api/prices/history${qs}`);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function loadRoute() {
  return import("@/app/api/prices/history/route");
}

describe("/api/prices/history", () => {
  const originalFetch = global.fetch;
  const originalApiKey = process.env.COINGECKO_API_KEY;
  let now: number;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.resetModules();
    now = 1_798_200_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    fetchMock = jest.fn();
    (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
    delete process.env.COINGECKO_API_KEY;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.COINGECKO_API_KEY;
    } else {
      process.env.COINGECKO_API_KEY = originalApiKey;
    }
  });

  it("defaults to 7 days, caches valid responses, and serves from memo within TTL", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D));
    const { GET } = await loadRoute();

    const first = await GET(get());
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=900",
    );
    expect(await first.json()).toEqual(VALID_PAYLOAD_7D);

    const second = await GET(get("days=7"));
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(VALID_PAYLOAD_7D);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.coingecko.com/api/v3/coins/zcash/market_chart?vs_currency=usd&days=7&interval=daily",
    );
  });

  it("coalesces concurrent cache misses for the same days window into one upstream call", async () => {
    let resolveFetch!: (res: Response) => void;
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>((resolve) => (resolveFetch = resolve)),
    );
    const { GET } = await loadRoute();

    const pending = Promise.all([
      GET(get("days=30")),
      GET(get("days=30")),
      GET(get("days=30")),
    ]);
    resolveFetch(jsonResponse(VALID_PAYLOAD_30D));

    const responses = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(VALID_PAYLOAD_30D);
    }
  });

  it.each([
    ["empty string", "days="],
    ["unsupported range", "days=90"],
    ["whitespace-padded value", "days=%207%20"],
    ["duplicate days params", "days=7&days=30"],
    ["repeated identical days params", "days=7&days=7"],
  ])("rejects %s with 400 and no-store without calling CoinGecko", async (_label, query) => {
    const { GET } = await loadRoute();

    const res = await GET(get(query));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each<[string, unknown]>([
    ["null", null],
    ["empty object", {}],
    ["CoinGecko soft rate-limit object", { status: { error_code: 429 } }],
    ["empty prices array", { prices: [] }],
    ["non-array prices", { prices: "bad" }],
    ["tuple with null price", { prices: [[1_798_070_400_000, null]] }],
    ["tuple with non-positive price", { prices: [[1_798_070_400_000, 0]] }],
    ["tuple with negative price", { prices: [[1_798_070_400_000, -5]] }],
    ["tuple with invalid timestamp", { prices: [[0, 42.5]] }],
    ["short tuple", { prices: [[1_798_070_400_000]] }],
    ["mixed valid and malformed tuples", { prices: [[1_798_070_400_000, 42.5], [1_798_156_800_000, "NaN"]] }],
  ])("rejects malformed 200 payload (%s) without poisoning the cache", async (_label, badPayload) => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(badPayload))
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D));
    const { GET } = await loadRoute();

    const failed = await GET(get("days=7"));
    expect(failed.status).toBe(502);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");

    // Advance past cold-failure backoff and verify clean recovery.
    now += 31_000;
    const recovered = await GET(get("days=7"));
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toEqual(VALID_PAYLOAD_7D);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("preserves last-good cached history when upstream returns a malformed 200 payload after TTL", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D))
      .mockResolvedValueOnce(jsonResponse({ prices: [] }));
    const { GET } = await loadRoute();

    expect((await GET(get("days=7"))).status).toBe(200);

    // Expire fresh TTL; upstream returns an empty 200 payload.
    now += 300_001;
    const fallback = await GET(get("days=7"));
    expect(fallback.status).toBe(200);
    expect(fallback.headers.get("Cache-Control")).toBe("public, s-maxage=60");
    expect(await fallback.json()).toEqual(VALID_PAYLOAD_7D);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("backs off retries while serving stale fallback during an upstream outage or 429", async () => {
    const updatedPayload = {
      prices: [
        [1_798_070_400_000, 46.0],
        [1_798_156_800_000, 48.0],
      ],
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D))
      .mockResolvedValueOnce(jsonResponse({ error: "rate limited" }, 429))
      .mockResolvedValueOnce(jsonResponse(updatedPayload));
    const { GET } = await loadRoute();

    // Prime memo.
    expect((await GET(get("days=7"))).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Expire TTL and fail with 429 -> serves stale fallback and arms backoff.
    now += 300_001;
    const stale1 = await GET(get("days=7"));
    expect(stale1.status).toBe(200);
    expect(stale1.headers.get("Cache-Control")).toBe("public, s-maxage=60");
    expect(await stale1.json()).toEqual(VALID_PAYLOAD_7D);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Subsequent requests inside the 60s backoff window do NOT re-hit CoinGecko.
    now += 15_000;
    const stale2 = await GET(get("days=7"));
    expect(stale2.status).toBe(200);
    expect(stale2.headers.get("Cache-Control")).toBe("public, s-maxage=60");
    expect(await stale2.json()).toEqual(VALID_PAYLOAD_7D);
    now += 44_999;
    const stale3 = await GET(get("days=7"));
    expect(stale3.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Once backoff elapses, retries upstream and refreshes memo on success.
    now += 1;
    const recovered = await GET(get("days=7"));
    expect(recovered.status).toBe(200);
    expect(recovered.headers.get("Cache-Control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=900",
    );
    expect(await recovered.json()).toEqual(updatedPayload);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("backs off cold-start failures with 502 no-store and isolates backoff per days window", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("network timeout"))
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_30D))
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D));
    const { GET } = await loadRoute();

    const failed = await GET(get("days=7"));
    expect(failed.status).toBe(502);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Immediate retry for days=7 is short-circuited by cold backoff.
    now += 10_000;
    const stillBackedOff = await GET(get("days=7"));
    expect(stillBackedOff.status).toBe(502);
    expect(stillBackedOff.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // days=30 is independent and still succeeds.
    const thirtyDay = await GET(get("days=30"));
    expect(thirtyDay.status).toBe(200);
    expect(await thirtyDay.json()).toEqual(VALID_PAYLOAD_30D);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // After 30s cold backoff expires, days=7 recovers cleanly.
    now += 20_000;
    const recovered = await GET(get("days=7"));
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toEqual(VALID_PAYLOAD_7D);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("stops serving stale cache beyond the max-stale ceiling and returns 502 no-store", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D))
      .mockResolvedValueOnce(new Response("down", { status: 503 }));
    const { GET } = await loadRoute();

    expect((await GET(get("days=7"))).status).toBe(200);

    // Advance beyond 6 hours max-stale ceiling.
    now += 6 * 60 * 60_000 + 1;
    const expired = await GET(get("days=7"));
    expect(expired.status).toBe(502);
    expect(expired.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("handles non-JSON 200 responses cleanly and trims COINGECKO_API_KEY", async () => {
    process.env.COINGECKO_API_KEY = "  demo-key  ";
    fetchMock
      .mockResolvedValueOnce(
        new Response("<html>gateway error</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D));
    const { GET } = await loadRoute();

    const badHtml = await GET(get("days=7"));
    expect(badHtml.status).toBe(502);
    expect(badHtml.headers.get("Cache-Control")).toBe("no-store");
    expect(
      (fetchMock.mock.calls[0][1]?.headers as Record<string, string>)[
        "x-cg-demo-api-key"
      ],
    ).toBe("demo-key");

    now += 30_000;
    const ok = await GET(get("days=7"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual(VALID_PAYLOAD_7D);
  });

  it("coalesces concurrent stale-refresh failures and arms backoff once", async () => {
    let rejectRefresh!: (err: Error) => void;
    fetchMock
      .mockResolvedValueOnce(jsonResponse(VALID_PAYLOAD_7D))
      .mockImplementationOnce(
        () => new Promise<Response>((_resolve, reject) => (rejectRefresh = reject)),
      );
    const { GET } = await loadRoute();

    expect((await GET(get("days=7"))).status).toBe(200);

    // Expire fresh TTL and send 3 concurrent requests while refresh is pending.
    now += 300_001;
    const pending = Promise.all([
      GET(get("days=7")),
      GET(get("days=7")),
      GET(get("days=7")),
    ]);
    rejectRefresh(new Error("socket hang up"));

    const responses = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=60");
      expect(await res.json()).toEqual(VALID_PAYLOAD_7D);
    }

    // Backoff prevents immediate retry after concurrent failure.
    now += 30_000;
    const backedOff = await GET(get("days=7"));
    expect(backedOff.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
