/*
 * Six cases for "Follow the Money", made up fresh for each game. The same seed always
 * gives the same case. In the first four a spy can work out the answer from the public
 * record alone. In the last two nobody can, and `answer` says so, while `truth` is what
 * really happened: only the game knows it, because it made it up.
 */
import { changeAddress, type Coin, type Tx } from "./ledger";

export const CASE_ORDER = ["salary", "change", "together", "shortcut", "patient", "private"] as const;
export type CaseId = (typeof CASE_ORDER)[number];

/** The option "nobody can tell". It is there in every case, so it gives nothing away. */
export const NOBODY = "nobody";

/** What the player can choose: an amount, an address, a withdrawal (both) or a line. */
export interface Option {
  id: string;
  zat?: number;
  address?: string;
  line?: number;
}

export type Name = "alice" | "bakery" | "bikeShop" | "doctor" | "landlord";

export interface Case {
  id: CaseId;
  ledger: Tx[];
  /** The one address the spy knows from the start. Empty in the last case. */
  alice: string;
  /** Addresses that are known by name, because shops publish theirs. */
  names: Record<string, Name>;
  options: Option[];
  answer: string;
  truth: string;
  /** Transactions that could all be hers in the same way. */
  candidates: string[];
}

const ZEC = 100_000_000;
const PUBLIC_FEE = 2_000;
const POOL_FEE = 3_000;
const HOUR = 60;
const DAY = 24 * HOUR;
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Mulberry32: small, quick, and good enough to shuffle a game. */
function dice(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const whole = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
  const used = new Set<string | number>();
  /** Draws until something new comes up, so that no two people or amounts look alike. */
  function fresh<T extends string | number>(draw: () => T): T {
    for (;;) {
      const value = draw();
      if (used.has(value)) continue;
      used.add(value);
      return value;
    }
  }
  const letters = (n: number) => Array.from({ length: n }, () => BASE58[whole(0, 57)]).join("");
  return {
    whole,
    /** Some time between eight in the morning and eight in the evening. */
    during: (day: number) => day * DAY + whole(8 * HOUR, 20 * HOUR),
    /** Looks like an address, but is too short to be one. */
    address: () => fresh(() => `t1${letters(4)}…${letters(3)}`),
    /** What people choose: 1.2 or 0.85. */
    even: (from: number, to: number) => fresh(() => whole(from * 20, to * 20) * (ZEC / 20)),
    /** What is left over: 7.45183291. */
    uneven: (from: number, to: number) => fresh(() => 2 * whole((from * ZEC) / 2, (to * ZEC) / 2) + 1),
    shuffle<T>(items: T[]): T[] {
      const result = [...items];
      for (let k = result.length - 1; k > 0; k--) {
        const other = whole(0, k);
        [result[k], result[other]] = [result[other], result[k]];
      }
      return result;
    },
  };
}
type Dice = ReturnType<typeof dice>;
type Draft = Omit<Tx, "id">;

const coin = (address: string, zat: number): Coin => ({ address, zat });

function pay(time: number, from: Coin[], to: Coin[], change: string): Draft {
  const left = [...from.map((c) => c.zat), ...to.map((c) => -c.zat)].reduce((a, b) => a + b, -PUBLIC_FEE);
  return { time, inputs: from, outputs: [...to, coin(change, left)], fee: PUBLIC_FEE };
}
const deposit = (time: number, from: string, zat: number): Draft => ({
  time, inputs: [coin(from, zat)], outputs: [], fee: POOL_FEE, toPool: zat - POOL_FEE,
});
const withdraw = (time: number, to: string, zat: number): Draft => ({
  time, inputs: [], outputs: [coin(to, zat)], fee: POOL_FEE, fromPool: zat + POOL_FEE,
});

/** Sorts by time and numbers the lines. `find` gives a draft's number afterwards. */
function write(drafts: Draft[]) {
  const sorted = [...drafts].sort((a, b) => a.time - b.time);
  return {
    ledger: sorted.map((tx, k): Tx => ({ id: `tx${k + 1}`, ...tx })),
    find: (draft: Draft) => `tx${sorted.indexOf(draft) + 1}`,
  };
}

const withNobody = (options: Option[]): Option[] => [...options, { id: NOBODY }];
const byAddress = (addresses: string[]) => withNobody(addresses.map((address) => ({ id: address, address })));

