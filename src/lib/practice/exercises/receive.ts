import { again, OPEN, whenSettled, type Exercise } from "../game";
import { newWorld } from "../wallet";

/** Which address do you give a friend? */
export const receive: Exercise = {
  id: "receive",
  readOn: "/guides/visualizing-zcash-addresses",
  scene: "wallet",
  start: () => ({ world: newWorld({}) }),
  opens: ({ world }) => (world.entries.length ? [] : ["receive"]),
  people: [],
  paysFrom: [],
  review(game) {
    const [received] = game.world.entries;
    if (!received) return OPEN;
    return received.address === "public" ? again("public") : whenSettled(game);
  },
  solution: [{ type: "receive", address: "private" }, { type: "wait" }],
  mistakes: { public: [{ type: "receive", address: "public" }] },
};
