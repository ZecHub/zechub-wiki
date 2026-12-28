import { addressFacts, transactionFacts } from "../facts";

const DAY = 86_400;
const START = 1_790_000_000;

// Made-up answers in the shape ZecBlock sends them.
const move = (over: Record<string, unknown>) => ({
  txid: "00", blockTime: String(START), netChange: 0, hasSapling: false, hasOrchard: false, hasIronwood: false,
  counterparty: null, senderCount: 0, recipientCount: 0, ...over,
});
const info = (over: Record<string, unknown> = {}) => ({
  address: "t1me", balanceZat: "150000000", totalReceivedZat: "500000000", totalSentZat: "350000000", txCount: 3,
  firstSeen: String(START), lastSeen: String(START + DAY), firstFunding: null, transactions: [], ...over,
});
const graph = (over: Record<string, unknown> = {}) => ({ cluster: null, counterparties: [], ...over });

describe("an address", () => {
  it("has a balance and dates", () => {
    expect(addressFacts(info(), graph())).toMatchObject({
      balanceZat: 150000000, transactions: 3, read: 0,
      firstSeen: START, lastSeen: START + DAY,
    });
  });

  it("doesn't count change as income", () => {
    // 100 ZEC arrive once. Ten payments of 1 ZEC follow, and each brings the rest back as change:
    // ZecBlock's totals say 1,045 ZEC received.
    const transactions = [move({ netChange: "10000000000" }), ...Array.from({ length: 10 }, () => move({ netChange: "-100000000", recipientCount: 1 }))];
    const facts = addressFacts(info({ transactions, totalReceivedZat: "104500000000", totalSentZat: "95500000000" }), graph());
    expect(facts).toMatchObject({ receivedZat: 10000000000, sentZat: 1000000000 });
  });

  it("shows where the first money came from", () => {
    const funding = { blockTime: START, funderAddress: "t1x", funderLabel: "Example Exchange", isCoinbase: false };
    expect(addressFacts(info({ firstFunding: funding }), graph()).firstFrom).toEqual({ kind: "service", name: "Example Exchange" });
    expect(addressFacts(info({ firstFunding: { ...funding, funderLabel: null } }), graph()).firstFrom).toEqual({ kind: "address" });
    expect(addressFacts(info({ firstFunding: { ...funding, isCoinbase: true } }), graph()).firstFrom).toEqual({ kind: "mining" });
    expect(addressFacts(info({ firstFunding: { ...funding, funderAddress: null, funderLabel: null } }), graph()).firstFrom).toEqual({ kind: "hidden" });
    expect(addressFacts(info(), graph()).firstFrom).toBeNull();
  });

  it("counts addresses that paid together with it", () => {
    expect(addressFacts(info(), graph({ cluster: { clusterId: 1, memberCount: 5 } })).sameOwner).toEqual({ others: 4, service: false });
  });

  it("doesn't take a service with hundreds of addresses for a person", () => {
    expect(addressFacts(info(), graph({ cluster: { clusterId: 1, memberCount: 40960 } })).sameOwner).toEqual({ others: 40959, service: true });
  });

  it("claims no owner for a t3 address, which can belong to several people", () => {
    expect(addressFacts(info({ address: "t3us" }), graph({ cluster: { clusterId: 1, memberCount: 5 } })).sameOwner).toBeNull();
  });

  it("names services once, and only counts everybody else", () => {
    const counterparties = [
      { address: "t1a", label: "Example Exchange", txCount: 2 },
      { address: "t1b", label: "Example Exchange", txCount: 1 },
      { address: "t1c", label: null, txCount: 9 },
      { address: "t1d", label: null, txCount: 1 },
    ];
    const facts = addressFacts(info(), graph({ counterparties }));
    expect(facts.services).toEqual(["Example Exchange"]);
    expect(facts.otherAddresses).toBe(2);
    expect(JSON.stringify(facts)).not.toMatch(/t1[a-d]/);
  });

  it("finds money going into and coming out of the private pool", () => {
    const transactions = [
      move({ netChange: -200000000, hasIronwood: true }),
      move({ netChange: 50000000, hasIronwood: true }),
      // Paid by somebody public in a transaction that also touches the pool: not from the pool.
      move({ netChange: 70000000, hasIronwood: true, senderCount: 1 }),
      move({ netChange: -10000000, recipientCount: 1 }),
      // Partly private, partly to a public address: nobody can tell which part was the payment.
      move({ netChange: -30000000, hasIronwood: true, recipientCount: 1 }),
    ];
    const facts = addressFacts(info({ transactions }), graph());
    expect(facts.toPrivate).toEqual({ count: 1, zat: 200000000 });
    expect(facts.fromPrivate).toEqual({ count: 1, zat: 50000000 });
    expect(facts).toMatchObject({ read: 5, incoming: 2, partlyPrivate: 1 });
  });

  it("sees at what time of day somebody pays", () => {
    const spends = (hour: (k: number) => number, n = 20) => Array.from({ length: n }, (_, k) =>
      move({ netChange: -1000, recipientCount: 1, blockTime: String(Math.floor(START / DAY) * DAY + k * DAY + hour(k) * 3600) }));
    // The shortest stretch with nine out of ten payments: two at 21:00 fall outside.
    expect(addressFacts(info({ transactions: spends((k) => 14 + (k % 8)) }), graph()).activeHours).toEqual({ from: 14, to: 21 });
    // Around midnight UTC.
    expect(addressFacts(info({ transactions: spends((k) => (21 + (k % 6)) % 24) }), graph()).activeHours).toEqual({ from: 21, to: 3 });
    expect(addressFacts(info({ transactions: spends((k) => (k * 7) % 24, 40) }), graph()).activeHours).toBeNull();
    expect(addressFacts(info({ transactions: spends(() => 14, 19) }), graph()).activeHours).toBeNull();
    // Twenty payments on one day say nothing about habits.
    const oneDay = spends((k) => 14 + (k % 3)).map((t) => ({ ...t, blockTime: String(START) }));
    expect(addressFacts(info({ transactions: oneDay }), graph()).activeHours).toBeNull();
  });

  it("refuses an answer it doesn't understand", () => {
    expect(() => addressFacts(info({ balanceZat: "lots" }), graph())).toThrow();
    expect(() => addressFacts(null, graph())).toThrow();
    expect(addressFacts(info(), null)).toMatchObject({ sameOwner: null, services: null, otherAddresses: null });
  });
});

