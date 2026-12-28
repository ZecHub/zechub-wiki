/** @jest-environment node */
import { NextRequest } from "next/server";
import {
  ALLOWED_COINGECKO_NAMES,
  coingeckoNameFor,
} from "@/lib/chart/coingeckoNames";

function get(query: string) {
  return new NextRequest(`http://localhost/api/prices/simple?${query}`);
}

function mockUpstream() {
  const fetchMock = jest.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ Zcash: { usd: 30 } }), { status: 200 }),
  );
  (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
  return fetchMock;
}

async function loadRoute() {
  return import("@/app/api/prices/simple/route");
}

// The exact query Metric.tsx sends for a chart coin.
function metricQuery(coin: string) {
  return (
    `vs_currencies=usd%2Cbtc&names=${encodeURIComponent(
      coingeckoNameFor(coin).toLowerCase(),
    )}` +
    "&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true"
  );
}

describe("/api/prices/simple", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it("rejects a name the app never sends, without calling CoinGecko", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const res = await GET(get("names=not%20a%20coin%20abc123&vs_currencies=usd"));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not turn distinct junk names into upstream calls", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    for (let i = 0; i < 50; i++) {
      await GET(get(`names=probe${i}&vs_currencies=usd`));
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["Atom", "Tia", "Osmo", "stOsmo", "stTia", "stAtom", "Um", "Ntrn", "Namada", "Penumbra", "Usdc"])(
    "accepts the query Metric.tsx sends for %s",
    async (coin) => {
      const fetchMock = mockUpstream();
      const { GET } = await loadRoute();
      const res = await GET(get(metricQuery(coin)));
      expect(res.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const upstream = new URL(String(fetchMock.mock.calls[0][0]));
      expect(upstream.searchParams.get("names")).toBe(
        coingeckoNameFor(coin).toLowerCase(),
      );
    },
  );

  it("still serves the ids=zcash shapes the charts use", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const res = await GET(
      get("ids=zcash&vs_currencies=usd%2Cbtc&include_market_cap=true"),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ Zcash: { usd: 30 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // The DAO allocation chart (src/components/DAO/TreasuryTab.tsx) prices
  // JUNO, ATOM, OSMO, UM and NAM in one request.
  const DAO_IDS = ["cosmos", "juno-network", "namada", "osmosis", "penumbra"];

  it("accepts the fixed DAO id set and sends it upstream in canonical order", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const res = await GET(get(`ids=${DAO_IDS.join(",")}&vs_currencies=usd`));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const upstream = new URL(String(fetchMock.mock.calls[0][0]));
    expect(upstream.origin + upstream.pathname).toBe(
      "https://api.coingecko.com/api/v3/simple/price",
    );
    expect(upstream.searchParams.get("ids")).toBe(DAO_IDS.join(","));
    expect(upstream.searchParams.get("vs_currencies")).toBe("usd");
  });

  it("passes include_last_updated_at through, so stale prices can be told apart", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const res = await GET(
      get(`ids=${DAO_IDS.join(",")}&vs_currencies=usd&include_last_updated_at=true`),
    );
    expect(res.status).toBe(200);
    const upstream = new URL(String(fetchMock.mock.calls[0][0]));
    expect(upstream.searchParams.get("include_last_updated_at")).toBe("true");
    // "false" is the default and shares the key of the absent flag.
    await GET(get(`ids=${DAO_IDS.join(",")}&vs_currencies=usd&include_last_updated_at=false`));
    await GET(get(`ids=${DAO_IDS.join(",")}&vs_currencies=usd`));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      (await GET(get("ids=zcash&include_last_updated_at=yes"))).status,
    ).toBe(400);
  });

  it("gives every spelling of the DAO set one cache key", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    for (const ids of [
      DAO_IDS.join(","),
      [...DAO_IDS].reverse().join("%2C"),
      `${DAO_IDS.map((id) => id.toUpperCase()).join(",")},namada, osmosis`,
    ]) {
      expect((await GET(get(`ids=${ids}&vs_currencies=usd`))).status).toBe(200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ...DAO_IDS.map((drop) => [
      `the DAO set without ${drop}`,
      DAO_IDS.filter((id) => id !== drop).join(","),
    ]),
    ["a single DAO coin", "osmosis"],
    ["two DAO coins", "cosmos,osmosis"],
    ["the DAO set plus zcash", [...DAO_IDS, "zcash"].join(",")],
    ["zcash plus a DAO coin", "zcash,namada"],
    ["the DAO set plus an unknown id", [...DAO_IDS, "bitcoin"].join(",")],
    ["an unknown id", "bitcoin"],
    ["an empty list", ","],
  ])("rejects %s without calling CoinGecko", async (_label, ids) => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const res = await GET(get(`ids=${ids}&vs_currencies=usd`));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps every valid ids/names/vs/flag shape memoised (cycling cannot force misses)", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const idsValues = [null, "zcash", DAO_IDS.join(",")];
    const nameValues = [null, ...ALLOWED_COINGECKO_NAMES];
    const flags = [
      "include_market_cap",
      "include_24hr_vol",
      "include_24hr_change",
      "include_last_updated_at",
    ];
    const shapes: string[] = [];
    for (const ids of idsValues) {
      for (const name of nameValues) {
        if (ids == null && name == null) continue;
        for (const vs of ["usd", "btc", "usd%2Cbtc"]) {
          for (let mask = 0; mask < 1 << flags.length; mask++) {
            const q = new URLSearchParams();
            if (ids) q.set("ids", ids);
            if (name) q.set("names", name);
            flags.forEach((f, i) => mask & (1 << i) && q.set(f, "true"));
            shapes.push(`${q.toString()}&vs_currencies=${vs}`);
          }
        }
      }
    }
    for (let round = 0; round < 2; round++) {
      for (const q of shapes) expect((await GET(get(q))).status).toBe(200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(shapes.length);
  });

  it("treats include_*=false like an absent flag (one cache key)", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    await GET(get("ids=zcash&vs_currencies=usd"));
    await GET(get("ids=zcash&vs_currencies=usd&include_24hr_vol=false"));
    await GET(
      get(
        "ids=zcash&vs_currencies=usd&include_market_cap=false&include_24hr_change=false",
      ),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps every valid shape memoised (cycling shapes cannot force misses)", async () => {
    const fetchMock = mockUpstream();
    const { GET } = await loadRoute();
    const shapes: string[] = [];
    for (const name of ALLOWED_COINGECKO_NAMES) {
      for (const vs of ["usd", "btc", "usd%2Cbtc"]) {
        shapes.push(`names=${encodeURIComponent(name)}&vs_currencies=${vs}`);
      }
    }
    expect(shapes.length).toBeGreaterThan(24);
    for (let round = 0; round < 2; round++) {
      for (const q of shapes) await GET(get(q));
    }
    expect(fetchMock).toHaveBeenCalledTimes(shapes.length);
  });

  it("keeps the allowed name list within the memo-cap arithmetic", () => {
    // route.ts sizes MEMO_MAX_KEYS for at most 15 names.
    expect(ALLOWED_COINGECKO_NAMES.size).toBeLessThanOrEqual(15);
    expect(coingeckoNameFor("Atom")).toBe("Cosmos Hub");
    expect(coingeckoNameFor("Usdc")).toBe("Usdc");
  });
});
