import { TextDecoder, TextEncoder } from "util";
import {
  MAX_MEMO_BYTES,
  MAX_ZEC_SUPPLY,
  SAPLING_CLOSED_NOTE,
  SPROUT_CLOSED_NOTE,
  buildZip321Uri,
  addressNote,
  closedPoolNote,
  closedPoolOf,
  decodeZip321Memo,
  encodeZip321Memo,
  formatZecAmount,
  isShieldedAddress,
  isTransparentAddress,
  parseZip321Uri,
  validateZip321Payment,
} from "../zip321";
import revision2 from "./fixtures/revision2-addresses.json";

if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = TextEncoder as typeof globalThis.TextEncoder;
}
if (typeof globalThis.TextDecoder === "undefined") {
  globalThis.TextDecoder = TextDecoder as typeof globalThis.TextDecoder;
}
if (typeof globalThis.btoa === "undefined") {
  globalThis.btoa = (data: string) =>
    Buffer.from(data, "binary").toString("base64");
}
if (typeof globalThis.atob === "undefined") {
  globalThis.atob = (data: string) =>
    Buffer.from(data, "base64").toString("binary");
}

describe("ZIP-321 Amount Boundaries & Formatting", () => {
  it("formats valid standard amounts preserving decimal precision", () => {
    expect(formatZecAmount("1")).toBe("1");
    expect(formatZecAmount("1.5")).toBe("1.5");
    expect(formatZecAmount(1.5)).toBe("1.5");
    expect(formatZecAmount("0.12345678")).toBe("0.12345678");
    expect(formatZecAmount("21000000")).toBe("21000000");
  });

  it("normalizes trailing and leading zeroes correctly", () => {
    expect(formatZecAmount("1.50000000")).toBe("1.5");
    expect(formatZecAmount("2.00000000")).toBe("2");
    expect(formatZecAmount("01.5")).toBe("1.5");
  });

  it("correctly handles one zatoshi and scientific notation without emitting '1e-8'", () => {
    expect(formatZecAmount(0.00000001)).toBe("0.00000001");
    expect(formatZecAmount(1e-8)).toBe("0.00000001");
    expect(formatZecAmount("1e-8")).toBe("0.00000001");
    expect(formatZecAmount("0.00000001")).toBe("0.00000001");
  });

  it("rejects amounts exceeding 8 decimal places (zatoshi precision)", () => {
    expect(() => formatZecAmount("0.123456789")).toThrow(
      /exceeds maximum 8 decimal places/i,
    );
    expect(() => formatZecAmount("0.000000001")).toThrow(
      /exceeds maximum 8 decimal places/i,
    );
  });

  it.each([
    0.123456789,
    1.0000000000000002,
    1.5e-8,
    "1.5e-8",
    "1.234567891e0",
    "1.000000009e0",
  ])("rejects excess precision without rounding %s", (amount) => {
    expect(() => formatZecAmount(amount)).toThrow(/maximum 8 decimal places/i);
    const payment = { address: "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC", amount };
    expect(validateZip321Payment(payment).valid).toBe(false);
    expect(() => buildZip321Uri([payment])).toThrow(/maximum 8 decimal places/i);
  });

  it.each([
    ["1.2345678e-1", "0.12345678"],
    ["12.345678e-2", "0.12345678"],
    ["1.23456789e1", "12.3456789"],
    ["2.1e7", "21000000"],
    ["1E+2", "100"],
    ["1000e-11", "0.00000001"],
    [".1e-7", "0.00000001"],
    ["+1e-8", "0.00000001"],
    [0.29, "0.29"],
  ] as const)("expands valid amounts exactly: %s", (amount, expected) => {
    expect(formatZecAmount(amount)).toBe(expected);
  });

  it("rejects zero and negative amounts", () => {
    expect(() => formatZecAmount(0)).toThrow(/greater than zero/i);
    expect(() => formatZecAmount("0")).toThrow(/greater than zero/i);
    expect(() => formatZecAmount("0.00000000")).toThrow(/greater than zero/i);
    expect(() => formatZecAmount(-1)).toThrow(/greater than zero/i);
    expect(() => formatZecAmount("-0.5")).toThrow(/must be a positive decimal number/i);
  });

  it("rejects amounts exceeding maximum ZEC supply (21,000,000)", () => {
    expect(() => formatZecAmount(21000001)).toThrow(/exceeds maximum ZEC supply/i);
    expect(() => formatZecAmount("21000000.00000001")).toThrow(
      /exceeds maximum ZEC supply/i,
    );
  });

  it("rejects non-numeric amount strings", () => {
    expect(() => formatZecAmount("abc")).toThrow(/must be a positive decimal number/i);
    expect(() => formatZecAmount("")).toThrow(/Amount is required/i);
  });
});

