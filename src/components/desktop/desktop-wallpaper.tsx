"use client";

import Image from "next/image";
import { manifest } from "@/lib/interfaceRoutes";
import type { ShellLabels } from "@/components/desktop/shell-labels";
import { DesktopClock } from "./clock";
import { ZcashMark } from "./zcash-mark";

export function DesktopWallpaper({
  showWidgets,
  onOpen,
  labels,
}: {
  showWidgets: boolean;
  onOpen: () => void;
  labels: ShellLabels;
}) {
  const stats = [
    { value: String(manifest.counts.contentPages), label: labels.pages },
    { value: String(manifest.contentSections.length), label: "Sections" },
    { value: String(manifest.counts.locales), label: "Languages" },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-desktop-vault">
      <div className="desktop-grid absolute inset-0" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_18%,rgba(244,183,40,0.08),transparent_55%)]" />
      <ZcashMark className="absolute -right-[5%] top-[6%] h-[50vw] max-h-[640px] max-w-[640px] text-desktop-gold opacity-[0.1]" />
      <div className="absolute -right-[10%] bottom-[-12%] w-[44%] max-w-[560px] opacity-[0.06]">
        <Image
          src="/brand/zechub-logo-white.png"
          alt=""
          width={560}
          height={560}
          loading="eager"
          className="h-auto w-full invert dark:invert-0"
        />
      </div>

      <div
        className={
          showWidgets
            ? "pointer-events-auto absolute right-[4%] top-[9%] w-[27%] max-w-[370px] max-[1023px]:left-[6%] max-[1023px]:right-[6%] max-[1023px]:top-[10%] max-[1023px]:w-auto max-[1023px]:max-w-none"
            : "hidden"
        }
      >
        <DesktopClock />
        <h1 className="mt-5 max-w-[350px] font-[family-name:var(--font-desktop-display)] text-[clamp(2.2rem,3.2vw,3.4rem)] leading-[0.96] tracking-[-0.06em] text-desktop-vault-text">
          {labels.wiki}
        </h1>

        <div className="mt-6 grid grid-cols-3 gap-2">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-[10px] border border-desktop-vault-line bg-desktop-vault-2/80 p-3"
            >
              <p className="font-[family-name:var(--font-desktop-display)] text-2xl leading-none tracking-[-0.04em] text-desktop-vault-text">
                {item.value}
              </p>
              <p className="mt-1 font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.1em] text-desktop-vault-muted">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-desktop-gold px-4 text-xs font-semibold text-desktop-gold-ink shadow transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-desktop-gold-deep"
          >
            Resume workspace
          </button>
          <a
            href="https://zechub.wiki"
            target="_blank"
            rel="noreferrer"
            className="text-xs text-desktop-vault-muted underline decoration-desktop-vault-line underline-offset-4 transition-colors hover:text-desktop-vault-text"
          >
            zechub.wiki
          </a>
        </div>
      </div>
    </div>
  );
}
