/*
 * VIEWING KEY INSPECTOR
 * Decodes Zcash viewing keys entirely in the browser, without any network call:
 *  - Unified Full / Incoming Viewing Keys (ZIP 316: bech32m + F4Jumble),
 *    Revision 0 (uview / uivk) and Revision 2 (uvf / uvi)
 *  - Sapling extended full viewing keys (ZIP 32: zxviews...)
 * It checks structure only (encoding, checksum, padding, item order and lengths);
 * it does not check that the key bytes are valid curve points.
 */
import { bech32, bech32m } from 'bech32';
import { f4jumbleInv } from './f4jumble';

export type Network = 'mainnet' | 'testnet' | 'regtest';
export type KeyKind = 'ufvk' | 'uivk' | 'sapling-extfvk';

export interface KeyComponent {
  typecode: number | null; // null for a standalone Sapling key
  name: string;
  length: number;
  bytes: Uint8Array;
  sees: string;
}

export interface KeyInspection {
  network: Network;
  kind: KeyKind;
  label: string;
  revision?: 0 | 2;
  components: KeyComponent[];
  summary: string;
  zip32?: { depth: number; childIndex: number; hardened: boolean; parentTag: string };
}

export class ViewingKeyError extends Error {
  constructor(message: string, public readonly danger = false) {
    super(message);
  }
}

// ---------- Unified viewing keys (ZIP 316) ----------

const UVK_HRPS: Record<string, { kind: 'ufvk' | 'uivk'; network: Network; revision: 0 | 2 }> = {
  uview: { kind: 'ufvk', network: 'mainnet', revision: 0 },
  uviewtest: { kind: 'ufvk', network: 'testnet', revision: 0 },
  uivk: { kind: 'uivk', network: 'mainnet', revision: 0 },
  uivktest: { kind: 'uivk', network: 'testnet', revision: 0 },
  uvf: { kind: 'ufvk', network: 'mainnet', revision: 2 },
  uvftest: { kind: 'ufvk', network: 'testnet', revision: 2 },
  uvi: { kind: 'uivk', network: 'mainnet', revision: 2 },
  uvitest: { kind: 'uivk', network: 'testnet', revision: 2 },
};

const SAPLING_EXTFVK_HRPS: Record<string, Network> = {
  zxviews: 'mainnet',
  zxviewtestsapling: 'testnet',
  zxviewregtestsapling: 'regtest',
};

const ADDRESS_HRPS = ['u', 'utest', 'zu', 'zutest', 'tu', 'tutest', 'zs', 'ztestsapling', 'zregtestsapling', 'tex', 'textest'];

const MAX_LEN = 8192;

const LENGTHS = {
  ufvk: { 0x00: 65, 0x02: 128, 0x03: 96 } as Record<number, number>,
  uivk: { 0x00: 65, 0x02: 64, 0x03: 64 } as Record<number, number>,
};

const SEES = {
  ufvk: {
    0x00: 'All transparent addresses of the account (receiving and change) and every transparent payment in or out.',
    0x01: 'All transparent multisig addresses of this policy (receiving and change) and every payment in or out.',
    0x02: 'Incoming and outgoing Sapling payments: amounts, memos, recipients, and when funds are spent. Cannot spend.',
    0x03: 'Incoming and outgoing Orchard/Ironwood payments: amounts, memos, recipients, and when funds are spent. Cannot spend.',
  } as Record<number, string>,
  uivk: {
    0x00: 'Transparent receiving addresses of the account and payments into them. Not change addresses.',
    0x01: 'Transparent multisig receiving addresses of this policy and payments into them. Not change addresses.',
    0x02: 'Incoming Sapling payments only: amounts and memos. Cannot see outgoing payments or when funds are spent.',
    0x03: 'Incoming Orchard/Ironwood payments only: amounts and memos. Cannot see outgoing payments or when funds are spent.',
  } as Record<number, string>,
};

const NAMES: Record<number, string> = {
  0x00: 'Transparent (P2PKH)',
  0x01: 'Transparent multisig (P2SH)',
  0x02: 'Sapling',
  0x03: 'Orchard/Ironwood',
  0xe0: 'Expiry height',
  0xe1: 'Expiry time',
};

