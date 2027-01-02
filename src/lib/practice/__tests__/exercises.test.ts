import { ALL_PRACTICE_ADDRESSES } from "../addresses";
import { EXERCISES, FREE_PLAY, exerciseById } from "../exercises";
import { begin, play, type Exercise, type Game, type Step } from "../game";
import { matchingAmounts, showsMore } from "../publicView";
import { judge, minimumFee } from "../rules";
import { feePaid } from "../transaction";
import { balance, blocksToSettle, propose, publicRecords } from "../wallet";
import { PRACTICE_WORDS } from "../words";

const zec = (n: number) => Math.round(n * 100_000_000);
const get = (id: string) => exerciseById(id)!;
const run = (exercise: Exercise, steps: readonly Step[]): Game =>
  steps.reduce(play, begin(exercise));
const own = (game: Game) => game.world.entries.flatMap((entry) => entry.txIds);
const amounts = (game: Game) =>
  publicRecords(game.world).flatMap((view) =>
    [...view.from, ...view.to].map((side) => side.zat),
  );

const all = EXERCISES.map((exercise) => [exercise.id, exercise] as const);
const mistakes = EXERCISES.flatMap((exercise) =>
  Object.entries(exercise.mistakes).map(
    ([why, steps]) => [exercise.id, why, exercise, steps] as const,
  ),
);

