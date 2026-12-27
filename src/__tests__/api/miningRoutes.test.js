/** @jest-environment node */
import miningPools from "@/pages/api/mining-pools";
import miningHistory from "@/pages/api/mining-history";
import miningDominance from "@/pages/api/mining-pools-dominance";

afterEach(() => jest.restoreAllMocks());

function mockRes() {
  const res = { headers: {}, statusCode: 0, body: undefined };
  res.setHeader = (k, v) => { res.headers[k] = v; return res; };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.end = () => res;
  return res;
}

describe.each([
  ["mining-pools", miningPools, { interval: "24h" }],
  ["mining-history", miningHistory, { range: "1w" }],
  ["mining-pools-dominance", miningDominance, { range: "3m" }],
])("GET /api/%s", (_name, handler, query) => {
  it("lets the CDN cache a successful upstream answer", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const res = mockRes();
    await handler({ method: "GET", query }, res);

    expect(res.statusCode).toBe(200);
    expect(res.headers["Cache-Control"]).toContain("s-maxage=300");
  });

  it("does not cache an upstream error", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "down" }), { status: 503 }),
    );
    const res = mockRes();
    await handler({ method: "GET", query }, res);

    expect(res.statusCode).toBe(503);
    expect(res.headers["Cache-Control"]).toBeUndefined();
  });
});
