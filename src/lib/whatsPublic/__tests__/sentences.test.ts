import { EXAMPLE_FACTS } from "../example";
import type { AddressFacts, TransactionFacts } from "../facts";
import { addressReport, transactionReport } from "../sentences";

const FACTS: AddressFacts = {
  balanceZat: 150_000_000, receivedZat: 500_000_000, sentZat: 350_000_000, transactions: 3, firstSeen: 1_790_000_000, lastSeen: 1_790_000_100,
  firstFrom: null, read: 3, incoming: 1, toPrivate: { count: 0, zat: 0 }, fromPrivate: { count: 0, zat: 0 }, partlyPrivate: 0,
  activeHours: null, sameOwner: null, services: [], otherAddresses: 0,
};
const text = (facts: Partial<AddressFacts>) => addressReport({ ...FACTS, ...facts }).sentences.map((s) => `${s.tone}: ${s.text}`).join("\n");

const TX: TransactionFacts = {
  type: "private", time: 1_790_000_000, feeZat: 3000, privateZat: 0, publicInZat: 0, publicOutZat: 0, senders: 0, receivers: 0, match: null,
};
const story = (tx: Partial<TransactionFacts>) => {
  const report = transactionReport({ ...TX, ...tx });
  return [report.headline, ...report.sentences.map((s) => `${s.tone}: ${s.title}: ${s.text}`), ...report.basis].join("\n");
};