describe("a transaction", () => {
  const tx = (over: Record<string, unknown> = {}) => ({
    status: "confirmed", blockTime: String(START), feeZat: "3000", isCoinbase: false, inputs: [], outputs: [],
    totalInputZat: "0", totalOutputZat: "0", valueBalanceSproutZat: "0", valueBalanceSaplingZat: "0",
    valueBalanceOrchardZat: "0", valueBalanceIronwoodZat: "0", ...over,
  });
  const input = [{ address: "t1a", value: "100003000" }];
  const output = [{ address: "t1b", value: "100000000" }];
  const none = { linkedTransactions: [] };

  it("is private when nothing public goes in or out", () => {
    const facts = transactionFacts(tx({ valueBalanceIronwoodZat: "3000" }), none);
    expect(facts).toMatchObject({ type: "private", feeZat: 3000, time: START, match: null });
  });

  it("knows the other types", () => {
    const type = (over: Record<string, unknown>) => transactionFacts(tx(over), none).type;
    expect(type({ inputs: input, totalInputZat: "100003000", outputs: output, totalOutputZat: "100000000" })).toBe("public");
    expect(type({ inputs: input, totalInputZat: "100003000", valueBalanceIronwoodZat: "-100000000" })).toBe("into-private");
    expect(type({ outputs: output, totalOutputZat: "100000000", valueBalanceIronwoodZat: "100003000" })).toBe("out-of-private");
    expect(type({ valueBalanceOrchardZat: "100003000", valueBalanceIronwoodZat: "-100000000" })).toBe("between-pools");
    expect(type({ isCoinbase: true, feeZat: null, outputs: output, totalOutputZat: "100000000" })).toBe("mining");
    expect(type({ inputs: input, totalInputZat: "100003000", outputs: [{ address: "t1b", value: "60000000" }], totalOutputZat: "60000000", valueBalanceIronwoodZat: "-40000000" })).toBe("partly-private");
  });

  it("gives the amounts anyone can read", () => {
    const facts = transactionFacts(tx({ inputs: input, totalInputZat: "100003000", valueBalanceIronwoodZat: "-100000000" }), none);
    expect(facts).toMatchObject({ privateZat: 100000000, senders: 1, receivers: 0 });
    expect(JSON.stringify(facts)).not.toContain("t1a");
  });

  it("leaves out the change that goes straight back", () => {
    const back = { address: "t1a", value: "70000000" };
    const paid = { address: "t1b", value: "30000000" };
    const spent = { inputs: input, totalInputZat: "100003000" };
    expect(transactionFacts(tx({ ...spent, outputs: [paid, back], totalOutputZat: "100000000" }), none)).toMatchObject({
      type: "public", senders: 1, receivers: 1, publicInZat: 30003000, publicOutZat: 30000000,
    });
    // The payment itself was private, only its change is public.
    expect(transactionFacts(tx({ ...spent, outputs: [back], totalOutputZat: "70000000", valueBalanceIronwoodZat: "-30000000" }), none)).toMatchObject({
      type: "into-private", senders: 1, receivers: 0, privateZat: 30000000,
    });
    expect(transactionFacts(tx({ ...spent, outputs: [{ address: "t1a", value: "100000000" }], totalOutputZat: "100000000" }), none)).toMatchObject({
      type: "public", senders: 1, receivers: 0, publicOutZat: 0,
    });
  });

  it("doesn't take a note for a receiver", () => {
    // Swaps write a note next to the payment, as an output without an address.
    const note = { address: null, value: "0" };
    const spent = { inputs: input, totalInputZat: "100003000", totalOutputZat: "100000000" };
    expect(transactionFacts(tx({ ...spent, outputs: [...output, note] }), none)).toMatchObject({ type: "public", receivers: 1, publicOutZat: 100000000 });
    const back = { address: "t1a", value: "100000000" };
    expect(transactionFacts(tx({ ...spent, outputs: [back, note] }), none)).toMatchObject({ type: "public", receivers: 0, publicOutZat: 0 });
    // A deposit stays a deposit, and nobody public got anything.
    const deposit = { inputs: input, totalInputZat: "100003000", valueBalanceIronwoodZat: "-100000000" };
    expect(transactionFacts(tx({ ...deposit, outputs: [note] }), none)).toMatchObject({ type: "into-private", receivers: 0 });
    expect(transactionFacts(tx({ valueBalanceIronwoodZat: "3000", outputs: [note] }), none)).toMatchObject({ type: "private", receivers: 0 });
  });

  it("counts an address once, however many coins it spends", () => {
    const facts = transactionFacts(tx({ inputs: [...input, ...input], outputs: [...output, { address: "t1c", value: "1" }] }), none);
    expect(facts).toMatchObject({ senders: 1, receivers: 2 });
  });

  it("shows the matching deposit or withdrawal when it is a clear one", () => {
    const linked = (over: Record<string, unknown> = {}) => ({
      linkedTransactions: [{ txid: "cc", blockTime: START - 480, amountZat: 100003000, warningLevel: "HIGH", timeDeltaSeconds: -480, ...over }],
    });
    const out = tx({ outputs: output, totalOutputZat: "100000000", valueBalanceIronwoodZat: "100003000" });
    expect(transactionFacts(out, linked()).match).toEqual({ zat: 100003000, seconds: -480 });
    expect(transactionFacts(out, linked({ warningLevel: "MEDIUM" })).match).toBeNull();
    expect(transactionFacts(out, null).match).toBeUndefined();
  });

  it("knows a transaction that isn't in a block yet", () => {
    expect(transactionFacts(tx({ status: "mempool", blockTime: null }), none)).toMatchObject({ time: null });
  });

  it("refuses an answer it doesn't understand", () => {
    expect(() => transactionFacts(tx({ inputs: "none" }), none)).toThrow();
    expect(() => transactionFacts({}, none)).toThrow();
  });
});
