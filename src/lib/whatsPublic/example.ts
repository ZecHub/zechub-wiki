import type { AddressFacts } from "./facts";

/** A made-up person, so that the example doesn't expose a real one. */
export const EXAMPLE_FACTS: AddressFacts = {
  balanceZat: 1_842_000_000,
  receivedZat: 9_615_000_000,
  sentZat: 7_773_000_000,
  transactions: 86,
  firstSeen: Date.UTC(2024, 2, 14) / 1000,
  lastSeen: Date.UTC(2026, 11, 20) / 1000,
  firstFrom: { kind: "service", name: "a well-known exchange" },
  read: 86,
  incoming: 41,
  toPrivate: { count: 1, zat: 1_200_000_000 },
  fromPrivate: { count: 0, zat: 0 },
  partlyPrivate: 0,
  activeHours: { from: 13, to: 23 },
  sameOwner: { others: 6, service: false },
  services: ["a well-known exchange", "a mining pool"],
  otherAddresses: 23,
};
