/**
 * @jest-environment node
 */
jest.mock("@/lib/ai/openai", () => {
  const create = jest.fn();
  return {
    EMBEDDING_MODEL: "text-embedding-3-large",
    EMBEDDING_DIMENSIONS: 1536,
    hasOpenAIApiKey: jest.fn(() => true),
    getOpenAIClient: jest.fn(() => ({
      embeddings: { create },
    })),
    __mockEmbeddingsCreate: create,
  };
});

jest.mock("@/lib/ai/env", () => ({
  hasSupabaseEnv: jest.fn(() => false),
}));

jest.mock("@/lib/ai/supabase", () => ({
  getSupabaseAdminClient: jest.fn(),
}));

import * as openaiMod from "@/lib/ai/openai";
import { hasSupabaseEnv } from "@/lib/ai/env";
import { getSupabaseAdminClient } from "@/lib/ai/supabase";
import {
  CACHE_RETRY_BACKOFF_MS,
  __resetEmbeddingCache,
  searchDocs,
} from "@/lib/ai/vectorSearch";

const EMBEDDING_DIMENSIONS = openaiMod.EMBEDDING_DIMENSIONS;
const mockEmbeddingsCreate = (
  openaiMod as typeof openaiMod & { __mockEmbeddingsCreate: jest.Mock }
).__mockEmbeddingsCreate;
const mockHasOpenAIApiKey = jest.mocked(openaiMod.hasOpenAIApiKey);
const mockHasSupabaseEnv = jest.mocked(hasSupabaseEnv);
const mockGetSupabaseAdminClient = jest.mocked(getSupabaseAdminClient);

function unitVec(activeIndex: number): number[] {
  const v = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  v[activeIndex] = 1;
  return v;
}

type RangeHandler = (
  from: number,
  to: number
) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;

type InHandler = (
  col: string,
  ids: string[]
) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;

type RpcHandler = (
  fn: string,
  params: Record<string, unknown>
) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;

function makeSupabaseMock(handlers: {
  range: RangeHandler;
  inIds?: InHandler;
  rpc?: RpcHandler;
}) {
  const rangeMock = jest.fn(handlers.range);
  const inMock = jest.fn(
    handlers.inIds ?? (async () => ({ data: [], error: null }))
  );
  const rpcMock = jest.fn(
    handlers.rpc ?? (async () => ({ data: [], error: null }))
  );

  const client = {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        range: rangeMock,
        in: inMock,
      })),
    })),
    rpc: rpcMock,
  } as unknown as ReturnType<typeof getSupabaseAdminClient>;

  return { client, rangeMock, inMock, rpcMock };
}

let logSpy: jest.SpyInstance;
let warnSpy: jest.SpyInstance;
let errorSpy: jest.SpyInstance;

beforeEach(() => {
  __resetEmbeddingCache();
  mockEmbeddingsCreate.mockReset();
  mockHasOpenAIApiKey.mockReset().mockReturnValue(true);
  mockHasSupabaseEnv.mockReset().mockReturnValue(true);
  mockGetSupabaseAdminClient.mockReset();

  mockEmbeddingsCreate.mockResolvedValue({
    data: [{ embedding: unitVec(0) }],
  });

  logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
  warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logSpy.mockRestore();
  warnSpy.mockRestore();
  errorSpy.mockRestore();
  jest.restoreAllMocks();
});

