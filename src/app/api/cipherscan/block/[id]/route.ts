import { NextRequest, NextResponse } from "next/server";

// Keep the public route stable and return only the fields used by Block Time.
// A ZecBlock v1 response also contains every transaction in the block.
const BLOCKS = "https://api.zecblock.com/v1/blocks";
const HEIGHT_RE = /^\d{1,8}$/;
const HASH_RE = /^[0-9a-f]{64}$/i;

function parseId(raw: string): string | null {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const id = decoded.trim();
  if (HEIGHT_RE.test(id)) {
    const height = Number(id);
    if (!Number.isInteger(height) || height < 0) return null;
    return String(height);
  }
  if (HASH_RE.test(id)) return id.toLowerCase();
  return null;
}

function parseHeight(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }
  return null;
}

function parseUnix(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 1e12 ? Math.floor(value / 1000) : Math.floor(value);
  }
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    if (!Number.isFinite(n)) return null;
    return n > 1e12 ? Math.floor(n / 1000) : n;
  }
  return null;
}

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: raw } = await ctx.params;
  const id = parseId(raw);
  if (!id) {
    return NextResponse.json(
      { error: "Enter a block height or a 64-character block hash." },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${BLOCKS}/${id}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return NextResponse.json(
      { error: "ZecBlock did not respond." },
      { status: 502 },
    );
  }

  if (upstream.status === 404) {
    return NextResponse.json({ error: "Block not found." }, { status: 404 });
  }
  if (!upstream.ok) {
    return NextResponse.json(
      { error: `ZecBlock returned ${upstream.status}.` },
      { status: 502 },
    );
  }

  const body = (await upstream.json().catch(() => null))?.data;
  const timestamp = parseUnix(body?.timestamp ?? body?.time);
  const height = parseHeight(body?.height);
  const hash = typeof body?.hash === "string" ? body.hash : null;

  const matchesId = HEIGHT_RE.test(id)
    ? String(height) === id
    : hash?.toLowerCase() === id;

  if (
    timestamp == null || height == null ||
    !hash || !HASH_RE.test(hash) || !matchesId
  ) {
    return NextResponse.json(
      { error: "ZecBlock returned an unexpected block payload." },
      { status: 502 },
    );
  }

  return NextResponse.json(
    {
      height,
      hash,
      timestamp,
      confirmations:
        typeof body?.confirmations === "number" ? body.confirmations : null,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
      },
    },
  );
}
