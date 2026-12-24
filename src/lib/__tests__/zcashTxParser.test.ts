import { parseZcashTransaction } from "../zcash-tx-parser";
import transactions from "./fixtures/raw-transactions.json";

describe("parseZcashTransaction", () => {
  it("parses a minimal legacy transaction", () => {
    const tx = parseZcashTransaction("01000000000000000000");

    expect(tx.version).toBe(1);
    expect(tx.size).toBe(10);
    expect(tx.vin).toHaveLength(0);
    expect(tx.vout).toHaveLength(0);
  });

  it("decodes a transparent output", () => {
    const tx = parseZcashTransaction("01000000000100000000000000000000000000");

    expect(tx.vout).toHaveLength(1);
    expect(tx.vout[0]).toMatchObject({
      n: 0,
      value: 0,
      scriptPubKey: { hex: "", type: "nonstandard" },
    });
  });

  it("rejects malformed or trailing transaction bytes", () => {
    expect(() => parseZcashTransaction("0100000000000000000")).toThrow("Invalid hex string");
    expect(() => parseZcashTransaction("0100000000000000000000")).toThrow(
      "Unexpected trailing transaction data",
    );
  });

  it("rejects transactions above the bounded input size", () => {
    expect(() => parseZcashTransaction("00".repeat(2_000_001))).toThrow(
      "Transaction exceeds the 2 MB limit",
    );
  });

  // Values from the node's own decoding of these mainnet transactions.
  it("reads the public amounts of Sprout JoinSplits", () => {
    const shielding = parseZcashTransaction(transactions.sproutV2.hex);
    expect(shielding.version).toBe(2);
    expect(shielding.joinSplits).toEqual([{ vpubOldZat: "1590833", vpubNewZat: "0" }]);

    const paying = parseZcashTransaction(transactions.sprout.hex);
    expect(paying.version).toBe(4);
    expect(paying.joinSplits).toEqual([{ vpubOldZat: "0", vpubNewZat: "10000" }]);
  });

  it("leaves joinSplits out when a transaction has none", () => {
    expect(parseZcashTransaction(transactions.sapling.hex)).not.toHaveProperty("joinSplits");
  });
});
