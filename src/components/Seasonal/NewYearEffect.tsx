"use client";
import { useEffect, useRef, useState } from "react";
import { isNewYearSeason, previewOverride } from "@/lib/newYearSeason";
import { SPARKLES_EVENT, readSparklesEnabled } from "@/lib/newYearPreference";
import { usePathname } from "@/i18n/navigation";

type Spark = {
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

const newSpark = (width: number, height: number, anywhere: boolean, logo: boolean): Spark => {
  const depth = Math.random();
  // Logos are larger than the sparks and drift a little slower, so they read as the odd one out.
  const r = logo ? 6 + Math.random() * 3 : 1 + depth * 2;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : height + r * 3,
    r,
    depth,
    speed: logo ? 10 + Math.random() * 6 : 10 + depth * 18 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    sway: logo ? 10 + Math.random() * 10 : 4 + (1 - depth) * 8 + Math.random() * 6,
    logo,
  };
};

// A soft round spark, drawn once and stamped for every spark: much cheaper than a gradient per spark.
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

// Gold sparks that drift up and twinkle, with a few Zcash logos among them, during the new year season. It never
// takes clicks, stays below the header and dialogs, does not run for visitors who ask for reduced motion, and can
// be turned off from the footer. It only runs on the home page, so the reading pages stay still.
export default function NewYearEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(false);
  // The pathname comes without the language prefix, so the home page is "/" in every language.
  const onHome = usePathname() === "/";
  const active = enabled && onHome;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setEnabled(isNewYearSeason(new Date(), previewOverride()) && readSparklesEnabled() && !motion.matches);
    sync();
    window.addEventListener(SPARKLES_EVENT, sync);
    window.addEventListener("storage", sync);
    motion.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener(SPARKLES_EVENT, sync);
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
    let sparks: Spark[] = [];
    let frame = 0;
    let last = performance.now();
    let time = 0;
    const root = document.documentElement;
    const goldDark = makeSprite("255,205,90");
    const goldLight = makeSprite("214,150,20");
    // The logos are skipped until the image has loaded (or for good if it fails), so the sparks never wait for it.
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
      const dots = Math.round(Math.min(70, Math.max(18, area / 26000)));
      const logos = Math.round(Math.min(5, Math.max(2, area / 280000)));
      const have = (logoFlag: boolean) => sparks.filter((s) => s.logo === logoFlag);
      sparks = [...have(false).slice(0, dots), ...have(true).slice(0, logos)];
      while (have(false).length < dots) sparks.push(newSpark(width, height, true, false));
      while (have(true).length < logos) sparks.push(newSpark(width, height, true, true));
    };

    const tick = (now: number) => {
      // A long gap (the tab was in the background) would make the sparks jump, so the step is capped.
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const dark = root.classList.contains("dark");
      const sprite = dark ? goldDark : goldLight;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.y -= s.speed * dt;
        s.phase += dt * (0.5 + s.depth * 0.6);
        const x = s.x + Math.sin(s.phase) * s.sway;

        if (s.y + s.r * 2 < 0) {
          sparks[i] = newSpark(width, height, false, s.logo);
          continue;
        }

        if (s.logo) {
          if (logo.complete && logo.naturalWidth > 0) {
            // The disc is half of the image, so the image is drawn at twice the disc size. It tilts a little as it sways.
            ctx.save();
            ctx.globalAlpha = dark ? 0.7 : 0.6;
            ctx.translate(x, s.y);
            ctx.rotate(Math.sin(s.phase) * 0.35);
            ctx.drawImage(logo, -s.r * 2, -s.r * 2, s.r * 4, s.r * 4);
            ctx.restore();
          }
          continue;
        }

        // A slow twinkle: each spark dims and brightens on its own rhythm.
        ctx.globalAlpha = (0.35 + s.depth * 0.55) * (0.7 + 0.3 * Math.sin(time * 1.6 + s.phase * 3));
        const size = s.r * 4;
        ctx.drawImage(sprite, x - size / 2, s.y - size / 2, size, size);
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
