import { again, OPEN, SOLVED, type Exercise, type Game, type Step } from "../game";
import { withOthers } from "../others";
import { matchingAmounts } from "../publicView";
import { BLOCK_SECONDS } from "../rules";
import { blocksToSettle, newWorld, publicRecords, wait } from "../wallet";

const AMOUNT = 370_000_000;

const pay = {
  type: "pay",
  to: "shop",
  zat: AMOUNT,
  from: "private",
  message: null,
} as const satisfies Step;

const has = ({ world }: Game, kind: "shielded" | "paid") =>
  world.entries.some((entry) => entry.kind === kind);

const canMark = (game: Game) =>
  has(game, "paid") && blocksToSettle(game.world) === 0;

/** The same amount goes in and comes out again. Anyone can connect the two. */
export const match: Exercise = {
  id: "match",
  readOn: "/tools?tool=linkability",
  scene: "wallet",
  start: () => ({
    world: withOthers(newWorld({ ironwood: [500_000_000], public: [AMOUNT] }), [
      { does: "paysOut", zat: 80_000_000, inBlocks: 19 },
      { does: "paysPrivately", inBlocks: 57 },
      { does: "shields", zat: 1_200_000_000, inBlocks: 108 },
      { does: "paysOut", zat: 240_000_000, inBlocks: 171 },
      { does: "paysPrivately", inBlocks: 236 },
    ]),
  }),
  opens(game) {
    if (!has(game, "shielded")) return ["shield"];
    return has(game, "paid") || blocksToSettle(game.world) ? [] : ["pay"];
  },
  people: ["shop"],
  paysFrom: ["private"],
  waitAtLeast: 3600 / BLOCK_SECONDS,
  marks: canMark,
  take(game, step) {
    if (step.type !== "mark" || !canMark(game)) return game;
    if (game.marked.includes(step.id)) {
      return { ...game, marked: game.marked.filter((id) => id !== step.id) };
    }
    const marked = [...game.marked, step.id];
    const wrong = marked.length === 2 && !isPair(game, marked);
    return wrong
      ? { ...game, marked: [], note: "wrongPair" }
      : { ...game, marked };
  },
  review(game) {
    if (!has(game, "paid")) return OPEN;
    // Looks ahead, so that the answer comes at once and not after an hour.
    const records = publicRecords(wait(game.world));
    if (!matchingAmounts(records).length) return again("otherAmount");
    return game.marked.length === 2 ? SOLVED : OPEN;
  },
  solution: [
    { type: "shield" },
    { type: "wait" },
    pay,
    { type: "wait" },
    { type: "mark", id: "tx1" },
    { type: "mark", id: "tx2" },
  ],
  mistakes: {
    otherAmount: [{ type: "shield" }, { type: "wait" }, { ...pay, zat: 260_000_000 }],
  },
};

function isPair(game: Game, marked: readonly string[]): boolean {
  return matchingAmounts(publicRecords(game.world)).some(
    ({ into, outOf }) => marked.includes(into) && marked.includes(outOf),
  );
}
