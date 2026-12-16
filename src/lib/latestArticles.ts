// Data source for the home page's "Latest articles" block (issue #1425).
//
// The manifest is generated at build time by
// scripts/generate-latest-manifest.mjs into public/latest-manifest.json —
// purely from the content repo's git history and menu-titles manifest, no
// network, no trackers. When the file is missing (generator skipped, old
// deploy, manifest outage) this answers null and the home block renders
// nothing: exactly today's behaviour, never an error.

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
}

export interface LatestManifest {
  generatedAt: string;
  newWindowDays: number;
  entries: LatestArticle[];
}

import raw from "../../public/latest-manifest.json";

const manifest = raw as LatestManifest | null;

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