export function readCompactSize(b: Uint8Array, pos: number): [number, number] {
  const first = b[pos];
  if (first === undefined) throw new ViewingKeyError('Truncated item');
  if (first < 0xfd) return [first, pos + 1];
  const size = first === 0xfd ? 2 : first === 0xfe ? 4 : 8;
  if (pos + 1 + size > b.length) throw new ViewingKeyError('Truncated item');
  let v = 0;
  for (let k = size - 1; k >= 0; k--) v = v * 256 + b[pos + 1 + k];
  const min = first === 0xfd ? 0xfd : first === 0xfe ? 0x10000 : 0x100000000;
  if (v < min || v > Number.MAX_SAFE_INTEGER) throw new ViewingKeyError('Non-canonical length encoding');
  return [v, pos + 1 + size];
}

export function readLE(b: Uint8Array) {
  let v = 0;
  for (let k = b.length - 1; k >= 0; k--) v = v * 256 + b[k];
  return v;
}

function describeP2sh(item: Uint8Array) {
  const [tlen, p] = readCompactSize(item, 0);
  const template = new TextDecoder().decode(item.subarray(p, p + tlen));
  const [nKeys, q] = readCompactSize(item, p + tlen);
  if (q + nKeys * 65 !== item.length) throw new ViewingKeyError('Malformed P2SH viewing key item');
  return `${template} with ${nKeys} key${nKeys === 1 ? '' : 's'}`;
}

function inspectUnified(hrp: string, words: number[]): KeyInspection {
  const meta = UVK_HRPS[hrp];
  let raw: Uint8Array;
  try {
    raw = f4jumbleInv(Uint8Array.from(bech32m.fromWords(words)));
  } catch {
    throw new ViewingKeyError('Invalid encoded length');
  }
  const pad = new Uint8Array(16);
  pad.set(Uint8Array.from(hrp, (c) => c.charCodeAt(0)));
  if (!raw.subarray(raw.length - 16).every((v, k) => v === pad[k])) {
    throw new ViewingKeyError('Padding check failed: the key is corrupted or was made for another network');
  }
  const body = raw.subarray(0, raw.length - 16);
  const components: KeyComponent[] = [];
  let pos = 0;
  let prev = -1;
  let hasTransparent = false;
  while (pos < body.length) {
    let typecode: number, len: number;
    [typecode, pos] = readCompactSize(body, pos);
    [len, pos] = readCompactSize(body, pos);
    if (pos + len > body.length) throw new ViewingKeyError('Truncated item');
    const item = body.subarray(pos, pos + len);
    pos += len;
    if (typecode <= prev) throw new ViewingKeyError('Items are out of order or duplicated');
    prev = typecode;

    const isMetadata = typecode >= 0xc0 && typecode <= 0xfc;
    const mustUnderstand = typecode >= 0xe0 && typecode <= 0xfc;
    if (mustUnderstand && meta.revision === 0) {
      throw new ViewingKeyError(`Invalid: Revision 0 key carries MUST-understand metadata 0x${typecode.toString(16)}`);
    }
    const known = typecode <= 0x03 && !(typecode === 0x01 && meta.revision === 0);
    if (known) {
      const want = LENGTHS[meta.kind][typecode];
      if (want !== undefined && len !== want) {
        throw new ViewingKeyError(`${NAMES[typecode]} item has ${len} bytes, expected ${want}`);
      }
      if (typecode <= 0x01) {
        if (hasTransparent) throw new ViewingKeyError('Both P2PKH and P2SH items present');
        hasTransparent = true;
      }
      let sees = SEES[meta.kind][typecode];
      if (typecode === 0x01) sees = `Policy ${describeP2sh(item)}. ${sees}`;
      components.push({ typecode, name: NAMES[typecode], length: len, bytes: item, sees });
    } else if (typecode === 0xe0 || typecode === 0xe1) {
      if (len !== (typecode === 0xe0 ? 4 : 8)) throw new ViewingKeyError(`${NAMES[typecode]} item has wrong length`);
      const v = readLE(item);
      const when = typecode === 0xe0 ? `block ${v}` : new Date(v * 1000).toISOString().replace('.000Z', 'Z');
      components.push({ typecode, name: NAMES[typecode], length: len, bytes: item, sees: `Key expires after ${when}. Grants no viewing access.` });
    } else if (mustUnderstand) {
      throw new ViewingKeyError(`Unsupported: required metadata 0x${typecode.toString(16)} is not known to this tool`);
    } else {
      components.push({
        typecode,
        name: isMetadata ? 'Unknown metadata' : 'Unknown key type',
        length: len,
        bytes: item,
        sees: 'Not recognised by this tool (future or experimental type); ignored as ZIP 316 requires.',
      });
    }
  }
  const shielded = components.some((c) => c.typecode === 0x02 || c.typecode === 0x03);
  const nonMeta = components.some((c) => c.typecode !== null && c.typecode < 0xc0);
  if (!nonMeta) throw new ViewingKeyError('Invalid: the key contains no viewing key items');
  if (meta.revision === 0 && !shielded) throw new ViewingKeyError('Invalid: a Revision 0 key must contain a Sapling or Orchard item');

  const full = meta.kind === 'ufvk';
  return {
    network: meta.network,
    kind: meta.kind,
    revision: meta.revision,
    label: full ? 'Unified Full Viewing Key' : 'Unified Incoming Viewing Key',
    components,
    summary: full
      ? 'Shows everything the wallet received and sent for the pools listed below. Cannot spend funds.'
      : 'Shows only funds received to the pools listed below. Cannot see what was sent, and cannot spend.',
  };
}

