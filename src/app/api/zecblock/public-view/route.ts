import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { addressFacts, transactionFacts } from "@/lib/whatsPublic/facts";
import { readInput } from "@/lib/whatsPublic/input";

/*
 * What anyone can read about one address or transaction, for /tools?tool=whats-public.
 *
 * POST and no-store on purpose: the address stays out of URLs, access logs and caches.
 * ZecBlock is asked from here, so it never sees the visitor's IP next to the address.
 * Two requests for each question, because ZecBlock allows 120 address lookups a minute.
 * That is for the whole site, so each visitor gets a share. The counter knows an IP
 * for a minute, but never what was asked.
 */
const API = "https://api.zecblock.com/v1";
const NEWEST = 100;
const QUESTIONS_A_MINUTE = 12;

type Problem = "bad-request" | "not-found" | "busy" | "unavailable";
const STATUS: Record<Problem, number> = { "bad-request": 400, "not-found": 404, busy: 503, unavailable: 502 };

const send = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: Problem) => send({ error }, STATUS[error]);

/** The answer's `data`, or what went wrong. No detail: it could contain the address. */
async function load(path: string): Promise<{ data: unknown } | { error: Problem }> {
  try {
    const response = await fetch(`${API}${path}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) return { error: "not-found" };
    if (response.status === 429) return { error: "busy" };
    if (!response.ok) return { error: "unavailable" };
    const body = (await response.json()) as { data?: unknown } | null;
    return { data: body?.data };
  } catch {
    return { error: "unavailable" };
  }
}

/** Facts from both answers, or from the first alone when the second is of no use. */
function combine<T>(facts: (first: unknown, second: unknown) => T, first: unknown, second: Awaited<ReturnType<typeof load>>): T {
  if ("data" in second) {
    try {
      return facts(first, second.data);
    } catch {
      // The second answer may be the odd one. If it was the first, the next line throws too.
    }
  }
  return facts(first, null);
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  const { allowed, retryAfterMs } = await rateLimit({ key: `public-view:${ip}`, limit: QUESTIONS_A_MINUTE, windowSeconds: 60 });
  if (!allowed) {
    const headers = { "Cache-Control": "no-store", "Retry-After": String(Math.ceil(retryAfterMs / 1000)) };
    return NextResponse.json({ error: "too-fast" }, { status: 429, headers });
  }

  const body = (await request.json().catch(() => null)) as { address?: unknown; txid?: unknown } | null;
  const { address, txid } = body ?? {};
  const isPublicAddress = (value: unknown): value is string => {
    const input = typeof value === "string" ? readInput(value) : null;
    return input?.kind === "public" && input.address === value;
  };
  let path: string;
  if (isPublicAddress(address)) path = `/addresses/${address}`;
  else if (typeof txid === "string" && /^[0-9a-f]{64}$/.test(txid)) path = `/transactions/${txid}`;
  else return fail("bad-request");

  const isAddress = path.startsWith("/addresses/");
  const [first, second] = await Promise.all([
    load(isAddress ? `${path}?limit=${NEWEST}` : path),
    load(`${path}/${isAddress ? "graph" : "linkability"}`),
  ]);
  if ("error" in first) return fail(first.error);

  try {
    return send(
      isAddress
        ? { address: combine(addressFacts, first.data, second) }
        : { transaction: combine(transactionFacts, first.data, second) },
    );
  } catch {
    return fail("unavailable");
  }
}
