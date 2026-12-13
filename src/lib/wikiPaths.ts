/**
 * Convert a menu-titles manifest key into the wiki route it represents.
 *
 * Keep this dependency-free because the same mapping is needed by server
 * features such as the sitemap and search-index builder. It intentionally
 * mirrors transformGithubFilePathToWikiLink in helpers.ts.
 */
export const keyToWikiPath = (key: string): string => {
  const wiki = key
    .replace("site/", "")
    .replace(/\w/g, (letter) => letter.toLowerCase())
    .replace(/_/g, "-")
    .replace(/\.md$/i, "");

  return "/" + wiki.replace(/^\/+/, "");
};

/**
 * Top-level content folders the site does not serve. The catch-all page route
 * answers 404 for them, so nothing that lists pages (sitemap.xml, the /sitemap
 * page, site search) may link to them either.
 */
export const HIDDEN_CONTENT_SECTIONS: readonly string[] = ["archive", "tutorials"];

/** True for a wiki path ("/archive/x"), slug path ("archive/x") or manifest key ("archive/X.md") in a hidden folder. */
export const isHiddenContentPath = (path: string): boolean => {
  const first = path.replace(/^\/+/, "").split("/")[0]?.toLowerCase() ?? "";
  return HIDDEN_CONTENT_SECTIONS.includes(first);
};
