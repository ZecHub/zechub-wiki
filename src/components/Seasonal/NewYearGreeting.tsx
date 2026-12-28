"use client";
import { useEffect, useState } from "react";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";

// A quiet greeting under the logo, only during the new year season. It is picked after the page loads so the
// server and the browser always agree on the first render.
export default function NewYearGreeting() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    const now = new Date();
    if (!isNewYearSeason(now, previewOverride())) return;
    // In December the new year is the next one; in early January it is this one.
    setYear(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());
  }, []);

  if (year === null) return null;
  return (
    <p className="mx-auto mb-5 inline-flex items-center gap-3 text-sm font-medium tracking-wide text-brand">
      <span aria-hidden="true" className="h-px w-8 bg-brand/50" />
      Happy New Year {year}
      <span aria-hidden="true" className="h-px w-8 bg-brand/50" />
    </p>
  );
}
