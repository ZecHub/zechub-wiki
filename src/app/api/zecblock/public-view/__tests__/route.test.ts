/** @jest-environment node */
import { encodeBase58Check } from "@/lib/whatsPublic/input";
import { __clearRateLimitMemory } from "@/lib/rateLimit";
import { POST } from "../route";

const ADDRESS = encodeBase58Check([0x1c, 0xb8], new Uint8Array(20).fill(7)); // made up
const TXID = "ab".repeat(32);
const ask = (body: unknown, ip = "192.0.2.1") =>
  POST(new Request("https://zechub.wiki/api/zecblock/public-view", {
    method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body),
  }));

const address = {
  address: ADDRESS, balanceZat: "5", totalReceivedZat: "5", totalSentZat: "0", txCount: 1, firstSeen: "1", lastSeen: "1",
  firstFunding: null, transactions: [],
};
const transaction = {
  status: "confirmed", blockTime: "1", feeZat: "3000", isCoinbase: false, inputs: [], outputs: [], totalInputZat: "0", totalOutputZat: "0",
  valueBalanceSproutZat: "0", valueBalanceSaplingZat: "0", valueBalanceOrchardZat: "0", valueBalanceIronwoodZat: "3000",
};

let upstream: jest.SpyInstance;
/** Answers by the end of the address, a number is an HTTP status. */
function zecblock(answers: Record<string, unknown>) {
  upstream = jest.spyOn(global, "fetch").mockImplementation(async (url) => {
    const key = Object.keys(answers).sort((a, b) => b.length - a.length).find((end) => String(url).split("?")[0].endsWith(end));
    const answer = key === undefined ? 404 : answers[key];
    if (answer instanceof Error) throw answer;
    return typeof answer === "number" ? new Response("{}", { status: answer }) : Response.json({ data: answer });
  });
}
afterEach(() => {
  upstream?.mockRestore();
  __clearRateLimitMemory();
});

it("answers for an address with two requests", async () => {
  zecblock({ [ADDRESS]: address, "/graph": { cluster: null, counterparties: [] } });
  const response = await ask({ address: ADDRESS });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ address: { balanceZat: 5, services: [] } });
  expect(upstream).toHaveBeenCalledTimes(2);
});

it("answers for a transaction with two requests", async () => {
  zecblock({ [TXID]: transaction, "/linkability": { linkedTransactions: [] } });
  const response = await ask({ txid: TXID });
  expect(await response.json()).toMatchObject({ transaction: { type: "private", match: null } });
  expect(upstream).toHaveBeenCalledTimes(2);
});

it("still answers when the second part is missing", async () => {
  zecblock({ [ADDRESS]: address, "/graph": 500 });
  expect(await (await ask({ address: ADDRESS })).json()).toMatchObject({ address: { balanceZat: 5, services: null } });
  upstream.mockRestore();
  zecblock({ [ADDRESS]: address, "/graph": { counterparties: "none" } });
  expect(await (await ask({ address: ADDRESS })).json()).toMatchObject({ address: { balanceZat: 5, services: null } });
});

it("never lets anybody store the question or the answer", async () => {
  zecblock({ [ADDRESS]: address, "/graph": { cluster: null, counterparties: [] } });
  expect((await ask({ address: ADDRESS })).headers.get("cache-control")).toBe("no-store");
  for (const [, init] of upstream.mock.calls) expect(init).toMatchObject({ cache: "no-store" });
});

it.each([
  ["not found", 404, 404, "not-found"],
  ["busy", 429, 503, "busy"],
  ["broken", 500, 502, "unavailable"],
])("says when ZecBlock is %s", async (_name, status, expected, error) => {
  zecblock({ [ADDRESS]: status, "/graph": { cluster: null, counterparties: [] } });
  const response = await ask({ address: ADDRESS });
  expect(response.status).toBe(expected);
  expect(await response.json()).toEqual({ error });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

it("says when ZecBlock can't be reached or sends something else", async () => {
  zecblock({ [ADDRESS]: new Error(`connect to ${ADDRESS} failed`), "/graph": 500 });
  const text = await (await ask({ address: ADDRESS })).text();
  expect(text).toBe('{"error":"unavailable"}');
  upstream.mockRestore();
  zecblock({ [ADDRESS]: { hello: 1 }, "/graph": 500 });
  expect(await (await ask({ address: ADDRESS })).json()).toEqual({ error: "unavailable" });
});

it.each([
  ["a private address or a key", { address: "zs1qqqq" }],
  ["a path", { address: "../labels" }],
  ["something that isn't an address", { address: `${ADDRESS}/graph` }],
  ["a short transaction ID", { txid: "abcd" }],
  ["nothing", {}],
  ["broken JSON", "{"],
  ["a list", []],
])("doesn't pass on %s", async (_name, body) => {
  zecblock({});
  const response = await ask(body);
  expect(response.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});

it("doesn't let one visitor use up what ZecBlock allows the whole site", async () => {
  zecblock({ [TXID]: transaction, "/linkability": { linkedTransactions: [] } });
  for (let k = 0; k < 12; k++) expect((await ask({ txid: TXID })).status).toBe(200);
  const refused = await ask({ txid: TXID });
  expect(refused.status).toBe(429);
  expect(await refused.json()).toEqual({ error: "too-fast" });
  expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
  expect(upstream).toHaveBeenCalledTimes(24);
  expect((await ask({ txid: TXID }, "192.0.2.2")).status).toBe(200);
});
