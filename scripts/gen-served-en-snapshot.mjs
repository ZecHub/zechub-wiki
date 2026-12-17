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
 *
 * ARTIFACT BOUNDARY (deliberate, finding 3): the snapshot is the TRANSLATION
 * SOURCE — raw EN plus the semantic rewrite functions, before page.tsx's
 * presentation-layer transforms (image unavailability stripping, edit-badge
 * removal, HTML reshaping). Presentation-only transforms are excluded so the
 * staleness hash changes only when reader-facing PROSE changes; pre-rewrite
 * cleanup functions (stripUnavailableImages etc.) run before the rewrite in
 * production and their semantic effect is part of the rewrite fns' domain.
 * Render-time copy edits (e.g. "Sapling or Orchard" → "…, Orchard or
 * Ironwood" in the sapling tables) ARE semantic; if page.tsx grows such a
 * transform outside pageOverrides, move it into a rewrite fn so it snapshots.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "served-en-snapshot");

const OWNER = (process.env.OWNER ?? "ZecHub").trim();
const REPO = (process.env.REPO ?? "zechub").trim();
const BRANCH = (process.env.BRANCH ?? "main").trim();

// Ordered slug → [[file, fnName], …] extracted from src/app/[locale]/[...slug]/page.tsx.
// Production applies EVERY matching rewrite in source order (some slugs compose
// two stages, e.g. zakura-node runs rewriteZakuraNodeGuide then
// rewriteZakuraNode), so entries are lists, not single functions.
const OVERRIDES = JSON.parse(
  fs.readFileSync(path.join(root, "scripts/served-en-manifest.json"), "utf8"),
);

// One git-trees call returns every tracked path — no per-directory API calls,
// so the generator stays far under the anonymous API rate limit.
let allSiteFiles = null;
// Resolve ONE content commit and fetch everything at that SHA, so the trees
// listing and every raw body come from the same upstream revision (finding 5).
let pinnedSha = null;
async function contentSha() {
  if (pinnedSha) return pinnedSha;
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/commits/${BRANCH}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "served-en-snapshot",
          Accept: "application/vnd.github+json",
        },
      });
      if (res.status === 403 || res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") ?? 0);
        if (retryAfter > 60) {
          throw new Error(`rate limited; retry-after ${retryAfter}s exceeds budget`);
        }
        console.error(`  commits API rate limited (attempt ${attempt + 1}); retry-after ${retryAfter}s`);
        await new Promise((r) => setTimeout(r, Math.max(retryAfter * 1000, 1500 * (attempt + 1))));
        continue;
      }
      if (res.ok) {
        pinnedSha = (await res.json()).sha;
        console.log(`content revision: ${OWNER}/${REPO}@${pinnedSha.slice(0, 12)}`);
        return pinnedSha;
      }
      console.error(`  commits API HTTP ${res.status} (attempt ${attempt + 1})`);
    } catch (e) {
      console.error(`  commits API ${e.message} (attempt ${attempt + 1})`);
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error("could not resolve content revision");
}

