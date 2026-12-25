import { again, OPEN, whenSettled, type Exercise } from "../game";
import { withOthers } from "../others";
import { newWorld } from "../wallet";

/** Old coins move to Ironwood, all at once or in round pieces (ZIP 318). */
export const migrate: Exercise = {
  id: "migrate",
  readOn: "/zcash-tech/ironwood",
  scene: "wallet",
  start: () => ({
    world: withOthers(newWorld({ orchard: [370_100_000] }), [
      { does: "movesPiece", zat: 100_000_000, inBlocks: 212 },
      { does: "movesPiece", zat: 50_000_000, inBlocks: 1010 },
      { does: "movesPiece", zat: 500_000_000, inBlocks: 1122 },
      { does: "movesPiece", zat: 200_000_000, inBlocks: 1247 },
      { does: "movesPiece", zat: 20_000_000, inBlocks: 1402 },
      { does: "movesPiece", zat: 1_000_000_000, inBlocks: 1592 },
    ]),
  }),
  opens: ({ world }) => (world.entries.length ? [] : ["move"]),
  people: [],
  paysFrom: [],
  review(game) {
    const [moved] = game.world.entries;
    if (!moved) return OPEN;
    // One transaction can only show the whole amount.
    return moved.txIds.length === 1 ? again("total") : whenSettled(game);
  },
  solution: [{ type: "move", how: "pieces" }, { type: "wait" }],
  mistakes: { total: [{ type: "move", how: "now" }] },
};
