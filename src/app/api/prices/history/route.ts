import { NextRequest, NextResponse } from "next/server";

const CG_BASE = "https://api.coingecko.com/api/v3/coins/zcash/market_chart";
const ALLOWED_DAYS = new Set(["7", "30"]);
const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=900";
const STALE_CACHE_CONTROL = "public, s-maxage=60";
const NO_STORE = "no-store";
const MEMO_TTL_MS = 300_000;
const MEMO_MAX_STALE_MS = 6 * 60 * 60_000;
const STALE_FAIL_BACKOFF_MS = 60_000;
const COLD_FAIL_BACKOFF_MS = 30_000;

type Entry = { at: number; data: unknown; retryAfter?: number };
const memo = new Map<string, Entry>();
const failedUntil = new Map<string, number>();
const inflight = new Map<string, Promise<unknown>>();

function bad(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": NO_STORE } },
  );
}

function unavailable() {
  return NextResponse.json(
    { error: "upstream unavailable" },
    { status: 502, headers: { "Cache-Control": NO_STORE } },
  );
}

function isValidPricePoint(point: unknown): boolean {
  return (
    Array.isArray(point) &&
    point.length >= 2 &&
    typeof point[0] === "number" &&
    Number.isFinite(point[0]) &&
    point[0] > 0 &&
    typeof point[1] === "number" &&
    Number.isFinite(point[1]) &&
    point[1] > 0
  );
}

// Validate the upstream CoinGecko market_chart payload before caching so a
// soft-error 200 or empty/malformed body never poisons memo or overwrites the
// last-good price series.
function isValidPriceHistory(payload: unknown): boolean {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return false;
  }
  const prices = (payload as { prices?: unknown }).prices;
  return Array.isArray(prices) && prices.length > 0 && prices.every(isValidPricePoint);
}

function isUsableStale(entry: Entry | undefined, now: number): entry is Entry {
  return entry !== undefined && now - entry.at < MEMO_MAX_STALE_MS;
}

export async function GET(req: NextRequest) {
  const daysParams = req.nextUrl.searchParams.getAll("days");
  if (daysParams.length > 1) return bad("invalid days");
  const days = daysParams[0] ?? "7";
  if (!ALLOWED_DAYS.has(days)) return bad("invalid days");

  const now = Date.now();
  const cached = memo.get(days);
  if (cached && now - cached.at < MEMO_TTL_MS) {
    return NextResponse.json(cached.data, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  }

  const usableStale = isUsableStale(cached, now) ? cached : undefined;
  if (cached && !usableStale) {
    memo.delete(days);
  }
  if (usableStale?.retryAfter != null && now < usableStale.retryAfter) {
    return NextResponse.json(usableStale.data, {
      headers: { "Cache-Control": STALE_CACHE_CONTROL },
    });
  }

  if (!usableStale) {
    const retryAt = failedUntil.get(days);
    if (retryAt != null && now < retryAt) {
      return unavailable();
    }
  }

  const fetchOnce = async () => {
    const headers: Record<string, string> = { accept: "application/json" };
    const apiKey = process.env.COINGECKO_API_KEY?.trim();
    if (apiKey) headers["x-cg-demo-api-key"] = apiKey;
    const upstream = await fetch(
      `${CG_BASE}?vs_currency=usd&days=${days}&interval=daily`,
      {
        headers,
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
    const data: unknown = await upstream.json();
    if (!isValidPriceHistory(data)) {
      throw new Error("invalid upstream price history payload");
    }
    return data;
  };

  try {
    let request = inflight.get(days);
    if (!request) {
      request = fetchOnce()
        .then((data) => {
          memo.set(days, { at: Date.now(), data });
          failedUntil.delete(days);
          return data;
        })
        .catch((err) => {
          const failNow = Date.now();
          const current = memo.get(days);
          if (isUsableStale(current, failNow)) {
            current.retryAfter = failNow + STALE_FAIL_BACKOFF_MS;
          } else {
            memo.delete(days);
            failedUntil.set(days, failNow + COLD_FAIL_BACKOFF_MS);
          }
          throw err;
        })
        .finally(() => {
          inflight.delete(days);
        });
      inflight.set(days, request);
    }
    const data = await request;
    return NextResponse.json(data, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  } catch {
    const fallback = memo.get(days);
    if (isUsableStale(fallback, Date.now())) {
      return NextResponse.json(fallback.data, {
        headers: { "Cache-Control": STALE_CACHE_CONTROL },
      });
    }
    return unavailable();
  }
}
