// Mirrors the images used by the ZecHub content repo into public/content-images/
// and verifies that site-absolute /content-images/* and page-relative image refs resolve locally.
//
// The site's Content-Security-Policy only lets pages load images from the site itself and a short list of hosts,
// so an image that a page links straight from raw.githubusercontent.com is blocked in the browser. MdxComponent's
// `img` renderer swaps such an image for a local copy when one exists. Pages may also embed vendored
// `/content-images/...` paths directly, which 404 silently if the asset is not committed in public/content-images/.
//
//   node scripts/mirror-content-images.mjs                 # full check: raw GitHub mirrors + /content-images/* + page-relative
//   node scripts/mirror-content-images.mjs --vendored-only # CI guard: /content-images/* + page-relative refs only (exit 1 if any missing)
//   node scripts/mirror-content-images.mjs --write         # download, convert to webp and save the missing raster ones
//   node scripts/mirror-content-images.mjs --write --force # also redo mirrored copies that already exist
//   node scripts/mirror-content-images.mjs --content-dir ../zechub  # scan a local ZecHub/zechub checkout (offline check)
//
// Run it on a machine with internet access (or pass --content-dir for offline checking). Optional: set GITHUB_TOKEN
// to avoid the anonymous GitHub API rate limit (the token is only ever sent to api.github.com).
//
// Safety: only https://raw.githubusercontent.com/ZecHub/zechub/main/site/**.{png,jpg,jpeg,webp} is fetched (no redirects,
// no other hosts; mirrorName() mirrors PNG/JPEG in lockstep with src/lib/mirroredContentImage.ts, while site-absolute
// /content-images/*.webp healing can also re-encode PNG/JPEG/WebP sources), every download is size-capped and checked
// by its file signature, images are re-encoded by sharp (so the original bytes are never served), SVG files are never
// auto-downloaded, and every output path is validated to remain strictly inside public/content-images/.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OWNER = "ZecHub";
const REPO = "zechub";
const BRANCH = "main";
const RAW_PREFIX = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/site/`;
const CONTENT_IMG_PREFIX = "/content-images/";
const MAX_MD_BYTES = 2 * 1024 * 1024;
const MAX_IMG_BYTES = 8 * 1024 * 1024;
const MAX_WIDTH = 1600;
const CONCURRENCY = 4;
const TIMEOUT_MS = 30_000;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutDir = path.join(root, "public", "content-images");
const defaultSnapshotDir = path.join(root, "served-en-snapshot");

function stripFencedCode(markdown) {
  const lines = String(markdown || "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const out = [];
  let fenceChar = "";
  let fenceLen = 0;
  for (const line of lines) {
    if (!fenceChar) {
      const open = /^[ ]{0,3}(`{3,}|~{3,})/.exec(line);
      if (open) {
        fenceChar = open[1][0];
        fenceLen = open[1].length;
        continue;
      }
      out.push(line);
    } else {
      const close = new RegExp(`^[ ]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);
      if (close.test(line)) {
        fenceChar = "";
        fenceLen = 0;
      }
    }
  }
  return out.join("\n");
}

function rawImageSources(markdown) {
  const cleaned = stripFencedCode(markdown);
  const sources = [];
  for (const m of cleaned.matchAll(/!\[[^\]]*\]\(\s*(<[^>]+>|[^\s)]+)/g)) sources.push(m[1]);
  for (const m of cleaned.matchAll(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) sources.push(m[1]);
  return sources;
}

function slugifyStem(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toRawUrl(repoPath) {
  const encoded = repoPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${encoded}`;
}

// Must stay identical to mirroredContentImage() in src/lib/mirroredContentImage.ts.
export function mirrorName(url) {
  const m = /^https:\/\/raw\.githubusercontent\.com\/ZecHub\/zechub\/main\/site\/(.+)\.(png|jpe?g)$/i.exec(url);
  if (!m) return "";
  let p = m[1];
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep the raw path */
  }
  const name = `${p.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webp`;
  return /^[a-z0-9-]+\.webp$/.test(name) ? name : "";
}

