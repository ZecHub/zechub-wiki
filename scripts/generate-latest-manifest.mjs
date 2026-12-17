// scripts/generate-latest-manifest.mjs
//
// Generates public/latest-manifest.json at build time: the newest content
// pages of the wiki, oldest-commit first-seen ordering, for the home page's
// "Latest articles" block (issue ZecHub/zechub-wiki#1425).
//
// Why: new pages are published almost daily, but nothing on the site changes
// when they land — nav (navigation.ts) and search (searcher.ts) are
// hand-maintained lists, and the home page is fully static. Readers discover
// new pages by luck. This manifest gives the home page a zero-runtime,
// tracker-free "Latest articles" section driven entirely by git history.
//
// Design (mirrors scripts/generate-search-index.mjs / generate-llms-txt.mjs):
//   - DATA SOURCE is git history of the CONTENT repo, not the frontend repo.
//     CONTENT_DIR (default ../zechub relative to this repo) must be a checkout
//     of zechub/zechub. One `git log` call, no network, no API quota.
//   - TITLES come from the content repo's translation/menu-titles/en.json —
//     the same manifest the site's menu and sitemap already read, so labels
//     can never disagree with the sidebar.
//   - EXCERPTS come from the page's first non-heading prose lines, extracted
//     the same stripped way extract-title does (no markdown syntax leaks).
//   - EXCLUSIONS reuse src/lib/wikiPaths.ts HIDDEN_CONTENT_SECTIONS
//     (archive/, tutorials/ — the catch-all route 404s them) and the global
//     pages menu-titles already excludes.
//   - BEST-EFFORT throughout: a missing content checkout, a missing manifest,
//     or an old git that lacks --diff-filter support writes nothing and exits
//     0 with a warning. A missing manifest degrades the home page to "no
//     latest block" (LatestArticles renders null), which is today's behaviour.
//
// Run (wired into `prebuild`):  node scripts/generate-latest-manifest.mjs
// Plain node is fine: no TypeScript imports at runtime (constants duplicated
// on purpose, kept tiny, and check-latest-manifest cross-checks them in CI).

import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_PATH = join(root, "public", "latest-manifest.json");

// ---- configuration ----------------------------------------------------------

// Where the content repo lives. Prebuild machines check it out next to the
// frontend repo; override with CONTENT_DIR for anything else.
const CONTENT_DIR = resolve(root, process.env.CONTENT_DIR ?? "../zechub");
// Vercel/CI never have a sibling content checkout. Fall back to a throwaway
// full clone of the public content repo (same source search-index uses via
// raw.githubusercontent). Cheap: ~1 min, cached across builds on Vercel.
const CONTENT_REPO = process.env.CONTENT_REPO ?? "ZecHub/zechub";
// Locales whose titles/excerpts ship in the manifest (routing.locales minus
// 'en', which is the base entries themselves). Per-locale data is SMALL:
// only the ~MAX_ENTRIES newest pages carry localized strings, not the corpus.
const LATEST_LOCALES = (
  process.env.LATEST_LOCALES ??
  "it,fr,es,de,pt,ar,zh,hi,ru,ja,ko,tr,uk,sw,yo,ig,ak,ee,id,el,fa,ha"
)
  .split(",")
  .map((l) => l.trim())
  .filter(Boolean);
const CONTENT_BRANCH = process.env.CONTENT_BRANCH ?? "main";
// i18n strings only for the newest N entries — exactly the slice the home
// block renders. Shipping all 22 locales × 40 entries inside the client
// bundle grew the home chunk ~24× (129 KB gz) for data one locale × 6
// cards ever shows.
const I18N_MAX_ENTRIES = Number(process.env.I18N_MAX_ENTRIES ?? 6);
// How many pages to keep in the manifest (the home block shows the newest 6;
// the extra headroom lets a future /latest page render from the same file
// without a schema change).
const MAX_ENTRIES = Number(process.env.LATEST_MANIFEST_MAX ?? 40);
// Pages newer than this many days are flagged isNew by the UI.
const NEW_DAYS = 14;
// Sections never served by the catch-all route (src/lib/wikiPaths.ts).
// Duplicated here so the script stays plain node; CI cross-checks (see
// scripts/check-latest-manifest.mjs).
const HIDDEN_CONTENT_SECTIONS = ["archive", "tutorials"];

