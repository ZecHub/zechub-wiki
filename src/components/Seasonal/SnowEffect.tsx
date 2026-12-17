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

// Gentle snow over the page from 1 December to 6 January, with a few Zcash logos among the flakes. It never takes
// clicks, stays below the header and dialogs, does not run for visitors who ask for reduced motion, and can be turned
// off from the footer.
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

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt * (0.5 + f.depth * 0.6);
        f.x += wind * (0.4 + f.depth * 0.6) * dt;
        if (f.x < -20) f.x = width + 20;
        else if (f.x > width + 20) f.x = -20;
        const x = f.x + Math.sin(f.phase) * f.sway;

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
      frame = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] h-full w-full" />;
}
