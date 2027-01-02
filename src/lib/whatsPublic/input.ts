/*
 * Works out what somebody pasted, without a network call. "What the world sees"
 * only asks a server about things that are public anyway, so everything private
 * (shielded addresses, viewing keys, seed words) has to be recognised here.
 */
import { bech32, bech32m } from "bech32";
import { sha256 } from "@noble/hashes/sha2.js";
import { f4jumble, f4jumbleInv } from "../zip316/f4jumble";

export type PastedInput =
  | { kind: "empty" | "unknown" }
  /** Seed words or a spending key: whoever has it can take the money. */
  | { kind: "secret" }
  | { kind: "viewing-key" }
  /** Looks like a Zcash address, but the checksum doesn't match. */
  | { kind: "broken" }
  | { kind: "testnet" }
  | { kind: "transaction"; txid: string }
  /** `address` is how the chain shows it: t1 or t3, or tu1 for a post-quantum one. */
  | { kind: "public"; address: string }
  | { kind: "private" }
  /** A unified address with private receivers and a public one, `address`. */
  | { kind: "mixed"; address: string };

const MAX_LENGTH = 8192;
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

const P2PKH = [0x1c, 0xb8];
const P2SH = [0x1c, 0xbd];

/** First bytes of every base58 string this tool knows, and how long the rest is. */
const BASE58: { prefix: number[]; lengths: number[]; kind: "public" | "private" | "testnet" | "secret" }[] = [
  { prefix: P2PKH, lengths: [20], kind: "public" },
  { prefix: P2SH, lengths: [20], kind: "public" },
  { prefix: [0x16, 0x9a], lengths: [64], kind: "private" }, // Sprout, zc
  { prefix: [0x1d, 0x25], lengths: [20], kind: "testnet" },
  { prefix: [0x1c, 0xba], lengths: [20], kind: "testnet" },
  { prefix: [0x16, 0xb6], lengths: [64], kind: "testnet" },
  { prefix: [0x80], lengths: [32, 33], kind: "secret" }, // private key of a t1 address
  { prefix: [0xef], lengths: [32, 33], kind: "secret" },
  { prefix: [0xab, 0x36], lengths: [32], kind: "secret" }, // Sprout spending key, SK
];

// These are matched by how they start, so a damaged or shortened key counts too.
const SECRET = /(^|[^a-z0-9])(secret-(extended-|spending-)?key-|secret-share|xprv|tprv|zprv|0x[0-9a-f]{64}(?![0-9a-f]))/i;
const VIEWING_KEY = /(^|[^a-z0-9])(uview|uivk|uvf|uvi|zxview|zivk|zvk|xpub|tpub)[a-z]*[0-9]/i;
/** No address contains that many words, but every seed phrase does, even with one missing or a note around it. */
const SEED_WORDS = 12;

const checksum = (data: Uint8Array) => sha256(sha256(data)).subarray(0, 4);

/** Rewrites a big number, given by its digits, from one base to another. */
function convert(digits: Iterable<number>, from: number, to: number): number[] {
  const result: number[] = [];
  for (let carry of digits) {
    for (let k = result.length - 1; k >= 0; k--) {
      carry += result[k] * from;
      result[k] = carry % to;
      carry = Math.floor(carry / to);
    }
    for (; carry > 0; carry = Math.floor(carry / to)) result.unshift(carry % to);
  }
  return result;
}

export function encodeBase58Check(prefix: number[], payload: Uint8Array): string {
  const body = Uint8Array.from([...prefix, ...payload]);
  const all = [...body, ...checksum(body)];
  const digits = convert(all, 256, 58).map((digit) => ALPHABET[digit]);
  return "1".repeat(all.findIndex((byte) => byte !== 0)) + digits.join("");
}

function decodeBase58Check(text: string): Uint8Array | null {
  if (text.length > 120 || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(text)) return null;
  const bytes = convert(Array.from(text, (character) => ALPHABET.indexOf(character)), 58, 256);
  const all = Uint8Array.from([...Array.from(/^1*/.exec(text)![0], () => 0), ...bytes]);
  if (all.length < 5) return null;
  const body = all.subarray(0, -4);
  return checksum(body).every((byte, k) => byte === all[body.length + k]) ? body : null;
}

function readBase58(text: string): PastedInput | null {
  const body = decodeBase58Check(text);
  if (!body) return null;
  for (const { prefix, lengths, kind } of BASE58) {
    if (prefix.every((byte, k) => body[k] === byte) && lengths.includes(body.length - prefix.length)) {
      return kind === "public" ? { kind, address: text } : { kind };
    }
  }
  return null;
}

