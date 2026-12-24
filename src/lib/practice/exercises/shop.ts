import { again, OPEN, whenSettled, type Exercise, type Step } from "../game";
import { newWorld } from "../wallet";

const PRICE = 25_000_000;

const pay = {
  type: "pay",
  to: "shop",
  zat: PRICE,
  from: "private",
  message: null,
} as const satisfies Step;

/** A shop that takes only public addresses. The wallet asks first. */
export const shop: Exercise = {
  id: "shop",
  readOn: "/using-zcash/transactions",
  scene: "wallet",
  start: () => ({ world: newWorld({ ironwood: [300_000_000] }) }),
  opens: ({ world }) => (world.entries.length ? [] : ["pay"]),
  people: ["shop"],
  paysFrom: ["private"],
  review(game) {
    const [paid] = game.world.entries;
    if (!paid) return OPEN;
    return paid.zat === PRICE ? whenSettled(game) : again("amount");
  },
  solution: [pay, { type: "wait" }],
  mistakes: { amount: [{ ...pay, zat: 250_000_000 }] },
};
