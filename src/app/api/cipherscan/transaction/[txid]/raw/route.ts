import { NextResponse } from "next/server";

const TRANSACTIONS = "https://api.zecblock.com/v1/transactions";
const TXID_RE = /^[0-9a-f]{64}$/i;
const MAX_TX_HEX_LENGTH = 4_000_000;

export async function GET(
  _request: Request,
  context: { params: Promise<{ txid: string }> },
) {
  const { txid } = await context.params;
  if (!TXID_RE.test(txid)) {
    return NextResponse.json(
      { error: "Enter a 64-character transaction ID." },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      `${TRANSACTIONS}/${txid.toLowerCase()}/raw`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return NextResponse.json(
      { error: "ZecBlock did not respond." },
      { status: 502 },
    );
  }

  if (upstream.status === 404) {
    return NextResponse.json({ error: "Transaction not found on mainnet." }, { status: 404 });
  }
  if (!upstream.ok) {
    return NextResponse.json(
      { error: `ZecBlock returned ${upstream.status}.` },
      { status: 502 },
    );
  }

  const body: unknown = await upstream.json().catch(() => null);
  const envelope = body as { data?: { hex?: unknown }; hex?: unknown } | null;
  const hex = envelope?.data?.hex ?? envelope?.hex;
  if (
    typeof hex !== "string" ||
    hex.length === 0 ||
    hex.length > MAX_TX_HEX_LENGTH ||
    hex.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(hex)
  ) {
    return NextResponse.json(
      { error: "ZecBlock returned an invalid raw transaction." },
      { status: 502 },
    );
  }

  return NextResponse.json(
    { hex },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
