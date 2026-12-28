"use client";
import { useEffect, useState } from "react";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";
import { usePathname } from "@/i18n/navigation";
import { SPARKLES_EVENT, readSparklesEnabled, writeSparklesEnabled } from "@/lib/newYearPreference";

// Footer switch for the new year sparkles. It only appears on the home page (the only place the sparkles run), during
// the season, and not for visitors who asked for reduced motion (the sparkles do not run for them anyway).
export default function NewYearToggle() {
  const [visible, setVisible] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const onHome = usePathname() === "/";

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setVisible(isNewYearSeason(new Date(), previewOverride()) && !motion.matches);
    const sync = () => setEnabled(readSparklesEnabled());
    sync();
    window.addEventListener(SPARKLES_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SPARKLES_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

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
