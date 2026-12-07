/**
 * Render the served English for every override page into served-en-snapshot/.
 *
 * The wiki frontend edits what English readers see on ~100 pages via
 * src/lib/pageOverrides/*.ts rewrites, but those live OUTSIDE the content
 * repo (ZecHub/zechub) that the translation-staleness dashboard watches.
 * This snapshot is the bridge: it is committed here, and the content repo's
 * detect-staleness.mjs compares override-page translations against it.
 *
 * Source of truth = production behavior: raw EN is fetched from GitHub at
 * OWNER/REPO@BRANCH (defaults ZecHub/zechub@main, no token needed), then run
 * through the exact rewrite function page.tsx applies for that slug.
 *
 * CI (served-en-snapshot.yml) regenerates this directory and fails if an
 * override edit did not come with its snapshot update.
 *
 * Usage: npx tsx scripts/gen-served-en-snapshot.mjs [--check]
 *   --check: exit 1 if regenerating would change tracked files (CI mode).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "served-en-snapshot");

const OWNER = (process.env.OWNER ?? "ZecHub").trim();
const REPO = (process.env.REPO ?? "zechub").trim();
const BRANCH = (process.env.BRANCH ?? "main").trim();
const RAW_BASE = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/site`;

// Extracted from src/app/[locale]/[...slug]/page.tsx: slug → rewrite fn.
// Keep in sync with that file; CI cross-checks are not feasible across repos,
// so a review checklist item must verify new overrides are added here.
const OVERRIDES = JSON.parse(
  fs.readFileSync(path.join(root, "scripts/served-en-manifest.json"), "utf8"),
);

// One git-trees call returns every tracked path — no per-directory API calls,
// so the generator stays far under the anonymous API rate limit.
let allSiteFiles = null;
async function listAllSiteFiles() {
  if (allSiteFiles) return allSiteFiles;
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "served-en-snapshot" } });
      if (res.ok) {
        const d = await res.json();
        allSiteFiles = (d.tree ?? [])
          .map((x) => x.path)
          .filter((p) => p.startsWith("site/") && p.endsWith(".md"));
        return allSiteFiles;
      }
      console.error(`  trees API HTTP ${res.status} (attempt ${attempt + 1})`);
    } catch (e) {
      console.error(`  trees API ${e.message} (attempt ${attempt + 1})`);
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error("could not list repository tree");
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const pathIndexCache = { list: null };
async function pathIndex() {
  if (pathIndexCache.list) return pathIndexCache.list;
  const all = await listAllSiteFiles();
  pathIndexCache.list = new Map(all.map((p) => [norm(p.replace(/^site\//, "").replace(/\.md$/, "")), p]));
  return pathIndexCache.list;
}

async function fetchRaw(slug) {
  const idx = await pathIndex();
  const hit = idx.get(norm(slug)) ?? null;
  const target = hit ?? `site/${slug}.md`;
  const url = `${RAW_BASE}/${target.split("/").slice(1).join("/")}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (res.ok) return await res.text();
      console.error(`  HTTP ${res.status} for ${target} (attempt ${attempt + 1})`);
    } catch (e) {
      console.error(`  ${e.message} for ${target} (attempt ${attempt + 1})`);
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error(`failed to fetch ${url}`);
}

const check = process.argv.includes("--check");
fs.mkdirSync(outDir, { recursive: true });
const generated = new Set();
let changed = 0;

for (const [slug, [file, fn]] of Object.entries(OVERRIDES)) {
  const mod = await import(path.join(root, "src/lib/pageOverrides", file));
  const rewrite = mod[fn];
  if (typeof rewrite !== "function") {
    throw new Error(`${file} no longer exports ${fn} — update served-en-manifest.json`);
  }
  const raw = await fetchRaw(slug);
  const usedPath = raw === null ? "(not found)" : "matched";
  if (raw === null) {
    console.error(`SKIP ${slug}: EN source not found on ${OWNER}/${REPO}@${BRANCH}`);
    continue;
  }
  let served;
  try {
    served = rewrite(raw);
  } catch (e) {
    throw new Error(`${slug}: rewrite threw: ${e.message}`);
  }
  if (typeof served !== "string") throw new Error(`${slug}: rewrite returned ${typeof served}`);
  if (served === raw) continue; // guard bailed — served == raw, nothing to snapshot
  const outName = `${slug.replace(/\//g, "__")}.md`;
  const outPath = path.join(outDir, outName);
  const prev = fs.existsSync(outPath) ? fs.readFileSync(outPath, "utf8") : null;
  if (prev !== served) {
    changed++;
    if (!check) fs.writeFileSync(outPath, served);
  }
  generated.add(outName);
  console.log(`${prev === null ? "NEW" : prev === served ? "same" : "CHANGED"} ${slug} (${usedPath})`);
}

if (check) {
  const tracked = new Set(fs.readdirSync(outDir));
  const removed = [...tracked].filter((f) => !generated.has(f) && f.endsWith(".md"));
  if (changed || removed.length) {
    console.error(
      `served-en-snapshot is stale: ${changed} changed, ${removed.length} orphaned (${removed.join(", ")}). Re-run scripts/gen-served-en-snapshot.mjs and commit.`,
    );
    process.exit(1);
  }
  console.log(`snapshot check OK — ${generated.size} pages current`);
} else {
  // Drop snapshots for overrides that no longer bail to a rewrite.
  for (const f of fs.readdirSync(outDir)) {
    if (f.endsWith(".md") && !generated.has(f)) {
      fs.unlinkSync(path.join(outDir, f));
      console.log(`removed orphan ${f}`);
    }
  }
  console.log(`snapshot written — ${generated.size} pages`);
}
