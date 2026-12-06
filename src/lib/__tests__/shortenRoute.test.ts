/** @jest-environment node */
import { NextRequest } from "next/server";

function postRequest(
  body: string,
  { contentLength }: { contentLength?: number } = {},
) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (contentLength !== undefined) {
    headers["content-length"] = String(contentLength);
  }
  return new NextRequest("http://localhost/api/payment-request-uri/shorten", {
    method: "POST",
    headers,
    body,
  });
}

function getRequest(shortId: string) {
  const req = new NextRequest(
    `http://localhost/api/payment-request-uri/shorten/${shortId}`,
  );
  const ctx = { params: Promise.resolve({ shortId }) };
  return { req, ctx } as const;
}

function shortIdFromUrl(shortUrl: string): string {
  const marker = "/payment-request-uri/shorten/";
  const idx = shortUrl.indexOf(marker);
  return idx === -1 ? "" : shortUrl.slice(idx + marker.length);
}

describe("POST /api/payment-request-uri/shorten", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it("shortens a valid uri and returns CORS headers", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest(JSON.stringify({ uri: "zcash:t1abc?amount=1" })));

    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).not.toBeNull();
    const data = await res.json();
    expect(typeof data.shortUrl).toBe("string");
    expect(data.shortUrl).toContain("/payment-request-uri/shorten/");
  });

  it("does not duplicate the /api segment in the short url", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest(JSON.stringify({ uri: "zcash:t1abc" })));
    const { shortUrl } = await res.json();
    expect(shortUrl).not.toContain("/api/api/");
  });

  it("rejects malformed JSON as 400", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest("{not json"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Access-Control-Allow-Origin")).not.toBeNull();
  });

  it("rejects a missing uri as 400", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest(JSON.stringify({})));
    expect(res.status).toBe(400);
  });

  it("rejects a non-string uri as 400", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest(JSON.stringify({ uri: 12345 })));
    expect(res.status).toBe(400);
  });

  it("rejects an empty-string uri as 400", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(postRequest(JSON.stringify({ uri: "" })));
    expect(res.status).toBe(400);
  });

  it.each([
    ["http scheme", "http://example.com"],
    ["https scheme", "https://evil.example.com"],
    ["javascript scheme", "javascript:alert(1)"],
    ["data scheme", "data:text/html,hi"],
    ["plain text", "not-a-uri"],
    ["whitespace only", "   "],
    ["leading whitespace", " zcash:t1abc"],
    ["trailing whitespace", "zcash:t1abc "],
    ["unescaped space", "zcash:t1abc?label=hello world"],
    ["empty zcash scheme", "zcash:"],
    ["empty query only", "zcash:?"],
    ["trailing empty query", "zcash:t1abc?"],
    ["query-only without address", "zcash:?amount=1"],
    ["query-only with empty address", "zcash:?address=&amount=1"],
    ["query-only with invalid index 0", "zcash:?address.0=t1abc&amount.0=1"],
    ["query-only with leading-zero index", "zcash:?address.01=t1abc&amount.01=1"],
    ["query-only with out-of-range index", "zcash:?address.10000=t1abc&amount.10000=1"],
    ["authority-bearing zcash uri", "zcash://evil.com/x"],
    ["backslash authority zcash uri", "zcash:\\\\evil.com/x"],
    ["malformed authority bracket", "zcash://["],
    ["malformed authority port", "zcash://:badport"],
    ["triple-slash authority", "zcash:///path"],
    ["slash in address path", "zcash:t1abc/extra"],
    ["fragment in uri", "zcash:t1abc#frag"],
    ["CRLF injection", "zcash:t1abc\r\nX-Injected: 1"],
    ["NUL control character", "zcash:t1abc\u0000foo"],
    ["tab control character", "zcash:t1abc\tfoo"],
  ])(
    "rejects invalid payment uri (%s) as 400 without persisting it",
    async (_label, invalidUri) => {
      const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
      const { __clearMemoryStore, __memoryStoreSize } = await import(
        "@/app/api/payment-request-uri/shorten/store"
      );

      __clearMemoryStore();
      const res = await POST(postRequest(JSON.stringify({ uri: invalidUri })));

      expect(res.status).toBe(400);
      expect(res.headers.get("Access-Control-Allow-Origin")).not.toBeNull();
      expect(__memoryStoreSize()).toBe(0);
    },
  );

  it("rejects a uri over the length limit as 413", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const uri = "zcash:t1abc?amount=1&memo=" + "a".repeat(4100);
    const res = await POST(postRequest(JSON.stringify({ uri })));
    expect(res.status).toBe(413);
  });

  it("rejects an oversized non-zcash uri as 413 without persisting it", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const { __clearMemoryStore, __memoryStoreSize } = await import(
      "@/app/api/payment-request-uri/shorten/store"
    );

    __clearMemoryStore();
    const uri = "https://evil.example.com/" + "a".repeat(4100);
    const res = await POST(postRequest(JSON.stringify({ uri })));

    expect(res.status).toBe(413);
    expect(__memoryStoreSize()).toBe(0);
  });

  it("rejects an oversized body as 413 before parsing", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const res = await POST(
      postRequest(JSON.stringify({ uri: "zcash:t1abc" }), { contentLength: 20000 }),
    );
    expect(res.status).toBe(413);
  });

  it("caps the in-memory fallback store with FIFO eviction", async () => {
    const { storeUri, __clearMemoryStore, __memoryStoreSize, MAX_STORE_ENTRIES } =
      await import("@/app/api/payment-request-uri/shorten/store");

    __clearMemoryStore();

    for (let i = 0; i < MAX_STORE_ENTRIES; i++) {
      await storeUri(`seed-${i}`, `zcash:seed-${i}`);
    }
    expect(__memoryStoreSize()).toBe(MAX_STORE_ENTRIES);

    await storeUri("overflow", "zcash:overflow");

    // The store stays capped; the oldest entry is evicted, not the new one.
    expect(__memoryStoreSize()).toBe(MAX_STORE_ENTRIES);
  }, 20000);
});