describe("ZIP-321 Address Types & Memo Restrictions", () => {
  const transparentT1 = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";
  const transparentT3 = "t3VzFdEkhttkgfp2hkEvihnc8v5K8p8q35B";
  const shieldedSapling =
    "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd";
  const shieldedUnified =
    "u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j";

  it("distinguishes transparent and shielded addresses", () => {
    expect(isTransparentAddress(transparentT1)).toBe(true);
    expect(isTransparentAddress(transparentT3)).toBe(true);
    // Testnet P2SH ("t2") is transparent too, so it cannot carry a memo.
    expect(isTransparentAddress("t26YqBabLj2kpZUPd3xCBhVHucMSV83GWSw")).toBe(true);
    expect(isTransparentAddress("tex1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq54stdn")).toBe(true);
    expect(isTransparentAddress(shieldedSapling)).toBe(false);
    expect(isTransparentAddress(shieldedUnified)).toBe(false);

    expect(isShieldedAddress(shieldedSapling)).toBe(true);
    expect(isShieldedAddress(shieldedUnified)).toBe(true);
    expect(isShieldedAddress(transparentT1)).toBe(false);
  });

  it("strictly rejects memos attached to transparent addresses", () => {
    expect(() => encodeZip321Memo("Invoice payment", transparentT1)).toThrow(
      /Memos are not supported for transparent addresses in ZIP 321/i,
    );
    expect(() => encodeZip321Memo("Test memo", transparentT3)).toThrow(
      /Memos are not supported for transparent addresses in ZIP 321/i,
    );
    expect(() =>
      encodeZip321Memo("TEX memo", "tex1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq54stdn"),
    ).toThrow(/transparent addresses/i);

    const validation = validateZip321Payment({
      address: transparentT1,
      memo: "Transparent memo attempt",
    });
    expect(validation.valid).toBe(false);
    expect(validation.error).toMatch(/transparent addresses/i);
  });

  it("allows memos on shielded addresses", () => {
    expect(() => encodeZip321Memo("Shielded payment", shieldedSapling)).not.toThrow();
    const validation = validateZip321Payment({
      address: shieldedSapling,
      amount: "1.25",
      memo: "Valid shielded payment",
    });
    expect(validation.valid).toBe(true);
  });
});

describe("ZIP-321 Memo Byte Limits & Unicode Encoding", () => {
  it("encodes and decodes ASCII memos using base64url without '=' padding", () => {
    const memo = "Thanks for the coffee!";
    const encoded = encodeZip321Memo(memo);
    expect(encoded).not.toContain("=");
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(decodeZip321Memo(encoded)).toBe(memo);
  });

  it("correctly preserves multi-byte Unicode characters and emojis", () => {
    const unicodeMemo = "🛡️ Zcash Privacy 🔐 - ありがとうございます - Café €100";
    const encoded = encodeZip321Memo(unicodeMemo);
    expect(encoded).not.toContain("=");
    expect(decodeZip321Memo(encoded)).toBe(unicodeMemo);
  });

  it("accepts exactly 512 UTF-8 bytes", () => {
    const exact512 = "A".repeat(MAX_MEMO_BYTES);
    expect(new TextEncoder().encode(exact512).length).toBe(512);
    const encoded = encodeZip321Memo(exact512);
    expect(decodeZip321Memo(encoded)).toBe(exact512);
  });

  it("rejects memos exceeding 512 UTF-8 bytes", () => {
    const tooLong = "A".repeat(MAX_MEMO_BYTES + 1);
    expect(() => encodeZip321Memo(tooLong)).toThrow(/exceeds 512-byte limit/i);

    const validation = validateZip321Payment({
      address:
        "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd",
      memo: tooLong,
    });
    expect(validation.valid).toBe(false);
    expect(validation.error).toMatch(/exceeds 512-byte limit/i);
  });

  it("calculates byte length for multi-byte characters accurately", () => {
    // '€' is 3 UTF-8 bytes. 170 * 3 = 510 bytes (valid). 171 * 3 = 513 bytes (invalid).
    const validEuro = "€".repeat(170);
    expect(new TextEncoder().encode(validEuro).length).toBe(510);
    expect(() => encodeZip321Memo(validEuro)).not.toThrow();

    const invalidEuro = "€".repeat(171);
    expect(new TextEncoder().encode(invalidEuro).length).toBe(513);
    expect(() => encodeZip321Memo(invalidEuro)).toThrow(/exceeds 512-byte limit/i);
  });
});

