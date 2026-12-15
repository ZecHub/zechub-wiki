"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import "./seasonal-theme.css";

const START_MONTH = 12;
const START_DAY = 1;
const END_MONTH = 1;
const END_DAY = 5;

function isWithinSeason(date: Date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const afterStart = month === START_MONTH ? day >= START_DAY : month === 1;
  const beforeEnd = month === END_MONTH ? day <= END_DAY : month === START_MONTH;
  return afterStart && beforeEnd;
}

function seasonalOverride() {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("seasonal");
  if (value === "on" || value === "off") return value === "on";
  return null;
}

const flakes = Array.from({ length: 42 }, (_, index) => ({
  id: `flake-${index}`,
  left: `${(index * 37) % 101}%`,
  delay: `${-((index * 1.7) % 12)}s`,
  duration: `${10 + ((index * 13) % 12)}s`,
  size: `${2 + (index % 4)}px`,
  opacity: `${0.25 + (index % 5) * 0.1}`,
}));

const coins = Array.from({ length: 6 }, (_, index) => ({
  id: `coin-${index}`,
  left: `${12 + ((index * 19) % 78)}%`,
  delay: `${-((index * 2.8) % 13)}s`,
  duration: `${18 + ((index * 7) % 9)}s`,
  size: `${24 + (index % 3) * 5}px`,
}));

export function SeasonalTheme() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const override = seasonalOverride();
    setEnabled(override ?? isWithinSeason(new Date()));
  }, []);

  if (!enabled) return null;

  return (
    <div className="seasonal-effects" aria-hidden="true">
      <div className="seasonal-snowfall">
        {flakes.map((flake) => (
          <i
            key={flake.id}
            className="seasonal-flake"
            style={
              {
                left: flake.left,
                animationDelay: flake.delay,
                animationDuration: flake.duration,
                width: flake.size,
                height: flake.size,
                opacity: flake.opacity,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="seasonal-coins">
        {coins.map((coin) => (
          <Image
            key={coin.id}
            src="/zcash-logo.png"
            alt=""
            width={48}
            height={48}
            className="seasonal-coin"
            style={
              {
                left: coin.left,
                width: coin.size,
                height: coin.size,
                animationDelay: coin.delay,
                animationDuration: coin.duration,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

export function SeasonalNavbarDecorations() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const override = seasonalOverride();
    setEnabled(override ?? isWithinSeason(new Date()));
  }, []);

  if (!enabled) return null;

  return (
    <div className="seasonal-navbar-decor" aria-hidden="true">
      <div className="seasonal-logo-cap">
        <span className="seasonal-logo-cap-pompom" />
        <span className="seasonal-logo-cap-body" />
        <span className="seasonal-logo-cap-band" />
      </div>
      <div className="seasonal-candy-cane" />
      <div className="seasonal-lights">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} className={`seasonal-bulb seasonal-bulb-${index % 4}`} />
        ))}
      </div>
    </div>
  );
}

export function SeasonalFooterDecorations() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const override = seasonalOverride();
    setEnabled(override ?? isWithinSeason(new Date()));
  }, []);

  if (!enabled) return null;

  return (
    <div className="seasonal-footer-decor" aria-hidden="true">
      <div className="seasonal-lights">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} className={`seasonal-bulb seasonal-bulb-${index % 4}`} />
        ))}
      </div>
    </div>
  );
}