const t0 = Date.now();
const warn = (m) => console.warn(`[latest-manifest] ${m}`);
const info = (m) => console.log(`[latest-manifest] ${m}`);

// ---- helpers ----------------------------------------------------------------

/** "site/Start_Here/Foo.md" -> { category: "Start_Here", file: "Foo.md" } */
function splitKey(key) {
  const parts = key.replace(/^site\//i, "").split("/");
  const file = parts.pop();
  if (!file || !parts.length) return null;
  return { category: parts.join("/"), file };
}

/** Manifest key -> wiki URL, mirroring keyToWikiPath in src/lib/wikiPaths.ts. */
function keyToWikiPath(key) {
  return (
    "/" +
    key
      .replace(/^site\//i, "")
      .toLowerCase()
      .replace(/_/g, "-")
      .replace(/\.md$/i, "")
  );
}

/**
 * True when `headingLine` sits within the first ~15 lines of the body and
 * right after the page's H1 — i.e. it IS the localized summary heading
 * ("## In breve"), not some deep section heading further down.
 */
function isNearTopHeading(body, headingLine) {
  const lines = body.split("\n").slice(0, 15);
  const idx = lines.indexOf(headingLine);
  if (idx < 0) return false;
  const h1 = lines.findIndex((l) => /^#\s/.test(l.trim()));
  // h1 === -1 (no H1) must NOT pass: without an anchor heading the
  // proximity check is meaningless and would hijack ordinary prose pages.
  if (h1 < 0) return false;
  return idx > h1 && idx - h1 <= 3;
}

/** First ~2 sentences of a page's prose or summary, markdown stripped. Best-effort. */
function extractExcerpt(md, opts = {}) {
  // In TL;DR-tail mode we ARE reading a summary section: its bullet lines
  // are the payload, not noise (localized summaries are list-form).
  const includeLists = opts.includeLists === true;
  const body = md.replace(/^---\n[\s\S]*?\n---/, ""); // frontmatter
  const lines = body.split("\n");
  const prose = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (/^#{1,6}\s/.test(t)) continue; // headings
    if (/^(---|___|\*\*\*)$/.test(t)) continue; // rules
    // "Edit on GitHub" badge blocks (raw <a>/<img> HTML), quotes, images,
    // embeds, list items (unless reading a summary tail), table rows,
    // JSX/MDX component lines, and the recursion marker.
    if (/^<[^>]+>/.test(t)) continue;
    if (!includeLists && /^[>|![*\-+]/.test(t)) continue;
    else if (includeLists && /^[>|!]/.test(t)) continue;
    // In summary-tail mode a bullet marker is formatting, not content
    // (task boxes and numbered lists included).
    const clean = includeLists
      ? t.replace(/^[-*+]\s+(\[[ xX]\]\s+)?/, "").replace(/^\d+[.)]\s+/, "")
      : t;
    if (/^\{/.test(t) || /<\/?[A-Z]/.test(t)) continue;
    if (/^__skip__$/.test(clean)) continue;
    if (prose.push(clean) >= 3) break;
  }
  const text = prose
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> their text
    .replace(/[*_`~]/g, "") // inline emphasis/code
    .replace(/\s+/g, " ")
    .trim();
  // NOTE: no early empty return — a bullet-only summary page (heading +
  // list, no prose paragraphs) still reaches the TL;DR/summary extraction
  // below; returning "" here would discard its readable summary.
  const firstSentences = (src) => {
    const s = src.split(/(?<=[.!?])\s+/);
    const out = s.slice(0, 2).join(" ");
    return out.length > 220 ? out.slice(0, 217).trimEnd() + "…" : out;
  };
  // Prefer an actual TL;DR/summary bullet when the page opens with one —
  // those read far better in a card than whichever prose line comes first.
  const headLines = body.split("\n");
  // Priority 1: explicit English TL;DR/Summary heading, wherever it sits.
  let tldrLine = headLines
    .find((l) => /^#{1,3}\s*(TL;DR|Summary)/i.test(l.trim()));
  // Priority 2: a LOCALIZED summary heading — same role, translated
  // (it: "In breve", fr: "En bref", de: "Kurzfassung"…) — only when no
  // explicit one exists anywhere in the page. Note this fallback can also
  // fire on English pages without TL;DR/Summary; that is intended (their
  // localized equivalents get the same treatment) and explicit headings
  // always win.
  if (!tldrLine) {
    tldrLine = headLines
      .find((l) => /^#{1,3}\s*.{0,40}$/.test(l.trim()) && isNearTopHeading(body, l));
  }
  if (tldrLine) {
    const after = body.slice(body.indexOf(tldrLine) + tldrLine.length);
    const fromTldr = extractExcerpt("__skip__\n\n" + after, {
      includeLists: true,
    });
    if (fromTldr) return firstSentences(fromTldr);
  }
  return text ? firstSentences(text) : "";
}

// ---- git history: first-commit date per content page -------------------------

let contentDirOverride = null; // set when we clone the content repo ourselves

function collectFirstSeenDates() {
  if (contentDirOverride === null && !existsSync(join(CONTENT_DIR, ".git"))) {
    // No sibling checkout (Vercel, CI, fresh clones). Clone the public
    // content repo ourselves — with enough history for real first-commit
    // dates. --shallow-since keeps it cheap without falsifying dates.
    const tmp = join(root, ".content-clone-tmp");
    rmSync(tmp, { force: true, recursive: true });
    info(`no checkout at ${CONTENT_DIR} — cloning ${CONTENT_REPO}@${CONTENT_BRANCH}…`);
    try {
      execFileSync("git", [
        "clone", "--no-checkout", "--single-branch",
        "--branch", CONTENT_BRANCH,
        "--shallow-since=2016-01-01",
        `https://github.com/${CONTENT_REPO}.git`, tmp,
      ], { stdio: "ignore" });
    } catch (err) {
      warn(`clone of ${CONTENT_REPO} failed: ${err.message}. Skipping.`);
      rmSync(tmp, { force: true, recursive: true });
      return null;
    }
    contentDirOverride = tmp;
    // --no-checkout leaves no working tree; materialize the files we read
    // (menu-titles JSON + page markdown) by piping git archive into tar.
    execFileSync("sh", ["-c",
      `git -C '${tmp}' archive HEAD translation/menu-titles translations site | tar -x -C '${tmp}'`,
    ], { stdio: "ignore" });
  }
  const dir = contentDirOverride ?? CONTENT_DIR;
  // Reviewer MAJOR: a shallow clone (CI depth=1 checkout, tarball-extracted
  // dir) passes the .git check but treats the boundary as root, so existing
  // pages surface as "added" on the boundary date — old pages would look
  // brand-new. Refuse shallow history outright.
  try {
    const shallow = execFileSync(
      "git",
      ["-C", dir, "rev-parse", "--is-shallow-repository"],
      { encoding: "utf8" },
    ).trim();
    if (shallow === "true") {
      warn(
        `${dir} is a SHALLOW clone — first-seen dates would be wrong. ` +
          `Run 'git fetch --unshallow' or set CONTENT_DIR to a full checkout. Skipping.`,
      );
      return null;
    }
  } catch (err) {
    warn(`git rev-parse failed: ${err.message}. Skipping.`);
    return null;
  }
  // --diff-filter=A adds only; --format=%as is the author date (yyyy-mm-dd).
  // Newest commits print first, so the FIRST occurrence of a path in the
  // output is that path's oldest (original) commit date. Renames surface as
  // A + D pairs: the new path starts fresh, which is the honest reading —
  // the page at its new URL IS new.
  let log;
  try {
    log = execFileSync(
      "git",
      [
        "-C",
        dir,
        "log",
        "--diff-filter=A",
        "--format=%as",
        "--name-only",
        "--",
        "site/",
      ],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
  } catch (err) {
    warn(`git log failed: ${err.message}. Skipping.`);
    return null;
  }

  const firstSeen = new Map(); // "site/…/Foo.md" -> "yyyy-mm-dd"
  let date = null;
  for (const line of log.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      date = t;
      continue;
    }
    if (t.startsWith("site/") && t.endsWith(".md") && !firstSeen.has(t)) {
      firstSeen.set(t, date);
    }
  }
  return firstSeen;
}

// ---- empty-manifest fallback (reviewer BLOCKER fix) ------------------------
// CI, forks and Vercel previews import public/latest-manifest.json statically;
// an absent file fails compilation before getLatestArticles() can answer null.
// When no content history is available we write a valid EMPTY manifest so the
// build stays green and the home page degrades to "no block" as documented.

function writeEmptyManifest() {
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(
    OUT_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString().slice(0, 10),
        newWindowDays: NEW_DAYS,
        entries: [],
      },
      null,
      2,
    ) + "\n",
  );
}

