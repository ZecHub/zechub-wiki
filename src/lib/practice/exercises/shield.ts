import { ADDRESSES } from "../addresses";
import { mine, submit } from "../chain";
import { OPEN, whenSettled, type Exercise } from "../game";
import { buildTransaction } from "../transaction";
import { newWorld, type World } from "../wallet";

const BOUGHT = 500_000_000;
const EXCHANGE_COIN = 81_240_000_000;
const FEE = 2000;

/** The exchange paid out a while ago, for everyone to see. */
function boughtOnAnExchange(): World {
  const world = newWorld({ public: [BOUGHT] });
  const tx = buildTransaction({
    id: "exchange",
    height: world.chain.height,
    purpose: "payment",
    publicInputs: [{ address: ADDRESSES.exchange, zat: EXCHANGE_COIN }],
    publicOutputs: [
      { address: ADDRESSES.youPublic, zat: BOUGHT },
      { address: ADDRESSES.exchange, zat: EXCHANGE_COIN - BOUGHT - FEE },
    ],
    privateInputs: [],
    privateOutputs: [],
  });
  return {
    ...world,
    chain: mine(submit(world.chain, tx), 40),
    entries: [
      {
        kind: "received",
        zat: BOUGHT,
        fee: 0,
        person: "exchange",
        message: null,
        address: "public",
        txIds: [tx.id],
      },
    ],
  };
}

/** Coins from an exchange arrive at a public address. */
export const shield: Exercise = {
  id: "shield",
  readOn: "/start-here/shielded-zcash-explained-simply",
  scene: "wallet",
  start: () => ({ world: boughtOnAnExchange() }),
  opens: ({ world }) => (world.entries.length > 1 ? [] : ["shield"]),
  people: [],
  paysFrom: [],
  review: (game) =>
    game.world.entries.some((entry) => entry.kind === "shielded")
      ? whenSettled(game)
      : OPEN,
  solution: [{ type: "shield" }, { type: "wait" }],
  mistakes: {},
};
