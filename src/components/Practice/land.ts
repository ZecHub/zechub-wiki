/** Moves the focus, and the page with it when that place is hard to see. */
export function land(element: HTMLElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  const { top } = element.getBoundingClientRect();
  if (top >= 90 && top <= window.innerHeight * 0.6) return;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView?.({ block: "start", behavior: calm ? "instant" : "smooth" });
}
