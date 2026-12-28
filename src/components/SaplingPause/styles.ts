import type { Tone } from "@/lib/saplingPause/answers";

/** The colour theme's own colour, dark or light enough to be seen in every theme. */
export const accent = "[--accent:color-mix(in_srgb,var(--color-brand)_75%,black)] dark:[--accent:var(--color-brand-soft)]";

export const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(color:--accent) focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900";
export const strong = "text-slate-950 dark:text-white";
export const text = "text-slate-700 dark:text-slate-200";
export const quiet = "text-slate-600 dark:text-slate-300";
export const heading = `scroll-mt-32 text-balance text-2xl font-semibold tracking-tight ${strong}`;
export const link = `rounded-sm font-semibold underline decoration-(color:--accent) decoration-2 underline-offset-4 hover:text-(color:--accent) ${strong} ${focus}`;

/** The colour never stands alone: every tone has its own icon and its own words. */
export const TONE: Record<Tone, string> = {
  act: "text-red-700 dark:text-red-300",
  look: "text-amber-800 dark:text-amber-300",
  fine: "text-emerald-800 dark:text-emerald-300",
};
