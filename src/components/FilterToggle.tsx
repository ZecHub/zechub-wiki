"use client";

import React, { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import FilterInfoDialog from "@/components/FilterInfoDialog";
import type { WalletFilterCategory } from "@/lib/walletFilterInfo";
import {
  getWalletFilterCategoryDefinition,
  getWalletFilterDefinition,
} from "@/lib/walletFilterRegistry";
import { useLanguage } from "@/context/LanguageContext";

export type WalletFilterGroups = Partial<
  Record<WalletFilterCategory, Set<string>>
>;

interface FilterToggleProps {
  filters: WalletFilterGroups;
  activeFilters: string[];
  toggleFilter: (filterCategory: string, filterValue: string) => void;
  handleToggleFilter: () => void;
}

interface OpenFilterInfo {
  key: string;
  title: string;
  markdown: string;
}

const infoButtonClass =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-900";

const fallbackCategoryTitle = "About the {category} filter";
const fallbackItemTitle = "About {value}";
const fallbackCategoryDescription =
  "Use **{category}** to narrow the wallet list to wallets that match the options in this category. Selecting an option applies the filter, and selecting it again removes it.";
const fallbackItemDescription =
  "**{value}** is one of the **{category}** filter options. Selecting it narrows the wallet list to wallets that include this value; select it again to remove the filter.";

const interpolate = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);

const FilterToggle: React.FC<FilterToggleProps> = ({
  filters,
  activeFilters,
  toggleFilter,
  handleToggleFilter,
}) => {
  const { t } = useLanguage();
  const filterInfo = t?.wallets?.filterInfo ?? {};
  const categoryTitleTemplate =
    filterInfo.categoryTitle ?? fallbackCategoryTitle;
  const itemTitleTemplate = filterInfo.itemTitle ?? fallbackItemTitle;
  const categoryFallback =
    filterInfo.categoryFallback ?? fallbackCategoryDescription;
  const itemFallback = filterInfo.itemFallback ?? fallbackItemDescription;

  const [openInfo, setOpenInfo] = useState<OpenFilterInfo | null>(null);
  const [toggledCategories, setToggledCategories] = useState<Record<string, boolean>>({});
  const infoButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastOpenKey = useRef<string | null>(null);

  useEffect(() => {
    if (openInfo !== null) return;

    const key = lastOpenKey.current;
    if (!key) return;

    const timeout = window.setTimeout(() => {
      infoButtonRefs.current[key]?.focus();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [openInfo]);

  const categories = Object.entries(filters) as [
    WalletFilterCategory,
    Set<string> | undefined,
  ][];

  const activeCategories = new Set(
    activeFilters.map((f) => f.split(":")[0]),
  );

  const isCategoryOpen = (category: string) =>
    toggledCategories[category] ?? activeCategories.has(category);

  const toggleCategory = (category: string) => {
    const hasActive = activeCategories.has(category);
    setToggledCategories((prev) => {
      const currentlyOpen = prev[category] ?? hasActive;
      return { ...prev, [category]: !currentlyOpen };
    });
  };

  const renderInfoButton = (key: string, title: string, markdown: string) => (
    <button
      ref={(node) => {
        infoButtonRefs.current[key] = node;
      }}
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        lastOpenKey.current = key;
        setOpenInfo({ key, title, markdown });
      }}
      onPointerDown={(event) => event.stopPropagation()}
      aria-label={title}
      aria-haspopup="dialog"
      aria-expanded={openInfo?.key === key}
      className={infoButtonClass}
    >
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );

  return (
    <>
      <div className="pb-6">
        {categories.map(([category, values]) => {
          if (!values || values.size === 0) return null;

          const categoryInfo =
            filterInfo.categories?.[category] ??
            getWalletFilterCategoryDefinition(category) ??
            interpolate(categoryFallback, { category });

          return (
            <div key={category} className="mt-5 first:mt-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="wl-category-header flex flex-1 items-center justify-between gap-2 rounded-md py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/5"
                  aria-expanded={isCategoryOpen(category)}
                  onClick={() => toggleCategory(category)}
                >
                  <span className="flex items-center gap-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                      {category}
                    </h4>
                    {activeFilters.some((f) => f.startsWith(`${category}:`)) && (
                      <span className="wl-active-count" aria-hidden="true">
                        {activeFilters.filter((f) => f.startsWith(`${category}:`)).length}
                      </span>
                    )}
                  </span>
                  <svg
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isCategoryOpen(category) ? "rotate-180" : ""}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                {renderInfoButton(
                  `category:${category}`,
                  interpolate(categoryTitleTemplate, { category }),
                  categoryInfo,
                )}
              </div>

              {isCategoryOpen(category) && (
                <div className="mt-2 flex flex-wrap gap-2 min-w-0">
                  {[...values].map((value) => (
                    <div key={value} className="mb-1.5 flex min-w-0 items-center gap-0.5">
                      <label className="flex cursor-pointer items-center">
                        <div className="relative">
                          <input
                            type="checkbox"
                            className="sr-only peer"
                            checked={activeFilters.includes(
                              `${category}:${value}`,
                            )}
                            onChange={() => {
                              toggleFilter(category, value);
                            }}
                          />

                          <div className="w-8 h-4 rounded-full bg-slate-300 transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2 dark:bg-white/20 dark:peer-focus-visible:ring-offset-slate-900"></div>

                          <div className="dot absolute left-[2px] top-[2px] w-3 h-3 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
                        </div>
                        <span className="ml-2.5 text-sm text-slate-700 dark:text-slate-200">
                          {value}
                        </span>
                      </label>
                      {renderInfoButton(
                        `item:${category}:${value}`,
                        interpolate(itemTitleTemplate, { value }),
                        filterInfo.items?.[category]?.[value] ??
                          getWalletFilterDefinition(category, value) ??
                          interpolate(itemFallback, { category, value }),
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {openInfo && (
        <FilterInfoDialog
          title={openInfo.title}
          markdown={openInfo.markdown}
          onClose={() => setOpenInfo(null)}
          closeLabel={t?.wallets?.close ?? "Close"}
        />
      )}
    </>
  );
};

export default FilterToggle;
