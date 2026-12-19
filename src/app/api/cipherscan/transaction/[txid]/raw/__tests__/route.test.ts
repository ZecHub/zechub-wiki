/**
 * @jest-environment node
 */
import { GET } from "../route";

const params = (txid: string) => ({ params: Promise.resolve({ txid }) });
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("GET /api/cipherscan/transaction/[txid]/raw", () => {
  it("rejects malformed transaction IDs without making an upstream request", async () => {
    for (const txid of ["", "a".repeat(63), "g".repeat(64), "a".repeat(64) + "0"]) {
      const response = await GET({} as Request, params(txid));
      expect(response.status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns only validated raw hex for a valid transaction ID", async () => {
    const txid = "A".repeat(64);
    fetchMock.mockResolvedValueOnce(Response.json({ data: { hex: "01000000000000000000" } }));
    const response = await GET({} as Request, params(txid));

    expect(response.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://api.zecblock.com/v1/transactions/${txid.toLowerCase()}/raw`,
    );
    expect(await response.json()).toEqual({ hex: "01000000000000000000" });
    expect(response.headers.get("Cache-Control")).toBe(
      "public, s-maxage=60, stale-while-revalidate=300",
    );
  });

  it("rejects an invalid upstream payload", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { hex: "not hex" } }));
    expect((await GET({} as Request, params("a".repeat(64)))).status).toBe(502);
  });

  it("preserves not-found and upstream failure statuses", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect((await GET({} as Request, params("a".repeat(64)))).status).toBe(404);

    fetchMock.mockRejectedValueOnce(new Error("network error"));
    expect((await GET({} as Request, params("a".repeat(64)))).status).toBe(502);
  });
});
