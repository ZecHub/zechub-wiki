/** @jest-environment node */
import { bech32, bech32m } from "bech32";
import { sha256 } from "@noble/hashes/sha2.js";
import { f4jumble } from "../../zip316/f4jumble";
import { encodeBase58Check, readInput } from "../input";

// Every address and key here is made up from fixed bytes. None of them belongs to anyone.
const bytes = (length: number, value: number) => new Uint8Array(length).fill(value);
const T1 = encodeBase58Check([0x1c, 0xb8], bytes(20, 7));
const T3 = encodeBase58Check([0x1c, 0xbd], bytes(20, 9));

function unified(hrp: string, items: [number, Uint8Array][]) {
  const body = items.flatMap(([type, item]) => [type, item.length, ...item]);
  const padding = Array.from(hrp.padEnd(16, "\0"), (c) => c.charCodeAt(0));
  return bech32m.encode(hrp, bech32m.toWords(f4jumble(Uint8Array.from([...body, ...padding]))), 2000);
}

const ORCHARD: [number, Uint8Array] = [3, bytes(43, 3)];
const SAPLING: [number, Uint8Array] = [2, bytes(43, 2)];
const P2PKH: [number, Uint8Array] = [0, bytes(20, 7)];
const P2SH: [number, Uint8Array] = [1, bytes(20, 9)];

describe("what was pasted", () => {
  it("knows public addresses", () => {
    expect(T1).toMatch(/^t1/);
    expect(T3).toMatch(/^t3/);
    expect(readInput(T1)).toEqual({ kind: "public", address: T1 });
    expect(readInput(`  ${T3}\n`)).toEqual({ kind: "public", address: T3 });
  });

  it("reads a TEX address as the public address it stands for", () => {
    const tex = bech32m.encode("tex", bech32m.toWords(bytes(20, 7)));
    expect(readInput(tex)).toEqual({ kind: "public", address: T1 });
  });

  it("knows private addresses", () => {
    expect(readInput(unified("u", [ORCHARD]))).toEqual({ kind: "private" });
    expect(readInput(unified("u", [SAPLING, ORCHARD]))).toEqual({ kind: "private" });
    expect(readInput(unified("zu", [ORCHARD]))).toEqual({ kind: "private" });
    expect(readInput(bech32.encode("zs", bech32.toWords(bytes(43, 2)), 200))).toEqual({ kind: "private" });
    expect(readInput(encodeBase58Check([0x16, 0x9a], bytes(64, 5)))).toEqual({ kind: "private" });
  });

  it("finds the public part inside a unified address", () => {
    expect(readInput(unified("u", [P2PKH, SAPLING, ORCHARD]))).toEqual({ kind: "mixed", address: T1 });
    expect(readInput(unified("u", [P2SH, ORCHARD]))).toEqual({ kind: "mixed", address: T3 });
    expect(readInput(unified("tu", [P2PKH, ORCHARD]))).toEqual({ kind: "mixed", address: T1 });
  });

  it("says so when a unified address has only a public part", () => {
    expect(readInput(unified("tu", [P2PKH]))).toEqual({ kind: "public", address: T1 });
  });

  it("finds the post-quantum part, which is public too", () => {
    const alone = unified("tu", [[4, bytes(33, 1)]]);
    expect(readInput(alone)).toEqual({ kind: "public", address: alone });
    expect(readInput(unified("tu", [ORCHARD, [4, bytes(33, 1)]]))).toEqual({ kind: "mixed", address: alone });
  });

  it("reads the address out of a payment link", () => {
    expect(readInput(`zcash:${T1}?amount=1.5&memo=SGk`)).toEqual({ kind: "public", address: T1 });
    expect(readInput(`ZCASH:${unified("u", [ORCHARD]).toUpperCase()}`)).toEqual({ kind: "private" });
  });

  it("never mistakes an address for seed words", () => {
    for (let value = 0; value < 120; value++) {
      const address = unified("u", [[2, bytes(43, value)], [3, bytes(43, value + 100)]]);
      expect(readInput(address)).toEqual({ kind: "private" });
      expect(readInput(address.toUpperCase())).toEqual({ kind: "private" });
    }
  });

  it("knows transaction IDs", () => {
    const id = "ab".repeat(32);
    expect(readInput(id)).toEqual({ kind: "transaction", txid: id });
    expect(readInput(id.toUpperCase())).toEqual({ kind: "transaction", txid: id });
  });

  it("never treats an address with a typing mistake as valid", () => {
    const wrong = T1.slice(0, -1) + (T1.endsWith("a") ? "b" : "a");
    expect(readInput(wrong)).toEqual({ kind: "broken" });
    const ua = unified("u", [P2PKH, ORCHARD]);
    expect(readInput(ua.slice(0, -1) + (ua.endsWith("q") ? "p" : "q"))).toEqual({ kind: "broken" });
  });

  it("knows testnet addresses", () => {
    expect(readInput(encodeBase58Check([0x1d, 0x25], bytes(20, 7)))).toEqual({ kind: "testnet" });
    expect(readInput(unified("utest", [ORCHARD]))).toEqual({ kind: "testnet" });
  });

  it("has nothing to say about empty or unrelated text", () => {
    expect(readInput("   ")).toEqual({ kind: "empty" });
    expect(readInput("hello")).toEqual({ kind: "unknown" });
    expect(readInput("0x52908400098527886E0F7030069857D2E4169EE7")).toEqual({ kind: "unknown" });
  });
});

