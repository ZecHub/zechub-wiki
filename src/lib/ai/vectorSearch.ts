import "server-only";

import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  getOpenAIClient,
  hasOpenAIApiKey,
} from "./openai";
import { hasSupabaseEnv } from "./env";
import { getSupabaseAdminClient } from "./supabase";
import type { RetrievedDocChunk } from "./types";

const DEFAULT_TOP_K = 5;

const SIMILARITY_THRESHOLD = 0.45;

export const CACHE_RETRY_BACKOFF_MS = 30_000;

interface CachedEmbedding {
  id: string;
  embedding: Float32Array;
}

interface GlobalCache {
  data: CachedEmbedding[] | null;
  promise: Promise<CachedEmbedding[]> | null;
  retryAfter: number;
}

const g = globalThis as typeof globalThis & { __zechubEmbCache?: GlobalCache };
if (!g.__zechubEmbCache) {
  g.__zechubEmbCache = { data: null, promise: null, retryAfter: 0 };
} else if (typeof g.__zechubEmbCache.retryAfter !== "number") {
  g.__zechubEmbCache.retryAfter = 0;
}
const _cache = g.__zechubEmbCache;

/** Test-only: clears the in-memory embedding cache and retry cooldown. */
export function __resetEmbeddingCache(): void {
  _cache.data = null;
  _cache.promise = null;
  _cache.retryAfter = 0;
}

function parseEmbedding(raw: unknown): Float32Array | null {
  let arr: unknown = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(arr) || arr.length !== EMBEDDING_DIMENSIONS) {
    return null;
  }
  const vec = new Float32Array(EMBEDDING_DIMENSIONS);
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    const n = arr[i];
    if (typeof n !== "number" || !Number.isFinite(n)) {
      return null;
    }
    vec[i] = n;
  }
  return vec;
}

async function loadEmbeddingCache(
  supabase: ReturnType<typeof getSupabaseAdminClient>
): Promise<CachedEmbedding[]> {
  if (_cache.data) return _cache.data;
  if (_cache.promise) return _cache.promise;
  if (Date.now() < _cache.retryAfter) return [];

  const loadStart = Date.now();
  console.log("[vectorSearch] cache: loading all embeddings from Supabase...");

  // Do not commit empty or truncated page loads to _cache.data, and always clear
  // _cache.promise on settlement so a transient Supabase error or network blip
  // cannot permanently poison or lock out the warm instance.
  const pending: Promise<CachedEmbedding[]> = (async () => {
    const chunks: CachedEmbedding[] = [];
    const PAGE_SIZE = 1000;
    let page = 0;
    let skipped = 0;

    try {
      while (true) {
        const { data, error } = await supabase
          .from("docs_embeddings")
          .select("id, embedding")
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

        if (error) {
          console.error("[vectorSearch] cache: fetch error:", error.message);
          _cache.retryAfter = Date.now() + CACHE_RETRY_BACKOFF_MS;
          return [];
        }
        if (!data || data.length === 0) break;

        for (const row of data) {
          const vec = parseEmbedding(row.embedding);
          if (vec) {
            chunks.push({ id: row.id as string, embedding: vec });
          } else {
            skipped++;
          }
        }

        page++;
        if (data.length < PAGE_SIZE) break;
      }
    } catch (err) {
      console.error("[vectorSearch] cache: unexpected load error:", err);
      _cache.retryAfter = Date.now() + CACHE_RETRY_BACKOFF_MS;
      return [];
    }

    if (skipped > 0) {
      console.warn(`[vectorSearch] cache: skipped ${skipped} invalid embedding row(s)`);
    }

    if (chunks.length === 0) {
      console.warn("[vectorSearch] cache: no valid embeddings loaded; retrying after backoff");
      _cache.retryAfter = Date.now() + CACHE_RETRY_BACKOFF_MS;
      return [];
    }

    console.log(
      `[vectorSearch] cache: loaded ${chunks.length} embeddings in ${Date.now() - loadStart}ms`
    );
    _cache.data = chunks;
    _cache.retryAfter = 0;
    return chunks;
  })().finally(() => {
    if (_cache.promise === pending) {
      _cache.promise = null;
    }
  });

  _cache.promise = pending;
  return pending;
}

function cosineSimilarity(a: Float32Array, b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return Number.isFinite(denom) && denom > 0 ? dot / denom : 0;
}

async function searchDocsJS(
  queryEmbedding: number[],
  topK: number,
  matchPath: string | null,
  supabase: ReturnType<typeof getSupabaseAdminClient>
): Promise<RetrievedDocChunk[]> {
  const t0 = Date.now();
  const cache = await loadEmbeddingCache(supabase);

  if (cache.length === 0) {
    console.error("[vectorSearch] JS search: cache empty — no embeddings loaded");
    return [];
  }

  const scored = cache.map(({ id, embedding }) => ({
    id,
    similarity: cosineSimilarity(embedding, queryEmbedding),
  }));

  scored.sort((a, b) => b.similarity - a.similarity);
  const topScored = scored.slice(0, topK * 3);
  const candidates = topScored.map((s) => s.id);
  const simMap = new Map(topScored.map((s) => [s.id, s.similarity]));

  console.log(
    `[vectorSearch] JS cosine computed in ${Date.now() - t0}ms | top similarity=${scored[0]?.similarity.toFixed(3)}`
  );

  const { data: fullRows, error } = await supabase
    .from("docs_embeddings")
    .select("id, content, metadata")
    .in("id", candidates);

  if (error || !fullRows) {
    console.error("[vectorSearch] JS search: full row fetch error:", error?.message);
    return [];
  }

  let results: RetrievedDocChunk[] = fullRows.map((row: Record<string, unknown>) => ({
    id: row.id as string,
    content: row.content as string,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    similarity: simMap.get(row.id as string) ?? 0,
  }));

  if (matchPath) {
    const filtered = results.filter(
      (r) => r.metadata?.path === matchPath || r.metadata?.url === matchPath
    );
    results = filtered.length > 0 ? filtered : results;
  }

  return results.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
}

