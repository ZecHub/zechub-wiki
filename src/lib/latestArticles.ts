// Data source for the home page's "Latest articles" block (issue #1425).
//
// The manifest is generated at build time by
// scripts/generate-latest-manifest.mjs into public/latest-manifest.json —
// purely from the content repo's git history and menu-titles manifests, no
// network, no trackers. When the file is missing (generator skipped, old
// deploy, manifest outage) this answers null and the home block renders
// nothing: exactly today's behaviour, never an error.
//
// Localization: entries carry an optional `i18n` map of per-locale
// title/excerpt overrides (built from the same menu-titles manifests and
// translated page bodies the site itself serves). `localizeLatestArticle`
// picks the active locale's strings, falling back to English PER FIELD, so a
// page half-translated into a locale still renders completely. When a locale
// covers a page the card links to the `/<locale>`-prefixed URL; untranslated
// pages keep the English URL so no reader lands on a 404.

export interface LatestArticleI18n {
  title?: string;
  excerpt?: string;
}

export interface LatestArticle {
  /** Wiki path, e.g. "/zcash-tech/nu8". */
  path: string;
  /** Display title (menu-titles manifest, falls back to the filename). */
  title: string;
  /** Humanized top-level section, e.g. "Zcash Tech". */
  section: string;
  /** First-commit date, "yyyy-mm-dd". */
  firstCommit: string;
  /** First ~2 sentences of the page (or its TL;DR). May be empty. */
  excerpt: string;
  /** Within NEW_WINDOW_DAYS of the first commit. */
  isNew: boolean;
  /** Per-locale title/excerpt overrides, when the build had locale data. */
  i18n?: Record<string, LatestArticleI18n>;
}

/** An article as rendered for ONE locale (i18n resolved, href final). */
export interface LocalizedLatestArticle extends LatestArticle {
  /** Title after locale resolution (never empty when the entry is usable). */
  title: string;
  /** Excerpt after locale resolution (English when untranslated). */
  excerpt: string;
  /**
   * Final public URL: `/<locale><path>` when that locale covers the page,
   * the plain English path otherwise. This is a COMPLETE URL, not a
   * next-intl route pathname — render it with next/link (or any plain
   * anchor), NOT next-intl `<Link locale=…>`, which would treat the
   * already-prefixed path as a route and prefix it again (/it/it/…).
   */
  href: string;
}

export interface LatestManifest {
  generatedAt: string;
  newWindowDays: number;
  entries: LatestArticle[];
}

// The manifest is a build artifact (gitignored), so it may be absent — in CI
// unit tests, old deploys, or a generator outage. Load it defensively instead
// of a static import: absence degrades to null exactly like a corrupt file,
// and jest suites can import this module without running the generator first.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadManifest(): LatestManifest | null {
  try {
    const raw = JSON.parse(
      readFileSync(resolve(process.cwd(), "public/latest-manifest.json"), "utf8"),
    ) as LatestManifest | null;
    return raw ?? null;
  } catch {
    return null; // absent (CI/old deploy) or unreadable — same degrade path
  }
}
const manifest = loadManifest();

/**
 * The newest pages, newest first, optionally excluding hidden/empty ones.
 * Returns null when no manifest was generated — callers must render nothing
 * rather than an empty section.
 */
export function getLatestArticles(
  limit = 6,
): LatestArticle[] | null {
  if (!manifest || !Array.isArray(manifest.entries)) return null;
  const usable = manifest.entries.filter((e) => e?.path && e?.title);
  if (usable.length === 0) return null;
  return usable.slice(0, limit);
}

/** ISO date (yyyy-mm-dd) the manifest was generated, for a "as of" caption. */
export function getLatestGeneratedAt(): string | null {
  return manifest?.generatedAt ?? null;
}

/**
 * Resolve one article for a locale: localized title/excerpt when the manifest
 * carries them for `locale`, English per field otherwise, and a locale-
 * prefixed href only when the locale actually overrides the title — the same
 * menu-titles manifest that drives the override is what makes the localized
 * page exist, so title-present is the honest coverage signal we have in this
 * static, runtime-free module.
 */
export function localizeLatestArticle(
  article: LatestArticle,
  locale: string | undefined,
): LocalizedLatestArticle {
  const override =
    locale && locale !== "en" ? article.i18n?.[locale] : undefined;
  // Title and excerpt resolve INDEPENDENTLY (per-field fallback); title
  // presence alone is the coverage signal for the href prefix.
  const ltitle = override?.title;
  // An empty localized excerpt must fall back, never render blank.
  const lexcerpt = override?.excerpt || undefined;
  return {
    ...article,
    title: ltitle ?? article.title,
    excerpt: lexcerpt ?? article.excerpt,
    href: ltitle ? `/${locale}${article.path}` : article.path,
  };
}