describe("ZIP-321 URI Generation & Parsing (Single and Multi-recipient)", () => {
  const sapling1 =
    "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd";
  const sapling2 =
    "zs1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqp9h7z8";
  const transparent1 = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";

  it("builds and parses a standard single-recipient URI", () => {
    const uri = buildZip321Uri([
      {
        address: sapling1,
        amount: "0.5",
        memo: "Coffee payment",
        label: "Alice",
        message: "Order #1234",
      },
    ]);

    expect(uri.startsWith(`zcash:${sapling1}?`)).toBe(true);
    expect(uri).toContain("amount=0.5");
    expect(uri).toContain("label=Alice");

    const parsed = parseZip321Uri(uri);
    expect(parsed.length).toBe(1);
    expect(parsed[0].address).toBe(sapling1);
    expect(parsed[0].amount).toBe("0.5");
    expect(parsed[0].memo).toBe("Coffee payment");
    expect(parsed[0].label).toBe("Alice");
    expect(parsed[0].message).toBe("Order #1234");
  });

  it("builds a single recipient transparent URI without memo", () => {
    const uri = buildZip321Uri([
      {
        address: transparent1,
        amount: "10",
        label: "Exchange",
      },
    ]);

    expect(uri).toBe(`zcash:${transparent1}?amount=10&label=Exchange`);
    const parsed = parseZip321Uri(uri);
    expect(parsed[0].address).toBe(transparent1);
    expect(parsed[0].amount).toBe("10");
    expect(parsed[0].memo).toBeUndefined();
  });

  it("builds and parses multi-recipient payment requests with indexed parameters", () => {
    const payments = [
      {
        address: sapling1,
        amount: "0.25",
        memo: "Split 1",
      },
      {
        address: sapling2,
        amount: "0.75",
        memo: "Split 2",
      },
      {
        address: transparent1,
        amount: "1.5",
      },
    ];

    const uri = buildZip321Uri(payments);
    expect(uri.startsWith("zcash:?")).toBe(true);
    expect(uri).toContain(`address=${encodeURIComponent(sapling1)}`);
    expect(uri).toContain("amount=0.25");
    expect(uri).toContain(`address.1=${encodeURIComponent(sapling2)}`);
    expect(uri).toContain("amount.1=0.75");
    expect(uri).toContain(`address.2=${encodeURIComponent(transparent1)}`);
    expect(uri).toContain("amount.2=1.5");

    const parsed = parseZip321Uri(uri);
    expect(parsed.length).toBe(3);
    expect(parsed[0].address).toBe(sapling1);
    expect(parsed[0].amount).toBe("0.25");
    expect(parsed[0].memo).toBe("Split 1");

    expect(parsed[1].address).toBe(sapling2);
    expect(parsed[1].amount).toBe("0.75");
    expect(parsed[1].memo).toBe("Split 2");

    expect(parsed[2].address).toBe(transparent1);
    expect(parsed[2].amount).toBe("1.5");
    expect(parsed[2].memo).toBeUndefined();
  });

  it("rejects multi-recipient URI construction if any recipient is invalid", () => {
    expect(() =>
      buildZip321Uri([
        { address: sapling1, amount: "1.0" },
        { address: transparent1, amount: "0.5", memo: "Invalid transparent memo" },
      ]),
    ).toThrow(/Memos are not supported for transparent addresses/i);

    expect(() =>
      buildZip321Uri([
        { address: sapling1, amount: "-5" },
        { address: sapling2, amount: "1.0" },
      ]),
    ).toThrow(/Recipient 1: Invalid amount/i);
  });
});

