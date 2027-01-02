"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

const GAP = 8;

/** Puts the card under the word, or above it when there is no room, and always inside the window. */
function place(card: HTMLElement, word: HTMLElement) {
  // A word at the end of a line can run on in the next one.
  const [first, last] = [word.getClientRects()[0], [...word.getClientRects()].at(-1)];
  if (!first || !last) return;
  const { clientWidth, clientHeight } = document.documentElement;
  const start = getComputedStyle(word).direction === "rtl" ? last.right - card.offsetWidth : last.left;
  const left = Math.max(GAP, Math.min(start, clientWidth - card.offsetWidth - GAP));
  const above = first.top - GAP - card.offsetHeight;
  const below = last.bottom + GAP;
  const top = below + card.offsetHeight > clientHeight && above >= 0 ? above : below;
  card.style.left = `${left + window.scrollX}px`;
  card.style.top = `${top + window.scrollY}px`;
}

type Props = { term: string; definition: string; href: string; library: string; children: ReactNode };

/**
 * A hard word in an article. A tap shows what the Zcash Library says about it, right where you read.
 * Without scripts, or in a browser without pop-ups, it's a normal link to the Library.
 */
export default function GlossaryWord({ term, definition, href, library, children }: Props) {
  const word = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const [box, source] = [card.current, word.current];
    if (!open || !box || !source) return;
    const update = () => place(box, source);
    // With its source known, a tap on the word itself doesn't count as a tap outside the card.
    box.showPopover({ source });
    update();
    box.focus({ preventScroll: true });
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open]);

  const onClick = (event: MouseEvent) => {
    const newTab = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
    if (newTab || !("showPopover" in HTMLElement.prototype)) return;
    event.preventDefault();
    if (open) card.current?.hidePopover();
    else setOpen(true);
  };

  return (
    <>
      <a
        ref={word}
        href={href}
        onClick={onClick}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="cursor-help rounded-sm text-inherit underline decoration-slate-400 decoration-dotted underline-offset-4 transition-colors hover:decoration-brand hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:decoration-slate-500"
      >
        {children}
      </a>
      {open &&
        createPortal(
          <div
            ref={card}
            popover="auto"
            role="dialog"
            aria-label={term}
            tabIndex={-1}
            onToggle={(event) => event.newState === "closed" && setOpen(false)}
            className="absolute inset-auto m-0 w-[min(23rem,calc(100vw-16px))] rounded-xl border border-slate-200 bg-white p-4 text-start text-[15px] leading-relaxed text-slate-700 shadow-xl outline-none dark:border-white/15 dark:bg-slate-900 dark:text-slate-200"
          >
            <p className="m-0 font-semibold text-slate-900 dark:text-white">{term}</p>
            <p className="m-0 mt-1">{definition}</p>
            {/* A plain link: the page has to load completely to open at the right letter. */}
            <a href={href} className="mt-3 inline-block text-sm font-medium text-brand underline underline-offset-[3px] dark:text-brand-soft">
              {library}
            </a>
          </div>,
          document.body,
        )}
    </>
  );
}
