import { ADDRESSES } from "../addresses";
import { mine } from "../chain";
import { minimumFee } from "../rules";
import { feePaid, firstPieceHeight } from "../transaction";
import type { PublicView } from "../types";
import {
  balance,
  blocksToSettle,
  newWorld,
  propose,
  publicRecords,
  wait,
  type Action,
  type Proposal,
  type World,
} from "../wallet";

const ZEC = 100_000_000;
const zec = (n: number) => Math.round(n * ZEC);

function proposal(world: World, action: Action): Proposal {
  const result = propose(world, action);
  if ("problem" in result) throw new Error(result.problem);
  return result;
}

const pay = (over: Partial<Extract<Action, { type: "pay" }>> = {}): Action => ({
  type: "pay",
  to: "ana",
  zat: zec(2),
  from: "private",
  message: null,
  ...over,
});

const both = () => newWorld({ ironwood: [zec(7.5)], public: [zec(7.5)] });

describe("receiving", () => {
  it("into the private address shows nobody anything", () => {
    const p = proposal(newWorld({}), { type: "receive", address: "private" });
    expect(p.asks).toBe(false);
    expect(p.fee).toBe(0);
    expect(balance(p.next)).toMatchObject({ private: 0, waiting: zec(1) });
    expect(blocksToSettle(p.next)).toBe(10);
    expect(balance(wait(p.next))).toEqual({
      private: zec(1),
      public: 0,
      old: 0,
      waiting: 0,
    });
  });

  it("into the public address shows it with the amount", () => {
    const p = proposal(newWorld({}), { type: "receive", address: "public" });
    expect(p.views[0].to).toEqual([
      { kind: "address", address: ADDRESSES.youPublic, zat: zec(1) },
    ]);
    expect(balance(wait(p.next))).toMatchObject({ private: 0, public: zec(1) });
  });
});

describe("shielding", () => {
  it("turns 5 public ZEC into 4.99997 private ones", () => {
    const p = proposal(newWorld({ public: [zec(5)] }), { type: "shield" });
    expect(p.fee).toBe(3_000);
    expect(p.asks).toBe(true);
    expect(blocksToSettle(p.next)).toBe(3);
    expect(balance(wait(p.next))).toEqual({
      private: zec(4.99997),
      public: 0,
      old: 0,
      waiting: 0,
    });
  });

  it("needs something to shield", () => {
    const world = newWorld({ ironwood: [zec(1)] });
    expect(propose(world, { type: "shield" })).toEqual({
      problem: "nothingToShield",
    });
  });
});

describe("paying", () => {
  it("a friend privately costs 0.00002 and shows nothing", () => {
    const p = proposal(both(), pay({ message: "trip" }));
    expect(p.fee).toBe(2_000);
    expect(p.asks).toBe(false);
    expect(p.verdict).toEqual({ answer: "fine" });
    expect(balance(wait(p.next))).toMatchObject({
      private: zec(5.49998),
      public: zec(7.5),
    });
    expect(p.next.entries.at(-1)).toMatchObject({
      kind: "paid",
      person: "ana",
      zat: zec(2),
      fee: 2_000,
      message: "trip",
    });
  });

  it("a friend from the public address shows the address, the amount and what is left", () => {
    const p = proposal(both(), pay({ from: "public" }));
    expect(p.fee).toBe(3_000);
    expect(p.asks).toBe(true);
    expect(p.verdict).toEqual({ answer: "unwise", reason: "paysFromPublic" });
    expect(p.views[0].from).toEqual([
      { kind: "address", address: ADDRESSES.youPublic, zat: zec(7.5) },
    ]);
    expect(p.views[0].to).toEqual([
      { kind: "pool", pool: "ironwood", zat: zec(2) },
      { kind: "address", address: ADDRESSES.youPublic, zat: zec(5.49997) },
    ]);
    expect(balance(wait(p.next))).toMatchObject({
      private: zec(7.5),
      public: zec(5.49997),
    });
  });

  it("a shop with a public address asks first and never carries a message", () => {
    const p = proposal(
      both(),
      pay({ to: "shop", zat: zec(0.25), message: "trip" }),
    );
    expect(p.fee).toBe(3_000);
    expect(p.asks).toBe(true);
    expect(p.verdict).toEqual({ answer: "fine" });
    expect(p.next.entries.at(-1)?.message).toBeNull();
  });

  it("never goes from a public address to someone else's public address", () => {
    expect(propose(both(), pay({ to: "shop", from: "public" }))).toEqual({
      problem: "unwise",
      reason: "publicToPublic",
    });
  });

  it("an old Sapling address is refused by the network", () => {
    expect(propose(both(), pay({ to: "ben" }))).toEqual({
      problem: "refused",
      reason: "saplingClosed",
    });
  });

  it("everything names the most you can pay", () => {
    expect(propose(both(), pay({ zat: zec(7.5) }))).toEqual({
      problem: "notEnough",
      most: zec(7.49998),
    });
    const three = newWorld({ ironwood: [zec(1), zec(1), zec(1)] });
    expect(propose(three, pay({ zat: zec(3) }))).toEqual({
      problem: "notEnough",
      most: zec(2.99997),
    });
  });

  it("the most you can pay leaves nothing behind", () => {
    const p = proposal(both(), pay({ zat: zec(7.49998) }));
    expect(p.fee).toBe(2_000);
    expect(balance(wait(p.next))).toMatchObject({
      private: 0,
      public: zec(7.5),
    });
  });

  it("needs an amount", () => {
    for (const zat of [0, -5, Number.NaN]) {
      expect(propose(both(), pay({ zat }))).toEqual({ problem: "noAmount" });
    }
  });

  it("the most you can pay leaves out a coin that costs more than it is worth", () => {
    const dusty = newWorld({ ironwood: [zec(1), zec(1), 500] });
    expect(propose(dusty, pay({ zat: zec(5) }))).toEqual({
      problem: "notEnough",
      most: zec(1.99998),
    });
    expect(proposal(dusty, pay({ zat: zec(1.99998) })).fee).toBe(2_000);
  });
});