// Image URLs written in a markdown file: ![alt](src "title") and <img src="...">, resolved against the file's folder.
export function imageUrlsIn(markdown, mdPath) {
  const found = new Set();
  const base = new URL(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${mdPath}`);
  const add = (raw) => {
    const src = String(raw || "").trim().replace(/^<|>$/g, "");
    if (!src || src.startsWith("data:") || src.startsWith("#")) return;
    try {
      const url = new URL(src, base).toString();
      if (url.startsWith(RAW_PREFIX)) found.add(url);
    } catch {
      /* not a URL */
    }
  };
  for (const raw of rawImageSources(markdown)) add(raw);
  return found;
}

// Page-relative image references (e.g. `image-1.png` or `./assets/foo.png`) resolved against the markdown file's folder.
export function pageRelativeImageUrlsIn(markdown, mdPath) {
  const found = new Set();
  const base = new URL(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${mdPath}`);
  for (const raw of rawImageSources(markdown)) {
    const src = String(raw || "").trim().replace(/^<|>$/g, "");
    if (!src || src.startsWith("data:") || src.startsWith("#") || src.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(src)) {
      continue;
    }
    try {
      const url = new URL(src, base).toString();
      if (url.startsWith(RAW_PREFIX)) found.add(url);
    } catch {
      /* not a URL */
    }
  }
  return found;
}

// Validate a relative path under public/content-images/ (allows flat files and safe subdirs like wallets/*.webp).
export function isSafeContentImageRel(rel) {
  if (!rel || typeof rel !== "string") return false;
  if (rel.startsWith("/") || rel.includes("\\") || rel.includes("\0")) return false;
  const segments = rel.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return false;
  if (!segments.every((s) => /^[A-Za-z0-9._-]+$/.test(s))) return false;
  const normalized = path.posix.normalize(rel);
  return normalized === rel && !normalized.startsWith("..");
}

// Site-absolute /content-images/... references in markdown. Strips ?query and #hash, decodes percent-encoding,
// and separates valid relative paths from unsafe/malformed ones.
export function contentImageRefsIn(markdown) {
  const valid = new Set();
  const invalid = new Set();
  for (const raw of rawImageSources(markdown)) {
    const src = String(raw || "").trim().replace(/^<|>$/g, "");
    if (!src || src.startsWith("data:") || src.startsWith("#") || src.startsWith("//")) continue;
    if (!src.startsWith(CONTENT_IMG_PREFIX)) continue;
    const withoutQuery = src.slice(CONTENT_IMG_PREFIX.length).split(/[?#]/)[0];
    let decoded;
    try {
      decoded = decodeURIComponent(withoutQuery);
    } catch {
      invalid.add(src);
      continue;
    }
    if (isSafeContentImageRel(decoded)) {
      valid.add(decoded);
    } else {
      invalid.add(src);
    }
  }
  return { valid, invalid };
}

// Resolve a missing site-absolute /content-images/<rel> raster ref against candidate blobs in ZecHub/zechub/site/**.
// Only resolves .webp targets against raster (.png/.jpg/.jpeg/.webp) sources; never auto-resolves SVGs or guesses on ambiguity.
export function resolveSiteImageSource(relPath, mdPaths, repoImagePaths) {
  if (!isSafeContentImageRel(relPath) || !/\.webp$/i.test(relPath)) return {};
  const isNested = relPath.includes("/");
  const targetDir = isNested ? path.posix.dirname(relPath).toLowerCase() : "";
  const targetBase = path.posix.basename(relPath, path.posix.extname(relPath));
  const targetSlug = slugifyStem(targetBase);
  if (!targetSlug) return {};

  const rasterBlobs = (repoImagePaths || []).filter((p) => /^site\/.+\.(png|jpe?g|webp)$/i.test(p));
  const matches = rasterBlobs.filter((repoPath) => {
    const rawUrl = toRawUrl(repoPath);
    const mirrored = mirrorName(rawUrl);
    if (mirrored && mirrored === relPath.toLowerCase()) return true;
    const ext = path.posix.extname(repoPath);
    const stem = slugifyStem(path.posix.basename(repoPath, ext));
    if (stem !== targetSlug) return false;
    if (!isNested) return true;
    // For nested targets (e.g. wallets/foo.webp), require matching trailing subdir segment so unrelated files never collide.
    const repoDir = path.posix.dirname(repoPath).toLowerCase();
    return repoDir === `site/${targetDir}` || repoDir.endsWith(`/${targetDir}`);
  });

  if (matches.length === 0) return {};

  // Prefer matches under the referencing markdown file's own directory (including its assets/ subdir).
  const mdDirs = new Set((mdPaths || []).map((p) => path.posix.dirname(p)).filter((d) => d && d !== "."));
  const localMatches = matches.filter((repoPath) => {
    for (const dir of mdDirs) {
      if (repoPath.startsWith(`${dir}/`)) return true;
    }
    return false;
  });

  const chosen = localMatches.length > 0 ? localMatches : matches;
  if (chosen.length === 1) {
    return { repoPath: chosen[0], url: toRawUrl(chosen[0]) };
  }
  return { ambiguous: chosen };
}

// PNG, JPEG, or WebP magic-byte check.
export function hasSignature(buf) {
  if (!Buffer.isBuffer(buf)) return false;
  const isPng =
    buf.length > 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";
  return isPng || isJpeg || isWebp;
}

export function rawUrlToSiteRepoPath(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.startsWith(RAW_PREFIX)) return "";
  const withoutQuery = rawUrl.slice(RAW_PREFIX.length).split(/[?#]/)[0];
  let decoded;
  try {
    decoded = decodeURIComponent(withoutQuery);
  } catch {
    return "";
  }
  if (!decoded || decoded.startsWith("/") || decoded.includes("\\") || decoded.includes("\0")) return "";
  const segments = decoded.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return "";
  const normalized = path.posix.normalize(decoded);
  if (normalized !== decoded || normalized.startsWith("..")) return "";
  return `site/${decoded}`;
}

function resolveInsideDir(baseDir, relPath) {
  if (!isSafeContentImageRel(relPath)) throw new Error(`unsafe output path: ${relPath}`);
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, relPath);
  if (!target.startsWith(`${resolvedBase}${path.sep}`)) throw new Error(`path escapes output dir: ${relPath}`);
  return target;
}

function resolveInsideSiteRoot(siteRoot, repoPath) {
  if (typeof repoPath !== "string" || !repoPath.startsWith("site/")) {
    throw new Error(`unsafe repo path: ${repoPath}`);
  }
  const rel = repoPath.slice("site/".length);
  if (!rel || rel.startsWith("/") || rel.includes("\\") || rel.includes("\0")) {
    throw new Error(`unsafe repo path: ${repoPath}`);
  }
  const segments = rel.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) {
    throw new Error(`unsafe repo path: ${repoPath}`);
  }
  const resolvedRoot = path.resolve(siteRoot);
  const full = path.resolve(resolvedRoot, rel);
  if (!full.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`repo path escapes site/: ${repoPath}`);
  }
  return full;
}