/** The receivers of a unified address (ZIP 316), or null when it is not valid. */
function unifiedReceivers(prefix: string, words: number[]): Map<number, Uint8Array> | null {
  const raw = f4jumbleInv(Uint8Array.from(bech32m.fromWords(words)));
  const end = raw.length - 16;
  if (String.fromCharCode(...raw.subarray(end)) !== prefix.padEnd(16, "\0")) return null;
  const receivers = new Map<number, Uint8Array>();
  for (let at = 0; at < end; ) {
    // Every receiver known today has a one-byte type and a one-byte length.
    const [type, length] = [raw[at], raw[at + 1]];
    if (type >= 0xfd || length >= 0xfd || at + 2 + length > end) return null;
    receivers.set(type, raw.slice(at + 2, at + 2 + length));
    at += 2 + length;
  }
  return receivers;
}

const padded = (prefix: string) => Uint8Array.from(prefix.padEnd(16, "\0"), (c) => c.charCodeAt(0));

/** Explorers show a post-quantum coin under a tu1 address with this one receiver. */
function encodePostQuantum(receiver: Uint8Array): string {
  const raw = Uint8Array.from([4, receiver.length, ...receiver, ...padded("tu")]);
  return bech32m.encode("tu", bech32m.toWords(f4jumble(raw)), MAX_LENGTH);
}

function readUnified(prefix: string, words: number[]): PastedInput {
  const receivers = unifiedReceivers(prefix, words);
  if (!receivers) return { kind: "broken" };
  const [p2pkh, p2sh, postQuantum] = [receivers.get(0), receivers.get(1), receivers.get(4)];
  const address =
    (p2pkh && encodeBase58Check(P2PKH, p2pkh)) ??
    (p2sh && encodeBase58Check(P2SH, p2sh)) ??
    (postQuantum && encodePostQuantum(postQuantum));
  if (!address) return { kind: "private" };
  return { kind: receivers.has(2) || receivers.has(3) ? "mixed" : "public", address };
}

function readBech32(text: string): PastedInput {
  const prefix = text.slice(0, text.lastIndexOf("1")).toLowerCase();
  if (/test/.test(prefix)) return { kind: "testnet" };
  try {
    if (prefix === "zs") {
      bech32.decode(text, MAX_LENGTH);
      return { kind: "private" };
    }
    const { words } = bech32m.decode(text, MAX_LENGTH);
    if (prefix === "tex") {
      return { kind: "public", address: encodeBase58Check(P2PKH, Uint8Array.from(bech32m.fromWords(words))) };
    }
    return readUnified(prefix, words);
  } catch {
    return { kind: "broken" };
  }
}

function looksLikeSeed(text: string): boolean {
  // "1. zebra, 2) apple" is a seed phrase too, so numbering and punctuation around a word don't count.
  const words = text
    .replace(/\p{Script=Han}/gu, " $& ")
    .split(/[\s,;|_\p{Pd}]+/u)
    .map((part) => part.replace(/^[\d\p{P}]+|\p{P}+$/gu, ""));
  return words.filter((word) => /^[\p{L}\p{M}]{1,12}$/u.test(word)).length >= SEED_WORDS;
}

export function readInput(pasted: string): PastedInput {
  const text = pasted.trim();
  if (!text) return { kind: "empty" };

  // Secrets first: nothing below may look at a key as if it were something else.
  const parts = text.slice(0, MAX_LENGTH).split(/[\s,;"'<>()]+/);
  if (SECRET.test(text) || looksLikeSeed(text) || parts.some((part) => readBase58(part)?.kind === "secret")) {
    return { kind: "secret" };
  }
  if (VIEWING_KEY.test(text)) return { kind: "viewing-key" };

  const one = text.replace(/^zcash:(\/\/)?/i, "").split("?")[0];
  if (/^[0-9a-f]{64}$/i.test(one)) return { kind: "transaction", txid: one.toLowerCase() };
  if (/^(u|zu|tu|zs|tex)(|test|regtest|testsapling|regtestsapling)1/i.test(one) || /^z(regtest|test)sapling1/i.test(one)) {
    return readBech32(one);
  }
  const known = readBase58(one);
  if (known) return known;
  return /^(t[13]|zc)[1-9A-HJ-NP-Za-km-z]{25,}$/.test(one) ? { kind: "broken" } : { kind: "unknown" };
}
