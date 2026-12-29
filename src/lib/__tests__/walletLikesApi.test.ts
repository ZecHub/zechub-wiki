/**
 * @jest-environment node
 */
import crypto from "crypto";

type MockReq = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  connection?: { remoteAddress?: string };
};

type Handler = (req: unknown, res: unknown) => Promise<void>;
type RouteModule = {
  default: Handler;
  config?: { api?: { bodyParser?: { sizeLimit?: string } } };
};

const queries: { text: string; values?: unknown[] }[] = [];
const releases: jest.Mock[] = [];
let tallyRows: { title: string; likes: number | string }[] = [];
let storedProofs = new Set<string>();
let currentLimitVotes: number | string | null = null;
let currentWalletLikes: number | string | null = null;
let failOnQueryFragment: { fragment: string; error: Error & { code?: string } } | null = null;
let failRollback = false;
let poolCreations = 0;

jest.mock("pg", () => {
  const runQuery = async (text: string, values?: unknown[]) => {
    queries.push({ text, values });

    if (text === "ROLLBACK" && failRollback) {
      throw new Error("connection lost during rollback");
    }

    if (failOnQueryFragment && text.includes(failOnQueryFragment.fragment)) {
      throw failOnQueryFragment.error;
    }

    if (text.startsWith("SELECT title, likes")) {
      return { rows: tallyRows };
    }
    if (text.includes("SELECT EXISTS")) {
      const hash = String(values?.[0] ?? "");
      return { rows: [{ exists: storedProofs.has(hash) }] };
    }
    if (text.includes("SELECT votes")) {
      return {
        rows: currentLimitVotes === null ? [] : [{ votes: currentLimitVotes }],
      };
    }
    if (text.includes("SELECT likes FROM wallet_likes")) {
      return {
        rows: currentWalletLikes === null ? [] : [{ likes: currentWalletLikes }],
      };
    }
    if (text.includes("INSERT INTO wallet_likes_proofs")) {
      storedProofs.add(String(values?.[0] ?? ""));
      return { rows: [] };
    }
    return { rows: [] };
  };

  return {
    Pool: jest.fn().mockImplementation(() => {
      poolCreations += 1;
      return {
        on: jest.fn(),
        query: jest.fn(runQuery),
        connect: jest.fn(async () => {
          const release = jest.fn();
          releases.push(release);
          return { query: jest.fn(runQuery), release };
        }),
      };
    }),
  };
});

const knownWallets: { titles: Set<string> | null } = {
  titles: new Set(["Zashi", "Ywallet", "ZODL"]),
};

jest.mock("@/lib/walletTitles", () => ({
  MAX_WALLET_TITLE_LENGTH: 100,
  getKnownWalletTitles: jest.fn(async () => knownWallets.titles),
}));

const routeModule = require("@/pages/api/wallet-likes") as RouteModule;
const handler = routeModule.default;
const { getKnownWalletTitles } = require("@/lib/walletTitles") as {
  getKnownWalletTitles: jest.Mock;
};

const sha1 = (value: string) =>
  crypto.createHash("sha1").update(value).digest("hex");

const invoke = (req: MockReq) =>
  new Promise<{
    code: number;
    body: unknown;
    headers: Record<string, string | string[]>;
  }>((done) => {
    const headers: Record<string, string | string[]> = {};
    const res = {
      statusCode: 200,
      setHeader(name: string, value: string | string[]) {
        headers[name.toLowerCase()] = value;
      },
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: unknown) {
        done({ code: this.statusCode, body, headers });
        return this;
      },
    };
    void handler(req, res);
  });

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env.POSTGRES_URL = "postgres://test";
  delete process.env.WALLET_LIKES_SALT;
  delete process.env.TRUSTED_PROXY_HOPS;
  delete process.env.VERCEL;

  queries.length = 0;
  releases.length = 0;
  tallyRows = [];
  storedProofs = new Set<string>();
  currentLimitVotes = null;
  currentWalletLikes = null;
  failOnQueryFragment = null;
  failRollback = false;
  poolCreations = 0;
  knownWallets.titles = new Set(["Zashi", "Ywallet", "ZODL"]);
  getKnownWalletTitles.mockClear();
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe("wallet-likes route config and method/body guards", () => {
  it("caps request body buffering to 4kb", () => {
    expect(routeModule.config?.api?.bodyParser?.sizeLimit).toBe("4kb");
  });

  it("rejects non-POST methods with 405, Allow header, and Cache-Control: no-store", async () => {
    const r = await invoke({ method: "GET" });
    expect(r.code).toBe(405);
    expect(r.headers["allow"]).toEqual(["POST"]);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(getKnownWalletTitles).not.toHaveBeenCalled();
    expect(poolCreations).toBe(0);
  });

  it("returns 400 (not 500 TypeError) when req.body is missing, null, array, or primitive", async () => {
    const badBodies: unknown[] = [
      undefined,
      null,
      "",
      "not-json",
      42,
      true,
      ["Zashi", 1],
    ];

    for (const body of badBodies) {
      const r = await invoke({
        method: "POST",
        body,
        headers: { "x-forwarded-for": "203.0.113.5" },
      });
      expect(r.code).toBe(400);
      expect(r.body).toEqual({ message: "Invalid request body" });
      expect(r.headers["cache-control"]).toBe("no-store");
    }

    expect(getKnownWalletTitles).not.toHaveBeenCalled();
    expect(queries).toEqual([]);
  });

  it("rejects non-unit deltas and control characters in title without touching DB", async () => {
    for (const body of [
      { title: "Zashi", delta: 2 },
      { title: "Zashi", delta: -2 },
      { title: "Zashi", delta: "1" },
      { title: "Zashi", delta: Number.NaN },
      { title: "Zashi\n", delta: 1 },
      { title: "Zashi\u0000", delta: -1 },
    ]) {
      const r = await invoke({
        method: "POST",
        body,
        headers: { "x-forwarded-for": "203.0.113.5" },
      });
      expect(r.code).toBe(400);
      expect(r.headers["cache-control"]).toBe("no-store");
    }

    expect(getKnownWalletTitles).not.toHaveBeenCalled();
    expect(queries).toEqual([]);
  });
});

