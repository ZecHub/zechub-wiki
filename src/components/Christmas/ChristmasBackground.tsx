"use client";

import { useEffect, useRef } from "react";
import { isChristmasSeason } from "./NavbarChristmas";

/**
 * Christmas background: falling snowflakes + drifting Zcash coins.
 * - Fixed over the page, never intercepts clicks.
 * - Snow lands on top of the site footer and builds up for a few seconds,
 *   then melts back to a thin base layer, and repeats while the footer is visible.
 * - Respects prefers-reduced-motion and pauses when the tab is hidden.
 */

type Flake = {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  opacity: number;
};

type Coin = {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  opacity: number;
};

const ZEC_GOLD = "#f4b728";
// Glyph colour on the gold coin. Use "#ffffff" to match the white SVG exactly.
const ZEC_GLYPH_COLOR = "#000000";
// Path from the Zcash SVG (viewBox 0 0 1080 1080)
const ZEC_GLYPH_PATH =
  "M636.3,455.9v-41.1h-73.7v-45.3h-45.3v45.3h-73.7v54.5h114.2l-114.2,155v41.1h73.7v45.2h45.3v-45.2h73.7v-54.5H522L636.3,455.9L636.3,455.9z";

/**
 * false = the footer keeps a constant, flat layer of snow (no build-up / melt cycle).
 * Flip to true to bring the animated accumulation back.
 */
const ENABLE_FOOTER_BUILDUP = false;

/* ---- footer snow pile tuning ---- */
const BUCKET = 6; // px per pile column
const BASE_PILE = 3; // px of snow that always sits on the footer while it's in view
const MAX_PILE = 9; // extra px at peak build-up (keep this subtle)
const BUILD_MS = 9000; // snow accumulates
const MELT_MS = 4500; // ...then settles back to the base layer
const REST_MS = 2000; // pause at base before building again
const LAND_INSET = 9; // px above the footer's top edge where snow lands

function makeCoinSprite(px: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const m = px / 2;

  g.fillStyle = ZEC_GOLD;
  g.beginPath();
  g.arc(m, m, m - 1, 0, Math.PI * 2);
  g.fill();

  const glyph = new Path2D(ZEC_GLYPH_PATH);
  const scale = (px * 0.56) / 341;
  g.save();
  g.translate(m, m);
  g.scale(scale, scale);
  g.translate(-540, -540);
  g.fillStyle = ZEC_GLYPH_COLOR;
  g.fill(glyph);
  g.restore();

  return c;
}

/**
 * How much falls. Use a preset or a number (0 = nothing, 1 = full, up to 2).
 * It scales both the snow and the Zcash coins.
 */
export type SnowIntensity = "off" | "low" | "medium" | "high" | number;

const INTENSITY_PRESETS = { off: 0, low: 0.35, medium: 0.7, high: 1 } as const;

function resolveIntensity(value: SnowIntensity): number {
  const n = typeof value === "number" ? value : INTENSITY_PRESETS[value];
  return Math.max(0, Math.min(2, Number.isFinite(n) ? n : 1));
}

