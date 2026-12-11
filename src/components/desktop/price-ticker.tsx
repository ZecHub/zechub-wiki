"use client";

import { useEffect, useState } from "react";

type Price = {
  usd: number;
  change: number | null;
};

const URL =
  "/api/prices/simple?ids=zcash&vs_currencies=usd&include_24hr_change=true";

const formatUsd = (value: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

export function DesktopPriceTicker() {
  const [price, setPrice] = useState<Price | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const response = await fetch(URL);
        if (!response.ok) return;
        const data = await response.json();
        const zcash = data?.zcash;
        if (active && typeof zcash?.usd === "number") {
          setPrice({
            usd: zcash.usd,
            change:
              typeof zcash.usd_24h_change === "number"
                ? zcash.usd_24h_change
                : null,
          });
        }
      } catch {
        if (active) setPrice(null);
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <span className="hidden items-center gap-1.5 font-[family-name:var(--font-desktop-mono)] text-[9px] text-desktop-vault-muted min-[1280px]:flex">
      <span className="h-1 w-1 rounded-full bg-desktop-green" />
      ZEC {price ? formatUsd(price.usd) : "---"}
      {price?.change !== null && price?.change !== undefined ? (
        <span
          className={
            price.change >= 0 ? "text-desktop-green" : "text-desktop-rust"
          }
        >
          {price.change >= 0 ? "+" : ""}
          {price.change.toFixed(1)}%
        </span>
      ) : null}
    </span>
  );
}
