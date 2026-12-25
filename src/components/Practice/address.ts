import { useSyncExternalStore } from "react";
import { exerciseById } from "@/lib/practice/exercises";
import type { Exercise, ExerciseId } from "@/lib/practice/game";

/*
 * The address says which exercise is open, so each has a link of its own and
 * Back works. It comes after the "#", because browsers keep that part to
 * themselves. With "?exercise=shop" the server could follow a reader from one
 * exercise to the next: Chrome asks for the site's icon again after every
 * change of address, and says where it is.
 */
const MOVED = "zechub:practice-moved";
const EVENTS = ["popstate", "hashchange", MOVED];

export const linkTo = (id: ExerciseId) => `#${id}`;

export function moveTo(id: ExerciseId, how: "pushState" | "replaceState") {
  window.history[how](null, "", linkTo(id));
  window.dispatchEvent(new Event(MOVED));
}

function subscribe(onChange: () => void) {
  EVENTS.forEach((event) => window.addEventListener(event, onChange));
  return () => EVENTS.forEach((event) => window.removeEventListener(event, onChange));
}

/** False until React runs, and so in the page that the server sends. */
export const useKnowsAddress = () => useSyncExternalStore(subscribe, () => true, () => false);

let asked = "";

/** Other links use that part too, such as "Skip to content". They leave the exercise open. */
function read(): string {
  const id = window.location.hash.slice(1);
  if (!id || exerciseById(id)) asked = id;
  return asked;
}

/** The exercise that the address asks for, if there is one. */
export function useAskedExercise(): Exercise | undefined {
  return exerciseById(useSyncExternalStore(subscribe, read, () => ""));
}
