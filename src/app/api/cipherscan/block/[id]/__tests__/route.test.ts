/**
 * @jest-environment node
 */
import { GET } from "../route";

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("GET /api/cipherscan/block/[id]", () => {
  it("returns 400 instead of throwing URIError on malformed percent-encoding", async () => {
    for (const raw of ["100%", "%E0%A4%A", "%"]) {
      const res = await GET({} as never, params(raw));
      expect(res.status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("returns 502 when upstream omits or sends non-numeric height", async () => {
    const validHash = "a".repeat(64);
    for (const height of [null, "", false, -1]) {
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { height, hash: validHash, timestamp: 1700000000 },
          }),
          { status: 200 },
        ),
      );
      const res = await GET({} as never, params("2000000"));
      expect(res.status).toBe(502);
    }
  });

  it("returns the normalized block summary for valid heights and hashes", async () => {
    const validHash = "A".repeat(64);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            height: "2000000",
            hash: validHash.toLowerCase(),
            timestamp: "1700000000",
            confirmations: 42,
            transactions: [{ txid: "unused" }],
          },
        }),
        { status: 200 },
      ),
    );
    const res = await GET({} as never, params(validHash));
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://api.zecblock.com/v1/blocks/${validHash.toLowerCase()}`,
    );
    expect(res.headers.get("Cache-Control")).toBe(
      "public, s-maxage=120, stale-while-revalidate=600",
    );
    expect(await res.json()).toEqual({
      height: 2000000,
      hash: validHash.toLowerCase(),
      timestamp: 1700000000,
      confirmations: 42,
    });
  });

  it("accepts genesis block height 0", async () => {
    const genesisHash = "0".repeat(64);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            height: 0,
            hash: genesisHash,
            timestamp: 1477641360,
            confirmations: 100,
          },
        }),
        { status: 200 },
      ),
    );
    const res = await GET({} as never, params("0"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      height: 0,
      hash: genesisHash,
      timestamp: 1477641360,
      confirmations: 100,
    });
  });

  it("keeps a missing block distinct from a timeout", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect((await GET({} as never, params("456"))).status).toBe(404);

    fetchMock.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
    expect((await GET({} as never, params("456"))).status).toBe(502);
  });

  it("rejects missing data and blocks belonging to a different lookup", async () => {
    const block = { height: "123", hash: "b".repeat(64), timestamp: "1700000000" };
    for (const id of ["456", "a".repeat(64)]) {
      fetchMock.mockResolvedValueOnce(Response.json({ data: block }));
      expect((await GET({} as never, params(id))).status).toBe(502);
    }
    fetchMock.mockResolvedValueOnce(Response.json({ data: null }));
    expect((await GET({} as never, params("123"))).status).toBe(502);
  });
});