describe("every exercise", () => {
  it("has its own id", () => {
    const ids = [...EXERCISES, FREE_PLAY].map((exercise) => exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(exerciseById("free")).toBe(FREE_PLAY);
    expect(exerciseById("nonsense")).toBeUndefined();
    expect(exerciseById(null)).toBeUndefined();
  });

  it("is one of eight, which outcome.allSolved says in every language", () => {
    expect(EXERCISES).toHaveLength(8);
  });

  it.each(all)("%s starts open and its solution solves it", (_id, exercise) => {
    let game = begin(exercise);
    for (const step of exercise.solution) {
      expect(game.outcome).toEqual({ state: "open" });
      const next = play(game, step);
      expect(next).not.toEqual(game);
      game = next;
    }
    expect(game.outcome).toEqual({ state: "solved" });
  });

  it.each(all)("%s can't be solved by leaving a step out", (_id, exercise) => {
    exercise.solution.forEach((_step, i) => {
      const without = exercise.solution.filter((_s, j) => j !== i);
      expect(run(exercise, without).outcome.state).not.toBe("solved");
    });
  });

  it.each(mistakes)("%s answers the mistake %s", (_id, why, exercise, steps) => {
    const game = run(exercise, steps);
    expect(game.outcome).toEqual({ state: "again", why });
    expect(run(exercise, steps.slice(0, -1)).outcome).toEqual({ state: "open" });
  });

  it.each(all)("%s doesn't change after it has ended", (_id, exercise) => {
    for (const steps of [exercise.solution, ...Object.values(exercise.mistakes)]) {
      const ended = run(exercise, steps);
      for (const step of [...exercise.solution, { type: "wait" } as const]) {
        expect(play(ended, step)).toBe(ended);
      }
    }
  });

  it.each(all)("%s shows only practice addresses, and transactions that are really like this", (_id, exercise) => {
    for (const steps of [exercise.solution, ...Object.values(exercise.mistakes)]) {
      const { world } = run(exercise, steps);
      for (const { tx } of [...world.chain.entries, ...world.chain.later]) {
        for (const coin of [...tx.publicInputs, ...tx.publicOutputs]) {
          expect(ALL_PRACTICE_ADDRESSES).toContain(coin.address);
        }
        expect(feePaid(tx)).toBe(minimumFee(tx));
        expect(judge(tx, { height: 0, ownAddresses: [], paysSomeoneElse: false }).answer).not.toBe("refused");
      }
    }
  });

  it("ignores the actions that an exercise doesn't open", () => {
    // Ana could always pay, so only the exercise itself can say no.
    for (const exercise of EXERCISES.filter(({ id }) => id !== "receive")) {
      const start = begin(exercise);
      expect(play(start, { type: "receive", address: "private" }).world).toBe(start.world);
    }
  });

  it.each(all)("%s doesn't open a step again that is done", (_id, exercise) => {
    const done: string[] = [];
    let game = begin(exercise);
    for (const step of exercise.solution) {
      if (exercise.opens(game).some((type) => type === step.type)) done.push(step.type);
      game = play(game, step);
      for (const type of done) expect(exercise.opens(game)).not.toContain(type);
    }
  });

  it("skips ahead only when something is waiting", () => {
    for (const exercise of [...EXERCISES, FREE_PLAY]) {
      const start = begin(exercise);
      expect(play(start, { type: "wait" }).world).toBe(start.world);
    }
  });
});

describe("receive", () => {
  it("is solved when Ana's coin has ten confirmations, not before", () => {
    const sent = play(begin(get("receive")), { type: "receive", address: "private" });
    expect(sent.outcome.state).toBe("open");
    expect(blocksToSettle(sent.world)).toBe(10);
    expect(balance(play(sent, { type: "wait" }).world).private).toBe(zec(1));
  });
});

describe("shield", () => {
  it("starts with 5 ZEC that everyone saw arriving from the exchange", () => {
    const start = begin(get("shield"));
    expect(balance(start.world)).toEqual({ private: 0, public: zec(5), old: 0, waiting: 0 });
    expect(start.world.entries).toMatchObject([{ kind: "received", person: "exchange", zat: zec(5) }]);
    expect(amounts(start)).toEqual([zec(812.4), zec(5), zec(807.39998)]);
  });

  it("ends with 4.99997 ZEC", () => {
    const { world } = run(get("shield"), get("shield").solution);
    expect(balance(world)).toEqual({ private: zec(4.99997), public: 0, old: 0, waiting: 0 });
  });
});

describe("friend", () => {
  const friend = get("friend");
  const solution = friend.solution[0] as Extract<Step, { type: "pay" }>;

  it("leaves 5.49998 private after a private payment", () => {
    expect(balance(run(friend, friend.solution).world)).toMatchObject({ private: zec(5.49998), public: zec(7.5) });
  });

  it("shows 2 and what is left, 5.49997, after a public one", () => {
    const game = run(friend, friend.mistakes.visible!);
    expect(amounts(game)).toEqual([zec(7.5), zec(2), zec(5.49997)]);
  });

  it("is also solved by a reader who shields first", () => {
    const game = run(friend, [{ type: "shield" }, { type: "wait" }, solution, { type: "wait" }]);
    expect(game.outcome).toEqual({ state: "solved" });
    expect(game.world.entries.map((entry) => entry.kind)).toEqual(["shielded", "paid"]);
  });

  it("takes any of the messages", () => {
    for (const message of ["trip", "birthday", "thanks"] as const) {
      expect(run(friend, [{ ...solution, message }, { type: "wait" }]).outcome.state).toBe("solved");
    }
  });
});

describe("shop", () => {
  it("shows the shop's address and 0.25 ZEC, and nothing about the reader", () => {
    const game = run(get("shop"), get("shop").solution);
    const [record] = publicRecords(game.world);
    expect(record.to).toMatchObject([{ kind: "address", zat: zec(0.25) }]);
    expect(record.from).toMatchObject([{ kind: "pool" }]);
  });
});

describe("match", () => {
  const match = get("match");
  const toMarks = match.solution.filter((step) => step.type !== "mark");

  it("has exactly one pair that people can connect, and it is the reader's", () => {
    const game = run(match, toMarks);
    const [into, outOf] = own(game);
    expect(matchingAmounts(publicRecords(game.world))).toEqual([{ into, outOf, zat: zec(3.7) }]);
  });

  it("leaves an hour between the two, with other people's payments around them", () => {
    const game = run(match, toMarks);
    const at = (id: string) => publicRecords(game.world).find((view) => view.id === id)!.minedAt!;
    const [into, outOf] = own(game).map(at);
    expect(outOf - into).toBeGreaterThanOrEqual(144);
    const others = publicRecords(game.world).filter((view) => !own(game).includes(view.id));
    expect(others.filter((view) => view.minedAt! > into && view.minedAt! < outOf).length).toBeGreaterThanOrEqual(3);
    expect(others.filter((view) => view.minedAt! > outOf).length).toBeGreaterThanOrEqual(1);
    expect(others.some(showsMore)).toBe(true);
    expect(others.every(showsMore)).toBe(false);
  });

  it("asks for Shield first and for Pay afterwards", () => {
    const start = begin(match);
    expect(match.opens(start)).toEqual(["shield"]);
    expect(match.opens(play(start, { type: "shield" }))).toEqual([]);
    expect(match.opens(run(match, toMarks.slice(0, 2)))).toEqual(["pay"]);
  });

  it("takes marks only when both payments are there", () => {
    const early = run(match, toMarks.slice(0, 2));
    expect(match.marks!(early)).toBe(false);
    expect(play(early, { type: "mark", id: own(early)[0] }).marked).toEqual([]);
    expect(match.marks!(run(match, toMarks))).toBe(true);
  });

  it("clears a wrong pair and says so, and one more tap takes a mark away", () => {
    const ready = run(match, toMarks);
    const [into] = own(ready);
    const other = publicRecords(ready.world).find((view) => !own(ready).includes(view.id))!.id;
    const one = play(ready, { type: "mark", id: into });
    expect(one.marked).toEqual([into]);
    expect(play(one, { type: "mark", id: into }).marked).toEqual([]);
    const wrong = play(one, { type: "mark", id: other });
    expect(wrong).toMatchObject({ marked: [], note: "wrongPair", outcome: { state: "open" } });
    expect(play(wrong, { type: "mark", id: into }).note).toBeNull();
  });

  it("is solved in either order", () => {
    const ready = run(match, toMarks);
    const [into, outOf] = own(ready);
    for (const pair of [[into, outOf], [outOf, into]]) {
      const done = pair.map((id) => ({ type: "mark", id }) as const).reduce<Game>(play, ready);
      expect(done.outcome).toEqual({ state: "solved" });
    }
  });

  it("notices the match too when only the fees are missing", () => {
    const shielded = run(match, toMarks.slice(0, 2));
    const everything = play(shielded, { type: "pay", to: "shop", zat: zec(3.69994), from: "private", message: null });
    expect(everything.outcome.state).toBe("open");
    expect(match.marks!(play(everything, { type: "wait" }))).toBe(true);
  });
});

describe("migrate", () => {
  const migrate = get("migrate");

  it("costs 0.00004 at once and 0.00028 in pieces, and 0.00072 stays", () => {
    const now = propose(begin(migrate).world, { type: "move", how: "now" });
    const pieces = propose(begin(migrate).world, { type: "move", how: "pieces" });
    expect(now).toMatchObject({ fee: zec(0.00004) });
    expect(pieces).toMatchObject({ fee: zec(0.00028) });
    expect(balance(run(migrate, migrate.solution).world)).toEqual({
      private: zec(3.7),
      public: 0,
      old: zec(0.00072),
      waiting: 0,
    });
  });

  it("mixes the reader's pieces with pieces that look exactly the same", () => {
    const game = run(migrate, migrate.solution);
    const pieces = publicRecords(game.world).filter(showsMore);
    const mine = pieces.filter((view) => own(game).includes(view.id));
    const theirs = pieces.filter((view) => !own(game).includes(view.id));
    expect(mine).toHaveLength(4);
    expect(theirs.length).toBeGreaterThanOrEqual(4);
    const shape = ({ from, to, fee, details }: (typeof pieces)[number]) =>
      JSON.stringify([from.length, to.length, fee, details.actions, details.pools, details.version, details.expiryHeight]);
    expect(new Set(pieces.map(shape)).size).toBe(1);
    // Every amount of the reader also shows up on somebody else's piece.
    const sizes = (views: typeof pieces) => views.map((view) => view.to[0].zat);
    for (const zat of sizes(mine)) expect(sizes(theirs)).toContain(zat);
  });
});

describe("restore", () => {
  const restore = get("restore");
  const words = restore.solution.filter((step) => step.type === "word");

  it("asks for the last six words, in the order on the paper", () => {
    expect(begin(restore).words).toBe(18);
    expect(words).toEqual(PRACTICE_WORDS.slice(18).map((word) => ({ type: "word", word })));
  });

  it("says when a word isn't the next one, and keeps the others", () => {
    const one = play(begin(restore), words[0]);
    const wrong = play(one, words[3]);
    expect(wrong).toMatchObject({ words: 19, note: "notNext" });
    expect(play(wrong, words[1])).toMatchObject({ words: 20, note: null });
  });

  it("asks for the date only after the words", () => {
    const early = play(begin(restore), { type: "since", when: "march" });
    expect(early).toMatchObject({ since: null, outcome: { state: "open" } });
  });

  it("finds everything with the right date and without any, and only a part with a late one", () => {
    const from = (when: "march" | "lastMonth" | "unknown") => run(restore, [...words, { type: "since", when }]);
    // The coin from 2025 is older than Ironwood, so it is still in Orchard.
    const everything = { private: zec(1.5), public: 0, old: zec(2.5), waiting: 0 };
    expect(balance(from("march").world)).toEqual(everything);
    expect(from("march").outcome.state).toBe("solved");
    expect(balance(from("unknown").world)).toEqual(everything);
    expect(from("unknown").outcome.state).toBe("solved");
    expect(balance(from("lastMonth").world)).toEqual({ ...everything, old: 0 });
  });

  it("puts nothing on the public record", () => {
    expect(publicRecords(run(restore, restore.solution).world)).toEqual([]);
  });
});

describe("scam", () => {
  const scam = get("scam");

  it("empties the wallet when the words are sent, and it looks like any other payment", () => {
    for (const steps of Object.values(scam.mistakes)) {
      const game = run(scam, steps);
      expect(balance(game.world)).toEqual({ private: 0, public: 0, old: 0, waiting: 0 });
      const [record] = publicRecords(game.world);
      expect(showsMore(record)).toBe(false);
      expect(record.fee).toBe(2000);
    }
  });

  it("keeps the money when the reader asks first and then blocks", () => {
    const game = run(scam, [{ type: "reply", reply: "ask" }, { type: "reply", reply: "block" }]);
    expect(game.outcome.state).toBe("solved");
    expect(balance(game.world).private).toBe(zec(4));
  });

  it("doesn't take the same question twice", () => {
    const asked = play(begin(scam), { type: "reply", reply: "ask" });
    expect(play(asked, { type: "reply", reply: "ask" }).replies).toEqual(["ask"]);
  });
});

describe("free play", () => {
  it("has some of everything, and never ends", () => {
    const start = begin(FREE_PLAY);
    expect(balance(start.world)).toEqual({ private: zec(10), public: zec(5), old: zec(3.701), waiting: 0 });
    const steps: Step[] = [
      { type: "receive", address: "public" },
      { type: "wait" },
      { type: "shield" },
      { type: "pay", to: "ana", zat: zec(1), from: "private", message: null },
      { type: "move", how: "now" },
      { type: "wait" },
    ];
    const game = steps.reduce(play, start);
    expect(game.world.entries).toHaveLength(4);
    expect(game.outcome).toEqual({ state: "open" });
  });

  it("can't pay Ben, because his old address takes no new money", () => {
    const pay = { type: "pay", to: "ben", zat: zec(1), from: "private", message: null } as const;
    expect(FREE_PLAY.people).toContain("ben");
    expect(propose(begin(FREE_PLAY).world, pay)).toEqual({ problem: "refused", reason: "saplingClosed" });
  });
});
