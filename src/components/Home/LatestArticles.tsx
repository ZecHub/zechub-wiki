import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArrowRight } from "lucide-react";
import { getDictionary } from "@/lib/getDictionary";
import type { LatestArticle } from "@/lib/latestArticles";

function loadArticles(): Record<string, LatestArticle[]> {
  try {
    const file = join(process.cwd(), "public/search-index/manifest.json");
    return JSON.parse(readFileSync(file, "utf8")).latest ?? {};
  } catch {
    // Local dev and builds without the optional search index.
    return {};
  }
}

const articles = loadArticles();

export default async function LatestArticles({ locale }: { locale: string }) {
  const pages = articles[locale];
  if (!pages?.length) return null;

  const copy = await getDictionary(locale) as {
    homeLanding: { latestArticles: string };
    exploreMenu: Record<string, string>;
  };
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <section aria-labelledby="latest-articles" className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-6 md:pb-20">
      <h2 id="latest-articles" className="mb-8 scroll-mt-24 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-3xl">
        {copy.homeLanding.latestArticles}
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {pages.map(({ href, title, section, excerpt, added }) => (
          <li key={href} className="min-w-0">
            <a
              href={href}
              className="group block h-full rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-soft"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-medium text-blue-700 dark:text-brand-soft">{copy.exploreMenu[section] ?? section}</span>
                <time className="text-slate-600 dark:text-slate-300" dateTime={added}>{format.format(new Date(added))}</time>
              </div>
              <h3 className="mt-3 flex items-center justify-between gap-3 text-lg font-semibold text-slate-900 group-hover:underline dark:text-slate-50">
                <bdi className="min-w-0 wrap-anywhere">{title}</bdi>
                <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </h3>
              <p className="mt-1.5 truncate text-[15px] text-slate-700 dark:text-slate-200">{excerpt}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
