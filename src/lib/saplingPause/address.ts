/*
 * Tells which pool a pasted address belongs to, without a network call.
 * It only has to answer "Is this Sapling?", so a shortened zs1 address is good enough.
 */
import { bech32m } from "bech32";
import { f4jumbleInv } from "../zip316/f4jumble";

export type Found =
  | "sapling"
  /** A unified address: Sapling is one of its private parts. */
  | "mixed"
  /** A unified address without Sapling. */
  | "none"
  | "public"
  | "sprout"
  | "testnet"
  | "viewingKey"
  | "secret"
  | "broken"
  | "unknown";

const MAX_LENGTH = 8192;
const SAPLING = 2;
const ORCHARD = 3;

// Keys are matched by how they start, so a damaged one counts too.
const SECRETS = [/(^|[^a-z0-9])(secret-|[xyzt]prv)/i, /(^|[^A-Za-z0-9])(SK|6P|[5KL])[1-9A-HJ-NP-Za-km-z]{49,}([^A-Za-z0-9]|$)/];
const VIEWING_KEY = /(^|[^a-z0-9])(uview|uivk|uvf|uvi|zxview|zivk|[xyzt]pub)[a-z]*[0-9]/i;
/** No address contains that many words, but every seed phrase does. */
const SEED_WORDS = 12;
/** In groups of a few letters an address looks like words, but nothing secret starts like one. */
const PRIVATE_ADDRESS = /^(zs|z?u)1[02-9ac-hj-np-z]+$/i;
/** The whole length, with a digit and a capital: "zcash" in front of seed words also starts with zc. */
const SPROUT_ADDRESS = /^zc(?=.*[1-9])(?=.*[A-Z])[1-9A-HJ-NP-Za-km-z]{93}$/;

const FIRST_LETTERS: [RegExp, Found][] = [
  [/^zs1./i, "sapling"],
  [/^(t[13][1-9A-HJ-NP-Za-km-z]{8}|(tex|tu)1.)/i, "public"],
  [/^zc[1-9A-HJ-NP-Za-km-z]{8}/, "sprout"],
  [/^(tm|t2|zt)[1-9A-HJ-NP-Za-km-z]{8}/, "testnet"],
  [/^(utest|zutest|tutest|textest|ztestsapling|zregtestsapling)1./i, "testnet"],
];

function looksLikeSeed(text: string): boolean {
  // "1. zebra", "apple2" and "river/stone" are seed words too, so signs and numbers around a word don't count.
  const words = text
    .replace(/\p{Script=Han}/gu, " $& ")
    .split(/[\s\p{P}\p{S}\p{C}]+/u)
    .map((part) => part.replace(/^\d+|\d+$/g, ""));
  return words.filter((word) => /^[\p{L}\p{M}]{1,12}$/u.test(word)).length >= SEED_WORDS;
}

/** The types of a unified address (ZIP 316), or null when it isn't whole. */
function unifiedTypes(address: string): Set<number> | null {
  try {
    const { prefix, words } = bech32m.decode(address, MAX_LENGTH);
    const raw = f4jumbleInv(Uint8Array.from(bech32m.fromWords(words)));
    const end = raw.length - 16;
    if (String.fromCharCode(...raw.subarray(end)) !== prefix.padEnd(16, "\0")) return null;
    const types = new Set<number>();
    for (let at = 0; at < end; at += 2 + raw[at + 1]) types.add(raw[at]);
    return types;
  } catch {
    return null;
  }
}

export function readAddress(pasted: string): Found | "empty" {
  if (!pasted.trim()) return "empty";
  const inOnePiece = pasted.replace(/\s+/g, "").replace(/^zcash:/i, "");
  if (!PRIVATE_ADDRESS.test(inOnePiece) && !SPROUT_ADDRESS.test(inOnePiece)) {
    if (SECRETS.some((secret) => secret.test(pasted)) || looksLikeSeed(pasted)) return "secret";
    if (VIEWING_KEY.test(pasted)) return "viewingKey";
  }

  const address = inOnePiece.replace(/\?.*$/, "");
  if (/^z?u1./i.test(address)) {
    const types = unifiedTypes(address);
    if (!types) return "broken";
    if (!types.has(SAPLING)) return "none";
    return types.has(ORCHARD) ? "mixed" : "sapling";
  }
  return FIRST_LETTERS.find(([start]) => start.test(address))?.[1] ?? "unknown";
}
