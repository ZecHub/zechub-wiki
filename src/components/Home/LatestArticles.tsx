"use client";

// "Latest articles" on the home page (issue ZecHub/zechub-wiki#1425).
//
// Newest wiki pages, generated at build time into
// public/latest-manifest.json by scripts/generate-latest-manifest.mjs —
// pure git history, no manual edits per page, no trackers. Renders nothing
// when the manifest is absent, so old deploys degrade to the current design.

import { useLanguage } from "@/context/LanguageContext";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import {
  getLatestArticles,
  getLatestGeneratedAt,
  type LatestArticle,
} from "@/lib/latestArticles";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900";

// Same card language as Start Here / More to Explore (Home.tsx cardStyles):
// filled look + its hover, shared verbatim so the sections can't drift apart.
type CardStyle = {
  base: string;
  hover: string;
};
const cardStyles: Record<"filled" | "outline", CardStyle> = {
  filled: {
    base: "rounded-xl bg-slate-100 dark:bg-slate-800/60",
    hover: "transition-colors hover:bg-slate-200/70 dark:hover:bg-slate-800",
  },
  outline: {
    base: "rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/30",
    hover: "transition-colors hover:border-brand",
  },
};
const homePageCards = "filled";

function formatDate(iso: string): string {
  try {
    return new Date(iso + "T12:00:00Z").toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
  } catch {
    return iso;
  }
}

function ageInDays(iso: string): number {
  return Math.round((Date.now() - new Date(iso + "T12:00:00Z").getTime()) / 86_400_000);
}

function LatestCard({ article, styles }: { article: LatestArticle; styles: CardStyle }) {
  const days = ageInDays(article.firstCommit);
  return (
    <Link
      href={article.path}
      className={`group relative flex flex-col overflow-hidden p-5 ${styles.hover} ${styles.base} ${focusRing}`}
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
        <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-brand">
          {article.section}
        </span>
        <span className="ml-auto font-medium text-slate-500 dark:text-slate-400">
          {article.isNew ? (
            <b className="font-bold text-green-600 dark:text-green-400">New · </b>
          ) : null}
          {formatDate(article.firstCommit)}
          {article.isNew && days >= 0 ? ` · ${days}d` : ""}
        </span>
      </div>
      <h3 className="text-base font-semibold leading-snug text-slate-900 dark:text-slate-100">
        {article.title}
      </h3>
      {article.excerpt ? (
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          {article.excerpt}
        </p>
      ) : null}
      <span
        className={`mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-brand ${focusRing} rounded`}
      >
        Read
        <ArrowRight
          aria-hidden="true"
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

export default function LatestArticles() {
  const { t } = useLanguage();
  // The generator writes nothing on failure; absent manifest = no section.
  const articles = getLatestArticles(6);
  if (!articles) return null;
  const generatedAt = getLatestGeneratedAt();

  return (
    <div>
      <SectionHeaderLite
        title={t?.homeLanding?.latest?.title ?? "Latest articles"}
        subtitle={t?.homeLanding?.latest?.subtitle ?? "Fresh from the community"}
        // "as of" keeps an evergreen page honest when deploys lag
        caption={generatedAt ? `updated ${formatDate(generatedAt)}` : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <LatestCard
            key={article.path}
            article={article}
            styles={cardStyles[homePageCards]}
          />
        ))}
      </div>
    </div>
  );
}

function SectionHeaderLite({
  title,
  subtitle,
  caption,
}: {
  title: string;
  subtitle?: string;
  caption?: string;
}) {
  return (
    <div className="mb-8">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-3xl">
        {title}
      </h2>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        {subtitle ? (
          <p className="max-w-xl text-base text-slate-600 dark:text-slate-300">
            {subtitle}
          </p>
        ) : null}
        {caption ? (
          <span className="shrink-0 rounded-full border border-green-500/40 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-green-600 dark:text-green-400">
            ● {caption}
          </span>
        ) : null}
      </div>
    </div>
  );
}
