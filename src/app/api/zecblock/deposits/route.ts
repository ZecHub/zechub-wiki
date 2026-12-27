import { NextResponse } from "next/server";
import { parseDepositPage, type RecentDeposits } from "@/lib/amilinkable/recent";

// The newest deposits into the shielded pools, for the Linkability Check. Its
// 30-day list comes from Am I Linkable and can be an hour old; this fills in
// the time since. Everyone gets the same rows, and nothing about a visitor or
// the amount they check is sent to ZecBlock.

const DEPOSITS = "https://api.zecblock.com/v1/transactions/shielded?flow_type=shield&min_zec=0.00100001&limit=100";
/** Far enough back to overlap with the 30-day list. */
const REACH_BACK_SECONDS = 3 * 3600;
/** 100 deposits each. The busiest three hours in December 2026 had 245. */
const MAX_PAGES = 4;
/** For all pages together. What has arrived by then is still useful. */
const DEADLINE_MS = 6_000;

export async function GET(request: Request) {
  // One address, one cached copy: made-up query strings must not reach ZecBlock.
  if (new URL(request.url).search) {
    return NextResponse.json({ error: "This address takes no parameters." }, { status: 400 });
  }

  const start = Math.floor(Date.now() / 1000) - REACH_BACK_SECONDS;
  const body: RecentDeposits = { v: 1, since: Infinity, rows: [] };
  const signal = AbortSignal.timeout(DEADLINE_MS);
  let cursor: string | null = null;
  for (let i = 0; i < MAX_PAGES && body.since > start; i++) {
    const page = await readPage(cursor ? `${DEPOSITS}&cursor=${encodeURIComponent(cursor)}` : DEPOSITS, signal);
    if (!page) break;
    body.rows.push(...page.rows);
    body.since = page.oldest;
    cursor = page.next;
    if (!cursor) break;
  }
  if (body.since === Infinity) {
    return NextResponse.json({ error: "ZecBlock did not send the newest deposits." }, { status: 502 });
  }
  // No stale-while-revalidate: it would hand out an old copy first.
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=0, s-maxage=20" } });
}

async function readPage(url: string, signal: AbortSignal) {
  try {
    const response = await fetch(url, { headers: { accept: "application/json" }, signal, cache: "no-store" });
    return response.ok ? parseDepositPage(await response.json()) : null;
  } catch {
    return null;
  }
}
