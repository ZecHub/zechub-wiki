import {
  blocksToSettle,
  propose,
  wait,
  type Action,
  type PersonId,
  type World,
} from "./wallet";

// How an exercise is played. The screens send the same steps as the tests, so
// an exercise that passes its tests can be solved by a reader.

export type ExerciseId =
  | "receive"
  | "shield"
  | "friend"
  | "shop"
  | "match"
  | "migrate"
  | "restore"
  | "scam"
  | "free";

export type Since = "march" | "lastMonth" | "unknown";
export type Reply = "send" | "ask" | "block";

export type Step =
  | Action
  /** Skips ahead until everything is confirmed. */
  | { type: "wait" }
  /** Marks a record, or takes the mark away again. */
  | { type: "mark"; id: string }
  | { type: "word"; word: string }
  | { type: "since"; when: Since }
  | { type: "reply"; reply: Reply };

/** Why an exercise ended without being solved. */
export type Why =
  | "public"
  | "visible"
  | "amount"
  | "noMessage"
  | "otherAmount"
  | "total"
  | "late"
  | "sent"
  | "badge";

export type Outcome =
  | { state: "open" }
  | { state: "solved" }
  | { state: "again"; why: Why };

export interface Game {
  exercise: Exercise;
  world: World;
  outcome: Outcome;
  /** An answer to the last tap that doesn't end the exercise. */
  note: "wrongPair" | "notNext" | null;
  marked: readonly string[];
  /** How many of the 24 words are in place. */
  words: number;
  since: Since | null;
  replies: readonly Reply[];
}

export interface Exercise {
  id: ExerciseId;
  /** A page of the wiki that explains more. */
  readOn?: string;
  /** What fills the reader's half of the screen. */
  scene: "wallet" | "restore" | "chat";
  start: () => Pick<Game, "world"> & Partial<Game>;
  /** The actions this exercise needs right now. */
  opens: (game: Game) => readonly Action["type"][];
  people: readonly PersonId[];
  paysFrom: readonly ("private" | "public")[];
  /** Skips ahead at least this many blocks. */
  waitAtLeast?: number;
  /** Whether the reader can mark records now. */
  marks?: (game: Game) => boolean;
  /** Steps that only this exercise knows. */
  take?: (game: Game, step: Step) => Game;
  review: (game: Game) => Outcome;
  /** Tests play these. An exercise without a working solution fails them. */
  solution: readonly Step[];
  mistakes: Partial<Record<Why, readonly Step[]>>;
}

export const OPEN: Outcome = { state: "open" };
export const SOLVED: Outcome = { state: "solved" };
export const again = (why: Why): Outcome => ({ state: "again", why });

/** Solved once everything has its confirmations. */
export const whenSettled = ({ world }: Game): Outcome =>
  blocksToSettle(world) === 0 ? SOLVED : OPEN;

export function begin(exercise: Exercise): Game {
  return {
    outcome: OPEN,
    note: null,
    marked: [],
    words: 0,
    since: null,
    replies: [],
    ...exercise.start(),
    exercise,
  };
}

function take(game: Game, step: Step): Game {
  const { exercise, world } = game;
  switch (step.type) {
    case "receive":
    case "shield":
    case "pay":
    case "move": {
      if (!exercise.opens(game).includes(step.type)) return game;
      const result = propose(world, step);
      return "problem" in result ? game : { ...game, world: result.next };
    }
    case "wait":
      return blocksToSettle(world)
        ? { ...game, world: wait(world, exercise.waitAtLeast) }
        : game;
    default:
      return exercise.take?.(game, step) ?? game;
  }
}

/** The game after one step. After it has ended, nothing changes it. */
export function play(game: Game, step: Step): Game {
  if (game.outcome.state !== "open") return game;
  const next = take({ ...game, note: null }, step);
  return { ...next, outcome: game.exercise.review(next) };
}
