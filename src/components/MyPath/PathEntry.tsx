"use client";

import { ArrowRight, Bookmark, Check, Compass } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { normalizePath } from "@/lib/learningPaths";
import type { Searcher } from "@/types";
import { useMyPath } from "./PathProvider";
import { usePathCopy, formatPathText as fmt } from "./usePathCopy";

export function PathEntry() {
  const { state, ready } = useMyPath();
  const { copy, paths } = usePathCopy();
  const path = paths.find((item) => item.id === state.activePath);
  const done = path ? (state.completed[path.id] ?? []).length : 0;
  return (
    <Link
      href="/my-path"
      aria-label={
        path && ready
          ? fmt(copy.headerProgress, { done, total: path.steps.length })
          : copy.myPath
      }
      className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-nav-foreground hover:bg-brand/10 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-3"
    >
      <Compass size={18} aria-hidden="true" className="sm:hidden" />
      <span className="hidden sm:inline">{copy.myPath}</span>
      {ready && path && (
        <span className="hidden rounded-full bg-brand/10 px-2 py-0.5 text-xs text-slate-800 dark:text-slate-100 md:inline">
          {done}/{path.steps.length}
        </span>
      )}
    </Link>
  );
}

// Same look as the live-numbers strip under it (ZcashStats): one tinted box, the heading font for the label and the
// title, plain text for the line below, and a single outlined action on the right. `className` carries the box style.
export function HomePathCard({ className = "" }: { className?: string }) {
  const { state, ready } = useMyPath();
  const { copy, paths } = usePathCopy();
  const path = ready ? paths.find((item) => item.id === state.activePath) : undefined;
  const completed = path ? (state.completed[path.id] ?? []) : [];
  const next = path?.steps.find((step) => !completed.includes(step.href));
  return (
    <div
      aria-label={copy.myPath}
      role="region"
      data-snow-ledge=""
      className={`flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between ${className}`}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-xs uppercase tracking-widest text-slate-700 dark:text-slate-200">
          <Compass size={14} aria-hidden="true" />
          {copy.myPath}
        </p>
        <h2 className="mt-2 font-[family-name:var(--font-heading)] text-2xl font-semibold text-slate-900 dark:text-slate-50 md:text-3xl">
          {path ? path.title : copy.homeHeading}
        </h2>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
          {path
            ? `${fmt(copy.homeProgress, { done: completed.length, total: path.steps.length })} · ${next ? fmt(copy.nextTitle, { title: next.title }) : copy.pathComplete}`
            : copy.homeIntro}
        </p>
      </div>
      <Link
        href={next?.href ?? "/my-path"}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-brand/60 px-4 py-2 text-sm font-semibold text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:text-brand-soft dark:focus-visible:ring-offset-slate-900 md:self-center"
      >
        {path && next ? copy.continuePath : path ? copy.viewPath : copy.explorePaths}
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}

export function PagePathActions({
  searchItems,
}: {
  searchItems: readonly Searcher[];
}) {
  const pathname = normalizePath(usePathname() || "/");
  const { state, ready, toggleStep, toggleSaved } = useMyPath();
  const { copy, paths } = usePathCopy();
  const active = paths.find((item) => item.id === state.activePath);
  const step = active?.steps.find(
    (item) => normalizePath(item.href) === pathname,
  );
  const item = searchItems.find(
    (entry) => normalizePath(entry.url) === pathname,
  );
  const title = step?.title ?? item?.name;
  if (!ready || !title || pathname === "/" || pathname === "/my-path")
    return null;
  const done =
    !!active && (state.completed[active.id] ?? []).includes(pathname);
  const saved = state.saved.some((page) => page.href === pathname);
  const next = active?.steps.find(
    (entry) =>
      entry.href !== pathname &&
      !(state.completed[active.id] ?? []).includes(entry.href),
  );
  return (
    <aside
      aria-label={copy.pageActions}
      className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8"
    >
      <div className="text-sm text-slate-600 dark:text-slate-300">
        {step && active ? (
          <>
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {active.title}
            </span>{" "}
            · {fmt(copy.stepPosition, { current: active.steps.indexOf(step) + 1, total: active.steps.length })}
          </>
        ) : (
          copy.keepPage
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={saved}
          onClick={() => toggleSaved(pathname, title)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Bookmark size={16} aria-hidden="true" />
          {saved ? copy.saved : copy.savePage}
        </button>
        {step && active && (
          <button
            type="button"
            aria-pressed={done}
            onClick={() => toggleStep(active.id, pathname)}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand/40 px-3 text-sm font-medium text-slate-800 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:text-slate-100"
          >
            <Check size={16} aria-hidden="true" />
            {done ? copy.completed : copy.markComplete}
          </button>
        )}
        {done && next && (
          <Link
            href={next.href}
            className="inline-flex min-h-10 items-center rounded-lg bg-[color:color-mix(in_srgb,var(--color-brand)_75%,black)] px-3 text-sm font-semibold text-on-brand hover:bg-[color:color-mix(in_srgb,var(--color-brand)_65%,black)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {fmt(copy.nextTitle, { title: next.title })}
          </Link>
        )}
      </div>
    </aside>
  );
}
