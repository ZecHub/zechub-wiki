"use client";

import { useEffect, useState } from "react";
/** Dec 1 – Jan 6 (local time). Adjust to taste. */
export function isChristmasSeason(date = new Date()): boolean {
  const m = date.getMonth(); // 0 = Jan
  const d = date.getDate();
  return m === 11 || (m === 0 && d <= 6);
}

/** Set to false to switch all navbar Christmas decorations off. */
const ENABLE_NAVBAR_CHRISTMAS = true;

const GOLD = "#f4b728";
const BULB_COLORS = ["#ef4444", GOLD, "#22c55e", "#60a5fa"];
const BULB_COUNT = 44;

/** True during the Christmas season. Resolved after mount to avoid hydration mismatches. */
export function useChristmasSeason(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(ENABLE_NAVBAR_CHRISTMAS && isChristmasSeason());
  }, []);
  return on;
}

function Styles() {
  return (
    <style>{`
      @keyframes nv-twinkle {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: .35; transform: scale(.82); }
      }
      .nv-bulb { animation: nv-twinkle 1.8s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .nv-bulb { animation: none; }
      }
    `}</style>
  );
}

/**
 * Candy-cane stripe along the top edge + a string of twinkling lights
 * hanging from the bottom edge. Render inside the (positioned) <nav>.
 */
export function NavbarChristmasDecor() {
  return (
    <>
      <Styles />

      {/* candy cane stripe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{
          background:
            "repeating-linear-gradient(45deg, #d7263d 0 8px, #ffffff 8px 16px)",
        }}
      />

      {/* light string hanging from the bottom border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-full z-10 h-6"
      >
        <div className="flex justify-between px-2">
          {Array.from({ length: BULB_COUNT }).map((_, i) => {
            const color = BULB_COLORS[i % BULB_COLORS.length];
            const cord = 2 + (i % 3) * 2; // uneven drop, looks hand-hung
            return (
              <span
                key={i}
                // thin out on small screens
                className={`flex-col items-center ${
                  i % 2 === 1 ? "hidden md:flex" : "flex"
                }`}
              >
                <span
                  className="block w-px bg-black/50 dark:bg-white/30"
                  style={{ height: cord }}
                />
                <span
                  className="nv-bulb block h-2.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 0 8px 1px ${color}`,
                    animationDelay: `${(i % 6) * 0.3}s`,
                  }}
                />
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Little Santa hat to perch on the top-left of the logo. */
export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 34"
      aria-hidden="true"
      className={`pointer-events-none absolute -left-2 -top-3 h-5 w-6 -rotate-[18deg] drop-shadow ${className}`}
    >
      <path d="M6 24 Q8 2 28 4 Q36 6 33 12 Q24 11 30 24 Z" fill="#d7263d" />
      <rect x="2" y="20" width="32" height="8" rx="4" fill="#fff" />
      <circle cx="33" cy="9" r="5" fill="#fff" />
    </svg>
  );
}
