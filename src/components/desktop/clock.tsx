"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/util";

function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  return now;
}

export function DesktopClock({
  className,
  compact = false,
  showDate = true,
}: {
  className?: string;
  compact?: boolean;
  showDate?: boolean;
}) {
  const now = useNow();
  const date = now
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(now)
    : "--";
  const time = now
    ? new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now)
    : "--:--";

  return (
    <div className={cn(className)}>
      {showDate ? (
        <p className="font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.12em] text-desktop-vault-muted">
          {date}
        </p>
      ) : null}
      <p
        className={cn(
          "font-[family-name:var(--font-desktop-display)] leading-none tracking-[-0.06em] text-desktop-vault-text",
          showDate && "mt-1",
          compact ? "text-4xl" : "text-[clamp(2.8rem,4vw,4.5rem)]",
        )}
      >
        {time}
      </p>
    </div>
  );
}

export function MenuBarClock() {
  const now = useNow();
  const date = now
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(now)
    : "--";
  const time = now
    ? new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now)
    : "--:--";

  return (
    <span className="flex items-center gap-2 border-l border-desktop-vault-line pl-2">
      <span className="hidden font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.08em] text-desktop-vault-muted lg:inline">
        {date}
      </span>
      <span className="font-[family-name:var(--font-desktop-mono)] text-[9px] text-desktop-vault-muted">
        {time}
      </span>
    </span>
  );
}
