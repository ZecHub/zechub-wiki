"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { EXERCISES } from "@/lib/practice/exercises";
import type { ExerciseId } from "@/lib/practice/game";

const KEY = "zechub-practice-v1";
const CHANGED = "zechub:practice-changed";

/** Whatever is stored, only the ids of real exercises come out. */
export function readSolved(raw: string | null): ExerciseId[] {
  if (!raw) return [];
  try {
    const { version, solved } = JSON.parse(raw) ?? {};
    if (version !== 1 || !Array.isArray(solved)) return [];
    return EXERCISES.map(({ id }) => id).filter((id) => solved.includes(id));
  } catch {
    return [];
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** False when the browser doesn't let the page save. */
function write(solved: readonly ExerciseId[] | null): boolean {
  try {
    if (solved) localStorage.setItem(KEY, JSON.stringify({ version: 1, solved }));
    else localStorage.removeItem(KEY);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/**
 * The solved exercises. They last for this visit, and longer only if the
 * reader asks for it. Nothing is stored before that.
 */
export function useProgress() {
  const saved = useSyncExternalStore(subscribe, read, () => null);
  const [visit, setVisit] = useState<readonly ExerciseId[]>([]);
  const [blocked, setBlocked] = useState(false);
  const solved = useMemo(() => [...new Set([...readSolved(saved), ...visit])], [saved, visit]);
  const keeps = saved !== null;
  return {
    solved,
    keeps,
    blocked,
    markSolved(id: ExerciseId) {
      if (solved.includes(id)) return;
      setVisit([...solved, id]);
      if (keeps) write([...solved, id]);
    },
    setKeeps(keep: boolean) {
      setVisit(solved);
      setBlocked(!write(keep ? solved : null));
    },
  };
}
