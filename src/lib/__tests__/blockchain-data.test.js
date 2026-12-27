/** @jest-environment node */

const network = "https://api.zecblock.com/v1/network";
const chain = {
  blocks: 3_681_291,
  chainSupply: { chainValueZat: "2000000000" },
  valuePools: [
    { id: "transparent", chainValueZat: 1300000000 },
    { id: "sapling", chainValueZat: "125000000" },
    { id: "orchard", chainValueZat: 350000000 },
    { id: "ironwood", chainValueZat: "175000000" },
    { id: "lockbox", chainValueZat: 50000000 },
  ],
};
const stats = { blockchain: { tx24h: 9476, tx24hExclCoinbase: 5998 } };

async function request() {
  const handler = jest.requireActual("../../pages/api/blockchain-data").default;
  const res = {
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
  await handler({ method: "GET" }, res);
  return res;
}

beforeEach(() => {
  jest.resetModules(); // Each test starts with a cold memo.
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(global, "fetch").mockImplementation(async (url) => {
    if (url === `${network}/stats`) return Response.json({ data: stats });
    if (url === `${network}/blockchain-info`) return Response.json({ data: chain });
    throw new Error(`Unexpected endpoint: ${url}`);
  });
});

afterEach(() => jest.restoreAllMocks());

it("serves the dashboard fields, coalesces misses and reuses the warm snapshot", async () => {
  const pair = await Promise.all([request(), request()]);
  for (const res of [...pair, await request()]) {
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: {
        blocks: chain.blocks,
        circulation: 20,
        shielded_value_zec: 6.5,
        transactions_24h: 9476,
      },
    });
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control", "public, s-maxage=60, stale-while-revalidate=300",
    );
  }
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("keeps the height and supply available when the optional stats time out", async () => {
  fetch.mockImplementation(async (url) => {
    if (url === `${network}/stats`) throw new DOMException("Timed out", "TimeoutError");
    return Response.json({ data: chain });
  });
  const res = await request();
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({
    data: expect.objectContaining({ blocks: chain.blocks, circulation: 20, transactions_24h: null }),
  });
});

it("does not cache a malformed success or extend the stale window", async () => {
  const clock = jest.spyOn(Date, "now").mockReturnValue(0);
  const first = await request();
  clock.mockReturnValue(61_000);
  fetch.mockImplementation(async () =>
    Response.json({ data: { ...chain, chainSupply: { chainValueZat: "2e9" } } }),
  );
  const stale = await request();
  expect(stale.status).toHaveBeenCalledWith(200);
  expect(stale.json).toHaveBeenCalledWith(first.json.mock.calls[0][0]);
  expect(stale.setHeader).toHaveBeenCalledWith("Cache-Control", "public, s-maxage=30");

  clock.mockReturnValue(901_000);
  const expired = await request();
  expect(expired.status).toHaveBeenCalledWith(503);
  expect(expired.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
});

it("reports a cold upstream failure without poisoning the next request", async () => {
  fetch.mockResolvedValueOnce(Response.json({ data: stats }));
  fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
  const unavailable = await request();
  expect(unavailable.status).toHaveBeenCalledWith(503);
  expect(unavailable.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect((await request()).status).toHaveBeenCalledWith(200);
});
