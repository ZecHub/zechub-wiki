import { countActions } from "./rules";
import { feePaid } from "./transaction";
import type { AmountMatch, ChainTransaction, PrivatePool, PublicCoin, PublicView, VisibleSide, Zat } from "./types";

// What everyone can see, worked out from the public fields of a transaction
// and nothing else. The screens never add a claim of their own.

const POOLS: readonly PrivatePool[] = ["sapling", "orchard", "ironwood"];

/** One line per address, however many coins it has. */
function addresses(coins: readonly PublicCoin[]): VisibleSide[] {
  const totals = new Map<string, Zat>();
  for (const { address, zat } of coins) totals.set(address, (totals.get(address) ?? 0) + zat);
  return [...totals].map(([address, zat]) => ({ kind: "address", address, zat }));
}

export function publicView(tx: ChainTransaction, minedAt: number | null): PublicView {
  const paying: VisibleSide[] = [];
  const receiving: VisibleSide[] = [];
  for (const pool of POOLS) {
    const zat = tx.leavesPool[pool];
    if (zat > 0) paying.push({ kind: "pool", pool, zat });
    if (zat < 0) receiving.push({ kind: "pool", pool, zat: -zat });
  }
  // A coinbase input is no coin: that money is new.
  const from = tx.coinbase ? [] : addresses(tx.publicInputs);
  const to = [...receiving, ...addresses(tx.publicOutputs)];
  // When a pool gives up nothing but the fee, the fee is all there is to see.
  const onlyFee = from.length === 0 && to.length === 0 && !tx.burned;

  const touched: Record<PrivatePool, number> = {
    sapling: tx.saplingSpends + tx.saplingOutputs,
    orchard: tx.orchardActions,
    ironwood: tx.ironwoodActions,
  };

  return {
    id: tx.id,
    minedAt,
    from: onlyFee ? [] : [...from, ...paying],
    to,
    fee: feePaid(tx),
    mayHideMessage: tx.saplingOutputs + tx.orchardActions + tx.ironwoodActions > 0,
    details: {
      actions: countActions(tx),
      version: tx.version,
      expiryHeight: tx.expiryHeight,
      anchorHeight: tx.anchorHeight,
      pools: POOLS.filter((pool) => touched[pool] > 0),
    },
  };
}

/**
 * Whether an address or an amount shows. The wallet asks first when it does
 * (ZIP 315). A higher fee or more actions alone don't count.
 */
export const showsMore = (view: PublicView): boolean => view.from.length + view.to.length > 0;

type PoolSide = Extract<VisibleSide, { kind: "pool" }>;
const isPool = (side: VisibleSide): side is PoolSide => side.kind === "pool";

/** What one side visibly gave, without the change it got back. */
function given(side: VisibleSide, to: readonly VisibleSide[]): Zat {
  if (isPool(side)) return side.zat;
  const change = to.find((other) => !isPool(other) && other.address === side.address);
  return side.zat - (change?.zat ?? 0);
}

/** The amount that connects money going into a pool with money leaving it later. */
function sharedAmount(into: PublicView, outOf: PublicView): Zat | undefined {
  if (into.minedAt === null || outOf.minedAt === null || into.minedAt >= outOf.minedAt) return undefined;
  const entered = into.to.find(isPool);
  const left = outOf.from.find((side): side is PoolSide => isPool(side) && side.pool === entered?.pool);
  const paid = outOf.to.filter((side) => !isPool(side)).map((side) => side.zat);
  if (!entered || !left) return undefined;
  // With and without the fees, because people compare both.
  const amountsIn = [entered.zat, ...into.from.map((side) => given(side, into.to))];
  return [...paid, left.zat].find((zat) => amountsIn.includes(zat));
}

/** Pairs that anyone could connect: an amount goes in, and later the same amount comes out. */
export function matchingAmounts(views: readonly PublicView[]): readonly AmountMatch[] {
  return views.flatMap((into) =>
    views.flatMap((outOf) => {
      const zat = sharedAmount(into, outOf);
      return zat === undefined ? [] : [{ into: into.id, outOf: outOf.id, zat }];
    }),
  );
}
