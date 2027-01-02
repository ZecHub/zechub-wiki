import { NextRequest } from "next/server";
import { readBoundedJsonBody } from "@/lib/apiRequestGuards";
import { rateLimit } from "@/lib/rateLimit";
import {
  buildUpstreamSignal,
  FAUZEC_API_BASE,
  forwardUpstreamResponse,
  getTrustedCallerIp,
  jsonNoStore,
  MAX_CLAIM_BODY_BYTES,
  normalizeTestnetAddress,
} from "../proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CLAIM_RATE_LIMIT_PER_MIN = 20;

export async function POST(request: NextRequest) {
  const ip = getTrustedCallerIp(request.headers);
  const limitResult = await rateLimit({
    key: `faucet-claim:${ip}`,
    limit: CLAIM_RATE_LIMIT_PER_MIN,
    windowSeconds: 60,
  });
  if (!limitResult.allowed) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil(limitResult.retryAfterMs / 1000),
    );
    return jsonNoStore(
      { error: "Too many faucet requests. Please try again shortly." },
      429,
      { "Retry-After": String(retryAfterSeconds) },
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_CLAIM_BODY_BYTES);
  if (!bodyResult.ok) {
    return jsonNoStore({ error: bodyResult.error }, bodyResult.status);
  }

  const body = bodyResult.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonNoStore({ error: "Invalid JSON request body" }, 400);
  }

  const { network, address: rawAddress } = body as {
    network?: unknown;
    address?: unknown;
  };
  const address = normalizeTestnetAddress(rawAddress);
  if (network !== "testnet" || !address) {
    return jsonNoStore(
      { error: "A valid Zcash testnet address is required" },
      400,
    );
  }

  try {
    const response = await fetch(`${FAUZEC_API_BASE}/claim`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ network: "testnet", address }),
      cache: "no-store",
      redirect: "manual",
      signal: buildUpstreamSignal(request.signal),
    });
    return await forwardUpstreamResponse(response);
  } catch (error) {
    if (!request.signal?.aborted) {
      console.error("[faucet] claim proxy failed", error);
    }
    return jsonNoStore({ error: "The faucet is temporarily unavailable" }, 502);
  }
}
