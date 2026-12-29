let lastKnownPrice = 0;
let lastUpdated = 0;
let lastFailureAt = 0;
let src = "";
let inflight: Promise<{ price: number; source: string }> | null = null;

const UPSTREAM_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 60000;
// After an upstream failure, serve the last known price (or 0) for this long
// instead of letting every request retry the feed: without it, an outage
// turns each widget request into its own upstream call that waits out the
// full timeout, hammering the feed exactly while it is struggling.
const FAILURE_BACKOFF_MS = 15000;

/**
 * Fetches the current ZEC price. On any upstream failure (timeout,
 * non-2xx, invalid payload), falls back to the last known-good price so
 * transient upstream issues don't break every request; if no usable price
 * has ever been obtained, returns `price: 0` so callers can surface a 503
 * instead of a misleading successful zero/null result.
 *
 * Concurrent cache misses share one in-flight upstream call (the same
 * coalescing /api/prices/simple uses), and a failure is remembered for
 * FAILURE_BACKOFF_MS so an outage is not retried once per request.
 */
export async function getZcashPrice(
  url: string,
  source = "",
): Promise<{ price: number; source: string }> {
  const now = Date.now();

  // Simple 60s cache to avoid multiply API hit
  if (now - lastUpdated < CACHE_TTL_MS && lastKnownPrice > 0) {
    return { price: lastKnownPrice, source: src };
  }

  if (now - lastFailureAt < FAILURE_BACKOFF_MS) {
    return { price: lastKnownPrice || 0, source: src || source };
  }

  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (!res.ok) {
        throw new Error(`Upstream price feed responded with ${res.status}`);
      }

      const { Price, Source } = await res.json();
      const price = Number(Price);

      if (!Number.isFinite(price) || price <= 0) {
        throw new Error("Upstream price feed returned an invalid price");
      }

      lastKnownPrice = price;
      lastUpdated = Date.now();
      src = typeof Source === "string" ? Source : source;

      return { price: lastKnownPrice, source: src };
    } catch (err) {
      console.error("ZEC price fetch failed:", err);
      lastFailureAt = Date.now();
      return { price: lastKnownPrice || 0, source: src || source };
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
