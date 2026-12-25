import { useEffect, useState } from "react";

const SLIDE_MS = 10_000;
const TICK_MS = 50;

/**
 * Autoplay for the slide lessons: fills from 0 to 100 while playing, then calls `onSlideEnd`.
 * Each slide gets its full time, however the reader reached it: Next, Previous, Restart or Play.
 */
export function useSlideProgress(
  currentSlide: number,
  isPlaying: boolean,
  onSlideEnd: () => void,
) {
  const [progress, setProgress] = useState(0);

  // Reset while rendering, not in an effect, so a new slide never shows the old slide's bar.
  const run = `${currentSlide}:${isPlaying}`;
  const [currentRun, setCurrentRun] = useState(run);
  if (run !== currentRun) {
    setCurrentRun(run);
    setProgress(0);
  }

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setProgress((prev) => Math.min(100, prev + (TICK_MS / SLIDE_MS) * 100));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [currentSlide, isPlaying]);

  useEffect(() => {
    if (!isPlaying || progress < 100) return;
    const timer = setTimeout(onSlideEnd, 0);
    return () => clearTimeout(timer);
  }, [isPlaying, progress, onSlideEnd]);

  return progress;
}
