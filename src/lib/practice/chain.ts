import { judge } from "./rules";
import type { ChainTransaction } from "./types";

// The pretend chain. Blocks come only when the reader skips ahead, so nothing
// moves on its own and every visit plays out the same way.

export interface ChainEntry {
  tx: ChainTransaction;
  /** Null while the transaction waits for a block. */
  minedAt: number | null;
}

export interface Chain {
  height: number;
  entries: readonly ChainEntry[];
  /** Transactions that go out by themselves in a block still to come. */
  later: readonly { tx: ChainTransaction; at: number }[];
}

export function newChain(height: number): Chain {
  return { height, entries: [], later: [] };
}

function check(chain: Chain, tx: ChainTransaction, at: number) {
  const known = [...chain.entries, ...chain.later].some(
    (e) => e.tx.id === tx.id,
  );
  if (known) throw new Error("alreadyThere");
  const verdict = judge(tx, {
    height: at,
    ownAddresses: [],
    paysSomeoneElse: false,
  });
  if (verdict.answer === "refused") throw new Error(verdict.reason);
}

/** Sends a transaction. Throws the reason when the network refuses it. */
export function submit(chain: Chain, tx: ChainTransaction): Chain {
  check(chain, tx, chain.height + 1);
  return { ...chain, entries: [...chain.entries, { tx, minedAt: null }] };
}

/** Plans a transaction for the block at height `at`. */
export function submitLater(
  chain: Chain,
  tx: ChainTransaction,
  at: number,
): Chain {
  check(chain, tx, at);
  return { ...chain, later: [...chain.later, { tx, at }] };
}

/** Adds blocks. The first one takes everything that is waiting. */
export function mine(chain: Chain, blocks: number): Chain {
  if (blocks < 1) return chain;
  const height = chain.height + blocks;
  const due = chain.later
    .filter((e) => e.at <= height)
    .sort((a, b) => a.at - b.at);
  return {
    height,
    entries: [
      ...chain.entries.map((e) =>
        e.minedAt === null ? { ...e, minedAt: chain.height + 1 } : e,
      ),
      ...due.map(({ tx, at }) => ({ tx, minedAt: at })),
    ],
    later: chain.later.filter((e) => e.at > height),
  };
}

export function confirmations(chain: Chain, id: string): number {
  const minedAt = chain.entries.find((e) => e.tx.id === id)?.minedAt;
  return minedAt ? chain.height - minedAt + 1 : 0;
}
