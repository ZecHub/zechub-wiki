import { again, OPEN, whenSettled, type Exercise, type Step } from "../game";
import { showsMore } from "../publicView";
import { newWorld, publicRecords } from "../wallet";

const OWED = 200_000_000;
const HALF = 750_000_000;

const pay = {
  type: "pay",
  to: "ana",
  zat: OWED,
  from: "private",
  message: "trip",
} as const satisfies Step;

/** A payment with a message that nobody else can see. */
export const friend: Exercise = {
  id: "friend",
  readOn: "/start-here/who-can-see-your-zcash-payment",
  scene: "wallet",
  start: () => ({ world: newWorld({ ironwood: [HALF], public: [HALF] }) }),
  opens: ({ world }) =>
    world.entries.some((entry) => entry.kind === "paid")
      ? []
      : ["shield", "pay"],
  people: ["ana"],
  paysFrom: ["private", "public"],
  review(game) {
    const paid = game.world.entries.find((entry) => entry.kind === "paid");
    if (!paid) return OPEN;
    const seen = publicRecords(game.world).find((view) =>
      paid.txIds.includes(view.id),
    );
    if (seen && showsMore(seen)) return again("visible");
    if (paid.zat !== OWED) return again("amount");
    if (!paid.message) return again("noMessage");
    return whenSettled(game);
  },
  solution: [pay, { type: "wait" }],
  mistakes: {
    visible: [{ ...pay, from: "public" }],
    amount: [{ ...pay, zat: 20_000_000 }],
    noMessage: [{ ...pay, message: null }],
  },
};