describe("ZIP-321 value encoding and strict parsing", () => {
  const sapling1 =
    "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd";
  const sapling2 =
    "zs1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqp9h7z8";
  const transparent1 = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";

  it("percent-encodes spaces as %20, never '+', in label and message", () => {
    const uri = buildZip321Uri([
      {
        address: transparent1,
        amount: "0.5",
        label: "Coffee shop",
        message: "Thank you for your purchase",
      },
    ]);

    expect(uri).toBe(
      `zcash:${transparent1}?amount=0.5&label=Coffee%20shop&message=Thank%20you%20for%20your%20purchase`,
    );
    expect(uri).not.toContain("+");
  });

  it("encodes a literal '+' as %2B and keeps it through a round trip", () => {
    const uri = buildZip321Uri([
      { address: sapling1, amount: "1", message: "1+1 = 2 & more" },
    ]);

    expect(uri).toContain("message=1%2B1%20%3D%202%20%26%20more");
    expect(parseZip321Uri(uri)[0].message).toBe("1+1 = 2 & more");
  });

  it("encodes indexed labels in multi-recipient requests the same way", () => {
    const uri = buildZip321Uri([
      { address: sapling1, amount: "1", label: "Main shop" },
      { address: sapling2, amount: "2", label: "Second shop" },
    ]);

    expect(uri).toContain("label=Main%20shop");
    expect(uri).toContain("label.1=Second%20shop");
    expect(uri).not.toContain("+");
  });

  it("reads '+' in a URI as a plus sign and %20 as a space", () => {
    const parsed = parseZip321Uri(
      `zcash:${transparent1}?amount=1&label=A+B&message=Thank%20you%20for%20your%20purchase`,
    );

    expect(parsed[0].label).toBe("A+B");
    expect(parsed[0].message).toBe("Thank you for your purchase");
  });

  it("rejects a parameter repeated for the same payment", () => {
    expect(() =>
      parseZip321Uri(`zcash:${transparent1}?amount=1&amount=100`),
    ).toThrow(/Duplicate parameter 'amount'/);
    expect(() =>
      parseZip321Uri(`zcash:${transparent1}?address=${sapling1}&amount=1`),
    ).toThrow(/Duplicate parameter 'address'/);
    expect(() =>
      parseZip321Uri(
        `zcash:?address=${transparent1}&address.1=${sapling1}&address.1=${sapling2}`,
      ),
    ).toThrow(/Duplicate parameter 'address\.1'/);
  });

  it("rejects malformed parameter indexes", () => {
    for (const index of ["0", "01", "10000", "1a", ""]) {
      expect(() =>
        parseZip321Uri(
          `zcash:?address=${transparent1}&address.${index}=${sapling1}`,
        ),
      ).toThrow(/Invalid parameter index/);
    }
    const parsed = parseZip321Uri(
      `zcash:?address=${transparent1}&address.9999=${sapling1}`,
    );
    expect(parsed.map((p) => p.address)).toEqual([transparent1, sapling1]);
  });

  it("rejects unsupported req- parameters but ignores other unknown ones", () => {
    expect(() =>
      parseZip321Uri(
        `zcash:?address=${transparent1}&amount=123.45&req-unknown=x`,
      ),
    ).toThrow(/Unsupported required parameter 'req-unknown'/);
    expect(
      parseZip321Uri(`zcash:${transparent1}?amount=1&unknown=x`)[0].amount,
    ).toBe("1");
  });

  it("rejects malformed percent-encoding", () => {
    expect(() =>
      parseZip321Uri(`zcash:${transparent1}?amount=1&label=50%`),
    ).toThrow(/Invalid percent-encoding in parameter 'label'/);
  });
});

describe("ZIP-321 recipient addresses pasted with surrounding whitespace", () => {
  const first = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";
  const second = "t3VzFdEkhttkgfp2hkEvihnc8v5K8p8q35B";

  it.each([
    ["space", " "],
    ["tab", "\t"],
    ["no-break space", "\u00a0"],
  ])("leaves a %s out of a single-recipient URI", (_name, space) => {
    expect(buildZip321Uri([{ address: `${space}${first}${space}`, amount: "1" }])).toBe(
      `zcash:${first}?amount=1`,
    );
  });

  it("leaves it out of every address parameter of a multi-recipient URI", () => {
    expect(buildZip321Uri([{ address: ` ${first}` }, { address: `${second} ` }])).toBe(
      `zcash:?address=${first}&address.1=${second}`,
    );
  });
});