function salary(d: Dice): Omit<Case, "id"> {
  const [alice, employer, friend, shop] = [d.address(), d.address(), d.address(), d.address()];
  const staff = [alice, d.address(), d.address(), d.address()].map((address) => coin(address, d.even(2, 9)));
  const [wage] = staff;
  const total = staff.reduce((zat, c) => zat + c.zat, 0);
  const extra = d.even(0.2, 1.5);

  const drafts: Draft[] = [];
  let purse = coin(employer, total * 3 + d.uneven(20, 60));
  for (let month = 0; month < 3; month++) {
    const payday = pay(month * 30 * DAY + d.whole(8 * HOUR, 11 * HOUR), [purse], d.shuffle(staff), employer);
    purse = payday.outputs.at(-1)!;
    drafts.push(payday);
  }
  drafts.push(pay(d.during(d.whole(3, 27)), [coin(friend, d.uneven(3, 9))], [coin(alice, extra)], friend));
  drafts.push(pay(d.during(d.whole(33, 57)), [coin(alice, wage.zat)], [coin(shop, d.even(0.2, 1.5))], alice));

  const amounts = d.shuffle([...staff.map((c) => c.zat), extra]);
  const answer = String(wage.zat);
  return {
    ledger: write(drafts).ledger, alice, names: { [alice]: "alice", [employer]: "bakery", [shop]: "bikeShop" },
    options: withNobody(amounts.map((zat) => ({ id: String(zat), zat }))),
    answer, truth: answer, candidates: [],
  };
}

function change(d: Dice): Omit<Case, "id"> {
  const alice = d.address();
  const shops = [d.address(), d.address(), d.address()];
  const drafts: Draft[] = [];
  const kept: string[] = [];
  let purse = coin(alice, d.uneven(6, 9));
  shops.forEach((shop, k) => {
    const next = d.address();
    const bought = pay(d.during(k * 3 + 1), [purse], [coin(shop, d.even(0.2, 1.4))], next);
    // Which part comes first says nothing, as in a real wallet.
    drafts.push({ ...bought, outputs: d.shuffle(bought.outputs) });
    purse = coin(next, bought.outputs[1].zat);
    kept.push(next);
  });
  const others = [d.address(), d.address()];
  others.forEach((next, k) => {
    const bought = pay(d.during(k * 4 + 2), [coin(d.address(), d.uneven(2, 9))], [coin(shops[k], d.even(0.2, 1.4))], next);
    drafts.push({ ...bought, outputs: d.shuffle(bought.outputs) });
  });
  const answer = kept[2];
  return {
    ledger: write(drafts).ledger, alice, names: { [alice]: "alice" },
    options: byAddress(d.shuffle([...kept, others[0], shops[2]])), answer, truth: answer, candidates: [],
  };
}

function together(d: Dice): Omit<Case, "id"> {
  const [alice, second, doctor, landlord, friend, stranger, partner, shop] = Array.from({ length: 8 }, () => d.address());
  const start = coin(second, d.uneven(3, 5));
  const visit = pay(d.during(d.whole(2, 8)), [start], [coin(doctor, d.even(0.5, 1.2))], second);
  const gift = pay(d.during(d.whole(1, 9)), [coin(friend, d.uneven(3, 9))], [coin(alice, d.even(1, 2))], friend);
  const rent = pay(d.during(d.whole(12, 15)), [coin(alice, gift.outputs[0].zat), visit.outputs[1]], [coin(landlord, d.even(2.1, 2.4))], alice);
  const pair = pay(d.during(d.whole(3, 16)), [coin(stranger, d.uneven(1, 2)), coin(partner, d.uneven(1, 2))], [coin(shop, d.even(1, 1.8))], stranger);
  const drafts = [visit, gift, { ...rent, inputs: d.shuffle(rent.inputs) }, { ...pair, inputs: d.shuffle(pair.inputs) }];
  return {
    ledger: write(drafts).ledger, alice, names: { [alice]: "alice", [doctor]: "doctor", [landlord]: "landlord", [shop]: "bikeShop" },
    options: byAddress(d.shuffle([second, friend, stranger, partner])), answer: second, truth: second, candidates: [],
  };
}