async function isRegularFile(filePath) {
  return fs
    .lstat(filePath)
    .then((st) => st.isFile())
    .catch(() => false);
}

async function fetchLimited(url, maxBytes, headers = {}) {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error(`too large (${declared} bytes)`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error(`too large (${buf.length} bytes)`);
  return buf;
}

async function pool(items, worker) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) await worker(queue.shift());
    }),
  );
}

async function walkLocalFiles(dir, prefix = "") {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      out.push(...(await walkLocalFiles(full, rel)));
    } else if (ent.isFile()) {
      out.push(rel);
    }
  }
  return out;
}

function parseFlag(argv, name) {
  const idx = argv.indexOf(name);
  if (idx === -1) return undefined;
  const val = argv[idx + 1];
  if (!val || val.startsWith("--")) {
    throw new Error(`${name} requires a value`);
  }
  return val;
}

async function loadContentRepoFiles(contentDir) {
  if (contentDir) {
    const siteRoot = path.join(path.resolve(contentDir), "site");
    const allUnderSite = (await walkLocalFiles(siteRoot)).map((p) => `site/${p}`);
    const mdFiles = allUnderSite.filter((p) => /\.md$/i.test(p));
    const repoImagePaths = allUnderSite.filter((p) => /\.(png|jpe?g|webp)$/i.test(p));
    const readMd = async (mdPath) => {
      const full = resolveInsideSiteRoot(siteRoot, mdPath);
      const st = await fs.lstat(full);
      if (!st.isFile()) throw new Error("not a regular file");
      if (st.size > MAX_MD_BYTES) throw new Error(`too large (${st.size} bytes)`);
      return fs.readFile(full, "utf8");
    };
    const readImg = async (repoPath) => {
      const full = resolveInsideSiteRoot(siteRoot, repoPath);
      const st = await fs.lstat(full);
      if (!st.isFile()) throw new Error("not a regular file");
      if (st.size > MAX_IMG_BYTES) throw new Error(`too large (${st.size} bytes)`);
      return fs.readFile(full);
    };
    return { mdFiles, repoImagePaths, readMd, readImg };
  }

  const headers = { Accept: "application/vnd.github+json", "User-Agent": "zechub-wiki-mirror-script" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const treeUrl = `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`;
  const tree = JSON.parse((await fetchLimited(treeUrl, 40 * 1024 * 1024, headers)).toString("utf8"));
  if (tree.truncated) {
    throw new Error("the repository tree was truncated; refusing to pass on a partial listing");
  }
  const blobs = (tree.tree || []).filter((n) => n.type === "blob").map((n) => n.path);
  const mdFiles = blobs.filter((p) => /^site\/.+\.md$/i.test(p));
  const repoImagePaths = blobs.filter((p) => /^site\/.+\.(png|jpe?g|webp)$/i.test(p));
  const readMd = async (mdPath) => (await fetchLimited(toRawUrl(mdPath), MAX_MD_BYTES)).toString("utf8");
  const readImg = async (repoPath, rawUrl) => fetchLimited(rawUrl || toRawUrl(repoPath), MAX_IMG_BYTES);
  return { mdFiles, repoImagePaths, readMd, readImg };
}

async function main() {
  const argv = process.argv.slice(2);
  const args = new Set(argv);
  const write = args.has("--write");
  const force = args.has("--force");
  const vendoredOnly = args.has("--vendored-only");
  const noSnapshot = args.has("--no-snapshot");
  const contentDir = parseFlag(argv, "--content-dir");
  const outDir = path.resolve(parseFlag(argv, "--out-dir") || defaultOutDir);
  const snapshotDir = path.resolve(parseFlag(argv, "--snapshot-dir") || defaultSnapshotDir);

  // 1. Enumerate every markdown file and raster asset in the content repo.
  const { mdFiles, repoImagePaths, readMd, readImg } = await loadContentRepoFiles(contentDir);
  if (mdFiles.length === 0) {
    console.error("No markdown files found under site/ — refusing to pass an empty check.");
    process.exit(1);
  }
  console.log(`Scanning ${mdFiles.length} content markdown files...`);

  // 2. Collect mirrored GitHub image URLs, page-relative refs, and site-absolute /content-images/* refs.
  const wantedMirrors = new Map(); // mirror filename -> { src, mdPaths: Set }
  const vendoredRefs = new Map(); // relative path under public/content-images/ -> Set(mdPath)
  const invalidRefs = new Map(); // bad raw ref -> Set(mdPath)
  let fetchErrors = 0;

  const recordVendored = (md, sourceLabel) => {
    const { valid, invalid } = contentImageRefsIn(md);
    for (const rel of valid) {
      if (!vendoredRefs.has(rel)) vendoredRefs.set(rel, new Set());
      vendoredRefs.get(rel).add(sourceLabel);
    }
    for (const bad of invalid) {
      if (!invalidRefs.has(bad)) invalidRefs.set(bad, new Set());
      invalidRefs.get(bad).add(sourceLabel);
    }
  };

  await pool(mdFiles, async (mdPath) => {
    try {
      const md = await readMd(mdPath);
      recordVendored(md, mdPath);
      const urls = vendoredOnly ? pageRelativeImageUrlsIn(md, mdPath) : imageUrlsIn(md, mdPath);
      for (const src of urls) {
        const name = mirrorName(src);
        if (!name) continue;
        if (!wantedMirrors.has(name)) {
          wantedMirrors.set(name, { src, mdPaths: new Set() });
        }
        wantedMirrors.get(name).mdPaths.add(mdPath);
      }
    } catch (e) {
      fetchErrors++;
      console.warn(`  ERROR reading ${mdPath}: ${e.message}`);
    }
  });

  // Also scan local served-en-snapshot/*.md so PRs editing pageOverrides or snapshots cannot introduce broken /content-images/ refs.
  let snapshotCount = 0;
  if (!noSnapshot) {
    const hasSnapshotDir = await fs
      .stat(snapshotDir)
      .then((st) => st.isDirectory())
      .catch(() => false);
    if (hasSnapshotDir) {
      const snapFiles = (await walkLocalFiles(snapshotDir)).filter((f) => /\.md$/i.test(f));
      snapshotCount = snapFiles.length;
      for (const rel of snapFiles) {
        const md = await fs.readFile(path.join(snapshotDir, rel), "utf8");
        recordVendored(md, `served-en-snapshot/${rel}`);
      }
    }
  }

  // 3. Check what is missing from public/content-images/.
  await fs.mkdir(outDir, { recursive: true });

  const missingMirrors = []; // [name, src]
  for (const [name, info] of wantedMirrors) {
    const exists = await isRegularFile(resolveInsideDir(outDir, name));
    if (!exists || (write && force)) missingMirrors.push([name, info.src]);
  }

  const missingVendored = []; // { rel, mdPaths, resolved }
  for (const [rel, mdPaths] of vendoredRefs) {
    const exists = await isRegularFile(resolveInsideDir(outDir, rel));
    if (!exists) {
      const resolved = resolveSiteImageSource(rel, [...mdPaths], repoImagePaths);
      missingVendored.push({ rel, mdPaths: [...mdPaths], resolved });
    }
  }

  const mirrorScopeLabel = vendoredOnly ? "page-relative" : "GitHub/relative";
  console.log(
    `Checked ${vendoredRefs.size} /content-images/ refs` +
      (snapshotCount ? ` (incl. ${snapshotCount} served-en-snapshot pages)` : "") +
      ` and ${wantedMirrors.size} ${mirrorScopeLabel} mirror refs: ` +
      `${missingVendored.length} missing vendored, ${missingMirrors.length} missing mirror, ` +
      `${invalidRefs.size} invalid path(s), ${fetchErrors} read error(s).`,
  );

  if (invalidRefs.size > 0) {
    for (const [bad, sources] of invalidRefs) {
      console.error(`  INVALID /content-images/ ref: ${bad} (in ${[...sources].slice(0, 3).join(", ")})`);
    }
  }

  if (!write) {
    for (const item of missingVendored) {
      console.log(`  missing vendored: /content-images/${item.rel} (referenced by ${item.mdPaths.slice(0, 3).join(", ")})`);
      if (item.resolved.url) {
        console.log(`                    source candidate: ${item.resolved.url}`);
      } else if (item.resolved.ambiguous) {
        console.log(`                    ambiguous sources: ${item.resolved.ambiguous.join(", ")}`);
      }
    }
    for (const [name, src] of missingMirrors) {
      console.log(`  missing mirror:   ${name}\n                    ${src}`);
    }
    const hasProblems = missingVendored.length > 0 || missingMirrors.length > 0 || invalidRefs.size > 0 || fetchErrors > 0;
    if (missingVendored.length > 0 || missingMirrors.length > 0) {
      console.log("\nRun again with --write to fetch and convert missing raster images.");
    }
    process.exit(hasProblems ? 1 : 0);
  }

  // 4. Download, re-encode, save. (sharp is loaded only here, so check mode needs nothing but Node.)
  const { default: sharp } = await import("sharp");
  let ok = 0;
  let failed = fetchErrors + invalidRefs.size;

  const writeByTarget = new Map(); // dedupe by target rel path to prevent concurrent write races
  for (const [name, src] of missingMirrors) {
    const repoPath = rawUrlToSiteRepoPath(src);
    if (!repoPath) {
      failed++;
      console.warn(`  SKIPPED ${name}: invalid or unsafe source URL (${src})`);
      continue;
    }
    if (!writeByTarget.has(name)) {
      writeByTarget.set(name, { rel: name, src, repoPath });
    }
  }
  for (const item of missingVendored) {
    if (writeByTarget.has(item.rel)) continue;
    if (item.resolved.url && item.resolved.repoPath) {
      writeByTarget.set(item.rel, { rel: item.rel, src: item.resolved.url, repoPath: item.resolved.repoPath });
    } else if (item.resolved.ambiguous) {
      failed++;
      console.warn(`  SKIPPED /content-images/${item.rel}: ambiguous source candidates (${item.resolved.ambiguous.join(", ")})`);
    } else {
      failed++;
      console.warn(`  SKIPPED /content-images/${item.rel}: no matching raster source found in ${OWNER}/${REPO} (or non-webp asset requires manual review)`);
    }
  }
  const writeQueue = [...writeByTarget.values()];

  await pool(writeQueue, async ({ rel, src, repoPath }) => {
    try {
      const target = resolveInsideDir(outDir, rel);
      // Refuse symlinks at target or any existing intermediate directory inside outDir.
      let walk = path.resolve(outDir);
      for (const seg of rel.split("/")) {
        walk = path.join(walk, seg);
        try {
          const st = await fs.lstat(walk);
          if (st.isSymbolicLink()) throw new Error(`refusing symlink output path: ${rel}`);
        } catch (err) {
          if (err?.code !== "ENOENT") throw err;
          break;
        }
      }
      const buf = await readImg(repoPath, src);
      if (!hasSignature(buf)) throw new Error("not a PNG/JPEG/WebP file");
      const webp = await sharp(buf, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, webp);
      ok++;
      console.log(`  saved ${rel} (${Math.round(webp.length / 1024)} KB)`);
    } catch (e) {
      failed++;
      console.warn(`  FAILED ${rel}: ${e.message}`);
    }
  });

  console.log(`Done: ${ok} saved, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
