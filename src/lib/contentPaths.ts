/**
 * Does a wiki URL name anything the content manifest knows about?
 *
 * The catch-all route falls back to a "browse the sidebar" view whenever it
 * finds no article file. That is right for a section root like /guides, but
 * wrong for a dead article URL like /zcash-tech/light-wallet-node, which
 * answers HTTP 200 with an empty placeholder instead of a 404.
 *
 * The menu-titles manifest lists every content file, so a URL is known if it
 * matches a file or any folder above one. Being known is not enough to render:
 * the route still needs an article or a folder listing to show. If a section's
 * listing fails, sectionPagesFromManifest below can stand in for it.
 */

import { keyToWikiPath } from "./wikiPaths";

/** Manifest keys are Title_Case_With_Underscores, URLs are kebab-case. */
const norm = (segment: string): string =>
  segment.toLowerCase().replace(/[-_ ]/g, "");

/**
 * The content-repo file a wiki URL was generated from, read off the manifest.
 *
 * The sitemap and side menu build each page URL with keyToWikiPath(key). The
 * route used to rebuild the file path from the URL instead (getDynamicRoute,
 * which title-cases every folder), and that guess is wrong for folders that are
 * not Title_Case: /archive/coinholder-log-parser/help became
 * site/Archive/Coinholder_Log_Parser/Help.md, but the file is
 * site/archive/coinholder_log_parser/help.md. The case-insensitive fallback in
 * readFileAtRef only repairs the file name, not the folders, so those pages
 * 404 while the sitemap and menu link to them.
 *
 * Inverting the same mapping the URL came from gives the exact file. Returns
 * null when no manifest key maps to this URL (or the manifest failed to load),
 * so callers keep their existing resolution.
 */
export function manifestFileForSlug(
  slug: readonly string[],
  manifestKeys: readonly string[],
): string | null {
  if (slug.length === 0) return null;
  const want = ("/" + slug.join("/")).toLowerCase();
  const key = manifestKeys.find(
    (k) => /\.md$/i.test(k) && keyToWikiPath(k).toLowerCase() === want,
  );
  return key ? `/site/${key.replace(/^site\//i, "")}` : null;
}

export function isKnownContentPath(
  slug: readonly string[],
  manifestKeys: readonly string[],
): boolean {
  if (slug.length === 0) return false;

  // An empty manifest means the fetch failed, not that the content vanished.
  // Falling back to the old behaviour keeps an outage from turning the wiki
  // into 404s.
  if (manifestKeys.length === 0) return true;

  const target = slug.map(norm).join("/");

  return manifestKeys.some((key) => {
    const parts = key
      .replace(/^site\//i, "")
      .replace(/\.mdx?$/i, "")
      .split("/")
      .filter(Boolean);
    // The file itself, then every folder above it.
    for (let i = parts.length; i >= 1; i--) {
      if (parts.slice(0, i).map(norm).join("/") === target) return true;
    }
    return false;
  });
}

/**
 * Could this URL be served without guessing? Like isKnownContentPath, but a
 * page whose parent folder is known also passes.
 *
 * The manifest omits a few live files. Glossary_and_FAQs/Gallery/
 * Infographics.md is one: it sits in a folder beside the manifest's
 * Gallery.md, so its exact path is unknown while its parent is. Requiring the
 * parent rather than the page keeps those pages rendering and still rejects
 * made-up folders, which are what cost GitHub listings.
 */
export function isServableContentPath(
  slug: readonly string[],
  manifestKeys: readonly string[],
): boolean {
  if (isKnownContentPath(slug, manifestKeys)) return true;
  return slug.length > 1 && isKnownContentPath(slug.slice(0, -1), manifestKeys);
}

/**
 * The pages directly inside a section, as a GitHub listing of its folder would
 * return them. Stands in for that listing when it fails, e.g. on a rate limit.
 *
 * Nested pages are left out because the listing leaves them out too. A section
 * whose pages are all nested (e.g. tutorials) therefore has none.
 */
export function sectionPagesFromManifest(
  section: string,
  manifestKeys: readonly string[],
): string[] {
  const target = norm(section);
  return manifestKeys
    .map((key) => key.replace(/^site\//i, ""))
    .filter((key) => {
      const parts = key.split("/");
      return (
        parts.length === 2 && norm(parts[0]) === target && /\.md$/i.test(parts[1])
      );
    })
    .map((key) => `site/${key}`);
}
