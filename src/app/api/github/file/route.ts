import { NextRequest, NextResponse } from "next/server";

const ALLOWED_PATHS = [
  "wallets.md",
  "docs/wallets.md",
  `/site/Using_Zcash/Wallets.md`,
];

// Shared by every visitor and the file changes rarely: cache at the CDN for 5 minutes.
const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=900";

async function getOctokit(token: string) {
  const { Octokit } = await import("octokit");
  return new Octokit({ auth: token });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get("path");

  if (!path || !ALLOWED_PATHS.includes(path)) {
    return NextResponse.json(
      { error: "Invalid or disallowed path" },
      { status: 400 },
    );
  }

  const { GITHUB_TOKEN, OWNER, REPO, BRANCH } = process.env;

  if (!GITHUB_TOKEN || !OWNER || !REPO) {
    return NextResponse.json(
      {
        error: "Missing env variables!",
      },
      { status: 500 },
    );
  }

  try {
    const octokit = await getOctokit(GITHUB_TOKEN);
    const res = await octokit.rest.repos.getContent({
      owner: OWNER,
      repo: REPO,
      path,
      ref: BRANCH,
    });

    return NextResponse.json(res.data, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  } catch (error) {
    if ((error as { status?: number })?.status === 404) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return NextResponse.json(
      {
        error: `Failed to fetch ${OWNER}/${REPO}`,
      },
      { status: 500 },
    );
  }
}