import { NextRequest, NextResponse } from "next/server";
import {
  NODE_SOFTWARE,
  isNodeSoftware,
  knowsNu7,
  lastSupportedHeight,
  parseVersion,
  type ChainTip,
  type NodeSupport,
} from "@/lib/nodeSupport";

// GET /api/node-support?software=zebra&version=8.0.1
// Without a version it answers for the newest release. The visitor's browser
// talks to this site only, and the CDN keeps GitHub and ZecBlock from being
// asked again for every visitor.
const NEWEST_BLOCK = "https://api.zecblock.com/v1/blocks?limit=1";

const get = (url: string, init?: RequestInit) =>
  fetch(url, { signal: AbortSignal.timeout(10_000), ...init });

const failed = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * The release GitHub marks as the latest, from the redirect it answers with. Null
 * if that is a release candidate, as some have been, or if GitHub doesn't answer:
 * a visitor who typed a version still gets an answer about it.
 */
async function newestRelease(repo: string) {
  try {
    const response = await get(`https://github.com/${repo}/releases/latest`, { method: "HEAD", redirect: "manual" });
    const tag = response.headers.get("location")?.split("/releases/tag/")[1];
    return tag ? parseVersion(tag) : null;
  } catch {
    return null;
  }
}

async function chainTip(): Promise<ChainTip> {
  const response = await get(NEWEST_BLOCK, { headers: { accept: "application/json" } });
  const block = (await response.json())?.data?.[0];
  const [height, time] = [Number(block?.height), Number(block?.timestamp)];
  if (!response.ok || !Number.isSafeInteger(height) || !Number.isSafeInteger(time) || height <= 0 || time <= 0) {
    throw new Error("ZecBlock did not give the newest block.");
  }
  return { height, time };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const software = searchParams.get("software");
  const asked = searchParams.get("version");
  if (!isNodeSoftware(software)) return failed("Choose Zebra or Zakura.", 400);
  const typed = asked === null ? null : parseVersion(asked);
  if (asked !== null && !typed) return failed("Enter a release number, such as 8.0.1.", 400);

  const { name, repo, sourcePath } = NODE_SOFTWARE[software];
  try {
    const [newest, tip] = await Promise.all([newestRelease(repo), chainTip()]);
    const release = typed ?? newest;
    if (!release) return failed(`Could not find the newest full ${name} release.`, 502);
    let lastHeight: number | null = null;
    if (knowsNu7(software, release)) {
      const source = await get(`https://raw.githubusercontent.com/${repo}/v${release.version}/${sourcePath}`);
      if (source.status === 404) {
        return failed(`Could not find the source of ${name} ${release.version}. Check the number. If it is right, the file has moved.`, 404);
      }
      if (!source.ok) throw new Error(`GitHub returned ${source.status}.`);
      lastHeight = lastSupportedHeight(await source.text());
      if (lastHeight === null) {
        return failed(`Could not find the last block of ${name} ${release.version} in its source code.`, 502);
      }
    }
    const body: NodeSupport = { software, version: release.version, newest: newest?.version ?? null, lastHeight, tip };
    return NextResponse.json(body, {
      headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600" },
    });
  } catch {
    return failed("GitHub or ZecBlock did not answer. Try again in a minute.", 502);
  }
}
