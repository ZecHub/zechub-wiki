/** @jest-environment node */

const URL_ = "https://feed.example/zec";

function priceResponse(price: number) {
  return new Response(JSON.stringify({ Price: price, Source: "test" }), {
    status: 200,
  });
}

describe("getZcashPrice", () => {
  let now: number;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.resetModules();
    now = 1_700_000_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    fetchMock = jest.fn();
    (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("coalesces concurrent cache misses into one upstream call", async () => {
    let resolveFetch!: (res: Response) => void;
    fetchMock.mockImplementation(
      () => new Promise<Response>((resolve) => (resolveFetch = resolve)),
    );
    const { getZcashPrice } = await import("../get-zec-price");

    const pending = Promise.all([
      getZcashPrice(URL_),
      getZcashPrice(URL_),
      getZcashPrice(URL_),
      getZcashPrice(URL_),
      getZcashPrice(URL_),
    ]);
    resolveFetch(priceResponse(30));

    const results = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r.price)).toEqual([30, 30, 30, 30, 30]);
  });

  it("backs off after a failure instead of retrying on every request", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    const { getZcashPrice } = await import("../get-zec-price");

    expect((await getZcashPrice(URL_)).price).toBe(0);
    // Immediate retries are served from the failure backoff, no new call.
    expect((await getZcashPrice(URL_)).price).toBe(0);
    now += 10_000;
    expect((await getZcashPrice(URL_)).price).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Once the backoff lapses the feed is tried again and can recover.
    now += 10_000;
    fetchMock.mockResolvedValueOnce(priceResponse(42));
    expect((await getZcashPrice(URL_)).price).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("serves the last known price during the backoff after an outage", async () => {
    fetchMock.mockResolvedValueOnce(priceResponse(25));
    const { getZcashPrice } = await import("../get-zec-price");
    expect((await getZcashPrice(URL_)).price).toBe(25);

    // Cache expires, upstream is down: last known price, then backoff.
    now += 61_000;
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect((await getZcashPrice(URL_)).price).toBe(25);
    expect((await getZcashPrice(URL_)).price).toBe(25);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
