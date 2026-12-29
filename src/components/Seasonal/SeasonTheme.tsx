"use client";
import { useEffect } from "react";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";

// Marks the page during the new year season so the stylesheet can swap the accent colour to gold.
// A colour theme picked in the header always wins over it (see globals.css).
export default function SeasonTheme() {
  useEffect(() => {
    const root = document.documentElement;
    if (isNewYearSeason(new Date(), previewOverride())) root.setAttribute("data-season", "newyear");
    else root.removeAttribute("data-season");
    return () => root.removeAttribute("data-season");
  }, []);
  return null;
}