export function ChristmasBackground({
  intensity = "high",
  snowCount = 110,
  coinCount = 14,
  showSnow = true,
  showCoins = true,
  adaptive = true,
  footerMode = "ignore",
}: {
  /** Overall volume: "off" | "low" | "medium" | "high" | a number (0-2). Default "high". */
  intensity?: SnowIntensity;
  /** Base number of snowflakes at full intensity. */
  snowCount?: number;
  /** Base number of Zcash coins at full intensity. */
  coinCount?: number;
  /** Turn the snow off on its own. */
  showSnow?: boolean;
  /** Turn the Zcash coins off on their own. */
  showCoins?: boolean;
  /**
   * Scale the amount to the screen size (default true): phones get far fewer,
   * smaller particles than desktops. Set false to use the counts as-is.
   */
  adaptive?: boolean;
  /**
   * What happens when the page's <footer> scrolls into view:
   * - "ignore": snow and coins keep falling past it (default)
   * - "stop":   they fade out and stop at the footer's top edge
   * - "layer":  like "stop", plus a thin flat layer of snow on the footer
   * Put `data-snow-footer` on the footer you want to use; otherwise the first <footer> is used.
   */
  footerMode?: "ignore" | "stop" | "layer";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isChristmasSeason()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let running = true;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sprite = makeCoinSprite(96);

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const newFlake = (initial: boolean): Flake => ({
      x: rand(0, w),
      y: initial ? rand(0, h) : rand(-40, -4),
      r: rand(1, 3.4) * (adaptive && w < 640 ? 0.75 : 1),
      speed: rand(0.5, 1.6) * (adaptive && w < 640 ? 0.85 : 1),
      drift: rand(8, 28),
      phase: rand(0, Math.PI * 2),
      opacity: rand(0.45, 0.95),
    });

    const newCoin = (initial: boolean): Coin => ({
      x: rand(0, w),
      y: initial ? rand(0, h) : rand(-80, -30),
      size: rand(18, 34) * (adaptive && w < 640 ? 0.8 : 1),
      speed: rand(0.35, 0.9),
      drift: rand(14, 40),
      phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.012, 0.012),
      opacity: rand(0.15, 0.3),
    });

    let flakes: Flake[] = [];
    let coins: Coin[] = [];

    /* ---- footer pile state ---- */
    let pile = new Float32Array(0); // extra height per column (px above base)
    let footer: Element | null = null;
    let cycleStart: number | null = null;

    const getFooter = () => {
      if (!footer || !footer.isConnected) {
        footer =
          document.querySelector("footer[data-snow-footer]") ??
          document.querySelector("footer");
      }
      return footer;
    };

    /** Add a soft bump of snow around column i. */
    const bump = (i: number, amount: number) => {
      for (let d = -3; d <= 3; d++) {
        const idx = i + d;
        if (idx < 0 || idx >= pile.length) continue;
        const wgt = Math.exp(-(d * d) / 3);
        // soft cap so the pile never gets tall
        pile[idx] += amount * wgt * Math.max(0, 1 - pile[idx] / MAX_PILE);
      }
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Density follows screen area: a phone (~390x844) gets ~25% of what a
      // 1440x900 desktop gets, a tablet ~60%. Coins are thinned out further
      // on phones. Then the intensity setting is applied on top.
      const level = resolveIntensity(intensity);
      const density = adaptive
        ? Math.min(1, Math.max(0.2, (w * h) / (1440 * 900)))
        : 1;
      const coinDensity = adaptive && w < 640 ? density * 0.6 : density;

      const snowTarget = showSnow ? Math.round(snowCount * level * density) : 0;
      const coinTarget = showCoins
        ? Math.round(coinCount * level * coinDensity)
        : 0;

      // Trim / top up in place instead of rebuilding, so mobile browsers
      // resizing when the address bar hides don't make the snow restart.
      if (flakes.length > snowTarget) flakes.length = snowTarget;
      while (flakes.length < snowTarget) flakes.push(newFlake(true));
      if (coins.length > coinTarget) coins.length = coinTarget;
      while (coins.length < coinTarget) coins.push(newCoin(true));
      pile = new Float32Array(Math.ceil(w / BUCKET) + 2);
    };

    const draw = (t: number) => {
      const dt = Math.min((t - last) / 16.667, 3);
      last = t;
      const isDark = document.documentElement.classList.contains("dark");
      const snowColor = isDark ? "255,255,255" : "120,150,190";

      ctx.clearRect(0, 0, w, h);

      /* ---- is the footer in view? where does snow land? ---- */
      let active = false;
      let landingY = Infinity;
      const el = footerMode !== "ignore" ? getFooter() : null;
      if (el) {
        const top = el.getBoundingClientRect().top;
        if (top < h && top > 24) {
          active = true;
          landingY = top - (footerMode === "layer" ? LAND_INSET : 0);
        }
      }

      let phase: "build" | "melt" | "rest" = "rest";
      if (active) {
        if (cycleStart === null) cycleStart = t;
        const e = (t - cycleStart) % (BUILD_MS + MELT_MS + REST_MS);
        phase =
          e < BUILD_MS ? "build" : e < BUILD_MS + MELT_MS ? "melt" : "rest";
      } else {
        cycleStart = null;
        if (pile.some((v) => v > 0)) pile.fill(0); // restart clean next time
      }

      if (active && !reduceMotion && ENABLE_FOOTER_BUILDUP) {
        if (phase === "build") {
          // gentle ambient build-up on top of the real landings below
          for (let k = 0; k < 2; k++) {
            bump(Math.floor(Math.random() * pile.length), 0.35 * dt);
          }
        } else {
          // melt / rest: settle back toward the base layer
          const decay = Math.pow(phase === "melt" ? 0.985 : 0.9, dt);
          for (let i = 0; i < pile.length; i++) pile[i] *= decay;
        }
        // smooth neighbours so the surface stays soft
        for (let i = 1; i < pile.length - 1; i++) {
          pile[i] += 0.15 * (pile[i - 1] + pile[i + 1] - 2 * pile[i]);
        }
      }

      const surfaceAt = (x: number) => {
        const i = Math.min(
          pile.length - 1,
          Math.max(0, Math.floor(x / BUCKET)),
        );
        return landingY - (footerMode === "layer" ? BASE_PILE : 0) - pile[i];
      };

      /* ---- coins (behind snow) ---- */
      for (const c of coins) {
        if (!reduceMotion) {
          c.y += c.speed * dt;
          c.rot += c.rotSpeed * dt;
        }
        const x = c.x + Math.sin(t / 1800 + c.phase) * c.drift;
        const hitFooter =
          active &&
          c.y + c.size / 2 >=
            landingY - (footerMode === "layer" ? BASE_PILE : 0);
        if (c.y - c.size > h || hitFooter) Object.assign(c, newCoin(false));

        // fade out over the last 28px so coins settle instead of vanishing
        const coinFade = active
          ? Math.min(1, Math.max(0, (landingY - (c.y + c.size / 2)) / 28))
          : 1;
        ctx.save();
        ctx.globalAlpha = c.opacity * coinFade;
        ctx.translate(x, c.y);
        ctx.rotate(Math.sin(c.rot) * 0.5);
        ctx.drawImage(sprite, -c.size / 2, -c.size / 2, c.size, c.size);
        ctx.restore();
      }

      /* ---- snow ---- */
      for (const f of flakes) {
        if (!reduceMotion) f.y += f.speed * dt;
        const x = f.x + Math.sin(t / 1500 + f.phase) * f.drift;

        if (active && f.y + f.r >= surfaceAt(x)) {
          // landed on the footer: add to the pile and respawn up top
          if (ENABLE_FOOTER_BUILDUP && !reduceMotion && phase !== "melt") {
            bump(Math.floor(x / BUCKET), 1.0);
          }
          Object.assign(f, newFlake(false));
          continue;
        }
        if (f.y - f.r > h) {
          Object.assign(f, newFlake(false));
          continue;
        }

        // fade out over the last 28px so flakes settle instead of vanishing
        const flakeFade = active
          ? Math.min(1, Math.max(0, (surfaceAt(x) - (f.y + f.r)) / 28))
          : 1;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${snowColor},${f.opacity * flakeFade})`;
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      /* ---- the pile on the footer ---- */
      if (active && footerMode === "layer") {
        ctx.fillStyle = isDark
          ? "rgba(241,245,249,0.96)"
          : "rgba(186,230,253,0.96)";
        ctx.beginPath();
        ctx.moveTo(0, landingY + LAND_INSET);
        for (let i = 0; i < pile.length; i++) {
          ctx.lineTo(i * BUCKET, landingY - BASE_PILE - pile[i]);
        }
        ctx.lineTo(w, landingY + LAND_INSET);
        ctx.closePath();
        ctx.fill();
      }
    };

    const loop = (t: number) => {
      if (!running) return;
      draw(t);
      // Reduced motion: render one static frame, no animation loop.
      if (!reduceMotion) raf = requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        if (flakes.length || coins.length) raf = requestAnimationFrame(loop);
      }
    };

    resize();
    // Nothing to draw (intensity "off"): skip the animation loop entirely.
    if (flakes.length || coins.length) raf = requestAnimationFrame(loop);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    intensity,
    snowCount,
    coinCount,
    showSnow,
    showCoins,
    adaptive,
    footerMode,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
}
