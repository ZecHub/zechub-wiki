/**
 * @jest-environment node
 */
// The vote path reads (already voted? votes today? likes so far?) and then
// writes based on what it read. Concurrent votes for one wallet used to pass
// those reads together: the daily cap was exceeded, a reviewer counted twice,
// and a wallet's first likes landed in separate rows. The handler now takes a
// per-title advisory lock inside its transaction before any of those reads.
// A real-PostgreSQL race harness verified the behaviour; this pins the order.

// The handler is plain JS (allowJs is off), so it is required rather than imported.
// No imports here, so this export keeps the file a module (its top-level names stay out of the global scope).
export {};

type Handler = (req: unknown, res: unknown) => Promise<void>;

const queries: { text: string; values?: unknown[] }[] = [];
const results: Record<string, { rows: unknown[] }> = {};
const releases: jest.Mock[] = [];

jest.mock("pg", () => {
  const makeQuery = () =>
    jest.fn(async (text: string, values?: unknown[]) => {
      queries.push({ text, values });
      const key = Object.keys(results).find((k) => text.includes(k));
      return key ? results[key] : { rows: [] };
    });
  return {
    Pool: jest.fn().mockImplementation(() => ({
      on: jest.fn(),
      query: makeQuery(),
      connect: jest.fn(async () => {
        const release = jest.fn();
        releases.push(release);
        return { query: makeQuery(), release };
      }),
    })),
  };
});

// Votes are limited to the wallets /wallets lists (walletLikesTitles.test.ts).
jest.mock("@/lib/walletTitles", () => ({
  MAX_WALLET_TITLE_LENGTH: 100,
  getKnownWalletTitles: async () => new Set(["Zashi", "Ywallet"]),
}));

const handler: Handler = require("@/pages/api/wallet-likes").default;

const vote = (title: string, ip = "10.0.0.1") =>
  new Promise<{ code: number; body: unknown }>((done) => {
    const res = {
      statusCode: 200,
      status(c: number) {
        this.statusCode = c;
        return this;
      },
      json(body: unknown) {
        done({ code: this.statusCode, body });
        return this;
      },
      setHeader() {},
    };
    handler(
      {
        method: "POST",
        body: { title, delta: 1 },
        headers: { "x-forwarded-for": ip },
        connection: {},
      },
      res,
    );
  });

beforeEach(() => {
  process.env.POSTGRES_URL = "postgres://test";
  queries.length = 0;
  releases.length = 0;
  for (const k of Object.keys(results)) delete results[k];
});

describe("wallet-likes vote path", () => {
  it("takes the per-title lock before reading, and commits after writing", async () => {
    results["SELECT EXISTS"] = { rows: [{ exists: false }] };
    results["SELECT votes"] = { rows: [] };
    results["SELECT likes"] = { rows: [] };

    const r = await vote("Zashi");
    expect(r.code).toBe(200);

    const index = (fragment: string) =>
      queries.findIndex((q) => q.text.includes(fragment));

    expect(index("BEGIN")).toBeGreaterThanOrEqual(0);
    expect(index("pg_advisory_xact_lock")).toBeGreaterThan(index("BEGIN"));
    expect(index("SELECT EXISTS")).toBeGreaterThan(index("pg_advisory_xact_lock"));
    expect(index("SELECT votes")).toBeGreaterThan(index("SELECT EXISTS"));
    expect(index("INSERT INTO wallet_likes_proofs")).toBeGreaterThan(index("SELECT votes"));
    expect(index("COMMIT")).toBeGreaterThan(index("INSERT INTO wallet_likes_proofs"));
  });

  it("rolls back when the daily cap is already reached", async () => {
    results["SELECT EXISTS"] = { rows: [{ exists: false }] };
    results["SELECT votes"] = { rows: [{ votes: 5 }] };

    const r = await vote("Zashi");
    expect(r.code).toBe(429);

    const index = (fragment: string) =>
      queries.findIndex((q) => q.text.includes(fragment));

    expect(index("ROLLBACK")).toBeGreaterThan(index("SELECT votes"));
    expect(index("COMMIT")).toBe(-1);
  });

  it("returns the pooled client after a successful vote", async () => {
    results["SELECT EXISTS"] = { rows: [{ exists: false }] };
    await vote("Zashi");
    expect(releases).toHaveLength(1);
    expect(releases[0]).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid title before opening a connection", async () => {
    const tooLong = await vote("x".repeat(65));
    expect(tooLong.code).toBe(400);
    expect(releases).toHaveLength(0);
  });
});
