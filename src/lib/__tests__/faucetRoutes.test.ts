/**
 * @jest-environment node
 */
import { POST as claimPost } from "@/app/api/faucet/claim/route";
import { GET as statusGet } from "@/app/api/faucet/status/[network]/[requestId]/route";
import {
  MAX_ADDRESS_LENGTH,
  MAX_CLAIM_BODY_BYTES,
  MAX_REQUEST_ID_LENGTH,
  MAX_UPSTREAM_BODY_BYTES,
} from "@/app/api/faucet/proxy";
import { __clearRateLimitMemory } from "@/lib/rateLimit";

const fetchMock = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
  fetchMock.mockReset();
  __clearRateLimitMemory();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

function makeClaimRequest(
  raw: string,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
) {
  return new Request("http://localhost/api/faucet/claim", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: raw,
    signal,
  });
}

function makeStatusRequest(
  network: string,
  requestId: string,
  signal?: AbortSignal,
) {
  return new Request(
    `http://localhost/api/faucet/status/${encodeURIComponent(network)}/${encodeURIComponent(requestId)}`,
    { method: "GET", signal },
  );
}

describe("POST /api/faucet/claim", () => {
  it("normalizes uppercase Bech32 testnet addresses and preserves Base58 transparent case", async () => {
    const validAddresses: Array<[string, string]> = [
      [
        "  ZTESTSAPLING10YY2EX5DCQKCLHC7Z7YRNJQ2Z6FEYJAD56PTWLFGMY77DMAQQRL9GYHPRDX59QGMSNYFSKA2KEZ  ",
        "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez",
      ],
      ["UTEST1ABC123", "utest1abc123"],
      ["TEXTEST1ABC123", "textest1abc123"],
      [
        "tm9iMLAuYMzJ6jtFLcA7rzUmfreGuKvr7Ma",
        "tm9iMLAuYMzJ6jtFLcA7rzUmfreGuKvr7Ma",
      ],
      [
        "t26YoyZ1iPgiMEWL4zGUm74eVWfhyDMXzY2",
        "t26YoyZ1iPgiMEWL4zGUm74eVWfhyDMXzY2",
      ],
    ];

    for (const [input, expected] of validAddresses) {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: "req_ok" }), { status: 200 }),
      );
      const res = await claimPost(
        makeClaimRequest(
          JSON.stringify({ network: "testnet", address: input }),
        ) as never,
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ request_id: "req_ok" });

      const [url, init] = fetchMock.mock.calls.at(-1);
      expect(url).toBe("https://fauzec.com/api/v1/claim");
      expect(init.redirect).toBe("manual");
      expect(init.cache).toBe("no-store");
      expect(init.headers).toEqual({
        "content-type": "application/json",
        accept: "application/json",
      });
      expect(JSON.parse(init.body)).toEqual({
        network: "testnet",
        address: expected,
      });
    }
  });

  it("rejects mainnet addresses, mixed-case Bech32, control chars, and invalid payloads with 400", async () => {
    const invalidBodies = [
      "{bad json",
      "",
      "null",
      "[]",
      '"utest1abc"',
      JSON.stringify({ network: "mainnet", address: "utest1abc123" }),
      JSON.stringify({ network: "testnet", address: "zs1mainnetaddr" }),
      JSON.stringify({ network: "testnet", address: "u1mainnetaddr" }),
      JSON.stringify({ network: "testnet", address: "t1mainnetaddr" }),
      JSON.stringify({ network: "testnet", address: "t3mainnetaddr" }),
      JSON.stringify({ network: "testnet", address: "tex1mainnetaddr" }),
      JSON.stringify({ network: "testnet", address: "uTest1mixedcase" }),
      JSON.stringify({ network: "testnet", address: "TM9iMLAuYMzJ6jtFLcA7rzUmfreGuKvr7Ma" }),
      JSON.stringify({ network: "testnet", address: "utest1" }),
      JSON.stringify({ network: "testnet", address: "tm" }),
      JSON.stringify({ network: "testnet", address: "not-an-address" }),
      JSON.stringify({ network: "testnet", address: "utest1abc\ninjected" }),
      JSON.stringify({
        network: "testnet",
        address: `utest1${"a".repeat(MAX_ADDRESS_LENGTH)}`,
      }),
    ];

    for (const raw of invalidBodies) {
      __clearRateLimitMemory();
      const res = await claimPost(makeClaimRequest(raw) as never);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("rejects oversized request bodies with 413 both via Content-Length and streamed size", async () => {
    const declaredRes = await claimPost(
      makeClaimRequest("{}", {
        "content-length": String(MAX_CLAIM_BODY_BYTES + 1),
      }) as never,
    );
    expect(declaredRes.status).toBe(413);
    expect(declaredRes.headers.get("cache-control")).toBe("no-store");

    const streamedOversized = JSON.stringify({
      network: "testnet",
      address: `utest1${"a".repeat(MAX_CLAIM_BODY_BYTES)}`,
    });
    const streamedRes = await claimPost(
      makeClaimRequest(streamedOversized) as never,
    );
    expect(streamedRes.status).toBe(413);
    expect(streamedRes.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 instead of 200 when upstream returns non-JSON, non-object JSON, 204, or 3xx", async () => {
    const badUpstreams = [
      new Response("<html>Cloudflare challenge</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
      new Response("", { status: 200 }),
      new Response("null", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
      new Response("[]", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
      new Response('"ok"', {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
      new Response(null, { status: 204 }),
      new Response(null, {
        status: 302,
        headers: { location: "https://example.com/evil" },
      }),
      new Response("<html>503 Service Unavailable</html>", { status: 503 }),
      new Response("{}", {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-length": String(MAX_UPSTREAM_BODY_BYTES + 1),
        },
      }),
      new Response(
        JSON.stringify({
          request_id: "x".repeat(MAX_UPSTREAM_BODY_BYTES + 100),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ];

    for (const upstream of badUpstreams) {
      fetchMock.mockResolvedValueOnce(upstream);
      const res = await claimPost(
        makeClaimRequest(
          JSON.stringify({ network: "testnet", address: "utest1abc123" }),
        ) as never,
      );
      expect(res.status).toBe(502);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "Invalid faucet response" });
    }
  });

  it("preserves upstream 429/503 JSON errors and valid Retry-After headers", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Slow down" }), {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": "60",
        },
      }),
    );
    const json429 = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
      ) as never,
    );
    expect(json429.status).toBe(429);
    expect(json429.headers.get("retry-after")).toBe("60");
    expect(json429.headers.get("cache-control")).toBe("no-store");
    expect(await json429.json()).toEqual({ error: "Slow down" });

    fetchMock.mockResolvedValueOnce(
      new Response("Too Many Requests", {
        status: 429,
        headers: { "retry-after": "30" },
      }),
    );
    const text429 = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
      ) as never,
    );
    expect(text429.status).toBe(429);
    expect(text429.headers.get("retry-after")).toBe("30");
    expect(text429.headers.get("cache-control")).toBe("no-store");
    expect(await text429.json()).toEqual({ error: "Invalid faucet response" });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Maintenance" }), {
        status: 503,
        headers: { "retry-after": "120" },
      }),
    );
    const json503 = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
      ) as never,
    );
    expect(json503.status).toBe(503);
    expect(json503.headers.get("retry-after")).toBe("120");
    expect(json503.headers.get("cache-control")).toBe("no-store");
    expect(await json503.json()).toEqual({ error: "Maintenance" });

    // Unsafe/malformed Retry-After values are dropped rather than forwarded
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Slow down" }), {
        status: 429,
        headers: { "retry-after": "invalid;header=value" },
      }),
    );
    const badRetryAfter = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
      ) as never,
    );
    expect(badRetryAfter.status).toBe(429);
    expect(badRetryAfter.headers.get("retry-after")).toBeNull();
    expect(badRetryAfter.headers.get("cache-control")).toBe("no-store");
  });

  it("rate-limits per trusted caller IP and ignores spoofed leftmost X-Forwarded-For", async () => {
    for (let i = 0; i < 20; i += 1) {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: `req_${i}` }), {
          status: 200,
        }),
      );
      const res = await claimPost(
        makeClaimRequest(
          JSON.stringify({ network: "testnet", address: "utest1abc123" }),
          { "x-forwarded-for": `198.51.100.${i}, 203.0.113.42` },
        ) as never,
      );
      expect(res.status).toBe(200);
    }

    const blocked = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
        { "x-forwarded-for": "198.51.100.250, 203.0.113.42" },
      ) as never,
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("cache-control")).toBe("no-store");
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(
      1,
    );
    expect(fetchMock).toHaveBeenCalledTimes(20);

    // Different trusted IP is unaffected (and x-vercel-forwarded-for takes precedence)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ request_id: "req_other" }), {
        status: 200,
      }),
    );
    const otherIp = await claimPost(
      makeClaimRequest(
        JSON.stringify({ network: "testnet", address: "utest1abc123" }),
        {
          "x-forwarded-for": "203.0.113.42",
          "x-vercel-forwarded-for": "192.0.2.77",
        },
      ) as never,
    );
    expect(otherIp.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(21);
  });

  it("propagates client abort to upstream fetch and returns 502 on network error", async () => {
    const controller = new AbortController();
    let capturedSignal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
      capturedSignal = init.signal ?? undefined;
      controller.abort();
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    });

    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await claimPost(
        makeClaimRequest(
          JSON.stringify({ network: "testnet", address: "utest1abc123" }),
          {},
          controller.signal,
        ) as never,
      );
      expect(res.status).toBe(502);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(capturedSignal?.aborted).toBe(true);
      expect(errSpy).not.toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });
});

