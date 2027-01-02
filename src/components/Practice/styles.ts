// The buttons look like the ones on My Path.
const shape =
  "inline-flex items-center justify-center rounded-lg py-2 font-semibold transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(color:--practice-accent) focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900";
const base = `${shape} min-h-11 gap-2 px-4 text-sm`;
const outlined =
  "border border-slate-400 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800";

// The border shows in Windows' high contrast mode, which draws no fills.
export const primary = `${base} border border-transparent bg-(--practice-fill) text-on-brand hover:bg-[color:color-mix(in_srgb,var(--color-brand)_62%,black)]`;

export const secondary = `${base} ${outlined}`;

/** One of the four things a wallet does. Its icon sits above the word where there is no room beside it. */
export const tile = `${shape} ${outlined} min-h-13 flex-col gap-1 px-2 text-sm @min-[17rem]:flex-row @min-[17rem]:gap-2 @md:min-h-18 @md:flex-col @md:gap-1.5`;

/** One of the words to choose from after a phone is lost. */
export const word = `${shape} ${outlined} min-h-11 gap-2 px-2 text-base aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-slate-500 dark:aria-disabled:text-slate-400`;

const underlined =
  "text-slate-700 underline decoration-slate-400 underline-offset-4 hover:text-slate-950 dark:text-slate-200 dark:decoration-slate-500 dark:hover:text-white";

export const quiet = `${base} ${underlined}`;

export const textButton = `inline-flex min-h-11 items-center rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(color:--practice-accent) ${underlined}`;

/** A native radio button with its label, as one large target. */
export const choice =
  "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-slate-300 px-4 py-3 transition-colors duration-150 hover:bg-slate-50 has-checked:border-(color:--practice-accent) has-checked:bg-brand/8 has-focus-visible:ring-2 has-focus-visible:ring-(color:--practice-accent) dark:border-slate-600 dark:hover:bg-slate-800/60 dark:has-checked:border-(color:--practice-accent) dark:has-checked:bg-brand/20";

export const radio =
  "size-5 shrink-0 scroll-mt-40 border-slate-500 text-(color:--practice-fill) focus:ring-0 focus:ring-offset-0 dark:border-slate-400 dark:not-checked:bg-transparent dark:checked:border-(color:--practice-accent)";

export const muted = "text-slate-600 dark:text-slate-300";

/** Panels that get the focus after a step. The page header stays above them. */
export const landing = "scroll-mt-28 text-balance rounded-lg focus-visible:ring-2 focus-visible:ring-(color:--practice-accent)";
