import { OPEN, type Exercise } from "../game";
import { newWorld } from "../wallet";

/** No task and no end: some of everything, to try things out. */
export const free: Exercise = {
  id: "free",
  scene: "wallet",
  start: () => ({
    world: newWorld({
      ironwood: [1_000_000_000],
      public: [500_000_000],
      orchard: [370_100_000],
    }),
  }),
  opens: () => ["receive", "shield", "pay", "move"],
  people: ["ana", "shop", "ben"],
  paysFrom: ["private", "public"],
  review: () => OPEN,
  solution: [],
  mistakes: {},
};