describe("money on its way", () => {
  const arriving = (address: "private" | "public") =>
    proposal(newWorld({}), { type: "receive", address }).next;

  it("counts after ten confirmations when it comes from others, after three when it is your change", () => {
    const after = (world: World, blocks: number) =>
      balance({ ...world, chain: mine(world.chain, blocks) });
    const fromAna = arriving("private");
    expect(after(fromAna, 9)).toMatchObject({ private: 0, waiting: zec(1) });
    expect(after(fromAna, 10)).toMatchObject({ private: zec(1), waiting: 0 });
    const change = proposal(newWorld({ ironwood: [zec(3)] }), pay()).next;
    expect(after(change, 2)).toMatchObject({ private: 0, waiting: zec(0.99998) });
    expect(after(change, 3)).toMatchObject({ private: zec(0.99998), waiting: 0 });
  });

  it("can't be spent yet, and the wallet says that waiting helps", () => {
    const later = { problem: "stillWaiting" };
    expect(propose(arriving("private"), pay({ zat: zec(0.5) }))).toEqual(later);
    expect(propose(arriving("public"), { type: "shield" })).toEqual(later);
    // What a move leaves behind needs its confirmations too.
    const moving = proposal(newWorld({ orchard: [zec(3.701)] }), {
      type: "move",
      how: "pieces",
    }).next;
    for (const how of ["now", "pieces"] as const) {
      expect(propose(moving, { type: "move", how })).toEqual(later);
    }
  });

  it("that would all go into the fee counts as nothing", () => {
    const dust = newWorld({ public: [3_000], orchard: [4_000], ironwood: [2_000] });
    expect(propose(dust, { type: "shield" })).toEqual({ problem: "nothingToShield" });
    expect(propose(dust, { type: "move", how: "now" })).toEqual({ problem: "nothingToMove" });
    expect(propose(dust, pay({ zat: 1 }))).toEqual({ problem: "notEnough", most: 0 });
  });

  it("isn't worth waiting for when it won't be enough either", () => {
    const world = arriving("private");
    expect(propose(world, pay({ zat: zec(100) }))).toEqual({
      problem: "notEnough",
      most: zec(0.99998),
    });
    expect(propose(world, pay({ zat: zec(0.99998) }))).toEqual({
      problem: "stillWaiting",
    });
    expect(proposal(wait(world), pay({ zat: zec(0.99998) })).fee).toBe(2_000);
  });
});

