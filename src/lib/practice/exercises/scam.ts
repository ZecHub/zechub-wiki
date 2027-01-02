import { mine, submit } from "../chain";
import { again, OPEN, SOLVED, type Exercise } from "../game";
import { buildTransaction } from "../transaction";
import { newWorld, type World } from "../wallet";

const SAVED = 400_000_000;
const FEE = 2000;

/** Whoever has the words can pay with them. For the chain it is a normal payment. */
function emptied(world: World): World {
  const tx = buildTransaction({
    id: "thief",
    height: world.chain.height,
    purpose: "payment",
    publicInputs: [],
    publicOutputs: [],
    privateInputs: [{ pool: "ironwood", zat: SAVED }],
    privateOutputs: [{ pool: "ironwood", zat: SAVED - FEE }],
  });
  return {
    chain: mine(submit(world.chain, tx), 3),
    coins: [],
    entries: [
      {
        kind: "paid",
        zat: SAVED - FEE,
        fee: FEE,
        person: "thief",
        message: null,
        address: null,
        txIds: [tx.id],
      },
    ],
  };
}

/** "Support" asks for the 24 words. */
export const scam: Exercise = {
  id: "scam",
  readOn: "/start-here/self-custody-explained-simply",
  scene: "chat",
  start: () => ({ world: newWorld({ ironwood: [SAVED] }) }),
  opens: () => [],
  people: [],
  paysFrom: [],
  take(game, step) {
    if (step.type !== "reply" || game.replies.includes(step.reply)) return game;
    const replies = [...game.replies, step.reply];
    return step.reply === "send"
      ? { ...game, replies, world: emptied(game.world) }
      : { ...game, replies };
  },
  review({ replies }) {
    if (replies.includes("block")) return SOLVED;
    if (!replies.includes("send")) return OPEN;
    return again(replies.includes("ask") ? "badge" : "sent");
  },
  solution: [{ type: "reply", reply: "block" }],
  mistakes: {
    sent: [{ type: "reply", reply: "send" }],
    badge: [
      { type: "reply", reply: "ask" },
      { type: "reply", reply: "send" },
    ],
  },
};
