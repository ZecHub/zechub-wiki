import { extractArticleMeta, SITE_DESCRIPTION, stripInlineMd, truncate } from "./helpers";
import { isHiddenContentPath, keyToWikiPath } from "./wikiPaths";

export type LatestArticle = {
  href: string;
  title: string;
  section: string;
  excerpt: string;
  added: string;
};

// Oldest first, on the publishing branch. An edit, an exact rename or a
// delete/re-add must not push an old article back to the top of the list.
export function firstAdditions(log: string) {
  const added = new Map<string, number>();
  let timestamp = 0;
  for (const line of log.split("\n")) {
    if (/^\d+$/.test(line)) {
      timestamp = Number(line);
      continue;
    }
    const [status, path, to] = line.split("\t");
    if (status === "A" && timestamp && !added.has(path)) added.set(path, timestamp);
    const original = added.get(path);
    if (status === "R100" && original && !added.has(to)) added.set(to, original);
  }
  return added;
}

type Page = { key: string; title: string; markdown: string };

export function latestArticles(locale: string, pages: Page[], dates: Map<string, number>) {
  const prefix = locale === "en" ? "" : `/${locale}`;
  const dir = prefix ? `translations${prefix}/site/` : "site/";
  const articles: LatestArticle[] = [];
  const seen = new Set<string>();
  const dated = pages
    .map(page => ({ page, time: dates.get(dir + page.key) ?? 0 }))
    .filter(entry => entry.time > 0)
    .sort((a, b) => b.time - a.time || a.page.key.localeCompare(b.page.key));

  for (const { page, time } of dated) {
    const path = keyToWikiPath(page.key);
    if (seen.has(path) || isHiddenContentPath(path) || !/^\/[\w-]+\/[\w/-]+$/.test(path)) continue;
    const { headline, description } = extractArticleMeta(page.markdown, prefix ? "" : page.title);
    // TL;DR lists can be the only introduction. The SEO helper skips lists
    // and falls back to the same site description for every page.
    const excerpt = description === SITE_DESCRIPTION
      ? truncate(stripInlineMd(page.markdown.match(/^[-*+]\s+(.+)$/m)?.[1] ?? ""), 160)
      : description;
    if (!headline || !excerpt) continue;
    const section = page.key.split("/")[0].replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
    articles.push({
      href: prefix + path,
      title: headline,
      section,
      excerpt,
      added: new Date(time * 1000).toISOString().slice(0, 10),
    });
    seen.add(path);
    if (articles.length === 4) break;
  }
  return articles;
}