describe("moving old coins", () => {
  const old = () => newWorld({ orchard: [zec(3.701)] });

  it("all at once is one transaction with the whole amount in it", () => {
    const p = proposal(old(), { type: "move", how: "now" });
    expect(p.fee).toBe(4_000);
    expect(p.views).toHaveLength(1);
    expect(p.views[0].from).toEqual([
      { kind: "pool", pool: "orchard", zat: zec(3.701) },
    ]);
    expect(p.views[0].to).toEqual([
      { kind: "pool", pool: "ironwood", zat: zec(3.70096) },
    ]);
    expect(p.asks).toBe(true);
    expect(p.next.entries).toMatchObject([
      { kind: "moved", zat: zec(3.70096), fee: 4_000 },
    ]);
    expect(balance(wait(p.next))).toMatchObject({
      private: zec(3.70096),
      old: 0,
    });
  });

  it("with privacy sends round pieces at different times", () => {
    const p = proposal(old(), { type: "move", how: "pieces" });
    expect(p.fee).toBe(28_000);
    expect(p.pieces).toHaveLength(4);
    // The first transaction shows nothing, but the pieces do.
    expect(p.asks).toBe(true);
    expect(p.next.entries).toMatchObject([
      { kind: "moved", zat: zec(3.7), fee: 28_000 },
    ]);
    expect(publicRecords(p.next)).toHaveLength(1);

    const done = wait(p.next);
    expect(balance(done)).toEqual({
      private: zec(3.7),
      public: 0,
      old: 72_000,
      waiting: 0,
    });
    const records = publicRecords(done);
    expect(records).toHaveLength(5);
    expect(new Set(records.map((r) => r.minedAt)).size).toBe(5);
    const arrived = records.flatMap((r) => r.to).map((side) => side.zat);
    expect(arrived.sort((a, b) => b - a)).toEqual([
      zec(2),
      zec(1),
      zec(0.5),
      zec(0.2),
    ]);
  });

  it("sends every piece in the block that the reader was told", () => {
    const { pieces, next } = proposal(old(), { type: "move", how: "pieces" });
    const records = publicRecords(wait(next));
    const [, ...ids] = next.entries[0].txIds;
    const sent = ids.map((id) => {
      const record = records.find((view) => view.id === id)!;
      return { zat: record.to[0].zat, inBlocks: record.minedAt! - next.chain.height };
    });
    expect(sent).toEqual(pieces);
  });

  it("no piece leaves before its coin is in the tree that all wallets share", () => {
    const { next } = proposal(old(), { type: "move", how: "pieces" });
    const preparedAt = next.chain.height + 1;
    // The preparing transaction shows no amount, so it can use its own.
    expect(next.chain.entries[0].tx.anchorHeight).toBe(next.chain.height - 2);
    expect(next.chain.later).toHaveLength(4);
    for (const { tx } of next.chain.later) {
      expect(tx.anchorHeight).toBeGreaterThanOrEqual(preparedAt);
    }
  });

  it("mixes the order, because largest first would show how far a move has got", () => {
    const { pieces } = proposal(old(), { type: "move", how: "pieces" });
    const sizes = pieces.map((piece) => piece.zat);
    const largestFirst = [...sizes].sort((x, y) => y - x);
    expect(largestFirst).toEqual([zec(2), zec(1), zec(0.5), zec(0.2)]);
    expect(sizes).not.toEqual(largestFirst);
    expect(sizes).not.toEqual([...largestFirst].reverse());
  });

  it("starts the waits only when a piece can go, so none of them is cut short", () => {
    const world = old();
    const { pieces } = proposal(world, { type: "move", how: "pieces" });
    const { height } = world.chain;
    const times = pieces.map((piece) => height + piece.inBlocks);
    const waits = times.map(
      (at, i) => at - (i ? times[i - 1] : firstPieceHeight(height + 1)),
    );
    // The same waits as in ZIP 318: at most 1,728 blocks, 198 on average.
    expect(waits).toEqual([131, 254, 87, 301]);
  });

  it("needs old coins, and enough of them for one piece", () => {
    expect(propose(both(), { type: "move", how: "now" })).toEqual({
      problem: "nothingToMove",
    });
    const dust = newWorld({ orchard: [zec(0.005)] });
    expect(propose(dust, { type: "move", how: "pieces" })).toEqual({
      problem: "tooSmallToSplit",
    });
  });
});

describe("the public record", () => {
  it("lists the newest first and never holds a name, a message or a private address", () => {
    let world = proposal(both(), pay({ message: "birthday" })).next;
    world = proposal(wait(world), pay({ to: "shop", zat: zec(1) })).next;
    const records: readonly PublicView[] = publicRecords(world);
    expect(records.map((r) => r.minedAt === null)).toEqual([true, false]);
    const text = JSON.stringify(records);
    for (const secret of ["ana", "birthday", ADDRESSES.you, ADDRESSES.ana]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("whatever the reader does", () => {
  // A small seeded generator, so that a failure can be repeated.
  function random(seed: number) {
    let state = seed;
    return () => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state / 2_147_483_648;
    };
  }
  const total = (world: World) =>
    world.coins.reduce((sum, coin) => sum + coin.zat, 0);

  it("no zat is lost, nothing goes below zero and every fee is the minimum", () => {
    let confirmed = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const next = random(seed);
      const pick = <T>(list: readonly T[]) =>
        list[Math.floor(next() * list.length)];
      let world = newWorld({
        ironwood: [zec(10)],
        public: [zec(5)],
        orchard: [zec(3.701)],
      });
      for (let turn = 0; turn < 25; turn++) {
        const action: Action = pick<() => Action>([
          () => ({ type: "receive", address: pick(["private", "public"]) }),
          () => ({ type: "shield" }),
          () =>
            pay({
              to: "ana",
              zat: Math.floor(next() * zec(6)),
              from: pick(["private", "public"]),
            }),
          () => pay({ to: "shop", zat: Math.floor(next() * zec(3)) }),
          () => ({ type: "move", how: pick(["now", "pieces"]) }),
        ])();
        const before = total(world);
        const result = propose(world, action);
        if (!("problem" in result)) {
          confirmed++;
          world = result.next;
          const entry = world.entries.at(-1)!;
          const change =
            entry.kind === "received"
              ? entry.zat
              : entry.kind === "paid"
                ? -entry.zat - entry.fee
                : -entry.fee;
          expect(total(world) - before).toBe(change);
          expect(world.coins.every((coin) => coin.zat > 0)).toBe(true);
        }
        if (next() < 0.7) world = wait(world);
      }
      for (const { tx } of [...world.chain.entries, ...world.chain.later]) {
        expect(feePaid(tx)).toBe(minimumFee(tx));
      }
    }
    expect(confirmed).toBeGreaterThan(400);
  });
});