const byWithdrawal = (ledger: Tx[]) =>
  withNobody(ledger.filter((tx) => tx.fromPool).map((tx) => ({ id: tx.id, ...tx.outputs[0] })));

function shortcut(d: Dice): Omit<Case, "id"> {
  const alice = d.address();
  const mine = deposit(d.whole(6, 12) * HOUR, alice, d.uneven(3, 9));
  const others = Array.from({ length: 4 }, () => deposit(d.whole(0, 30) * HOUR + d.whole(1, 59), d.address(), d.uneven(1, 12)));
  const back = (from: Draft, hours: number) => withdraw(from.time + hours * HOUR + d.whole(1, 50), d.address(), from.toPool! - POOL_FEE);
  const hers = back(mine, d.whole(1, 8));
  const rest = [
    back(others[0], d.whole(1, 10)), back(others[1], d.whole(1, 10)),
    ...Array.from({ length: 3 }, () => withdraw(d.whole(4, 40) * HOUR + d.whole(1, 59), d.address(), d.even(1, 8))),
  ];
  const { ledger, find } = write([mine, ...others, hers, ...rest]);
  const answer = find(hers);
  return { ledger, alice, names: { [alice]: "alice" }, options: byWithdrawal(ledger), answer, truth: answer, candidates: [answer] };
}

function patient(d: Dice): Omit<Case, "id"> {
  const alice = d.address();
  const common = [1, 2, 5][d.whole(0, 2)] * ZEC;
  const mine = deposit(d.whole(6, 30) * HOUR, alice, common + d.uneven(0.4, 3));
  const others = Array.from({ length: 4 }, () => deposit(d.whole(0, 70) * HOUR + d.whole(1, 59), d.address(), common + d.uneven(0.2, 9)));
  const twins = Array.from({ length: d.whole(4, 5) }, () => withdraw(d.whole(4 * 24, 10 * 24) * HOUR + d.whole(1, 59), d.address(), common));
  const odd = withdraw(d.whole(80, 200) * HOUR + d.whole(1, 59), d.address(), d.uneven(6, 9));
  const { ledger, find } = write([mine, ...others, ...twins, odd]);
  return {
    ledger, alice, names: { [alice]: "alice" }, options: byWithdrawal(ledger),
    answer: NOBODY, truth: find(twins[d.whole(0, twins.length - 1)]), candidates: twins.map(find),
  };
}

function hidden(d: Dice): Omit<Case, "id"> {
  const drafts = Array.from({ length: 7 }, (_, k): Draft => (
    { time: k * 40 + d.whole(1, 38), inputs: [], outputs: [], fee: PUBLIC_FEE, private: true }
  ));
  const { ledger } = write(drafts);
  const ids = ledger.map((tx) => tx.id);
  return {
    ledger, alice: "", names: {}, options: withNobody(ledger.map((tx, k) => ({ id: tx.id, line: k + 1 }))),
    answer: NOBODY, truth: ids[d.whole(0, ids.length - 1)], candidates: ids,
  };
}

const MAKERS: Record<CaseId, (d: Dice) => Omit<Case, "id">> = { salary, change, together, shortcut, patient, private: hidden };

export function newCase(id: CaseId, seed: number): Case {
  return { id, ...MAKERS[id](dice(seed * 31 + CASE_ORDER.indexOf(id))) };
}

/** The lines that prove the answer, or that all fit equally well. */
export function evidence(c: Case): string[] {
  const from = (address: string) => c.ledger.find((tx) => tx.inputs.some((coin) => coin.address === address));
  switch (c.id) {
    case "salary":
      return c.ledger.filter((tx) => tx.outputs.some((coin) => coin.address === c.alice && String(coin.zat) === c.answer)).map((tx) => tx.id);
    case "change": {
      const lines: string[] = [];
      for (let tx = from(c.alice); tx; tx = from(changeAddress(tx, c.ledger) ?? "")) lines.push(tx.id);
      return lines;
    }
    case "together":
      return c.ledger.filter((tx) => tx.inputs.length > 1 && tx.inputs.some((coin) => coin.address === c.alice)).map((tx) => tx.id);
    case "shortcut":
    case "patient":
      return [from(c.alice)!.id, ...c.candidates];
    case "private":
      return [];
  }
}
