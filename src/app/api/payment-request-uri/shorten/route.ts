import { config } from "@/app/[locale]/tools/zcash-payment-widget/config";
import { readBoundedJsonBody } from "@/lib/apiRequestGuards";
import { NextRequest, NextResponse } from "next/server";
import { generateShortId, storeUri, checkWriteRateLimit } from "./store";
import { isValidZcashPaymentUri, MAX_URI_LENGTH } from "./validate";

// Identify the caller by the hop appended by our own proxy, never the raw
// (client-supplied, spoofable) leftmost x-forwarded-for entry. TRUSTED_PROXY_HOPS
// is how many proxies sit in front of the app (default 1, e.g. the platform edge).
function getCallerIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? "1") || 1);
    const idx = parts.length - hops;
    if (idx >= 0 && parts[idx]) return parts[idx];
  }
  return req.headers.get("x-real-ip")?.trim() ?? "unknown";
}

const corsHeaders = {
  "Access-Control-Allow-Origin": `${config.env.ACCESS_CONTROL_ALLOW_ORIGIN}`,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "ACCESS-CONTROL-ALLOW-HEADERS": "CONTENT-TYPE",
};

function jsonWithCors(data: unknown, status: number) {
  return NextResponse.json(data, {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function POST(req: NextRequest) {
  // Unauthenticated write: throttle per trusted client IP so one caller cannot
  // create short links without limit and inflate storage/Upstash cost.
  if (!(await checkWriteRateLimit(getCallerIp(req)))) {
    return jsonWithCors({ error: "Too many requests. Please slow down." }, 429);
  }

  const result = await readBoundedJsonBody<{ uri?: unknown }>(req);
  if (!result.ok) {
    return jsonWithCors({ error: result.error }, result.status);
  }

  const { uri } = result.body ?? {};

  if (typeof uri !== "string" || uri.length === 0) {
    return jsonWithCors({ error: "Missing uri" }, 400);
  }
  if (uri.length > MAX_URI_LENGTH) {
    return jsonWithCors(
      { error: `uri exceeds maximum length of ${MAX_URI_LENGTH} characters` },
      413,
    );
  }
  if (!isValidZcashPaymentUri(uri)) {
    return jsonWithCors({ error: "Invalid Zcash payment URI" }, 400);
  }

  const shortId = generateShortId();
  await storeUri(shortId, uri);

  // NEXT_PUBLIC_WIDGET_API_BASE_URL already includes the "/api" segment
  // (e.g. "http://localhost:3000/api"), so the path is appended directly.
  const base = config.env.NEXT_PUBLIC_WIDGET_API_BASE_URL;
  const shortUrl = `${base}/payment-request-uri/shorten/${shortId}`;

  return jsonWithCors({ shortUrl }, 200);
}
