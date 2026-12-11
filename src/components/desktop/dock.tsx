"use client";

import { motion } from "framer-motion";
import { Link } from "@/i18n/navigation";
import type { ShellLabels } from "@/components/desktop/shell-labels";
import { AppIcon } from "./app-icon";
import { DOCK_SECTIONS, getActiveSection } from "./sections";

const MOBILE_IDS = new Set(["home", "start", "wallets", "library"]);

export function Dock({
  pathname,
  labels,
  onOpen,
  onLaunchpad,
}: {
  pathname: string;
  labels: ShellLabels;
  onOpen: () => void;
  onLaunchpad: () => void;
}) {
  const activeId = getActiveSection(pathname)?.id;
  const mobileSections = DOCK_SECTIONS.filter((section) =>
    MOBILE_IDS.has(section.id),
  );

  return (
    <>
      <nav
        aria-label="Dock"
        className="absolute bottom-3 left-1/2 z-40 hidden -translate-x-1/2 min-[768px]:block"
      >
        <div className="flex items-end gap-1.5 rounded-[18px] border border-desktop-vault-line bg-desktop-vault-2/90 p-2 shadow-[0_18px_50px_rgba(0,0,0,.55)] backdrop-blur-xl">
          {DOCK_SECTIONS.map((section) => {
            const label = labels[section.label];
            return (
              <Link
                key={section.id}
                href={section.href}
                onClick={onOpen}
                className="group flex w-12 flex-col items-center gap-1"
                aria-label={label}
                aria-current={activeId === section.id ? "page" : undefined}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-black/15 bg-[#fffdf7] text-[#14130f] transition-transform duration-150 group-hover:-translate-y-1 group-hover:shadow-[0_8px_18px_rgba(0,0,0,.35)]">
                  <AppIcon kind={section.id} className="h-4 w-4" />
                </span>
                <span className="text-[7px] capitalize text-desktop-vault-muted transition-colors group-hover:text-desktop-vault-text">
                  {label}
                </span>
                {activeId === section.id ? (
                  <motion.span
                    layoutId="dock-active-underline"
                    className="h-[3px] w-5 rounded-full bg-desktop-gold-deep"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                ) : (
                  <span className="h-[3px] w-5 rounded-full bg-transparent" />
                )}
              </Link>
            );
          })}
          <div className="mx-1 mb-3 h-8 w-px bg-desktop-vault-line" />
          <button
            type="button"
            onClick={onLaunchpad}
            className="group flex w-12 flex-col items-center gap-1"
            aria-label={labels.launchpad}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-black/15 bg-[#fffdf7] text-[#14130f] transition-transform duration-150 group-hover:-translate-y-1 group-hover:shadow-[0_8px_18px_rgba(0,0,0,.35)]">
              <AppIcon kind="launchpad" className="h-4 w-4" />
            </span>
            <span className="text-[7px] text-desktop-vault-muted transition-colors group-hover:text-desktop-vault-text">
              {labels.launchpad}
            </span>
            <span className="h-[3px] w-5 rounded-full bg-transparent" />
          </button>
        </div>
      </nav>

      <nav
        aria-label="Mobile dock"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-desktop-vault-line bg-desktop-vault/95 px-3 backdrop-blur-xl min-[768px]:hidden"
      >
        {mobileSections.map((section) => {
          const label = labels[section.label];
          return (
            <Link
              key={section.id}
              href={section.href}
              onClick={onOpen}
              className="flex w-14 flex-col items-center gap-1"
              aria-label={label}
              aria-current={activeId === section.id ? "page" : undefined}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/15 bg-[#fffdf7] text-[#14130f]">
                <AppIcon kind={section.id} className="h-4 w-4" />
              </span>
              <span
                className={`text-[9px] capitalize ${
                  activeId === section.id
                    ? "text-desktop-vault-text"
                    : "text-desktop-vault-muted"
                }`}
              >
                {label}
              </span>
              {activeId === section.id ? (
                <motion.span
                  layoutId="mobile-dock-active-underline"
                  className="h-[3px] w-5 rounded-full bg-desktop-gold-deep"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              ) : (
                <span className="h-[3px] w-5 rounded-full bg-transparent" />
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onLaunchpad}
          className="flex w-14 flex-col items-center gap-1"
          aria-label={labels.launchpad}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/15 bg-[#fffdf7] text-[#14130f]">
            <AppIcon kind="launchpad" className="h-4 w-4" />
          </span>
          <span className="text-[9px] text-desktop-vault-muted">
            {labels.launchpad}
          </span>
          <span className="h-[3px] w-5 rounded-full bg-transparent" />
        </button>
      </nav>
    </>
  );
}
