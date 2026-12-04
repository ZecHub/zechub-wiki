'use client';
import { ArrowUpRight, Compass, Coins, KeyRound, Rocket, Server, ShieldCheck, Wallet } from "lucide-react";
import type { ComponentType } from "react";
import { Link } from "@/i18n/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { transformGithubFilePathToWikiLink } from "@/lib/helpers";
import { menuLabelFor } from "@/lib/menuLabel";
import { READING_GROUPS, itemSlug } from "@/constants/readingPaths";

interface Props {
  folder: string;
  roots: string[];
  intro?: string;
  titles?: Record<string, string>;
  enTitles?: Record<string, string>;
}

// Icon and one-line description for each group of a tab. A group that is not listed here still renders, without them.
const GROUP_META: Record<string, { icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>; blurb: string }> = {
  "Network Upgrades": { icon: Rocket, blurb: "Every protocol upgrade, in the order it activated." },
  "Proofs and cryptography": { icon: ShieldCheck, blurb: "The proof systems, signatures and quantum questions behind Zcash." },
  "Shielded pools and addresses": { icon: Coins, blurb: "Where shielded funds live and how addresses work." },
  "Keys and privacy": { icon: KeyRound, blurb: "Selective disclosure, viewing keys and what outsiders can see." },
  "Protocol and roadmap": { icon: Compass, blurb: "Protocol designs and where Zcash is heading." },
  "Nodes and indexers": { icon: Server, blurb: "The software that runs and serves the network." },
  "Wallet software": { icon: Wallet, blurb: "Wallet engines and how they stay in sync." },
};

// Landing page of a tab whose pages are grouped in READING_GROUPS: the same groups as the side menu, so the tab never
// opens on an empty page. The ordered group (network upgrades) is drawn as a numbered row, the loose topics as cards.
// A page that is not listed goes to a last "More" group.
export default function SectionIndex({ folder, roots, intro, titles = {}, enTitles = {} }: Props) {
  const { t } = useLanguage();
  const chromeLabel = (name: string) => t?.menuLabels?.[name] ?? name;
  const cr: { heading?: string; next?: string } = t?.sideMenu?.continueReading ?? {};
  const groups = READING_GROUPS[folder] ?? [];
  const items = roots.map((item) => item.slice(0, -3));
  const bySlug = new Map(items.map((item) => [itemSlug(item), item]));
  const listed = new Set(groups.flatMap((g) => g.slugs));
  const sections = groups
    .map((g) => ({
      title: g.title,
      sequence: !!g.sequence,
      entries: g.slugs.map((s) => bySlug.get(s)).filter((x): x is string => !!x),
    }))
    .filter((s) => s.entries.length > 0);
  const rest = items.filter((item) => !listed.has(itemSlug(item)));
  if (rest.length > 0) sections.push({ title: "More", sequence: false, entries: rest });

  const href = (item: string) => `/${transformGithubFilePathToWikiLink(item)}`;
  const label = (item: string) => menuLabelFor(item, titles, enTitles);
  const ordered = sections.filter((s) => s.sequence);
  const topics = sections.filter((s) => !s.sequence);
  // The reading starts with the first page of the first ordered group (for Zcash Tech, the oldest network upgrade).
  const start = ordered[0]?.entries[0];

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-14 pt-4">
      {intro ? <p className="mb-10 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">{intro}</p> : null}
      {ordered.map((section) => {
        const Icon = GROUP_META[section.title]?.icon;
        return (
          <section key={section.title} className="mb-12" aria-labelledby={`si-${section.title}`}>
            <div className="mb-4 flex items-center gap-3">
              {Icon ? (
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand dark:bg-brand/15 dark:text-brand-soft">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
              ) : null}
              <div>
                <h2 id={`si-${section.title}`} className="text-xl font-semibold tracking-tight">
                  {chromeLabel(section.title)}
                </h2>
                {GROUP_META[section.title] ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">{GROUP_META[section.title].blurb}</p>
                ) : null}
              </div>
            </div>
            <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 pl-0">
              {section.entries.map((item, i) => (
                <li key={item}>
                  <Link
                    href={href(item)}
                    className="group flex h-full items-baseline gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium transition-colors hover:border-brand/60 hover:bg-brand/5 dark:border-white/10 dark:hover:border-brand/50 dark:hover:bg-brand/10"
                  >
                    <span className="text-[11px] tabular-nums text-slate-400 group-hover:text-brand dark:text-slate-500 dark:group-hover:text-brand-soft">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{label(item)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      <div className="grid gap-4 imd:grid-cols-2">
        {topics.map((section) => {
          const meta = GROUP_META[section.title];
          const Icon = meta?.icon;
          return (
            <section
              key={section.title}
              aria-labelledby={`si-${section.title}`}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div className="mb-3 flex items-start gap-3">
                {Icon ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand dark:bg-brand/15 dark:text-brand-soft">
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                ) : null}
                <div className="min-w-0 flex-1">
                  <h2 id={`si-${section.title}`} className="text-base font-semibold leading-tight tracking-tight">
                    {chromeLabel(section.title)}
                  </h2>
                  {meta ? <p className="mt-0.5 text-[13px] leading-snug text-slate-500 dark:text-slate-400">{meta.blurb}</p> : null}
                </div>
                <span className="shrink-0 pt-0.5 text-xs tabular-nums text-slate-400 dark:text-slate-500">{section.entries.length}</span>
              </div>
              <ul className="m-0 list-none divide-y divide-slate-200 pl-0 dark:divide-white/10">
                {section.entries.map((item) => (
                  <li key={item}>
                    <Link
                      href={href(item)}
                      className="group flex items-center justify-between gap-3 py-2 text-[14.5px] text-slate-700 transition-colors hover:text-brand dark:text-slate-300 dark:hover:text-brand-soft"
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">{label(item)}</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-brand dark:text-slate-600 dark:group-hover:text-brand-soft"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {start ? (
        <nav aria-label={cr.heading ?? "Continue reading"} className="mt-12 border-t border-slate-200 pt-6 dark:border-white/10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            {cr.heading ?? "Continue reading"}
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="hidden md:block" />
            <Link
              href={`${href(start)}#content`}
              className="group block h-full rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-end shadow-sm transition-colors hover:border-brand/60 hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:border-slate-700 dark:bg-white/5 dark:hover:border-brand/60 dark:hover:bg-white/10"
            >
              <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {cr.next ?? "Next"} →
              </span>
              <span className="mt-1 block text-base font-medium text-brand group-hover:underline dark:text-brand-soft">
                {label(start)}
              </span>
            </Link>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
