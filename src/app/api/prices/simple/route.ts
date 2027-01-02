import { NextRequest, NextResponse } from "next/server";
import { ALLOWED_COINGECKO_NAMES } from "@/lib/chart/coingeckoNames";
import { DAO_PRICE_IDS } from "@/lib/chart/coingeckoDaoIds";

// Same-origin proxy for CoinGecko's simple/price endpoint. Keeps the API key
// server-side (out of the browser) and stops the visitor's browser from
// contacting api.coingecko.com directly (which leaked "this browser is on a
// Zcash tool/page now" to CoinGecko).
//
// Hardened against cache-busting fan-out (an attacker varying query strings to
// force many distinct upstream calls and burn the CoinGecko key/rate limit):
//   - VALUE allow-lists, not just param names: ids is locked to the two sets
//     the app actually queries (`zcash` alone, or the fixed DAO treasury set
//     from src/lib/chart/coingeckoDaoIds.ts; no other subset or mix);
//     vs_currencies to usd/btc; booleans to true/false; `names` to the coins
//     the Metric card shows (src/lib/chart/coingeckoNames.ts).
//   - A process-local memo keyed by the CANONICAL query (params sorted) with a
//     60s TTL, an in-flight promise per key to coalesce concurrent misses, a
//     key cap sized to the whole allowed key space, and last-good served on
//     upstream failure.
const CG_BASE = "https://api.coingecko.com/api/v3/simple/price";
// The only `ids` values queried in-app, each a whole canonical set.
const ALLOWED_ID_SETS = new Set(["zcash", DAO_PRICE_IDS]);
const ALLOWED_VS = new Set(["usd", "btc"]);
const BOOL = new Set(["true", "false"]);
const BOOL_PARAMS = [
  "include_market_cap",
  "include_24hr_vol",
  "include_24hr_change",
  "include_last_updated_at", // lets the DAO chart date prices CoinGecko froze
];
const CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";
const STALE_CACHE_CONTROL = "public, s-maxage=30";
const MEMO_TTL_MS = 60_000;
const FAIL_BACKOFF_MS = 30_000;
// Must cover the whole allowed key space, or an attacker cycling through more
// valid shapes than the cap evicts every entry before reuse and each request
// misses again. Space: ids (absent|zcash|DAO set) × names (absent + ≤15
// single names) × vs_currencies (3) × booleans (2^4) = 3 × 16 × 3 × 16 = 2304.
// Entries are small.
const MEMO_MAX_KEYS = 4096;

type Entry = { at: number; data: unknown; retryAfter?: number };
const memo = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function csv(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function bad(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const out = new URLSearchParams();

  const idsRaw = sp.get("ids");
  if (idsRaw != null) {
    const ids = [...new Set(csv(idsRaw))].sort().join(",");
    if (!ALLOWED_ID_SETS.has(ids)) return bad("invalid ids");
    out.set("ids", ids);
  }

  const namesRaw = sp.get("names");
  if (namesRaw != null) {
    // Single allowed coin name only: Metric.tsx requests one coin at a time,
    // and accepting comma-separated subsets expands N names into 2^N - 1 valid
    // keys (exceeding MEMO_MAX_KEYS and letting a caller evict the whole memo
    // to force upstream CoinGecko calls).
    const name = namesRaw.trim().toLowerCase();
    if (!ALLOWED_COINGECKO_NAMES.has(name)) return bad("invalid names");
    out.set("names", name);
  }

  const vsRaw = sp.get("vs_currencies");
  if (vsRaw != null) {
    const vs = [...new Set(csv(vsRaw))];
    if (!vs.length || vs.some((c) => !ALLOWED_VS.has(c)))
      return bad("invalid vs_currencies");
    out.set("vs_currencies", vs.sort().join(","));
  }

  for (const key of BOOL_PARAMS) {
    const v = sp.get(key);
    if (v == null) continue;
    if (!BOOL.has(v)) return bad(`invalid ${key}`);
    // "false" is CoinGecko's default: drop it so it shares a key with absent.
    if (v === "true") out.set(key, v);
  }

  if (!out.has("vs_currencies")) out.set("vs_currencies", "usd");
  if (!out.has("ids") && !out.has("names")) return bad("missing ids or names");

  // Canonical cache key (params sorted) so equivalent requests share an entry.
  const canonical = [...out.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  const now = Date.now();
  const cached = memo.get(canonical);
  if (cached && now - cached.at < MEMO_TTL_MS) {
    return NextResponse.json(cached.data, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  }
  if (cached?.retryAfter != null && now < cached.retryAfter) {
    return NextResponse.json(cached.data, {
      headers: { "Cache-Control": STALE_CACHE_CONTROL },
    });
  }

  const fetchOnce = async () => {
    const headers: Record<string, string> = { accept: "application/json" };
    const apiKey = process.env.COINGECKO_API_KEY;
    if (apiKey) headers["x-cg-demo-api-key"] = apiKey;
    const upstream = await fetch(`${CG_BASE}?${out.toString()}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
    return upstream.json();
  };

  try {
    let p = inflight.get(canonical);
    if (!p) {
      p = fetchOnce().finally(() => inflight.delete(canonical));
      inflight.set(canonical, p);
    }
    const data = await p;
    memo.delete(canonical); // re-insert so freshest entries sit at the tail
    memo.set(canonical, { at: Date.now(), data });
    if (memo.size > MEMO_MAX_KEYS) {
      const oldest = memo.keys().next().value;
      if (oldest !== undefined) memo.delete(oldest);
    }
    return NextResponse.json(data, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  } catch {
    // Serve last-good and pause retries rather than hammering CoinGecko during
    // an outage/429.
    if (cached) {
      cached.retryAfter = Date.now() + FAIL_BACKOFF_MS;
      return NextResponse.json(cached.data, {
        headers: { "Cache-Control": STALE_CACHE_CONTROL },
      });
    }
    return NextResponse.json(
      { error: "upstream unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