describe("GET /api/payment-request-uri/shorten/[shortId]", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it("round-trips: a created link resolves with a 302 to the stored uri", async () => {
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const { GET } = await import(
      "@/app/api/payment-request-uri/shorten/[shortId]/route"
    );

    const uri = "zcash:t1abc?amount=1.5&memo=hello";
    const createRes = await POST(postRequest(JSON.stringify({ uri })));
    expect(createRes.status).toBe(200);
    const { shortUrl } = await createRes.json();
    const shortId = shortIdFromUrl(shortUrl);
    expect(shortId.length).toBeGreaterThan(0);

    const { req, ctx } = getRequest(shortId);
    const resolveRes = await GET(req, ctx);

    expect(resolveRes.status).toBe(302);
    expect(resolveRes.headers.get("location")).toBe(uri);
  });

  it("returns 404 for an unknown short id", async () => {
    const { GET } = await import(
      "@/app/api/payment-request-uri/shorten/[shortId]/route"
    );
    const { req, ctx } = getRequest("does-not-exist");
    const res = await GET(req, ctx);
    expect(res.status).toBe(404);
  });

  it("returns 404 for a malformed short id", async () => {
    const { GET } = await import(
      "@/app/api/payment-request-uri/shorten/[shortId]/route"
    );
    const { req, ctx } = getRequest("bad id with spaces");
    const res = await GET(req, ctx);
    expect(res.status).toBe(404);
  });

  it("returns 404 when the stored value is not a zcash uri", async () => {
    const { storeUri } = await import(
      "@/app/api/payment-request-uri/shorten/store"
    );
    const { GET } = await import(
      "@/app/api/payment-request-uri/shorten/[shortId]/route"
    );

    await storeUri("evilredirect", "https://evil.example.com");
    const { req, ctx } = getRequest("evilredirect");
    const res = await GET(req, ctx);
    expect(res.status).toBe(404);
  });

  it.each([
    [
      "unified address with ZIP-321 query params",
      "zcash:u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j?amount=1.25&label=Coffee%20Shop&message=Thanks&memo=SGVsbG8",
      "zcash:u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j?amount=1.25&label=Coffee%20Shop&message=Thanks&memo=SGVsbG8",
    ],
    [
      "multi-recipient ZIP-321 query-only uri",
      "zcash:?address=t1VpMigELggqi6TBghQNehqspAcBBDYvRQC&amount=1&address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=2.5&memo.1=SGVsbG8",
      "zcash:?address=t1VpMigELggqi6TBghQNehqspAcBBDYvRQC&amount=1&address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=2.5&memo.1=SGVsbG8",
    ],
    [
      "indexed-only ZIP-321 query uri",
      "zcash:?address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=0.5",
      "zcash:?address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=0.5",
    ],
    [
      "path address combined with indexed ZIP-321 recipient",
      "zcash:t1VpMigELggqi6TBghQNehqspAcBBDYvRQC?amount=1&address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=2.5",
      "zcash:t1VpMigELggqi6TBghQNehqspAcBBDYvRQC?amount=1&address.1=u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j&amount.1=2.5",
    ],
    [
      "maximum allowed length (4096 chars)",
      "zcash:t1abc?memo=" + "a".repeat(4096 - "zcash:t1abc?memo=".length),
      "zcash:t1abc?memo=" + "a".repeat(4096 - "zcash:t1abc?memo=".length),
    ],
    [
      "uppercase scheme normalized by URL parser",
      "ZCASH:t1abc?amount=1",
      "zcash:t1abc?amount=1",
    ],
  ])(
    "round-trips valid ZIP-321 uri: %s",
    async (_label, uri, expectedLocation) => {
      const { POST } = await import(
        "@/app/api/payment-request-uri/shorten/route"
      );
      const { GET } = await import(
        "@/app/api/payment-request-uri/shorten/[shortId]/route"
      );

      const createRes = await POST(postRequest(JSON.stringify({ uri })));
      expect(createRes.status).toBe(200);
      const { shortUrl } = await createRes.json();
      const shortId = shortIdFromUrl(shortUrl);

      const { req, ctx } = getRequest(shortId);
      const resolveRes = await GET(req, ctx);

      expect(resolveRes.status).toBe(302);
      expect(resolveRes.headers.get("location")).toBe(expectedLocation);
    },
  );

  it("round-trips URIs produced by buildZip321Uri (single and multi-recipient)", async () => {
    const { buildZip321Uri } = await import("@/lib/zip321");
    const { POST } = await import("@/app/api/payment-request-uri/shorten/route");
    const { GET } = await import(
      "@/app/api/payment-request-uri/shorten/[shortId]/route"
    );

    const uris = [
      buildZip321Uri([
        {
          address:
            "u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j",
          amount: "0.5",
          label: "Coffee shop",
          message: "Order #42",
          memo: "Thank you!",
        },
      ]),
      buildZip321Uri([
        {
          address: "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC",
          amount: "1",
        },
        {
          address:
            "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd",
          amount: "0.25",
          memo: "Split payment",
        },
      ]),
    ];

    for (const uri of uris) {
      const createRes = await POST(postRequest(JSON.stringify({ uri })));
      expect(createRes.status).toBe(200);
      const { shortUrl } = await createRes.json();
      const { req, ctx } = getRequest(shortIdFromUrl(shortUrl));
      const resolveRes = await GET(req, ctx);
      expect(resolveRes.status).toBe(302);
      expect(resolveRes.headers.get("location")).toBe(uri);
    }
  });

  it.each([
    ["malformed authority bracket (zcash://[)", "zcash://["],
    ["malformed authority port (zcash://:badport)", "zcash://:badport"],
    ["authority-bearing uri (zcash://evil.com/x)", "zcash://evil.com/x"],
    ["empty zcash scheme", "zcash:"],
    ["empty query only", "zcash:?"],
    ["CRLF control chars", "zcash:t1abc\r\nX-Injected: 1"],
    ["oversized stored uri", "zcash:t1abc?memo=" + "a".repeat(4100)],
  ])(
    "returns 404 instead of throwing 500 for stored malformed value (%s)",
    async (_label, storedUri) => {
      const { storeUri } = await import(
        "@/app/api/payment-request-uri/shorten/store"
      );
      const { GET } = await import(
        "@/app/api/payment-request-uri/shorten/[shortId]/route"
      );

      await storeUri("badstored", storedUri);
      const { req, ctx } = getRequest("badstored");
      const res = await GET(req, ctx);
      expect(res.status).toBe(404);
    },
  );
});