// ---- main ---------------------------------------------------------------------

function main() {
  const firstSeen = collectFirstSeenDates();
  // Payload: real entries when history exists; a valid EMPTY manifest
  // otherwise (reviewer BLOCKER — CI/fork builds import this statically).
  const payload = firstSeen && firstSeen.size > 0 ? buildPayload(firstSeen) : {
    generatedAt: new Date().toISOString().slice(0, 10),
    newWindowDays: NEW_DAYS,
    entries: [],
  };
  if (!firstSeen || firstSeen.size === 0) {
    warn("no page history available — writing EMPTY manifest (no block, buildable).");
  }
  writeOut(payload);
  if (payload.entries.length === 0) {
    info("wrote EMPTY manifest (no history available) — buildable, no block shown.");
  } else {
    info(`wrote ${payload.entries.length} entries to ${OUT_PATH} in ${Date.now() - t0}ms`);
  }
}
// Titles: the English menu-titles manifest, same file the site menu reads.
function buildPayload(firstSeen) {
  const dir = contentDirOverride ?? CONTENT_DIR;
  const titlesPath = join(
    dir,
    "translation",
    "menu-titles",
    "en.json",
  );
  let titles = {};
  if (existsSync(titlesPath)) {
    try {
      titles = JSON.parse(readFileSync(titlesPath, "utf8"));
    } catch {
      warn(`${titlesPath} is not valid JSON — falling back to filenames.`);
    }
  } else {
    warn(`menu-titles manifest not found at ${titlesPath} — filenames only.`);
  }

  // Per-locale titles, same manifests the site menu/sitemap read. A locale
  // whose manifest is absent or corrupt simply falls back to English per
  // field at render time — a locale map missing keys is never an error.
  const localeTitles = {};
  for (const locale of LATEST_LOCALES) {
    const p = join(dir, "translation", "menu-titles", `${locale}.json`);
    if (!existsSync(p)) continue;
    try {
      const parsed = JSON.parse(readFileSync(p, "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        localeTitles[locale] = parsed;
      }
    } catch {
      warn(`${p} is not valid JSON — locale falls back to English.`);
    }
  }

  // Section display names, matching sitemapSections' humanizeCategory.
  const humanize = (c) =>
    c
      .split(/[_-]+/)
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(" ");

  const entries = [];
  for (const [key, date] of firstSeen) {
    if (!date) continue;
    const parts = splitKey(key);
    if (!parts) continue;
    // Hidden sections: the route 404s them, so never surface them.
    const firstSeg = key.replace(/^site\//i, "").split("/")[0].toLowerCase();
    if (HIDDEN_CONTENT_SECTIONS.includes(firstSeg)) continue;

    // A deleted-or-renamed page whose file is gone AND whose manifest key is
    // gone would 404 — skip anything neither the file system nor the
    // menu-titles manifest knows about. (git keeps old paths forever; this
    // keeps the manifest listing only pages that actually resolve.)
    const title = titles[parts.category + "/" + parts.file];
    const fileGone = !existsSync(join(dir, key));
    if (fileGone && !title) continue;

    const slugPath = keyToWikiPath(key);
    let excerpt = "";
    try {
      const md = readFileSync(join(dir, key), "utf8");
      excerpt = extractExcerpt(md);
    } catch {
      /* file deleted since; still list it with no excerpt */
    }

    entries.push({
      path: slugPath,
      // menu-titles keys are site-relative WITHOUT the "site/" prefix;
      // git-history keys carry it.
      title: title || parts.file.replace(/\.md$/i, "").replace(/_/g, " "),
      section: humanize(parts.category),
      firstCommit: date,
      excerpt,
      key, // manifest key, for consumers that want the raw identity
    });
  }

  entries.sort((a, b) => b.firstCommit.localeCompare(a.firstCommit));

  // Per-locale title/excerpt, computed AFTER the date sort so the localized
  // slice is exactly the newest I18N_MAX_ENTRIES — the cards the home block
  // actually renders. Git-log order is commit/author-date order and can
  // disagree with firstCommit; deciding inside the collection loop would
  // localize the wrong pages (round-2 reviewer finding, Orchard case).
  for (const entry of entries.slice(0, I18N_MAX_ENTRIES)) {
    const key = entry.key;
    const parts = splitKey(key);
    if (!parts) continue;
    const manifestKey = parts.category + "/" + parts.file;
    const i18n = {};
    for (const locale of LATEST_LOCALES) {
      const lt = localeTitles[locale]?.[manifestKey];
      let lexcerpt;
      try {
        const md = readFileSync(
          join(dir, "translations", locale, key),
          "utf8",
        );
        lexcerpt = extractExcerpt(md);
      } catch {
        /* no translated body for this locale — title-only localization */
      }
      // An empty extraction (heading matched but nothing readable after)
      // must NOT be stored: the renderer would honor "" over the English
      // excerpt and show a blank card line.
      if (lexcerpt === "") lexcerpt = undefined;
      if (lt || lexcerpt !== undefined) {
        i18n[locale] = {};
        if (lt) i18n[locale].title = lt;
        if (lexcerpt !== undefined) i18n[locale].excerpt = lexcerpt;
      }
    }
    if (Object.keys(i18n).length > 0) entry.i18n = i18n;
  }


  const cutoff = Date.now() - NEW_DAYS * 86400_000;
  return {
    generatedAt: new Date().toISOString().slice(0, 10),
    newWindowDays: NEW_DAYS,
    entries: entries.slice(0, MAX_ENTRIES).map((e) => ({
      ...e,
      isNew: new Date(e.firstCommit + "T12:00:00Z").getTime() >= cutoff,
    })),
  };
}

function writeOut(payload) {
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  // Atomic write: a plain writeFileSync can leave a half-written file on
  // crash. Write temp, rm old, rename — on POSIX rename is
  // atomic; rmSync first keeps Windows (no rename-over-existing) happy.
  const tmpPath = OUT_PATH + ".tmp";
  writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + "\n");
  rmSync(OUT_PATH, { force: true });
  renameSync(tmpPath, OUT_PATH);
}

// Cleanup: the throwaway content clone must not linger in the deploy image.
if (contentDirOverride) rmSync(contentDirOverride, { force: true, recursive: true });

main();