describe("vectorSearch", () => {
  it("skips OpenAI and degrades gracefully when Supabase env is missing", async () => {
    mockHasSupabaseEnv.mockReturnValue(false);
    mockGetSupabaseAdminClient.mockImplementation(() => {
      throw new Error("Missing required environment variable: SUPABASE_URL");
    });

    const result = await searchDocs("What is Zcash?");

    expect(result).toEqual({
      chunks: [],
      searchAvailable: null,
      outOfScope: false,
    });
    expect(mockEmbeddingsCreate).not.toHaveBeenCalled();
    expect(mockGetSupabaseAdminClient).not.toHaveBeenCalled();
  });

  it("returns empty available result for blank queries without hitting APIs", async () => {
    const result = await searchDocs("   \n\t  ");

    expect(result).toEqual({
      chunks: [],
      searchAvailable: true,
      outOfScope: false,
    });
    expect(mockEmbeddingsCreate).not.toHaveBeenCalled();
    expect(mockGetSupabaseAdminClient).not.toHaveBeenCalled();
  });

  it("degrades gracefully when OpenAI returns a wrong-dimension embedding", async () => {
    mockEmbeddingsCreate.mockResolvedValueOnce({
      data: [{ embedding: [0.1, 0.2] }],
    });

    const result = await searchDocs("What is Orchard?");

    expect(result).toEqual({
      chunks: [],
      searchAvailable: null,
      outOfScope: false,
    });
    expect(mockGetSupabaseAdminClient).not.toHaveBeenCalled();
  });

  it("does not permanently poison cache on page-0 Supabase error, backs off, and recovers", async () => {
    let now = 1_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let failLoads = true;
    const { client, rangeMock } = makeSupabaseMock({
      range: async () => {
        if (failLoads) {
          return { data: null, error: { message: "connection timeout" } };
        }
        return {
          data: [{ id: "doc-1", embedding: unitVec(0) }],
          error: null,
        };
      },
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Shielded pools keep ZEC private.",
          metadata: { path: "using-zcash/shielded-pools.md" },
        })),
        error: null,
      }),
      rpc: async () => ({ data: null, error: { message: "rpc unavailable" } }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    // 1. Initial load fails on page 0 -> degrades cleanly via RPC fallback.
    const first = await searchDocs("How do shielded pools work?");
    expect(first).toEqual({
      chunks: [],
      searchAvailable: null,
      outOfScope: false,
    });
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // 2. Within retry backoff window -> does not re-hammer Supabase.
    now += CACHE_RETRY_BACKOFF_MS - 1_000;
    failLoads = false;
    await searchDocs("How do shielded pools work?");
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // 3. After backoff elapses -> retries, populates cache, and serves results.
    now += 1_000;
    const recovered = await searchDocs("How do shielded pools work?");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(recovered.searchAvailable).toBe(true);
    expect(recovered.outOfScope).toBe(false);
    expect(recovered.chunks).toHaveLength(1);
    expect(recovered.chunks[0].id).toBe("doc-1");

    // 4. Subsequent queries reuse the populated cache without re-reading pages.
    const cached = await searchDocs("How do shielded pools work?");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(cached.chunks[0].id).toBe("doc-1");
  });

  it("refuses to cache a truncated corpus when a later page fails, then loads all pages on recovery", async () => {
    let now = 2_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    // Page 0 has 1,000 orthogonal embeddings; the actual match lives on page 1.
    const page0Rows = Array.from({ length: 1000 }, (_, i) => ({
      id: `p0-${i}`,
      embedding: unitVec(1),
    }));
    const page1Rows = [{ id: "p1-match", embedding: unitVec(0) }];

    let failPage1 = true;
    const { client, rangeMock, rpcMock } = makeSupabaseMock({
      range: async (from) => {
        if (from === 0) return { data: page0Rows, error: null };
        if (failPage1) {
          return { data: null, error: { message: "statement timeout" } };
        }
        return { data: page1Rows, error: null };
      },
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: id === "p1-match" ? "Page 1 matching article." : "Unrelated",
          metadata: { path: `docs/${id}.md` },
        })),
        error: null,
      }),
      rpc: async () => ({
        data: [
          {
            id: "rpc-fallback",
            content: "Fallback RPC result.",
            metadata: { path: "docs/rpc.md" },
            similarity: 0.9,
          },
        ],
        error: null,
      }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    // During partial outage, JS cache is NOT committed as page-0-only; falls back to RPC.
    const duringOutage = await searchDocs("Query matching page 1");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(duringOutage.chunks[0].id).toBe("rpc-fallback");

    // After backoff elapses and page 1 recovers, full 2-page corpus loads and matches page 1.
    failPage1 = false;
    now += CACHE_RETRY_BACKOFF_MS;
    const afterRecovery = await searchDocs("Query matching page 1");
    expect(rangeMock).toHaveBeenCalledTimes(4);
    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(afterRecovery.outOfScope).toBe(false);
    expect(afterRecovery.chunks[0].id).toBe("p1-match");
  });

  it("clears in-flight promise after a thrown network error so later requests recover", async () => {
    let now = 3_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let throwError = true;
    const { client, rangeMock } = makeSupabaseMock({
      range: async () => {
        if (throwError) {
          throw new Error("ECONNRESET");
        }
        return {
          data: [{ id: "doc-recovered", embedding: unitVec(0) }],
          error: null,
        };
      },
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Recovered content.",
          metadata: { path: "using-zcash/recovered.md" },
        })),
        error: null,
      }),
      rpc: async () => ({ data: null, error: { message: "network down" } }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    const failed = await searchDocs("Test network failure");
    expect(failed).toEqual({
      chunks: [],
      searchAvailable: null,
      outOfScope: false,
    });
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // Must not remain stuck on the rejected promise once backoff passes.
    throwError = false;
    now += CACHE_RETRY_BACKOFF_MS;
    const recovered = await searchDocs("Test network failure");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(recovered.searchAvailable).toBe(true);
    expect(recovered.chunks[0].id).toBe("doc-recovered");
  });

  it("skips malformed embedding rows without aborting valid rows", async () => {
    const nonFiniteVec = unitVec(0);
    nonFiniteVec[5] = Number.NaN;

    const { client } = makeSupabaseMock({
      range: async () => ({
        data: [
          { id: "bad-json", embedding: "{not valid json" },
          { id: "wrong-dim", embedding: [1, 2, 3] },
          { id: "nan-vec", embedding: nonFiniteVec },
          { id: "good-str", embedding: JSON.stringify(unitVec(0)) },
        ],
        error: null,
      }),
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Valid doc from JSON string embedding.",
          metadata: { path: "using-zcash/valid.md" },
        })),
        error: null,
      }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    const result = await searchDocs("Query with corrupted sibling rows");
    expect(result.searchAvailable).toBe(true);
    expect(result.outOfScope).toBe(false);
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].id).toBe("good-str");
  });

  it("does not permanently cache an empty docs_embeddings table", async () => {
    let now = 4_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let populated = false;
    const { client, rangeMock } = makeSupabaseMock({
      range: async () => ({
        data: populated ? [{ id: "doc-new", embedding: unitVec(0) }] : [],
        error: null,
      }),
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Freshly indexed doc.",
          metadata: { path: "using-zcash/new.md" },
        })),
        error: null,
      }),
      rpc: async () => ({ data: [], error: null }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    const emptyRes = await searchDocs("During reindex");
    expect(emptyRes.chunks).toEqual([]);
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // Still backed off before retry window expires.
    populated = true;
    now += CACHE_RETRY_BACKOFF_MS - 500;
    await searchDocs("Still in backoff");
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // Retries and caches once table is populated and backoff elapses.
    now += 500;
    const loadedRes = await searchDocs("After reindex");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(loadedRes.chunks).toHaveLength(1);
    expect(loadedRes.chunks[0].id).toBe("doc-new");
  });

  it("coalesces concurrent cold-start requests onto one Supabase load (both success and failure)", async () => {
    let now = 5_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let rejectFirst!: (err: Error) => void;
    const failingPromise = new Promise<{ data: null; error: null }>((_, rej) => {
      rejectFirst = rej;
    });

    let resolveSecond!: (value: { data: unknown[]; error: null }) => void;
    const succeedingPromise = new Promise<{ data: unknown[]; error: null }>((r) => {
      resolveSecond = r;
    });

    let attempt = 0;
    const { client, rangeMock } = makeSupabaseMock({
      range: () => {
        attempt += 1;
        return attempt === 1 ? failingPromise : succeedingPromise;
      },
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Shared doc.",
          metadata: { path: "using-zcash/shared.md" },
        })),
        error: null,
      }),
      rpc: async () => ({ data: null, error: { message: "rpc down" } }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    // Concurrent requests during a failing load coalesce and degrade cleanly.
    const f1 = searchDocs("Concurrent failing 1");
    const f2 = searchDocs("Concurrent failing 2");
    await new Promise((r) => setTimeout(r, 10));
    expect(rangeMock).toHaveBeenCalledTimes(1);
    rejectFirst(new Error("socket hang up"));
    const [fr1, fr2] = await Promise.all([f1, f2]);
    expect(fr1).toEqual({ chunks: [], searchAvailable: null, outOfScope: false });
    expect(fr2).toEqual({ chunks: [], searchAvailable: null, outOfScope: false });

    // After backoff elapses, concurrent requests coalesce onto one successful load.
    now += CACHE_RETRY_BACKOFF_MS;
    const p1 = searchDocs("First concurrent query");
    const p2 = searchDocs("Second concurrent query");
    await new Promise((r) => setTimeout(r, 10));
    expect(rangeMock).toHaveBeenCalledTimes(2);
    resolveSecond({
      data: [{ id: "doc-shared", embedding: unitVec(0) }],
      error: null,
    });
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(r1.chunks[0].id).toBe("doc-shared");
    expect(r2.chunks[0].id).toBe("doc-shared");
  });

  it("flags low-similarity queries as outOfScope and prefers matching pageUrl", async () => {
    const { client } = makeSupabaseMock({
      range: async () => ({
        data: [
          { id: "doc-a", embedding: unitVec(0) },
          { id: "doc-b", embedding: unitVec(0) },
        ],
        error: null,
      }),
      inIds: async () => ({
        data: [
          {
            id: "doc-a",
            content: "General overview",
            metadata: { path: "start-here/overview" },
          },
          {
            id: "doc-b",
            content: "Wallets guide",
            metadata: { path: "using-zcash/wallets" },
          },
        ],
        error: null,
      }),
    });
    mockGetSupabaseAdminClient.mockReturnValue(client);

    const scoped = await searchDocs(
      "Which wallets support unified addresses?",
      "https://zechub.wiki/using-zcash/wallets"
    );
    expect(scoped.outOfScope).toBe(false);
    expect(scoped.chunks.map((c) => c.id)).toEqual(["doc-b"]);

    // Orthogonal query vector -> similarity 0 < 0.45 -> outOfScope: true.
    mockEmbeddingsCreate.mockResolvedValueOnce({
      data: [{ embedding: unitVec(2) }],
    });
    const oos = await searchDocs("Best pasta recipe?");
    expect(oos).toEqual({
      chunks: [],
      searchAvailable: true,
      outOfScope: true,
    });
  });

  it("recovers cleanly if cold-start prewarm fails on module import", async () => {
    let now = 6_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let failPrewarm = true;
    const { client, rangeMock } = makeSupabaseMock({
      range: async () => {
        if (failPrewarm) {
          return { data: null, error: { message: "cold-start transient" } };
        }
        return {
          data: [{ id: "doc-after-prewarm", embedding: unitVec(0) }],
          error: null,
        };
      },
      inIds: async (_col, ids) => ({
        data: ids.map((id) => ({
          id,
          content: "Recovered after failed prewarm.",
          metadata: { path: "using-zcash/prewarm.md" },
        })),
        error: null,
      }),
    });
    mockHasSupabaseEnv.mockReturnValue(true);
    mockGetSupabaseAdminClient.mockReturnValue(client);

    let isolatedSearchDocs!: typeof searchDocs;
    await jest.isolateModulesAsync(async () => {
      const mod = await import("@/lib/ai/vectorSearch");
      isolatedSearchDocs = mod.searchDocs;
    });

    // Wait a tick for the prewarm load to settle.
    await new Promise((r) => setTimeout(r, 10));
    expect(rangeMock).toHaveBeenCalledTimes(1);

    // After backoff elapses, a query must retry and recover cleanly.
    failPrewarm = false;
    now += CACHE_RETRY_BACKOFF_MS;
    const res = await isolatedSearchDocs("Did prewarm poison the cache?");
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(res.searchAvailable).toBe(true);
    expect(res.chunks[0].id).toBe("doc-after-prewarm");
  });
});
