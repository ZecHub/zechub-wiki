import type { ChainTransaction } from "../types";
import fixture from "../__tests__/fixtures/mainnet.json";

// 87 real transactions from after NU8, read from the chain on 23 December 2026.
// They cover 36 kinds and always include the most common shape of each kind.
// The fixture has totals but no addresses, so each public side is one entry.
export const mainnet = fixture.transactions;

export type MainnetRow = (typeof mainnet)[number];

export function toChainTransaction(row: MainnetRow): ChainTransaction {
  const privateParts = row.saplingSpends + row.saplingOutputs + row.orchardActions + row.ironwoodActions;
  const side = (zat: number, bytes: number) => (zat || bytes ? [{ address: "public", zat, bytes }] : []);
  return {
    id: row.txid,
    version: row.version,
    // Zero means that the transaction never expires.
    expiryHeight: row.expiresAfterBlocks === null ? 0 : row.height + row.expiresAfterBlocks,
    anchorHeight: privateParts ? row.height - 3 : null,
    publicInputs: side(row.transparentInZat, row.legacyInputBytes),
    publicOutputs: side(row.transparentOutZat, row.outputBytes),
    saplingSpends: row.saplingSpends,
    saplingOutputs: row.saplingOutputs,
    orchardActions: row.orchardActions,
    ironwoodActions: row.ironwoodActions,
    leavesPool: row.leavesPoolZat,
    bonsaiInputBytes: row.bonsaiInputBytes,
    burned: row.burnedZat,
    coinbase: row.coinbase,
  };
}
