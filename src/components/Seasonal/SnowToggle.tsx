"use client";
import { useEffect, useState } from "react";
import { isSnowSeason } from "@/lib/snowSeason";
import { SNOW_EVENT, readSnowEnabled, writeSnowEnabled } from "@/lib/snowPreference";

// Footer switch for the seasonal snow. It only appears during the snow season, and not for visitors who
// asked for reduced motion (the snow does not run for them anyway).
export default function SnowToggle() {
  const [visible, setVisible] = useState(false);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setVisible(isSnowSeason(new Date()) && !motion.matches);
    const sync = () => setEnabled(readSnowEnabled());
    sync();
    window.addEventListener(SNOW_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SNOW_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (!visible) return null;
  return (
    <>
      {" · "}
      <button
        type="button"
        aria-pressed={enabled}
        onClick={() => writeSnowEnabled(!enabled)}
        className="inline-block px-1 py-2 hover:underline"
      >
        Snow: {enabled ? "on" : "off"}
      </button>
    </>
  );
}
