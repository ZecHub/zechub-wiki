import { NextResponse } from "next/server";

export const FAUZEC_API_BASE = "https://fauzec.com/api/v1";
export const UPSTREAM_TIMEOUT_MS = 15_000;
export const MAX_CLAIM_BODY_BYTES = 4 * 1024;
export const MAX_UPSTREAM_BODY_BYTES = 64 * 1024;
export const MAX_ADDRESS_LENGTH = 512;
export const MAX_REQUEST_ID_LENGTH = 128;

export const REQUEST_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

const BECH32_TESTNET_PREFIXES = [
  "ztestsapling1",
  "utest1",
  "textest1",
] as const;

const TRANSPARENT_TESTNET_RE = /^(?:tm|t2)[1-9A-HJ-NP-Za-km-z]+$/;
const RETRY_AFTER_RE = /^[0-9A-Za-z,: -]{1,64}$/;
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function jsonNoStore(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

/**
 * Validates and normalizes a Zcash testnet address before proxying to Fauzec.
 * Accepts Bech32/Bech32m testnet addresses (ztestsapling1, utest1, textest1)
 * in all-lowercase or all-uppercase (BIP-173 forbids mixed case; uppercase is
 * normalized to lowercase) and Base58Check transparent testnet addresses
 * (tm, t2) with their case preserved. Rejects mainnet prefixes, whitespace,
 * control characters, and oversized strings.
 */
export function normalizeTestnetAddress(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_ADDRESS_LENGTH) {
    return null;
  }
  if (!/^[A-Za-z0-9]+$/.test(trimmed)) {
    return null;
  }

  const isAllLower = trimmed === trimmed.toLowerCase();
  const isAllUpper = trimmed === trimmed.toUpperCase();
  if (isAllLower || isAllUpper) {
    const lower = trimmed.toLowerCase();
    for (const prefix of BECH32_TESTNET_PREFIXES) {
      if (lower.startsWith(prefix) && lower.length > prefix.length) {
        return lower;
      }
    }
  }

  if (TRANSPARENT_TESTNET_RE.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Extracts a non-spoofable caller IP for rate limiting: prefers Vercel's
 * edge-injected header, then falls back to the rightmost trusted hop of
 * X-Forwarded-For (TRUSTED_PROXY_HOPS from right, default 1) and X-Real-IP.
 */
export function getTrustedCallerIp(headers: Headers): string {
  const vercelIp = headers
    .get("x-vercel-forwarded-for")
    ?.split(",")
    .at(-1)
    ?.trim();
  if (vercelIp) return vercelIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rawHops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10);
    const hops = Number.isFinite(rawHops) && rawHops > 0 ? rawHops : 1;
    const idx = Math.max(0, parts.length - hops);
    if (parts[idx]) return parts[idx];
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function buildUpstreamSignal(requestSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
  if (
    requestSignal &&
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.any === "function"
  ) {
    return AbortSignal.any([requestSignal, timeoutSignal]);
  }
  return timeoutSignal;
}

function getSafeRetryAfter(response: Response): string | undefined {
  if (response.status !== 429 && response.status !== 503) return undefined;
  const raw = response.headers?.get("retry-after")?.trim();
  if (!raw || !RETRY_AFTER_RE.test(raw)) return undefined;
  return raw;
}

async function readBoundedUpstreamJson(
  response: Response,
  maxBytes: number = MAX_UPSTREAM_BODY_BYTES,
): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(response.headers?.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel().catch(() => {});
    return null;
  }

  let raw: string;
  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel().catch(() => {});
            return null;
          }
          chunks.push(value);
        }
      }
    } catch {
      await reader.cancel().catch(() => {});
      return null;
    }

    raw = Buffer.concat(chunks).toString("utf8");
  } else {
    try {
      raw = await response.text();
    } catch {
      return null;
    }
    if (Buffer.byteLength(raw, "utf8") > maxBytes) {
      return null;
    }
  }

  if (raw.trim().length === 0) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function forwardUpstreamResponse(
  response: Response,
): Promise<NextResponse> {
  const status = response.status;

  // Reject redirects, 1xx/out-of-range codes, and null-body statuses
  // (204/205/304) that cannot legally carry a JSON payload.
  if (
    status < 200 ||
    status >= 600 ||
    (status >= 300 && status < 400) ||
    NULL_BODY_STATUSES.has(status)
  ) {
    await response.body?.cancel().catch(() => {});
    return jsonNoStore({ error: "Invalid faucet response" }, 502);
  }

  const retryAfter = getSafeRetryAfter(response);
  const extraHeaders = retryAfter ? { "Retry-After": retryAfter } : undefined;

  const payload = await readBoundedUpstreamJson(response);
  if (payload) {
    return jsonNoStore(payload, status, extraHeaders);
  }

  // Never emit HTTP 2xx with an error fallback body — doing so causes
  // Faucet.tsx to treat `{ error: "Invalid faucet response" }` as pending and
  // poll 40 times. Preserve 4xx statuses (e.g. plain-text 429) so callers see
  // the client/rate-limit error; map non-JSON 2xx and 5xx responses to 502.
  const errorStatus = status >= 400 && status < 500 ? status : 502;
  return jsonNoStore(
    { error: "Invalid faucet response" },
    errorStatus,
    errorStatus === 429 ? extraHeaders : undefined,
  );
}
