import { NextResponse } from "next/server";

// Latest security-relevant activity for the Zcash ecosystem, read from GitHub
// server-side (token-aware, cached) so the Ecosystem Security page can show a
// live feed without the browser calling api.github.com directly.
const CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400";

const REPOS = [
  { repo: "ZcashFoundation/zebra", label: "Zebra" },
  { repo: "zcash/zcash", label: "zcashd" },
  { repo: "zcash/librustzcash", label: "librustzcash" },
];

const SECURITY_RE = /security|vulnerab|\bCVE-|critical|denial.of.service|\bdos\b|crash|exploit/i;

type Item = {
  id: string;
  source: string;
  kind: "advisory" | "release";
  security: boolean;
  title: string;
  date: string;
  url: string;
};

function headers() {
  const h: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "ZecHub-App" };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function getJson(url: string): Promise<{ rows: any[]; ok: boolean }> {
  try {
    const r = await fetch(url, {
      headers: headers(),
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { rows: [], ok: false };
    const j = await r.json();
    return Array.isArray(j) ? { rows: j, ok: true } : { rows: [], ok: false };
  } catch {
    return { rows: [], ok: false };
  }
}

export async function GET() {
  const jobs = REPOS.flatMap(({ repo, label }) => [
    getJson(`https://api.github.com/repos/${repo}/releases?per_page=8`).then(({ rows, ok }) => ({
      ok,
      items: rows
        .filter((r) => !r.draft && !r.prerelease && r.published_at)
        .map<Item>((r) => ({
          id: `${repo}#${r.tag_name}`,
          source: label,
          kind: "release",
          security: SECURITY_RE.test(`${r.name || ""}\n${r.body || ""}`),
          title: String(r.name || r.tag_name),
          date: r.published_at,
          url: r.html_url,
        })),
    })),
    getJson(`https://api.github.com/repos/${repo}/security-advisories?state=published&per_page=8`).then(({ rows, ok }) => ({
      ok,
      items: rows
        .filter((a) => a.published_at)
        .map<Item>((a) => ({
          id: a.ghsa_id,
          source: label,
          kind: "advisory",
          security: true,
          title: String(a.summary || a.ghsa_id),
          date: a.published_at,
          url: a.html_url,
        })),
    })),
  ]);
  const results = await Promise.all(jobs);
  const all = results.flatMap((r) => r.items);
  const okCount = results.filter((r) => r.ok).length;
  // Releases only count when they mention security; advisories always do.
  const items = all
    .filter((i) => i.security)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  // At most 4 per project so one burst of advisories does not hide the rest.
  const perSource: Record<string, number> = {};
  const trimmed = items.filter((i) => (perSource[i.source] = (perSource[i.source] || 0) + 1) <= 4).slice(0, 8);
  // A total upstream failure is not an empty feed: caching it for an hour
  // (plus a day of stale-while-revalidate) would hide security updates long
  // after GitHub recovers. Partial failures get only a short cache.
  const cacheControl =
    okCount === results.length
      ? CACHE_CONTROL
      : okCount === 0
        ? "no-store"
        : "public, s-maxage=60";
  return NextResponse.json({ items: trimmed }, { headers: { "Cache-Control": cacheControl } });
}
