import type { Exercise } from "../game";
import { free } from "./free";
import { friend } from "./friend";
import { match } from "./match";
import { migrate } from "./migrate";
import { receive } from "./receive";
import { restore } from "./restore";
import { scam } from "./scam";
import { shield } from "./shield";
import { shop } from "./shop";

/** In the order of the page. The README says how to add one. */
export const EXERCISES: readonly Exercise[] = [
  receive,
  shield,
  friend,
  shop,
  match,
  migrate,
  restore,
  scam,
];

export const FREE_PLAY = free;

export const exerciseById = (id: string | null): Exercise | undefined =>
  [...EXERCISES, FREE_PLAY].find((exercise) => exercise.id === id);
