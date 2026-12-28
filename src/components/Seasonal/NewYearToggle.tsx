"use client";
import { useSyncExternalStore } from "react";
import { usePathname } from "@/i18n/navigation";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";
import { SPARKLES_EVENT, readSparklesEnabled, writeSparklesEnabled } from "@/lib/newYearPreference";

const subscribeNever = () => () => {};

function subscribePreference(onChange: () => void) {
  window.addEventListener(SPARKLES_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SPARKLES_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const canShow = () =>
  isNewYearSeason(new Date(), previewOverride()) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Footer switch for the new year sparkles. It only appears on the home page (the only place the sparkles run), during
// the season, and not for visitors who asked for reduced motion (the sparkles do not run for them anyway).
export default function NewYearToggle() {
  const onHome = usePathname() === "/";
  const visible = useSyncExternalStore(subscribeNever, canShow, () => false);
  const enabled = useSyncExternalStore(subscribePreference, readSparklesEnabled, () => true);

  if (!visible || !onHome) return null;
  return (
    <>
      {" · "}
      <button
        type="button"
        aria-pressed={enabled}
        onClick={() => writeSparklesEnabled(!enabled)}
        className="inline-block px-1 py-2 hover:underline"
      >
        Sparkles: {enabled ? "on" : "off"}
      </button>
    </>
  );
}
