"use client";

import { useChristmasSeason } from "./NavbarChristmas";

const GOLD = "#f4b728";
const BULB_COLORS = ["#ef4444", GOLD, "#22c55e", "#60a5fa"];
const BULB_COUNT = 44;

function Styles() {
  return (
    <style>{`
      @keyframes ft-twinkle {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: .35; transform: scale(.82); }
      }
      @keyframes ft-star {
        0%, 100% { opacity: 1; filter: drop-shadow(0 0 3px ${GOLD}); }
        50% { opacity: .6; filter: drop-shadow(0 0 8px ${GOLD}); }
      }
      .ft-bulb { animation: ft-twinkle 1.8s ease-in-out infinite; }
      .ft-star { animation: ft-star 2.4s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .ft-bulb, .ft-star { animation: none; }
      }
    `}</style>
  );
}

/**
 * Candy-cane stripe on the footer's top border + lights hanging under it.
 * Render as the first child of a `position: relative` footer.
 */
export function FooterChristmasTop() {
  const on = useChristmasSeason();
  if (!on) return null;

  return (
    <>
      <Styles />

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInline: 0,
          top: 0,
          height: 3,
          pointerEvents: "none",
          background:
            "repeating-linear-gradient(45deg, #d7263d 0 8px, #ffffff 8px 16px)",
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInline: 0,
          top: 3,
          height: 24,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "0 8px",
          }}
        >
          {Array.from({ length: BULB_COUNT }).map((_, i) => {
            const color = BULB_COLORS[i % BULB_COLORS.length];
            const cord = 2 + (i % 3) * 2;
            return (
              <span
                key={i}
                // thin out on small screens
                className={`flex-col items-center ${
                  i % 2 === 1 ? "hidden md:flex" : "flex"
                }`}
              >
                <span
                  style={{
                    display: "block",
                    width: 1,
                    height: cord,
                    background: "rgba(128,128,128,0.55)",
                  }}
                />
                <span
                  className="ft-bulb"
                  style={{
                    display: "block",
                    width: 6,
                    height: 10,
                    borderRadius: 9999,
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

function Tree({ size = 28, delay = "0s" }: { size?: number; delay?: string }) {
  return (
    <svg
      width={size}
      height={size * 1.25}
      viewBox="0 0 32 40"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <polygon
        className="ft-star"
        points="16,0 18,5 23,5 19,8.5 20.5,13.5 16,10.5 11.5,13.5 13,8.5 9,5 14,5"
        fill={GOLD}
        style={{ animationDelay: delay }}
      />
      <polygon points="16,8 26,22 6,22" fill="#15803d" />
      <polygon points="16,14 29,31 3,31" fill="#16a34a" />
      <rect x="14" y="31" width="4" height="6" fill="#7c4a1e" />
      <circle cx="12" cy="24" r="1.6" fill="#ef4444" />
      <circle cx="20" cy="27" r="1.6" fill={GOLD} />
      <circle cx="16" cy="19" r="1.4" fill="#60a5fa" />
    </svg>
  );
}

/** Greeting + three little trees for the footer's content row. */
export function FooterChristmasBottom({
  textClassName,
}: {
  /** Tailwind classes for the greeting. When omitted, a small inline style is used. */
  textClassName?: string;
} = {}) {
  const on = useChristmasSeason();
  if (!on) return null;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span
        className={textClassName}
        style={
          textClassName
            ? undefined
            : {
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: "0.04em",
                color: "var(--wlc-subtle, #888)",
              }
        }
      >
        Happy holidays from the Zcash community
      </span>
      <span
        aria-hidden="true"
        style={{ display: "flex", alignItems: "flex-end", gap: 6 }}
      >
        <Tree size={20} delay="0s" />
        <Tree size={28} delay="0.6s" />
        <Tree size={20} delay="1.2s" />
      </span>
    </div>
  );
}
