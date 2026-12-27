/**
 * @jest-environment node
 */
import { POST } from "../route";

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function jsonRequest(raw: string) {
  return new Request("http://localhost/api/faucet/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw,
  });
}

describe("POST /api/faucet/claim", () => {
  it("returns 400 on malformed JSON instead of 502", async () => {
    const res = await POST(jsonRequest("{bad json") as never);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects blank or whitespace-only addresses without calling upstream", async () => {
    for (const address of ["", "   ", "\t\n"]) {
      const res = await POST(
        jsonRequest(JSON.stringify({ network: "testnet", address })) as never,
      );
      expect(res.status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("trims valid testnet addresses before forwarding upstream", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ requestId: "req_123" }), { status: 200 }),
    );
    const res = await POST(
      jsonRequest(
        JSON.stringify({ network: "testnet", address: "  utest1abc123  " }),
      ) as never,
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({
      network: "testnet",
      address: "utest1abc123",
    });
    expect(await res.json()).toEqual({ requestId: "req_123" });
  });
});
