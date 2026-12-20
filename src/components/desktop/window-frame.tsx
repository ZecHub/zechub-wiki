"use client";

import type { ReactNode } from "react";
import type { ShellLabels } from "@/components/desktop/shell-labels";

type WindowMode = "open" | "minimized" | "maximized";

type WindowFrameProps = {
  children: ReactNode;
  title: string;
  subtitle: string;
  labels: ShellLabels;
  mode: WindowMode;
  onClose: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
};

export function WindowFrame({
  children,
  title,
  subtitle,
  labels,
  mode,
  onClose,
  onMinimize,
  onMaximize,
}: WindowFrameProps) {
  const maximizeLabel = mode === "maximized" ? labels.restore : labels.maximize;

  return (
    <div
      role="region"
      aria-label={title}
      className="window-frame flex h-full flex-col overflow-hidden rounded-[13px] border border-desktop-line bg-desktop-paper text-desktop-ink shadow-[0_30px_80px_rgba(0,0,0,.55)]"
    >
      <div
        className="flex h-9 shrink-0 items-center gap-3 border-b border-desktop-line bg-desktop-paper-2 px-3"
        onDoubleClick={onMaximize}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            title={labels.close}
            className="flex h-4 w-4 items-center justify-center rounded-full bg-desktop-rust transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-desktop-line"
          >
            <span className="sr-only">{labels.close}</span>
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label={labels.minimize}
            title={labels.minimize}
            className="flex h-4 w-4 items-center justify-center rounded-full bg-desktop-gold transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-desktop-line"
          >
            <span className="sr-only">{labels.minimize}</span>
          </button>
          <button
            type="button"
            onClick={onMaximize}
            aria-label={maximizeLabel}
            title={maximizeLabel}
            className="flex h-4 w-4 items-center justify-center rounded-full bg-desktop-green transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-desktop-line"
          >
            <span className="sr-only">{maximizeLabel}</span>
          </button>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-[11px] font-medium capitalize">{title}</p>
          <span className="font-[family-name:var(--font-desktop-mono)] text-[8px] capitalize tracking-[0.1em] text-desktop-muted">
            {subtitle}
          </span>
        </div>
        <span className="ml-auto hidden items-center gap-1.5 rounded-full border border-desktop-line px-2 py-0.5 font-[family-name:var(--font-desktop-mono)] text-[7px] uppercase tracking-[0.08em] text-desktop-muted min-[640px]:inline-flex">
          <span className="h-1 w-1 rounded-full bg-desktop-green" />
          ZecHub Wiki
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="h-full min-h-full overflow-y-auto overscroll-contain bg-desktop-paper window-scroll">
          {children}
        </div>
      </div>
    </div>
  );
}
