"use client";
import { useSyncExternalStore } from "react";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";

const subscribe = () => () => {};

// The year to greet with, or 0 outside the season. In December the new year is the next one; in early January it is
// this one.
function getYear(): number {
  const now = new Date();
  if (!isNewYearSeason(now, previewOverride())) return 0;
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}

// A quiet greeting under the logo, only during the new year season. The server renders nothing and the browser
// fills it in after hydration, so the two always agree on the first render.
export default function NewYearGreeting() {
  const year = useSyncExternalStore(subscribe, getYear, () => 0);

  if (!year) return null;
  return (
    <p className="mx-auto mb-5 inline-flex items-center gap-3 text-sm font-medium tracking-wide text-brand">
      <span aria-hidden="true" className="h-px w-8 bg-brand/50" />
      Happy New Year {year}
      <span aria-hidden="true" className="h-px w-8 bg-brand/50" />
    </p>
  );
}