describe("wallet-likes client IP extraction and dedup hardening", () => {
  it("prevents vote-dedup bypass via spoofed leftmost X-Forwarded-For entries", async () => {
    const first = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "1.1.1.1, 203.0.113.5" },
    });
    expect(first.code).toBe(200);
    expect(first.headers["cache-control"]).toBe("no-store");

    const proofQuery = queries.find((q) => q.text.includes("SELECT EXISTS"));
    expect(proofQuery?.values).toEqual([sha1("203.0.113.5_Zashi")]);

    // Same real client IP with different spoofed prefix must hash identically and hit 429.
    const second = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "9.9.9.9, 8.8.8.8, 203.0.113.5" },
    });
    expect(second.code).toBe(429);
    expect(second.body).toEqual({ message: "You reviewed this in the past." });
    expect(second.headers["cache-control"]).toBe("no-store");
  });

  it("handles array X-Forwarded-For headers, whitespace, and trailing commas", async () => {
    const r = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: {
        "x-forwarded-for": ["1.1.1.1", " 203.0.113.5 ,  "],
      },
    });
    expect(r.code).toBe(200);
    const proofQuery = queries.find((q) => q.text.includes("SELECT EXISTS"));
    expect(proofQuery?.values).toEqual([sha1("203.0.113.5_Zashi")]);
  });

  it("preserves exact hash compatibility with salted single-IP proofs", async () => {
    process.env.WALLET_LIKES_SALT = "prod-salt-v1";
    const r = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "203.0.113.5" },
    });
    expect(r.code).toBe(200);
    const proofQuery = queries.find((q) => q.text.includes("SELECT EXISTS"));
    expect(proofQuery?.values).toEqual([
      sha1("prod-salt-v1:203.0.113.5_Zashi"),
    ]);
  });

  it("honors TRUSTED_PROXY_HOPS for multi-proxy deployments and 0 for direct exposure", async () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    const multiHop = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "1.1.1.1, 203.0.113.5, 10.0.0.5" },
    });
    expect(multiHop.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("203.0.113.5_Zashi")]);

    queries.length = 0;
    storedProofs.clear();
    process.env.TRUSTED_PROXY_HOPS = "0";
    process.env.VERCEL = "1";
    const direct = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: {
        "x-vercel-forwarded-for": "1.1.1.1",
        "x-forwarded-for": "2.2.2.2",
        "x-real-ip": "3.3.3.3",
      },
      socket: { remoteAddress: "::ffff:198.51.100.7" },
    });
    expect(direct.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("198.51.100.7_Zashi")]);
  });

  it("trusts x-vercel-forwarded-for only when running on Vercel", async () => {
    // Outside Vercel: ignore untrusted x-vercel-forwarded-for header.
    const nonVercel = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: {
        "x-vercel-forwarded-for": "1.1.1.1",
        "x-forwarded-for": "203.0.113.5",
      },
    });
    expect(nonVercel.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("203.0.113.5_Zashi")]);

    // On Vercel: prefer Vercel-managed x-vercel-forwarded-for over x-forwarded-for.
    queries.length = 0;
    storedProofs.clear();
    process.env.VERCEL = "1";
    const onVercel = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: {
        "x-vercel-forwarded-for": "198.51.100.9",
        "x-forwarded-for": "1.1.1.1",
      },
    });
    expect(onVercel.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("198.51.100.9_Zashi")]);
  });

  it("canonicalizes IPv4-mapped IPv6, ports, localhost ::1, and mixed-case IPv6", async () => {
    const equivalentV4 = [
      "203.0.113.5",
      "::ffff:203.0.113.5",
      "::FFFF:203.0.113.5",
      "203.0.113.5:54321",
      "[::ffff:203.0.113.5]:443",
    ];
    for (const headerIp of equivalentV4) {
      queries.length = 0;
      storedProofs.clear();
      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": headerIp },
      });
      expect(r.code).toBe(200);
      expect(
        queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
      ).toEqual([sha1("203.0.113.5_Zashi")]);
    }

    for (const localIp of ["::1", "[::1]:8080", "::ffff:127.0.0.1"]) {
      queries.length = 0;
      storedProofs.clear();
      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": localIp },
      });
      expect(r.code).toBe(200);
      expect(
        queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
      ).toEqual([sha1("127.0.0.1_Zashi")]);
    }

    for (const v6 of ["2001:DB8::1", "[2001:db8::1]:443", "2001:db8::1%eth0"]) {
      queries.length = 0;
      storedProofs.clear();
      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": v6 },
      });
      expect(r.code).toBe(200);
      expect(
        queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
      ).toEqual([sha1("2001:db8::1_Zashi")]);
    }
  });

  it("ignores non-IP garbage in X-Forwarded-For and falls back to x-real-ip or req.socket", async () => {
    const viaRealIp = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: {
        "x-forwarded-for": "unknown, not-an-ip",
        "x-real-ip": "198.51.100.12",
      },
    });
    expect(viaRealIp.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("198.51.100.12_Zashi")]);

    // req.connection is absent (deprecated in Node); req.socket must work without crashing.
    queries.length = 0;
    storedProofs.clear();
    const viaSocket = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": " , " },
      socket: { remoteAddress: "198.51.100.42" },
    });
    expect(viaSocket.code).toBe(200);
    expect(
      queries.find((q) => q.text.includes("SELECT EXISTS"))?.values,
    ).toEqual([sha1("198.51.100.42_Zashi")]);
  });

  it("fails closed on votes when no valid client IP can be determined (no 'undefined' hash)", async () => {
    const r = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "not-an-ip" },
    });
    expect(r.code).toBe(400);
    expect(r.body).toEqual({ message: "Unable to determine client IP" });
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(getKnownWalletTitles).not.toHaveBeenCalled();
    expect(queries).toEqual([]);
  });

  it("still allows tally reads (delta: 0) when no client IP headers or socket exist", async () => {
    tallyRows = [{ title: "Zashi", likes: 12 }];
    const r = await invoke({
      method: "POST",
      body: { title: "", delta: 0 },
    });
    expect(r.code).toBe(200);
    expect(r.body).toEqual({ Zashi: 12 });
    expect(r.headers["cache-control"]).toBe("no-store");
  });
});