describe("GET /api/faucet/status/[network]/[requestId]", () => {
  it("forwards valid status responses with Cache-Control: no-store and redirect: manual", async () => {
    const exactMaxId = "a".repeat(MAX_REQUEST_ID_LENGTH);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "confirmed", txid: "tx_abc" }), {
        status: 200,
      }),
    );

    const res = await statusGet(
      makeStatusRequest("testnet", exactMaxId) as never,
      { params: Promise.resolve({ network: "testnet", requestId: exactMaxId }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ status: "confirmed", txid: "tx_abc" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://fauzec.com/api/v1/status/testnet/${exactMaxId}`);
    expect(init.redirect).toBe("manual");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toEqual({ accept: "application/json" });
  });

  it("rejects invalid networks, path traversal, special chars, and oversized requestIds with 400", async () => {
    const badCases: Array<[string, string]> = [
      ["mainnet", "req_123"],
      ["../claim", "req_123"],
      ["testnet", ""],
      ["testnet", ".."],
      ["testnet", "../claim"],
      ["testnet", "req/123"],
      ["testnet", "req 123"],
      ["testnet", "req%2f123"],
      ["testnet", "a".repeat(MAX_REQUEST_ID_LENGTH + 1)],
    ];

    for (const [network, requestId] of badCases) {
      const res = await statusGet(
        makeStatusRequest(network, requestId) as never,
        { params: Promise.resolve({ network, requestId }) },
      );
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("returns 502 instead of 200 on invalid upstream payloads so Faucet.tsx stops polling immediately", async () => {
    const badUpstreams = [
      new Response("<html>502 Bad Gateway</html>", { status: 200 }),
      new Response("", { status: 200 }),
      new Response("null", { status: 200 }),
      new Response("[]", { status: 200 }),
      new Response(null, { status: 204 }),
      new Response(null, {
        status: 302,
        headers: { location: "https://example.com" },
      }),
      new Response("<html>Upstream Error</html>", { status: 503 }),
    ];

    for (const upstream of badUpstreams) {
      fetchMock.mockResolvedValueOnce(upstream);
      const res = await statusGet(
        makeStatusRequest("testnet", "req_123") as never,
        { params: Promise.resolve({ network: "testnet", requestId: "req_123" }) },
      );
      expect(res.status).toBe(502);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "Invalid faucet response" });
    }
  });

  it("preserves upstream 404 and 429 JSON responses with Cache-Control: no-store", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          request_id: "req_missing",
          network: "testnet",
          error_code: "claim_not_found",
        }),
        { status: 404 },
      ),
    );
    const res404 = await statusGet(
      makeStatusRequest("testnet", "req_missing") as never,
      {
        params: Promise.resolve({
          network: "testnet",
          requestId: "req_missing",
        }),
      },
    );
    expect(res404.status).toBe(404);
    expect(res404.headers.get("cache-control")).toBe("no-store");
    expect(await res404.json()).toEqual({
      request_id: "req_missing",
      network: "testnet",
      error_code: "claim_not_found",
    });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Rate limited" }), {
        status: 429,
        headers: { "retry-after": "15" },
      }),
    );
    const res429 = await statusGet(
      makeStatusRequest("testnet", "req_rate") as never,
      {
        params: Promise.resolve({
          network: "testnet",
          requestId: "req_rate",
        }),
      },
    );
    expect(res429.status).toBe(429);
    expect(res429.headers.get("retry-after")).toBe("15");
    expect(res429.headers.get("cache-control")).toBe("no-store");
    expect(await res429.json()).toEqual({ error: "Rate limited" });
  });

  it("returns 502 with Cache-Control: no-store on upstream fetch rejection and propagates client abort", async () => {
    fetchMock.mockRejectedValueOnce(new Error("ECONNRESET"));
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await statusGet(
        makeStatusRequest("testnet", "req_net_err") as never,
        {
          params: Promise.resolve({
            network: "testnet",
            requestId: "req_net_err",
          }),
        },
      );
      expect(res.status).toBe(502);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({
        error: "Unable to check faucet status",
      });
      expect(errSpy).toHaveBeenCalledTimes(1);

      errSpy.mockClear();
      const controller = new AbortController();
      let capturedSignal: AbortSignal | undefined;
      fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
        capturedSignal = init.signal ?? undefined;
        controller.abort();
        return Promise.reject(new DOMException("Aborted", "AbortError"));
      });
      const abortedRes = await statusGet(
        makeStatusRequest("testnet", "req_abort", controller.signal) as never,
        {
          params: Promise.resolve({
            network: "testnet",
            requestId: "req_abort",
          }),
        },
      );
      expect(abortedRes.status).toBe(502);
      expect(abortedRes.headers.get("cache-control")).toBe("no-store");
      expect(capturedSignal?.aborted).toBe(true);
      expect(errSpy).not.toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });
});
