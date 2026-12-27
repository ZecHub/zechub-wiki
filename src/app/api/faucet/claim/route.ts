import { NextRequest, NextResponse } from "next/server";
const API = "https://fauzec.com/api/v1";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  let body: { network?: unknown; address?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const address = typeof body?.address === "string" ? body.address.trim() : "";
  if (body?.network !== "testnet" || !address) {
    return NextResponse.json({ error: "A testnet network and address are required" }, { status: 400 });
  }

  try {
    const response = await fetch(`${API}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ network: "testnet", address }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    return NextResponse.json(await response.json().catch(() => ({ error: "Invalid faucet response" })), { status: response.status });
  } catch (error) {
    console.error("[faucet] claim proxy failed", error);
    return NextResponse.json({ error: "The faucet is temporarily unavailable" }, { status: 502 });
  }
}