// ---------- Sapling extended full viewing key (ZIP 32) ----------

function inspectSaplingExtFvk(network: Network, words: number[]): KeyInspection {
  const b = Uint8Array.from(bech32.fromWords(words));
  if (b.length !== 169) throw new ViewingKeyError(`Sapling extended full viewing key has ${b.length} bytes, expected 169`);
  const childIndex = readLE(b.subarray(5, 9));
  const parentTag = Array.from(b.subarray(1, 5), (v) => v.toString(16).padStart(2, '0')).join('');
  return {
    network,
    kind: 'sapling-extfvk',
    label: 'Sapling Extended Full Viewing Key',
    components: [{ typecode: null, name: 'Sapling', length: 128, bytes: b.subarray(41), sees: SEES.ufvk[0x02] }],
    summary: 'Shows every Sapling payment this key received and sent. Cannot spend funds.',
    zip32: { depth: b[0], childIndex: childIndex & 0x7fffffff, hardened: childIndex >= 0x80000000, parentTag },
  };
}

// ---------- Entry point ----------

const SPENDING_WARNING = 'This is a SPENDING key. Anyone who sees it can take the funds. Never paste it anywhere.';

export function inspectViewingKey(input: string): KeyInspection {
  const s = input.trim();
  if (!s) throw new ViewingKeyError('Paste a viewing key');
  const lower = s.toLowerCase();

  if (
    lower.startsWith('secret-') ||
    /^[xt]prv/.test(s) ||
    /^S[KT][1-9A-HJ-NP-Za-km-z]{48,52}$/.test(s) ||
    /^[5KLc9][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(s)
  ) {
    throw new ViewingKeyError(SPENDING_WARNING, true);
  }
  if (/^([a-z]+\s+){11,23}[a-z]+$/.test(lower)) {
    throw new ViewingKeyError('This looks like a SEED PHRASE. It controls all your funds. Never paste it anywhere.', true);
  }
  if (/^ZiV[Kt]/.test(s)) throw new ViewingKeyError('This is a legacy Sprout viewing key; Sprout keys are not decoded here.');

  const sep = lower.lastIndexOf('1');
  const hrp = sep > 0 ? lower.slice(0, sep) : '';
  if (ADDRESS_HRPS.includes(hrp) || /^t[13m2][1-9A-HJ-NP-Za-km-z]{30,40}$/.test(s)) {
    throw new ViewingKeyError('This is a Zcash address, not a viewing key. Use the Address Decoder instead.');
  }
  if (s.length > MAX_LEN) throw new ViewingKeyError('Input is too long to be a viewing key');

  try {
    if (UVK_HRPS[hrp]) return inspectUnified(hrp, bech32m.decode(s, MAX_LEN).words);
    if (SAPLING_EXTFVK_HRPS[hrp]) return inspectSaplingExtFvk(SAPLING_EXTFVK_HRPS[hrp], bech32.decode(s, MAX_LEN).words);
  } catch (err) {
    if (err instanceof ViewingKeyError) throw err;
    throw new ViewingKeyError('Checksum or encoding error: the key is mistyped or truncated');
  }
  throw new ViewingKeyError('Not a recognised viewing key (expected uview, uivk, uvf, uvi or zxviews)');
}
