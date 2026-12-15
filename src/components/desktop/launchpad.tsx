"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";
import type { ShellLabels } from "@/components/desktop/shell-labels";
import { AppIcon } from "./app-icon";
import { SECTIONS } from "./sections";

const PAGES = [
  { label: "New user guide", href: "/start-here/new-user-guide" },
  { label: "What is Zcash?", href: "/start-here/what-is-zec-and-zcash" },
  { label: "Wallet matrix", href: "/wallets" },
  { label: "Buying ZEC", href: "/using-zcash/buying-zec" },
  { label: "Using ZEC privately", href: "/guides/using-zec-privately" },
  { label: "zk-SNARKs", href: "/zcash-tech/zk-snarks" },
  { label: "Ironwood", href: "/zcash-tech/ironwood" },
  { label: "Zero to Zero", href: "/zero-to-zero-knowledge/zero-to-zero-knowledge" },
  { label: "FAQ", href: "/glossary-and-faqs/faq" },
  { label: "Organizations", href: "/zcash-organizations" },
  { label: "Community links", href: "/zcash-community/community-links" },
  { label: "Contribute", href: "/contribute" },
] as const;

export function Launchpad({
  open,
  labels,
  onClose,
  onNavigate,
  onSearch,
}: {
  open: boolean;
  labels: ShellLabels;
  onClose: () => void;
  onNavigate: (href: string) => void;
  onSearch: () => void;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="launchpad"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[90] overflow-y-auto bg-desktop-vault/90 px-5 py-8 backdrop-blur-2xl md:px-10 md:py-12"
          role="dialog"
          aria-modal="true"
          aria-label={labels.launchpad}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-5xl flex-col justify-center md:min-h-[calc(100dvh-96px)]"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-[family-name:var(--font-desktop-display)] text-4xl leading-none tracking-[-0.05em] text-desktop-vault-text">
                {labels.launchpad}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSearch();
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-desktop-vault-line px-3 text-xs text-desktop-vault-muted transition-colors hover:border-desktop-vault-text hover:text-desktop-vault-text"
                >
                  <Search className="h-3.5 w-3.5" />
                  {labels.search}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Launchpad"
                  autoFocus
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-desktop-vault-line text-desktop-vault-muted transition-colors hover:border-desktop-vault-text hover:text-desktop-vault-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-4 gap-x-4 gap-y-7 sm:grid-cols-6">
              {SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => onNavigate(section.href)}
                  className="group flex flex-col items-center gap-2"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-[15px] border border-black/15 bg-[#fffdf7] text-[#14130f] shadow-[0_10px_24px_rgba(0,0,0,.35)] transition-transform duration-150 group-hover:-translate-y-1 md:h-16 md:w-16">
                    <AppIcon kind={section.id} size={24} className="h-6 w-6 md:h-7 md:w-7" />
                  </span>
                  <span className="text-center text-[10px] text-desktop-vault-muted transition-colors group-hover:text-desktop-vault-text">
                    {labels[section.label]}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-12 rounded-[10px] border border-desktop-vault-line bg-desktop-vault-2/70 p-5 md:p-6">
              <p className="font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.12em] text-desktop-vault-muted">
                {labels.pages}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
                {PAGES.map((page) => (
                  <button
                    key={page.label}
                    type="button"
                    onClick={() => onNavigate(page.href)}
                    className="flex items-center justify-between border-b border-desktop-vault-line/70 py-2 text-left text-sm text-desktop-vault-muted transition-colors hover:text-desktop-vault-text"
                  >
                    {page.label}
                    <span className="font-[family-name:var(--font-desktop-mono)] text-[9px] text-desktop-vault-muted">
                      ↗
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
