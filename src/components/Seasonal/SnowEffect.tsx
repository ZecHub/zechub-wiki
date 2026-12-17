"use client";
import { useEffect, useRef, useState } from "react";
import { isSnowSeason } from "@/lib/snowSeason";
import { SNOW_EVENT, readSnowEnabled } from "@/lib/snowPreference";

type Flake = {
  x: number;
  y: number;
  r: number; // radius of the visible core; larger means nearer
  depth: number; // 0 (far) to 1 (near)
  speed: number;
  phase: number;
  sway: number;
  logo: boolean;
};

// The Zcash brandmark, a yellow disc with the Z. It is 1080px square with the disc taking half of the width.
const LOGO_SRC = "/org-banner/zcash-brandmark-yellow.svg";
// Elements that snow can settle on carry data-snow-ledge. Two optional attributes tune them: data-snow-inset is how far
// in from each corner the snow starts (the corner radius, 12px by default) and data-snow-max is the tallest the snow gets
// (4px by default). Small elements such as the chips take a smaller inset and a lower pile.
const LEDGE = "[data-snow-ledge]";
const BUCKET = 6;
const DEFAULT_MAX = 4;
const DEFAULT_INSET = 12;

type Ledge = { el: HTMLElement; inset: number; max: number };

const newFlake = (width: number, height: number, anywhere: boolean, logo: boolean): Flake => {
  const depth = Math.random();
  // Logos are larger than the flakes and fall a little slower, so they read as the odd one out.
  const r = logo ? 6 + Math.random() * 3 : 1 + depth * 2;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -r * 3,
    r,
    depth,
    speed: logo ? 16 + Math.random() * 8 : 16 + depth * 30 + Math.random() * 6,
    phase: Math.random() * Math.PI * 2,
    sway: logo ? 10 + Math.random() * 10 : 4 + (1 - depth) * 8 + Math.random() * 6,
    logo,
  };
};

