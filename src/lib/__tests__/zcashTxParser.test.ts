import { parseZcashTransaction } from "../zcash-tx-parser";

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
});