describe("things that must never be sent anywhere", () => {
  const words = (n: number) => Array.from({ length: n }, (_, k) => ["zebra", "apple", "river"][k % 3]).join(" ");

  it.each([12, 15, 18, 21, 24])("knows %i seed words", (n) => {
    expect(readInput(words(n))).toEqual({ kind: "secret" });
  });

  it("knows seed words with line breaks, numbers, capitals and commas", () => {
    expect(readInput(words(24).split(" ").map((w, k) => `${k + 1}. ${w}`).join("\n"))).toEqual({ kind: "secret" });
    expect(readInput(words(12).toUpperCase().replaceAll(" ", ", "))).toEqual({ kind: "secret" });
  });

  it("knows seed words in every other shape people keep them in", () => {
    for (const text of [
      `seed: ${words(24)}`,
      words(23), // one is missing
      words(20), // a Trezor share
      words(33),
      `${words(24)}\n${encodeBase58Check([0x1c, 0xb8], bytes(20, 7))}`,
      words(12).replaceAll(" ", "-"),
      words(12).replaceAll(" ", "_"),
      words(12).replaceAll(" ", " | "),
      "的一是在不了有和人这中大",
    ]) expect([text, readInput(text)]).toEqual([text, { kind: "secret" }]);
  });

  it("takes 0x and 64 characters for a key, because no Zcash explorer writes an ID like that", () => {
    expect(readInput(`0x${"ab".repeat(32)}`)).toEqual({ kind: "secret" });
    expect(readInput("ab".repeat(32))).toEqual({ kind: "transaction", txid: "ab".repeat(32) });
  });

  it("knows seed words in other languages", () => {
    expect(readInput("的 一 是 在 不 了 有 和 人 这 中 大")).toEqual({ kind: "secret" });
    expect(readInput("ábaco abdomen abeja abierto abogado abono aborto abrazo abrir abuelo abuso acabar")).toEqual({ kind: "secret" });
  });

  it("knows private keys", () => {
    expect(readInput(encodeBase58Check([0x80], bytes(32, 4)))).toEqual({ kind: "secret" });
    expect(readInput(encodeBase58Check([0x80], Uint8Array.from([...bytes(32, 4), 1])))).toEqual({ kind: "secret" });
    expect(readInput("secret-extended-key-main1qqqqqqqq")).toEqual({ kind: "secret" });
    expect(readInput("SECRET-EXTENDED-KEY-MAIN1QQQQ")).toEqual({ kind: "secret" });
    expect(readInput("xprv9s21ZrQH143K")).toEqual({ kind: "secret" });
  });

  it("knows viewing keys, also damaged ones", () => {
    for (const key of ["uview1qqqq", "uivk1qqqq", "uvf1qqqq", "uvi1qqqq", "zxviews1qqqq", "zivks1qqqq", "xpub661MyMwAqRbc"]) {
      expect(readInput(key)).toEqual({ kind: "viewing-key" });
    }
  });

  it("knows a secret that sits between other text", () => {
    expect(readInput(`my key: ${encodeBase58Check([0x80], bytes(32, 4))}`)).toEqual({ kind: "secret" });
    expect(readInput(`see uview1${"q".repeat(80)}`)).toEqual({ kind: "viewing-key" });
  });
});

it("base58check matches a known value", () => {
  // The all-zero P2PKH address of Bitcoin, a published constant.
  expect(encodeBase58Check([0], bytes(20, 0))).toBe("1111111111111111111114oLvT2");
  expect(sha256(new Uint8Array())).toHaveLength(32);
});