function extractDocPath(pageUrl: string): string | null {
  try {
    const { pathname } = new URL(pageUrl);
    const clean = pathname.replace(/^\/+/, "").trim();
    return clean || null;
  } catch {
    return null;
  }
}

interface MatchDocsRpcRow {
  id: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

export interface SearchDocsResult {
  chunks: RetrievedDocChunk[];
  searchAvailable: boolean | null;
  outOfScope: boolean;
}

// Pre-warm the embedding cache as soon as this module is first imported.
(function prewarm() {
  if (_cache.data || _cache.promise) return;
  // Skip when Supabase creds are absent (e.g. `next build` without secrets, or
  // a deploy where the AI assistant is disabled) — importing this module must
  // never throw or hit the network.
  if (!hasSupabaseEnv()) return;
  const supabase = getSupabaseAdminClient();
  loadEmbeddingCache(supabase).catch((err) =>
    console.error("[vectorSearch] prewarm failed:", err)
  );
})();

export async function searchDocs(
  query: string,
  pageUrl?: string
): Promise<SearchDocsResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { chunks: [], searchAvailable: true, outOfScope: false };
  }

  if (!hasOpenAIApiKey()) {
    console.warn("[vectorSearch] OPENAI_API_KEY missing; skipping semantic search");
    return { chunks: [], searchAvailable: null, outOfScope: false };
  }

  if (!hasSupabaseEnv()) {
    console.warn("[vectorSearch] Supabase env missing; skipping semantic search");
    return { chunks: [], searchAvailable: null, outOfScope: false };
  }

  let queryEmbedding: number[];
  const embedStart = Date.now();
  try {
    const openai = getOpenAIClient();
    const embeddingRes = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: trimmed,
      dimensions: EMBEDDING_DIMENSIONS,
    });
    const vec = embeddingRes.data[0]?.embedding;
    if (!Array.isArray(vec) || vec.length !== EMBEDDING_DIMENSIONS) {
      console.error("[vectorSearch] invalid embedding vector returned from OpenAI");
      return { chunks: [], searchAvailable: null, outOfScope: false };
    }
    queryEmbedding = vec;
    console.log(`[vectorSearch] embedding ok — ${Date.now() - embedStart}ms`);
  } catch (err) {
    console.error(`[vectorSearch] embedding failed (${Date.now() - embedStart}ms):`, err);
    return { chunks: [], searchAvailable: null, outOfScope: false };
  }

  const supabase = getSupabaseAdminClient();
  const docPath = pageUrl ? extractDocPath(pageUrl) : null;
  const searchStart = Date.now();

  // Primary: JS brute-force cosine (bypasses potentially misconfigured IVFFlat index)
  console.log(`[vectorSearch] JS search | match_path=${docPath ?? "null (all docs)"}`);
  try {
    const chunks = await searchDocsJS(queryEmbedding, DEFAULT_TOP_K, docPath, supabase);
    const elapsed = Date.now() - searchStart;

    if (chunks.length > 0) {
      const topSim = chunks[0].similarity;
      const outOfScope = topSim < SIMILARITY_THRESHOLD;

      console.log(
        `[vectorSearch] search ok (JS) — ${elapsed}ms | chunks=${chunks.length}` +
        ` | top similarity=${topSim.toFixed(3)} | outOfScope=${outOfScope}` +
        (outOfScope ? "" : ` | sources=[${chunks.map((c) => c.metadata?.path ?? "?").join(", ")}]`)
      );

      if (outOfScope) {
        return { chunks: [], searchAvailable: true, outOfScope: true };
      }
      return { chunks, searchAvailable: true, outOfScope: false };
    }

    console.log("[vectorSearch] JS returned 0 chunks, trying SQL RPC fallback...");
  } catch (err) {
    console.error("[vectorSearch] JS search error:", err);
  }

  // Fallback: SQL RPC (works correctly after running sql/fix_ivfflat.sql)
  try {
    const { data, error } = await supabase.rpc("match_docs_embeddings", {
      query_embedding: `[${queryEmbedding.join(",")}]`,
      match_count: DEFAULT_TOP_K,
      match_path: docPath,
    });

    if (error) {
      console.error("[vectorSearch] RPC error:", error.message);
      return { chunks: [], searchAvailable: null, outOfScope: false };
    }

    const chunks = ((data ?? []) as MatchDocsRpcRow[]).map((row) => ({
      id: row.id,
      content: row.content,
      metadata: row.metadata ?? {},
      similarity: row.similarity ?? 0,
    }));

    const topSim = chunks[0]?.similarity ?? 0;
    const outOfScope = chunks.length > 0 && topSim < SIMILARITY_THRESHOLD;

    console.log(
      `[vectorSearch] search ok (RPC) — ${Date.now() - searchStart}ms | chunks=${chunks.length}` +
      (chunks.length > 0 ? ` | top similarity=${topSim.toFixed(3)} | outOfScope=${outOfScope}` : " | no matches")
    );

    if (outOfScope) {
      return { chunks: [], searchAvailable: true, outOfScope: true };
    }
    return { chunks, searchAvailable: true, outOfScope: false };
  } catch (err) {
    console.error("[vectorSearch] RPC unexpected error:", err);
    return { chunks: [], searchAvailable: null, outOfScope: false };
  }
}
