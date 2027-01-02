import { NextRequest } from "next/server";
import {
  buildUpstreamSignal,
  FAUZEC_API_BASE,
  forwardUpstreamResponse,
  jsonNoStore,
  REQUEST_ID_RE,
} from "../../../proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ network: string; requestId: string }> },
) {
  const { network, requestId } = await params;
  if (
    network !== "testnet" ||
    typeof requestId !== "string" ||
    !REQUEST_ID_RE.test(requestId)
  ) {
    return jsonNoStore({ error: "Invalid faucet request" }, 400);
  }

  try {
    const response = await fetch(
      `${FAUZEC_API_BASE}/status/${network}/${encodeURIComponent(requestId)}`,
      {
        headers: { accept: "application/json" },
        cache: "no-store",
        redirect: "manual",
        signal: buildUpstreamSignal(request?.signal),
      },
    );
    return await forwardUpstreamResponse(response);
  } catch (error) {
    if (!request?.signal?.aborted) {
      console.error("[faucet] status proxy failed", error);
    }
    return jsonNoStore({ error: "Unable to check faucet status" }, 502);
  }
}