async function listAllSiteFiles() {
  if (allSiteFiles) return allSiteFiles;
  const sha = await contentSha();
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${sha}?recursive=1`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "served-en-snapshot" } });
      if (res.ok) {
        const d = await res.json();
        if (d.truncated) {
          throw new Error("tree response truncated — refusing to snapshot from a partial listing");
        }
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
  const idx = new Map();
  for (const p of all) {
    const key = norm(p.replace(/^site\//, "").replace(/\.md$/, ""));
    if (idx.has(key)) {
      // Two distinct pages collapsing to one normalized key would make the
      // match ambiguous (finding 7) — fail loudly instead of last-write-wins.
      throw new Error(`ambiguous normalized path ${key}: '${idx.get(key)}' vs '${p}'`);
    }
    idx.set(key, p);
  }
  pathIndexCache.list = idx;
  return pathIndexCache.list;
}

async function fetchRaw(slug) {
  const idx = await pathIndex();
  const hit = idx.get(norm(slug)) ?? null;
  const target = hit ?? `site/${slug}.md`;
  const sha = await contentSha();
  const url = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${sha}/${target
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/")}`;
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
let missing = 0;
let mapMissing = 0;
let identityCount = 0;

for (const [slug, stages] of Object.entries(OVERRIDES)) {
  const rewrites = [];
  for (const [file, fn] of stages) {
    const mod = await import(pathToFileURL(path.join(root, "src/lib/pageOverrides", file)).href);
    const rewrite = mod[fn];
    if (typeof rewrite !== "function") {
      throw new Error(`${file} no longer exports ${fn} — update served-en-manifest.json`);
    }
    rewrites.push(rewrite);
  }
  const raw = await fetchRaw(slug);
  const usedPath = raw === null ? "(not found)" : "matched";
  if (raw === null) {
    // A 404 here is unexpected: the slug came from page.tsx, and pathIndex
    // resolved it against the actual repo tree. Missing input must fail the
    // run (check mode exits non-zero), never silently drop a snapshot.
    console.error(`SKIP ${slug}: EN source not found on ${OWNER}/${REPO}@${BRANCH}`);
    missing++;
    continue;
  }
  let served = raw;
  try {
    for (const rewrite of rewrites) served = rewrite(served);
  } catch (e) {
    throw new Error(`${slug}: rewrite threw: ${e.message}`);
  }
  if (typeof served !== "string") throw new Error(`${slug}: rewrite returned ${typeof served}`);
  const identity = served === raw;
  if (identity) {
    // Guard bailed — served == raw. Nothing to snapshot; the downstream
    // detector falls back to raw EN for this page. Reported separately from
    // fetch failures so the two can't be confused.
    identityCount++;
    continue;
  }
  // .gitattributes commits snapshots with LF (eol=lf), so compare and write LF.
  // Some EN sources have CRLF lines; without this, --check never matches them.
  served = served.replace(/\r\n/g, "\n");
  const outName = `${slug
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("__")}.md`;
  const outPath = path.join(outDir, outName);
  const prev = fs.existsSync(outPath) ? fs.readFileSync(outPath, "utf8") : null;
  if (prev !== served) {
    changed++;
    if (!check) fs.writeFileSync(outPath, served);
  }
  generated.add(outName);
  console.log(`${prev === null ? "NEW" : prev === served ? "same" : "CHANGED"} ${slug} (${usedPath})`);
}


  // Override-slug-map completeness: every override slug must exist in the
  // content repo's translation/override-slug-map.json, or detect-staleness
  // silently compares that page's translations against RAW English while the
  // wiki serves a rewrite (found 2026-12-17: 11 pages, incl. NU8 + Wallets).
  // Runs in both modes; CI failures point the PR author at the map file.
  if (process.env.SKIP_MAP_CHECK !== "1") {
    try {
      const mapUrl = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${pinnedSha ?? (await contentSha())}/translation/override-slug-map.json`;
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(mapUrl, { headers: { "User-Agent": "served-en-snapshot" } });
        if (res.ok) {
          const map = JSON.parse(await res.text());
          const mapped = new Set(
            Object.values(map).map((v) => (typeof v === "string" ? v : v?.slug)).filter(Boolean),
          );
          const unmapped = Object.keys(OVERRIDES).filter((s) => !mapped.has(s));
          if (unmapped.length) {
            console.error(
              `override-slug-map incomplete: ${unmapped.length} manifest slug(s) absent from ZecHub/zechub translation/override-slug-map.json:\n  ${unmapped.join("\n  ")}`,
            );
            console.error(`Fix: add "${unmapped[0].split("/").pop()}" style entries (path from site/, slug as served) in a content-repo PR, or mark { identity: true } if the rewrite is a no-op.`);
            mapMissing = unmapped.length;
          } else {
            console.log(`override-slug-map check OK — all ${Object.keys(OVERRIDES).length} manifest slugs mapped`);
          }
          break;
        }
        if (attempt === 2) {
          console.error(`WARN override-slug-map check skipped: HTTP ${res.status} after 3 attempts`);
        }
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    } catch (e) {
      console.error(`WARN override-slug-map check skipped: ${e.message}`);
    }
  }

if (missing || mapMissing) {
  console.error(`${missing} override page(s) had no EN source — refusing to write/check a partial snapshot`);
  process.exit(1);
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
  console.log(`snapshot check OK — ${generated.size} pages current, ${identityCount} identity (no snapshot needed)`);
} else {
  // Drop snapshots for overrides that became identity rewrites.
  for (const f of fs.readdirSync(outDir)) {
    if (f.endsWith(".md") && !generated.has(f)) {
      fs.unlinkSync(path.join(outDir, f));
      console.log(`removed orphan ${f}`);
    }
  }
  console.log(`snapshot written — ${generated.size} pages (${identityCount} identity)`);
}
