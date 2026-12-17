"use client";
import { useEffect, useRef, useState } from "react";
import { isSnowSeason } from "@/lib/snowSeason";
import { SNOW_EVENT, readSnowEnabled } from "@/lib/snowPreference";

type Flake = { x: number; y: number; r: number; speed: number; phase: number; sway: number; logo: boolean };

// The Zcash brandmark, a yellow disc with the Z. It is 1080px square with the disc taking half of the width.
const LOGO_SRC = "/org-banner/zcash-brandmark-yellow.svg";

const newFlake = (width: number, height: number, anywhere: boolean, logo: boolean): Flake => {
  // Logos are a little larger than the dots, and fall a little slower, so they read as the odd one out.
  const r = logo ? 6 + Math.random() * 3 : 0.8 + Math.random() * 1.5;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -r * 2,
    r,
    speed: logo ? 16 + Math.random() * 8 : 20 + r * 12 + Math.random() * 8,
    phase: Math.random() * Math.PI * 2,
    sway: 8 + Math.random() * 12,
    logo,
  };
};

// A few quiet snowflakes over the page from 1 December to 6 January, with some Zcash logos among them. It never takes
// clicks, stays out of the way of the header and dialogs, does not run for visitors who ask for reduced motion, and
// can be turned off from the footer.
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
    // The logos are skipped until the image has loaded (or for good if it fails), so the dots never wait for it.
    const logo = new Image();
    logo.src = LOGO_SRC;
    let frame = 0;
    let last = performance.now();
    const root = document.documentElement;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = width * height;
      const dots = Math.round(Math.min(60, Math.max(16, area / 32000)));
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
      const dark = root.classList.contains("dark");
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt * 0.9;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y - f.r > height) {
          flakes[i] = newFlake(width, height, false, f.logo);
          continue;
        }
        if (f.logo) {
          if (logo.complete && logo.naturalWidth > 0) {
            // The disc is half of the image, so the image is drawn at twice the disc size.
            ctx.globalAlpha = dark ? 0.7 : 0.6;
            ctx.drawImage(logo, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
            ctx.globalAlpha = 1;
          }
          continue;
        }
        const alpha = 0.3 + (f.r / 2.3) * 0.4;
        ctx.fillStyle = dark ? `rgba(255,255,255,${alpha})` : `rgba(96,140,190,${alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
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
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1]" />;
}