// A soft round flake, drawn once and stamped for every flake: much cheaper than a gradient per flake.
const makeSprite = (rgb: string) => {
  const size = 32;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.35, `rgba(${rgb},0.85)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
};

// Snow over the page from 1 December to 6 January, with a few Zcash logos among the flakes, and a little of it
// settling on the cards of the home page. It never takes clicks, stays below the header and dialogs, does not run for
// visitors who ask for reduced motion, and can be turned off from the footer.
export default function SnowEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setActive(isSnowSeason(new Date()) && readSnowEnabled() && !motion.matches);
    sync();
    window.addEventListener(SNOW_EVENT, sync);
    window.addEventListener("storage", sync);
    motion.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener(SNOW_EVENT, sync);
      window.removeEventListener("storage", sync);
      motion.removeEventListener?.("change", sync);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = active ? canvas?.getContext("2d") : null;
    if (!active || !canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = performance.now();
    let time = 0;
    const root = document.documentElement;
    const spriteDark = makeSprite("255,255,255");
    const spriteLight = makeSprite("110,150,205");
    // The logos are skipped until the image has loaded (or for good if it fails), so the flakes never wait for it.
    const logo = new Image();
    logo.src = LOGO_SRC;
    // Snow that has settled on each element, as heights per 6px of its top edge. Kept per element, so it goes with it.
    const piles = new WeakMap<Element, Float32Array>();
    let ledges: Ledge[] = [];
    const refreshLedges = () => {
      ledges = Array.from(document.querySelectorAll<HTMLElement>(LEDGE)).map((el) => ({
        el,
        inset: Number(el.dataset.snowInset ?? DEFAULT_INSET),
        max: Number(el.dataset.snowMax ?? DEFAULT_MAX),
      }));
    };
    refreshLedges();
    const ledgeTimer = window.setInterval(refreshLedges, 1000);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = width * height;
      const dots = Math.round(Math.min(110, Math.max(30, area / 15000)));
      const logos = Math.round(Math.min(8, Math.max(3, area / 170000)));
      const have = (logoFlag: boolean) => flakes.filter((f) => f.logo === logoFlag);
      flakes = [...have(false).slice(0, dots), ...have(true).slice(0, logos)];
      while (have(false).length < dots) flakes.push(newFlake(width, height, true, false));
      while (have(true).length < logos) flakes.push(newFlake(width, height, true, true));
    };

    // Adds a flake to the pile on a ledge and smooths it into the neighbouring spots. Returns false when that spot is
    // already full, and the flake then falls on past it.
    const settle = (ledge: Ledge, left: number, x: number, count: number, width: number): boolean => {
      const el = ledge.el;
      let pile = piles.get(el);
      if (!pile || pile.length !== count) {
        pile = new Float32Array(count);
        piles.set(el, pile);
      }
      const i = Math.min(count - 1, Math.max(0, Math.floor((x - left) / BUCKET)));
      if (pile[i] >= ledge.max) return false;
      // A narrow element is crossed by far fewer flakes, so each one counts for more and it still gets its snow.
      const gain = Math.min(2.5, Math.max(1, 300 / width));
      const max = ledge.max;
      pile[i] = Math.min(max, pile[i] + 0.6 * gain);
      if (i > 0) pile[i - 1] = Math.min(max, pile[i - 1] + 0.2 * gain);
      if (i < count - 1) pile[i + 1] = Math.min(max, pile[i + 1] + 0.2 * gain);
      return true;
    };

    const drawPile = (pile: Float32Array, left: number, top: number, dark: boolean, alpha: number) => {
      let any = false;
      for (let i = 0; i < pile.length; i++) if (pile[i] > 0.3) any = true;
      if (!any) return;
      ctx.beginPath();
      ctx.moveTo(left, top + 1);
      for (let i = 0; i < pile.length; i++) {
        // Average with the neighbours so the pile has soft, rounded drifts instead of steps.
        const h = ((pile[i - 1] ?? pile[i]) + pile[i] * 2 + (pile[i + 1] ?? pile[i])) / 4;
        ctx.lineTo(left + i * BUCKET + BUCKET / 2, top - h);
      }
      ctx.lineTo(left + pile.length * BUCKET, top + 1);
      ctx.closePath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = dark ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.98)";
      ctx.fill();
      if (!dark) {
        ctx.strokeStyle = "rgba(110,150,205,0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    // Scrolling melts the snow on the cards: the faster the page moves, the more of it goes. The cards then collect
    // new snow from the flakes that land on them, so the snow always follows the snowfall and never lags behind a card.
    let lastScroll = window.scrollY;
    const melt = (scrolled: number) => {
      if (scrolled < 0.5) return;
      const keep = 1 - Math.min(0.5, scrolled / 160);
      for (const l of ledges) {
        const pile = piles.get(l.el);
        if (!pile) continue;
        for (let i = 0; i < pile.length; i++) pile[i] = pile[i] * keep < 0.15 ? 0 : pile[i] * keep;
      }
    };

    const tick = (now: number) => {
      // A long gap (the tab was in the background) would make the flakes jump, so the step is capped.
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const dark = root.classList.contains("dark");
      const sprite = dark ? spriteDark : spriteLight;
      // A slow, soft gust that pushes every flake the same way for a moment.
      const wind = Math.sin(time * 0.15) * 9 + Math.sin(time * 0.41) * 4;
      ctx.clearRect(0, 0, width, height);

      const scrolled = Math.abs(window.scrollY - lastScroll);
      lastScroll = window.scrollY;
      melt(scrolled);
      const scrollFade = 1 - Math.min(0.7, scrolled / 50);
      const rects = ledges.map((l) => l.el.getBoundingClientRect());
      // Snow is not drawn on an edge that is behind the header, where it would show through as a blurred smear.
      const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const prevY = f.y;
        f.y += f.speed * dt;
        f.phase += dt * (0.5 + f.depth * 0.6);
        f.x += wind * (0.4 + f.depth * 0.6) * dt;
        if (f.x < -20) f.x = width + 20;
        else if (f.x > width + 20) f.x = -20;
        const x = f.x + Math.sin(f.phase) * f.sway;

        if (!f.logo) {
          // Land on the top edge of a card the flake has just crossed.
          let landed = false;
          for (let j = 0; j < rects.length && !landed; j++) {
            const rc = rects[j];
            const top = rc.top;
            if (prevY <= top && f.y > top && top > headerBottom && top < height) {
              const left = rc.left + ledges[j].inset;
              const right = rc.right - ledges[j].inset;
              if (x > left && x < right) {
                const count = Math.max(1, Math.floor((right - left) / BUCKET));
                landed = settle(ledges[j], left, x, count, rc.width);
              }
            }
          }
          if (landed) {
            flakes[i] = newFlake(width, height, false, false);
            continue;
          }
        }

        if (f.y - f.r * 2 > height) {
          flakes[i] = newFlake(width, height, false, f.logo);
          continue;
        }

        if (f.logo) {
          if (logo.complete && logo.naturalWidth > 0) {
            // The disc is half of the image, so the image is drawn at twice the disc size. It tilts a little as it sways.
            ctx.save();
            ctx.globalAlpha = dark ? 0.7 : 0.6;
            ctx.translate(x, f.y);
            ctx.rotate(Math.sin(f.phase) * 0.35);
            ctx.drawImage(logo, -f.r * 2, -f.r * 2, f.r * 4, f.r * 4);
            ctx.restore();
          }
          continue;
        }

        ctx.globalAlpha = 0.35 + f.depth * 0.55;
        const size = f.r * 4;
        ctx.drawImage(sprite, x - size / 2, f.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      for (let j = 0; j < rects.length; j++) {
        const rc = rects[j];
        if (rc.top <= headerBottom || rc.top >= height) continue;
        const pile = piles.get(ledges[j].el);
        // The snow fades out over the last 40px before the header, instead of being cut off by it.
        const edge = Math.min(1, (rc.top - headerBottom) / 40);
        if (pile) drawPile(pile, rc.left + ledges[j].inset, rc.top, dark, edge * scrollFade);
      }
      frame = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", resize);
      window.clearInterval(ledgeTimer);
      cancelAnimationFrame(frame);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] h-full w-full" />;
}
