"use client";
import { useEffect, useRef, useState } from "react";
import { isSnowSeason } from "@/lib/snowSeason";
import { SNOW_EVENT, readSnowEnabled } from "@/lib/snowPreference";

type Flake = { x: number; y: number; r: number; speed: number; phase: number; sway: number };

const newFlake = (width: number, height: number, anywhere: boolean): Flake => {
  const r = 0.8 + Math.random() * 1.9;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -r * 2,
    r,
    // Bigger flakes are closer, so they fall a little faster.
    speed: 22 + r * 14 + Math.random() * 10,
    phase: Math.random() * Math.PI * 2,
    sway: 8 + Math.random() * 14,
  };
};

// Light snow over the page from 1 December to 6 January. It never takes clicks, stays out of the way of the header
// and dialogs, does not run for visitors who ask for reduced motion, and can be turned off from the footer.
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
    const root = document.documentElement;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(110, Math.max(28, (width * height) / 20000)));
      if (flakes.length > count) flakes = flakes.slice(0, count);
      while (flakes.length < count) flakes.push(newFlake(width, height, true));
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
          flakes[i] = newFlake(width, height, false);
          continue;
        }
        const alpha = 0.35 + (f.r / 2.7) * 0.5;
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
