import { again, OPEN, SOLVED, type Exercise } from "../game";
import { newWorld } from "../wallet";
import { PRACTICE_WORDS } from "../words";

/** These are in place already, because 24 taps would teach nothing more. */
const FILLED_IN = 18;

/** From the spring of 2025. Ironwood opened in July 2026, so it is still in Orchard. */
const OLD_COIN = 250_000_000;
/** From last week. */
const NEW_COIN = 150_000_000;

/** A new phone: the words in their order, then when the wallet was made. */
export const restore: Exercise = {
  id: "restore",
  readOn: "/tools?tool=wallet-birthday",
  scene: "restore",
  start: () => ({ world: newWorld({}), words: FILLED_IN }),
  opens: () => [],
  people: [],
  paysFrom: [],
  take(game, step) {
    const complete = game.words === PRACTICE_WORDS.length;
    if (step.type === "word" && !complete) {
      return step.word === PRACTICE_WORDS[game.words]
        ? { ...game, words: game.words + 1 }
        : { ...game, note: "notNext" };
    }
    if (step.type === "since" && complete) {
      // A wallet doesn't look at blocks from before the date it is given.
      const orchard = step.when === "lastMonth" ? [] : [OLD_COIN];
      return { ...game, since: step.when, world: newWorld({ ironwood: [NEW_COIN], orchard }) };
    }
    return game;
  },
  review: ({ since }) =>
    !since ? OPEN : since === "lastMonth" ? again("late") : SOLVED,
  solution: [
    ...PRACTICE_WORDS.slice(FILLED_IN).map((word) => ({ type: "word", word }) as const),
    { type: "since", when: "march" },
  ],
  mistakes: {
    late: [
      ...PRACTICE_WORDS.slice(FILLED_IN).map((word) => ({ type: "word", word }) as const),
      { type: "since", when: "lastMonth" },
    ],
  },
};
