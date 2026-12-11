"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import type { Searcher } from "@/types";
import type { ShellLabels } from "@/components/desktop/shell-labels";
import { pathSectionLabel, searchWiki } from "@/lib/wikiSearch";

const AIAssistantPanel = dynamic(
  () => import("@/components/AIAssistant"),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full place-items-center font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.14em] text-desktop-muted">
        Loading AI…
      </div>
    ),
  },
);

type SpotlightProps = {
  open: boolean;
  items: readonly Searcher[];
  labels: ShellLabels;
  onClose: () => void;
  onNavigate: (href: string) => void;
};

type Mode = "search" | "ai";

const QUICK_LINKS = [
  { key: "start", href: "/start-here" },
  { key: "wallets", href: "/wallets" },
  { key: "library", href: "/sitemap" },
  { key: "network", href: "/network" },
] as const;

export function Spotlight({
  open,
  items,
  labels,
  onClose,
  onNavigate,
}: SpotlightProps) {
  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [aiQuery, setAiQuery] = useState("");
  const [aiNonce, setAiNonce] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = query.trim();
  const results = useMemo(() => {
    const base = trimmed ? searchWiki(items, trimmed) : items;
    return base.slice(0, 24);
  }, [items, trimmed]);

  useEffect(() => {
    if (!open) return;
    setMode("search");
    setQuery("");
    setAiQuery("");
    setAiNonce(0);
    setSelectedIndex(0);
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    setSelectedIndex((current) =>
      results.length === 0 ? 0 : Math.min(current, results.length - 1),
    );
  }, [results.length]);

  const openResult = useCallback(
    (href: string) => {
      onClose();
      if (/^https?:\/\//.test(href)) {
        window.open(href, "_blank", "noreferrer");
        return;
      }
      onNavigate(href);
    },
    [onClose, onNavigate],
  );

  const openAi = useCallback((text: string) => {
    setMode("ai");
    const next = text.trim();
    if (next) {
      setAiQuery(next);
      setAiNonce((current) => current + 1);
    } else {
      setAiQuery("");
      setAiNonce(0);
    }
  }, []);

  const openSearch = useCallback(() => {
    setMode("search");
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const itemSection = (url: string): string => {
    if (/^https?:\/\//.test(url)) {
      try {
        return new URL(url).hostname.replace(/^www\./, "");
      } catch {
        return "External";
      }
    }
    return pathSectionLabel(url);
  };

  if (!open) return null;

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((current) =>
        results.length === 0 ? 0 : (current + 1) % results.length,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((current) =>
        results.length === 0
          ? 0
          : (current - 1 + results.length) % results.length,
      );
    } else if (event.key === "Enter" && results[selectedIndex]) {
      event.preventDefault();
      openResult(results[selectedIndex].url);
    }
  };

  const tabClass = (active: boolean) =>
    `border-b-2 px-0.5 py-2 font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.14em] transition ${
      active
        ? "border-desktop-gold text-desktop-ink"
        : "border-transparent text-desktop-muted hover:text-desktop-ink"
    }`;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-desktop-vault/70 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={labels.search}
        className="w-full max-w-2xl overflow-hidden rounded-[14px] border border-desktop-line bg-desktop-paper text-desktop-ink shadow-[0_30px_90px_rgba(0,0,0,0.45)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-desktop-line px-5 py-4">
          {mode === "search" ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0 text-desktop-muted"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.2-3.2" />
            </svg>
          ) : (
            <Sparkles
              className="h-4 w-4 shrink-0 text-desktop-gold"
              aria-hidden="true"
            />
          )}
          {mode === "search" ? (
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={onInputKeyDown}
              placeholder={`${labels.search}…`}
              aria-label={labels.search}
              className="w-full bg-transparent font-[family-name:var(--font-desktop-sans)] text-[15px] text-desktop-ink outline-none placeholder:text-desktop-muted"
            />
          ) : (
            <div className="min-w-0 flex-1">
              <p className="font-[family-name:var(--font-desktop-display)] text-[15px] leading-tight text-desktop-ink">
                Ask ZecHub AI
              </p>
              <p className="mt-0.5 font-[family-name:var(--font-desktop-sans)] text-xs text-desktop-muted">
                Answers with sources from the wiki.
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-desktop-line px-1.5 py-0.5 font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.14em] text-desktop-muted transition hover:bg-desktop-paper-2"
          >
            esc
          </button>
        </div>

        <div role="tablist" className="flex gap-5 border-b border-desktop-line px-5">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "search"}
            onClick={openSearch}
            className={tabClass(mode === "search")}
          >
            {labels.search}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "ai"}
            onClick={() => {
              if (mode !== "ai") openAi(trimmed);
            }}
            className={tabClass(mode === "ai")}
          >
            Ask AI
          </button>
        </div>

        {mode === "search" ? (
          <>
            <div className="max-h-[58vh] overflow-y-auto p-2 window-scroll">
              {trimmed === "" ? (
                <div className="flex flex-wrap gap-1.5 px-2 pb-2 pt-1">
                  {QUICK_LINKS.map((link) => (
                    <button
                      key={link.key}
                      type="button"
                      onClick={() => openResult(link.href)}
                      className="rounded-full border border-desktop-line bg-desktop-paper-2 px-3 py-1 font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.14em] text-desktop-muted transition hover:border-desktop-gold hover:text-desktop-ink"
                    >
                      {labels[link.key]}
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="px-3 pb-1.5 pt-2 font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.18em] text-desktop-muted">
                {trimmed ? "Results" : "Suggested pages"}
              </p>
              {results.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
                  <p className="font-[family-name:var(--font-desktop-sans)] text-sm text-desktop-muted">
                    No matching pages
                  </p>
                  {trimmed ? (
                    <button
                      type="button"
                      onClick={() => openAi(trimmed)}
                      className="rounded-full border border-desktop-gold px-3 py-1 font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.14em] text-desktop-gold-deep transition hover:bg-desktop-paper-2"
                    >
                      Ask AI about this
                    </button>
                  ) : null}
                </div>
              ) : (
                <ul>
                  {results.map((item, index) => (
                    <li key={`${item.url}-${index}`}>
                      <button
                        type="button"
                        onClick={() => openResult(item.url)}
                        onMouseEnter={() => setSelectedIndex(index)}
                        className={
                          index === selectedIndex
                            ? "flex w-full items-start gap-3 rounded-lg bg-desktop-paper-2 px-3 py-2.5 text-left"
                            : "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-desktop-paper-2"
                        }
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-desktop-gold" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-2">
                            <span className="truncate font-[family-name:var(--font-desktop-display)] text-[15px] leading-tight text-desktop-ink">
                              {item.name}
                            </span>
                            <span className="shrink-0 font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.12em] text-desktop-muted">
                              {itemSection(item.url)}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate font-[family-name:var(--font-desktop-sans)] text-xs text-desktop-muted">
                            {item.desc}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-desktop-line px-4 py-2 font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.14em] text-desktop-muted">
              <span>↑↓ navigate · enter open</span>
              <span>{results.length} pages</span>
            </div>
          </>
        ) : (
          <div data-desktop-ai className="h-[58vh] min-h-[360px] overflow-hidden">
            <AIAssistantPanel
              autoSendQuery={aiQuery || undefined}
              autoSendNonce={aiNonce > 0 ? aiNonce : undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
}
