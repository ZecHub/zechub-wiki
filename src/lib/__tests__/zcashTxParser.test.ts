import { parseZcashTransaction } from "../zcash-tx-parser";

const P2PKH_SCRIPT = "76a914" + "11".repeat(20) + "88ac"; // 25 bytes (0x19)
const P2SH_SCRIPT = "a914" + "22".repeat(20) + "87"; // 23 bytes (0x17)

function buildV1TxWithOutputs(scripts: string[]): string {
  const parts = [
    "01000000", // version 1, fOverwintered = 0
    "00", // nVin = 0
    scripts.length.toString(16).padStart(2, "0"),
  ];
  for (const script of scripts) {
    parts.push("00e1f50500000000"); // 1 ZEC (100_000_000 zats)
    parts.push((script.length / 2).toString(16).padStart(2, "0"));
    parts.push(script);
  }
  parts.push("00000000"); // locktime
  return parts.join("");
}

function buildV7Header(): string {
  return [
    "07000080", // version 7, fOverwintered = 1
    "20a38787", // ZIP 248 versionGroupId 0x8787a320
    "9230e142", // NU8 consensusBranchId 0x42e13092
    "00000000", // expiryHeight = 0
  ].join("");
}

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

  it("derives mainnet and testnet P2PKH and P2SH transparent addresses", () => {
    const hex = buildV1TxWithOutputs([P2PKH_SCRIPT, P2SH_SCRIPT]);

    const mainnet = parseZcashTransaction(hex, "mainnet");
    expect(mainnet.vout[0].scriptPubKey.type).toBe("pubkeyhash");
    expect(mainnet.vout[0].scriptPubKey.address).toMatch(/^t1/);
    expect(mainnet.vout[1].scriptPubKey.type).toBe("scripthash");
    expect(mainnet.vout[1].scriptPubKey.address).toMatch(/^t3/);

    const testnet = parseZcashTransaction(hex, "testnet");
    expect(testnet.vout[0].scriptPubKey.address).toMatch(/^tm/);
    expect(testnet.vout[1].scriptPubKey.address).toMatch(/^t2/);
  });

  it("enforces fOverwintered on v3-v7 and forbids it on v1-v2", () => {
    for (const version of [3, 4, 5, 6, 7]) {
      const header = version.toString(16).padStart(2, "0") + "000000";
      expect(() => parseZcashTransaction(header + "00".repeat(16))).toThrow(
        `v${version} transaction must set fOverwintered`,
      );
    }

    for (const version of [1, 2]) {
      const header = version.toString(16).padStart(2, "0") + "000080";
      expect(() => parseZcashTransaction(header + "00".repeat(16))).toThrow(
        `v${version} transaction must not set fOverwintered`,
      );
    }
  });

  it("parses a v7 transaction with PQ transparent outputs", () => {
    // Transparent effecting bundle: 0 legacy vin, 0 legacy vout, 0 pqVin, 1 pqVout (8 + 1 + 1 + 32 = 42 bytes)
    const pqOut = [
      "00e1f50500000000", // 1 ZEC
      "00", // format 0
      "01", // scheme 1 (Bonsai)
      "ab".repeat(32), // commitment
    ].join("");
    const transparentEffect = "00000001" + pqOut; // 46 bytes = 0x2e
    const hex = [
      buildV7Header(),
      "00", // mValuePoolDeltas = 0
      "01", // mEffectBundles = 1
      "0000", // type 0 (Transparent), variant 0
      (transparentEffect.length / 2).toString(16).padStart(2, "0"),
      transparentEffect,
      "00", // mAuthBundles = 0
    ].join("");

    const tx = parseZcashTransaction(hex);
    expect(tx.version).toBe(7);
    expect(tx.vin).toHaveLength(0);
    expect(tx.vout).toHaveLength(0);
    expect(tx.pqVin).toHaveLength(0);
    expect(tx.pqVout).toHaveLength(1);
    expect(tx.pqVout?.[0]).toMatchObject({
      value: 1,
      valueZat: "100000000",
      n: 0,
      format: 0,
      scheme: 1,
      parameterSet: "Bonsai",
    });
  });

  it("rejects malformed v7 bundle payloads", () => {
    // Zero value pool delta must be omitted
    const zeroDeltaHex = [
      buildV7Header(),
      "01", // 1 delta
      "0500", // type 5 (Fee), variant 0
      "0000000000000000", // zero delta
      "00", // effects
      "00", // auths
    ].join("");
    expect(() => parseZcashTransaction(zeroDeltaHex)).toThrow(
      "A zero v7 value pool delta must be omitted",
    );

    // Trailing byte inside transparent effecting payload
    const trailingPayloadHex = [
      buildV7Header(),
      "00", // deltas
      "01", // 1 effect
      "0000", // type 0, variant 0
      "05", // 5 bytes (4 zeros + 1 trailing byte)
      "00000000ff",
      "00", // auths
    ].join("");
    expect(() => parseZcashTransaction(trailingPayloadHex)).toThrow(
      "Trailing bytes in the v7 transparent effecting payload",
    );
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
