/*
 * The public record of a small made-up chain, and the tricks people really use to
 * read more out of it than it says. Nothing here may look at who somebody is: these
 * functions only get what a stranger can see.
 */

export interface Coin {
  address: string;
  zat: number;
}

export interface Tx {
  id: string;
  /** Minutes since the case began. */
  time: number;
  inputs: Coin[];
  outputs: Coin[];
  fee: number;
  /** What visibly goes into the private pool, or comes out of it with the fee still in. */
  toPool?: number;
  fromPool?: number;
  /** Sender, receiver and amount are all hidden. */
  private?: true;
}

const MONTHS = 3;
/** People choose amounts like 1.2 or 0.05. What is left over is rarely that even. */
const EVEN = 1_000_000;

/** Amounts an address got at least three times from the same payer. */
export function regularIncome(ledger: Tx[], address: string): number[] {
  const seen = new Map<string, { zat: number; times: number }>();
  for (const tx of ledger) {
    for (const { zat } of tx.outputs.filter((coin) => coin.address === address)) {
      const key = `${tx.inputs[0]?.address}:${zat}`;
      seen.set(key, { zat, times: (seen.get(key)?.times ?? 0) + 1 });
    }
  }
  return [...seen.values()].filter(({ times }) => times >= MONTHS).map(({ zat }) => zat);
}

/** The output that is change: the only uneven one, on an address nobody used before. */
export function changeAddress(tx: Tx, ledger: Tx[]): string | null {
  const uneven = tx.outputs.filter((coin) => coin.zat % EVEN !== 0);
  if (uneven.length !== 1 || tx.outputs.length < 2) return null;
  const [{ address }] = uneven;
  const before = ledger.slice(0, ledger.indexOf(tx));
  const known = before.some((other) => [...other.inputs, ...other.outputs].some((coin) => coin.address === address));
  return known ? null : address;
}

/** Whoever pays from two addresses at once has the keys to both. */
export function sameOwner(ledger: Tx[], address: string): string[] {
  const owned = new Set([address]);
  for (let before = 0; before < owned.size; ) {
    before = owned.size;
    for (const { inputs } of ledger) {
      if (inputs.some((coin) => owned.has(coin.address))) inputs.forEach((coin) => owned.add(coin.address));
    }
  }
  return [...owned];
}

/** Withdrawals that take exactly the deposited amount out of the pool again. */
export function fittingWithdrawals(deposit: Tx, ledger: Tx[]): Tx[] {
  return ledger.filter((tx) => tx.fromPool === deposit.toPool && tx.time > deposit.time);
}