describe("about an address", () => {
  it("starts with the balance and the history", () => {
    expect(text({})).toBe(
      "seen: There are 1.5 ZEC on this address right now.\n" +
        "seen: 5 ZEC came in and 3.5 ZEC went out, in 3 transactions, all on 21 September 2026.",
    );
  });

  it("knows an empty address", () => {
    expect(text({ balanceZat: 0 })).toContain("seen: Nothing right now. But what was here before stays readable.");
  });

  it("doesn't pass off the newest transactions as all of them", () => {
    expect(text({ read: 100, transactions: 3371 })).toContain("In its newest 100 transactions, 5 ZEC came in and 3.5 ZEC went out. There are 3,371 in total, all on 21 September 2026.");
  });

  it("only says what it knows", () => {
    expect(addressReport(FACTS).sentences).toHaveLength(2);
  });

  it("says very likely about other addresses, never surely", () => {
    expect(text({ sameOwner: { others: 1, service: false } })).toContain("One more address very likely has the same owner");
    expect(text({ sameOwner: { others: 6, service: false } })).toContain("6 more addresses very likely have the same owner");
  });

  it("calls a service a service", () => {
    const service = text({ sameOwner: { others: 40959, service: true } });
    expect(service).toContain("40,959 other addresses");
    expect(service).not.toContain("same owner");
  });

  it("doesn't tell a service when it is awake", () => {
    const activeHours = { from: 8, to: 20 };
    expect(text({ activeHours })).toContain("between 08:00 and 20:00 UTC");
    expect(text({ activeHours, sameOwner: { others: 500, service: true } })).not.toContain("08:00");
  });

  it("doesn't warn about other payments after a single one", () => {
    expect(text({ incoming: 1 })).not.toContain("Everyone who paid you");
    expect(text({ incoming: 2 })).toContain("got paid 2 times");
  });

  it("marks what the private pool hides", () => {
    expect(text({ firstFrom: { kind: "hidden" } })).toContain("hidden: It came out of the private pool");
    expect(text({ toPrivate: { count: 1, zat: 100_000_000 } })).toContain(
      "hidden: About 1 ZEC, in 1 transaction. Anyone can see that it went in, but not what happened to it afterwards, unless the same amount comes out again soon.",
    );
    expect(text({ fromPrivate: { count: 2, zat: 100_000_000 } })).toContain("seen: 1 ZEC arrived here from the private pool, in 2 transactions.");
  });

  it("keeps long lists of services short", () => {
    expect(text({ services: ["A", "B"] })).toContain("Payments with A and B are");
    expect(text({ services: ["A", "B", "C", "D", "E", "F"] })).toContain("Payments with A, B, C and 3 more are");
  });

  it("says how much was read and what is missing", () => {
    expect(addressReport({ ...FACTS, read: 100, transactions: 3371 }).basis).toEqual(["Payments are read from the newest 100 of 3,371 transactions."]);
    expect(addressReport({ ...FACTS, services: null }).basis[0]).toContain("couldn't be loaded");
    expect(addressReport(FACTS).basis).toEqual([]);
  });

  it("has a complete example", () => {
    const { sentences, basis } = addressReport(EXAMPLE_FACTS);
    expect(sentences.length).toBeGreaterThanOrEqual(8);
    expect(basis).toEqual([]);
    expect(EXAMPLE_FACTS.receivedZat - EXAMPLE_FACTS.sentZat).toBe(EXAMPLE_FACTS.balanceZat);
  });

  it("never says a title twice", () => {
    const all = addressReport({
      ...EXAMPLE_FACTS, fromPrivate: { count: 1, zat: 1 }, partlyPrivate: 2, firstFrom: { kind: "address" },
    }).sentences.map((s) => s.title);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("about a transaction", () => {
  it("shows that a private payment hides everything that matters", () => {
    const report = transactionReport(TX);
    expect(report.tone).toBe("hidden");
    expect(report.sentences.filter((s) => s.tone === "hidden").map((s) => s.title)).toEqual(["Who sent it", "Who got it", "How much it was", "The message"]);
    expect(story({})).toContain("seen: What it cost: A fee of 0.00003 ZEC.");
  });

  it("tells each type apart", () => {
    expect(story({ type: "into-private", senders: 1, privateZat: 100_000_000 })).toMatch(/seen: Who sent it: 1 public address[\s\S]*1 ZEC went into the private pool[\s\S]*hidden: Who got it/);
    expect(story({ type: "out-of-private", receivers: 2, publicOutZat: 100_000_000 })).toMatch(/hidden: Who sent it[\s\S]*1 ZEC arrived[\s\S]*seen: Who got it: 2 public addresses, with their/);
    expect(story({ type: "between-pools", privateZat: 100_000_000 })).toMatch(/hidden: Who sent it[\s\S]*seen: How much changed pools: 1 ZEC/);
    expect(story({ type: "public", senders: 1, receivers: 1, publicOutZat: 100_000_000 })).not.toContain("hidden");
    expect(story({ type: "mining", feeZat: null, publicOutZat: 41_770_000 })).toContain("0.4177 ZEC, new coins and fees together.");
    expect(story({ type: "mining", feeZat: null, publicOutZat: 100_000_000 })).not.toContain("What it cost");
  });

  it("is honest about change", () => {
    const paid = { type: "public", senders: 1, publicOutZat: 100_000_000 } as const;
    expect(story({ ...paid, receivers: 1 })).toContain("seen: How much it was: 1 ZEC.");
    expect(story({ ...paid, receivers: 2 })).toContain("seen: How much it was: Up to 1 ZEC. A part of it may be change that went back to the sender.");
    const own = story({ ...paid, receivers: 0, publicOutZat: 0 });
    expect(own).toContain("seen: Who got it: Nobody else. Everything went back to where it came from.");
    expect(own).not.toContain("How much it was");
  });

  it("tells how a deposit and a withdrawal belong together", () => {
    const out = { type: "out-of-private", receivers: 1, publicOutZat: 1 } as const;
    expect(story({ ...out, match: { zat: 1, seconds: -480 } })).toContain("8 minutes earlier, a matching amount went into the private pool. Very likely");
    expect(story({ type: "into-private", senders: 1, match: { zat: 1, seconds: 7300 } })).toContain("2 hours later, a matching amount came out of the private pool.");
    expect(story({ ...out, match: { zat: 1, seconds: -10 } })).toContain("Less than a minute earlier");
    expect(story({ ...out, match: null })).toContain("no proof that nobody can connect them");
    expect(story({ type: "public", match: null })).not.toContain("proof");
    expect(story({ ...out, match: undefined })).toContain("couldn't be checked right now");
  });

  it("knows a payment that is still on its way", () => {
    expect(story({ time: null })).toContain("not in a block yet");
  });
});
