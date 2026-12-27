import {
  addRecentHandle,
  buildShareText,
  buildShortShareText,
  buildXIntentUrl,
  canPostOnX,
  meetsMinimum,
  normalizeAmount,
  normalizeXHandle,
  parseStoredHandles,
  utf8Length,
  zatsToZec,
  zecToZats,
} from "../getPaid";

describe("zecToZats", () => {
  it("converts plain decimals", () => {
    expect(zecToZats("0.5")).toBe(BigInt(50000000));
    expect(zecToZats("1")).toBe(BigInt(100000000));
    expect(zecToZats(".5")).toBe(BigInt(50000000));
    expect(zecToZats("0.00000001")).toBe(BigInt(1));
  });

  it("rejects anything else", () => {
    expect(zecToZats("")).toBeNull();
    expect(zecToZats(".")).toBeNull();
    expect(zecToZats("abc")).toBeNull();
    expect(zecToZats("1e3")).toBeNull();
    expect(zecToZats("-1")).toBeNull();
    expect(zecToZats("0.123456789")).toBeNull();
  });
});

describe("normalizeAmount", () => {
  it("returns the canonical form", () => {
    expect(normalizeAmount("0.50")).toBe("0.5");
    expect(normalizeAmount("00.1")).toBe("0.1");
    expect(normalizeAmount(".25")).toBe("0.25");
    expect(normalizeAmount("2")).toBe("2");
    expect(normalizeAmount("0.0002")).toBe("0.0002");
  });

  it("returns null for invalid input", () => {
    expect(normalizeAmount("x")).toBeNull();
    expect(zatsToZec(BigInt(150000000))).toBe("1.5");
  });
});

describe("meetsMinimum", () => {
  it("accepts the minimum and above", () => {
    expect(meetsMinimum("0.0002")).toBe(true);
    expect(meetsMinimum("0.05")).toBe(true);
  });

  it("rejects below the minimum and invalid input", () => {
    expect(meetsMinimum("0.0001")).toBe(false);
    expect(meetsMinimum("0.00019999")).toBe(false);
    expect(meetsMinimum("nope")).toBe(false);
  });
});

describe("normalizeXHandle", () => {
  it("accepts handles with or without @", () => {
    expect(normalizeXHandle("@zooko")).toBe("zooko");
    expect(normalizeXHandle("  zooko ")).toBe("zooko");
    expect(normalizeXHandle("Zcash_Afrique1")).toBe("Zcash_Afrique1");
  });

  it("rejects invalid handles", () => {
    expect(normalizeXHandle("")).toBeNull();
    expect(normalizeXHandle("@")).toBeNull();
    expect(normalizeXHandle("two words")).toBeNull();
    expect(normalizeXHandle("a".repeat(16))).toBeNull();
    expect(normalizeXHandle("bad-handle")).toBeNull();
  });
});

describe("recent handles", () => {
  it("moves a repeated handle to the front, ignoring case", () => {
    expect(addRecentHandle(["a", "Zooko", "b"], "zooko")).toEqual(["zooko", "a", "b"]);
  });

  it("keeps only the newest five", () => {
    const list = ["a", "b", "c", "d", "e"];
    expect(addRecentHandle(list, "f")).toEqual(["f", "a", "b", "c", "d"]);
  });

  it("parses saved data defensively", () => {
    expect(parseStoredHandles(null)).toEqual([]);
    expect(parseStoredHandles("not json")).toEqual([]);
    expect(parseStoredHandles('{"a":1}')).toEqual([]);
    expect(parseStoredHandles('["zooko", 3, "bad handle", "ZOOKO", "a"]')).toEqual(["zooko", "a"]);
  });
});

describe("sharing on X", () => {
  const base = { handle: "zooko", amount: "0.1", note: "design work", uri: "zcash:u1abc?amount=0.1" };

  it("builds a message with the mention, amount, reason and link", () => {
    expect(buildShareText(base)).toBe(
      "@zooko Payment request: 0.1 ZEC for design work. Pay with any Zcash wallet:\nzcash:u1abc?amount=0.1",
    );
  });

  it("leaves out the mention and the reason when they are empty", () => {
    expect(buildShareText({ ...base, handle: null, note: "  " })).toBe(
      "Payment request: 0.1 ZEC. Pay with any Zcash wallet:\nzcash:u1abc?amount=0.1",
    );
  });

  it("builds a short message that says the link is in the reply", () => {
    expect(buildShortShareText(base)).toBe(
      "@zooko Payment request: 0.1 ZEC for design work. The Zcash payment link is in the reply.",
    );
    expect(buildShortShareText({ ...base, handle: null, note: "" })).toBe(
      "Payment request: 0.1 ZEC. The Zcash payment link is in the reply.",
    );
    expect(canPostOnX(buildShortShareText({ ...base, note: "n".repeat(120) }))).toBe(true);
  });

  it("flags messages that are too long for a post", () => {
    expect(canPostOnX("short")).toBe(true);
    expect(canPostOnX("x".repeat(281))).toBe(false);
  });

  it("encodes the intent URL", () => {
    const url = buildXIntentUrl("a b\nc&d");
    expect(url).toBe("https://x.com/intent/post?text=a%20b%0Ac%26d");
  });
});

describe("utf8Length", () => {
  it("counts UTF-8 bytes, not characters", () => {
    expect(utf8Length("abc")).toBe(3);
    expect(utf8Length("é")).toBe(2);
    expect(utf8Length("€")).toBe(3);
    expect(utf8Length("😀")).toBe(4);
    expect(utf8Length("")).toBe(0);
  });
});