describe("wallet-likes transaction safety, lock timeout, and tally hardening", () => {
  it("evicts the pooled client when ROLLBACK fails so broken connections are not reused", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      failOnQueryFragment = {
        fragment: "SELECT votes",
        error: new Error("socket closed"),
      };
      failRollback = true;

      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": "203.0.113.5" },
      });

      expect(r.code).toBe(500);
      expect(releases).toHaveLength(1);
      expect(releases[0]).toHaveBeenCalledWith(true);
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("evicts the pooled client and skips ROLLBACK when BEGIN itself fails", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      failOnQueryFragment = {
        fragment: "BEGIN",
        error: new Error("connection terminated"),
      };

      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": "203.0.113.5" },
      });

      expect(r.code).toBe(500);
      expect(queries.some((q) => q.text === "ROLLBACK")).toBe(false);
      expect(releases).toHaveLength(1);
      expect(releases[0]).toHaveBeenCalledWith(true);
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("returns 503 (not 500) and cleanly releases the client on PostgreSQL lock_timeout (55P03)", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const lockErr = Object.assign(new Error("canceling statement due to lock timeout"), {
        code: "55P03",
      });
      failOnQueryFragment = {
        fragment: "pg_advisory_xact_lock",
        error: lockErr,
      };

      const r = await invoke({
        method: "POST",
        body: { title: "Zashi", delta: 1 },
        headers: { "x-forwarded-for": "203.0.113.5" },
      });

      expect(r.code).toBe(503);
      expect(r.body).toEqual({ message: "Ratings are temporarily unavailable." });
      expect(r.headers["cache-control"]).toBe("no-store");
      expect(queries.some((q) => q.text === "ROLLBACK")).toBe(true);
      expect(releases).toHaveLength(1);
      expect(releases[0]).toHaveBeenCalledWith();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("coerces string numeric counts from pg instead of concatenating strings", async () => {
    currentLimitVotes = "2";
    currentWalletLikes = "9";

    const r = await invoke({
      method: "POST",
      body: { title: "Zashi", delta: 1 },
      headers: { "x-forwarded-for": "203.0.113.5" },
    });

    expect(r.code).toBe(200);
    expect(r.body).toEqual({ message: "Like updated successfully", likes: 10 });
  });

  it("does not mutate Object.prototype if unfiltered tally contains a legacy __proto__ row", async () => {
    knownWallets.titles = null;
    tallyRows = [
      { title: "Zashi", likes: 5 },
      { title: "__proto__", likes: 1 },
    ];

    const r = await invoke({
      method: "POST",
      body: { title: "", delta: 0 },
    });

    expect(r.code).toBe(200);
    expect(Object.getPrototypeOf(r.body)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((r.body as Record<string, unknown>).Zashi).toBe(5);
  });
});