describe("closedPoolOf / closedPoolNote (NU8 closed Sapling, Canopy closed Sprout)", () => {
  const sapling =
    "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd";
  const saplingTestnet =
    "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez";
  const sprout =
    "zcU1Cd6zYyZCd2VJF8yKgmzjxdiiU1rgTTjEwoN1CGUWCziPkUTXUjXmX7TMqdMNsTfuiGN1jQoVN4kGxUR4sAPN4XZ7pxb";
  const unified =
    "u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29g9mptfsq6f77q7c4v7p2p0n8x9f36h4j";

  it("flags Sapling-only addresses on every network, trimmed or not", () => {
    expect(closedPoolOf(sapling)).toBe("sapling");
    expect(closedPoolOf(`  ${sapling}\n`)).toBe("sapling");
    expect(closedPoolOf(saplingTestnet)).toBe("sapling");
    expect(closedPoolOf("zregtestsapling1qqqq")).toBe("sapling");
    expect(closedPoolNote(sapling)).toBe(SAPLING_CLOSED_NOTE);
  });

  it("flags 95-character Sprout addresses", () => {
    expect(closedPoolOf(sprout)).toBe("sprout");
    expect(closedPoolOf(`zt${sprout.slice(2)}`)).toBe("sprout");
    expect(closedPoolNote(sprout)).toBe(SPROUT_CLOSED_NOTE);
  });

  it("leaves Unified, transparent, TEX and malformed input alone", () => {
    for (const a of [
      unified,
      "utest1abc",
      "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC",
      "tex1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq54stdn",
      "zcash",
      "zc",
      `${sprout}x`,
      "",
    ]) {
      expect(closedPoolOf(a)).toBeNull();
      expect(closedPoolNote(a)).toBeNull();
    }
  });

  it("uses no em dashes in the notes", () => {
    expect(SAPLING_CLOSED_NOTE).not.toMatch(/\u2014/);
    expect(SPROUT_CLOSED_NOTE).not.toMatch(/\u2014/);
  });
});

describe("Revision 2 Unified Addresses (zu1, tu1)", () => {
  it.each([
    ["zu with Orchard", revision2.shieldedOnly],
    ["tu with Orchard only", revision2.orchardOnlyTu],
    ["tu with P2PKH and Orchard", revision2.transparentAndOrchard],
    ["tu with Orchard and a post-quantum receiver", revision2.postQuantumAndOrchard],
    ["zutest", revision2.testnetShieldedOnly],
  ])("can receive a memo: %s", (_name, address) => {
    expect(isShieldedAddress(address)).toBe(true);
    expect(isTransparentAddress(address)).toBe(false);
    expect(validateZip321Payment({ address, amount: "1", memo: "hi" })).toEqual({ valid: true });
  });

  it.each([
    ["P2PKH", revision2.transparentOnly],
    ["post-quantum", revision2.postQuantum],
  ])("can't receive a memo when the only receiver is %s", (_name, address) => {
    expect(isShieldedAddress(address)).toBe(false);
    expect(isTransparentAddress(address)).toBe(true);
    expect(validateZip321Payment({ address, amount: "1", memo: "hi" }).error).toMatch(/transparent addresses/i);
    expect(validateZip321Payment({ address, amount: "1" })).toEqual({ valid: true });
  });

  it("flags a Sapling-only zu address as closed, like zs1", () => {
    expect(closedPoolOf(revision2.saplingOnly)).toBe("sapling");
    expect(closedPoolOf(revision2.shieldedOnly)).toBeNull();
    expect(closedPoolOf(revision2.transparentAndOrchard)).toBeNull();
  });

  it("notes a coming expiry and a closed pool, one line each", () => {
    expect(addressNote(revision2.expiryHeight)).toBe(
      "This address expires after block 50,000,000. Wallets must not pay it after that.",
    );
    expect(addressNote(revision2.saplingOnly)).toBe(SAPLING_CLOSED_NOTE);
    expect(addressNote(revision2.shieldedOnly)).toBeNull();
  });

  it("refuses to request a payment to an address past its expiry time", () => {
    expect(validateZip321Payment({ address: revision2.expiredTime, amount: "1" })).toEqual({
      valid: false,
      error: "This address expired on 1 July 2026, so wallets must not pay it. Ask for a new one.",
    });
    expect(validateZip321Payment({ address: revision2.futureTime, amount: "1" })).toEqual({ valid: true });
  });
});
