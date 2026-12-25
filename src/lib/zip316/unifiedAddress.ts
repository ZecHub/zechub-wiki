/*
 * Reads a ZIP 316 Revision 2 Unified Address (zu1..., tu1...) without a network
 * call: its network, its receivers and when it expires.
 *
 * The prefix alone doesn't say this. "zu" means shielded-only; "tu" means the
 * address may also have a transparent receiver, which can be post-quantum.
 */
import { bech32m } from 'bech32';
import { estimateHeight } from '../walletBirthday';
import { f4jumbleInv } from './f4jumble';
import { readCompactSize, readLE, type Network } from './viewingKey';

export type Receiver = 'p2pkh' | 'p2sh' | 'sapling' | 'orchard' | 'pq';

export interface Revision2Address {
  network: Network;
  /** True for the "zu" prefix, which can't carry a transparent receiver. */
  shieldedOnly: boolean;
  receivers: Receiver[];
  /** Wallets must not pay the address once the chain is past this block. */
  expiryHeight?: number;
  /** Wallets must not pay the address after this Unix time, in seconds. */
  expiryTime?: number;
  /** Typecodes of the items this module doesn't know. */
  unknown: number[];
}

export interface AddressNotice {
  /** True when the address must not be paid at all. */
  blocked: boolean;
  message: string;
}

const PREFIX = /^(zu|tu)(|test|regtest)1/;
const NETWORKS: Record<string, Network> = { '': 'mainnet', test: 'testnet', regtest: 'regtest' };
const RECEIVERS: Record<number, { name: Receiver; length: number }> = {
  0x00: { name: 'p2pkh', length: 20 },
  0x01: { name: 'p2sh', length: 20 },
  0x02: { name: 'sapling', length: 43 },
  0x03: { name: 'orchard', length: 43 },
  0x04: { name: 'pq', length: 33 },
};
const EXPIRY_HEIGHT = 0xe0;
const EXPIRY_TIME = 0xe1;
const MAX_LEN = 8192;
/** The last second a JavaScript Date can hold, about 270,000 years from now. */
const MAX_DATE = 8.64e12;
/**
 * A week of blocks. The tools have no node to ask, so the chain's height is an
 * estimate. 48 days after NU7 it was about 220 blocks too high.
 */
const HEIGHT_MARGIN = (7 * 86_400) / 25;

/** Metadata a wallet must understand before it may use the address. */
const mustUnderstand = (typecode: number) => typecode >= 0xe0 && typecode <= 0xfc;
const isMetadata = (typecode: number) => typecode >= 0xc0 && typecode <= 0xfc;

/** Null when the text is not a valid Revision 2 address. */
export function readRevision2Address(address: string): Revision2Address | null {
  const text = address.trim();
  const prefix = PREFIX.exec(text.toLowerCase());
  if (!prefix || text.length > MAX_LEN) return null;
  try {
    return parse(text, prefix[1] === 'zu', NETWORKS[prefix[2]]);
  } catch {
    return null;
  }
}

function parse(text: string, shieldedOnly: boolean, network: Network): Revision2Address | null {
  const { prefix: hrp, words } = bech32m.decode(text, MAX_LEN);
  const raw = f4jumbleInv(Uint8Array.from(bech32m.fromWords(words)));
  const end = raw.length - 16;
  const padding = String.fromCharCode(...raw.subarray(end));
  if (padding !== hrp.padEnd(16, '\0')) return null;

  const result: Revision2Address = { network, shieldedOnly, receivers: [], unknown: [] };
  let hasReceiver = false;
  let previous = -1;
  let pos = 0;
  while (pos < end) {
    let typecode: number, length: number;
    [typecode, pos] = readCompactSize(raw, pos);
    [length, pos] = readCompactSize(raw, pos);
    const item = raw.subarray(pos, pos + length);
    pos += length;
    if (pos > end || typecode <= previous) return null;
    previous = typecode;

    const receiver = RECEIVERS[typecode];
    if (receiver) {
      if (length !== receiver.length) return null;
      result.receivers.push(receiver.name);
    } else if (typecode === EXPIRY_HEIGHT) {
      if (length !== 4) return null;
      result.expiryHeight = readLE(item);
    } else if (typecode === EXPIRY_TIME) {
      if (length !== 8) return null;
      result.expiryTime = readLE(item);
    } else {
      result.unknown.push(typecode);
    }
    if (!isMetadata(typecode)) hasReceiver = true;
  }
  return hasReceiver && allowed(result) ? result : null;
}

const formatDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** What someone about to pay a Revision 2 address must know; empty for any other address. */
export function addressNotices(address: string): AddressNotice[] {
  const info = readRevision2Address(address);
  if (!info) return [];
  const required = info.unknown.find(mustUnderstand);
  if (required !== undefined) {
    const type = `0x${required.toString(16)}`;
    return [{ blocked: true, message: `This address has a required item (type ${type}) that this tool doesn't know, so it can't be used here.` }];
  }

  const { network, expiryHeight = Infinity, expiryTime = Infinity } = info;
  const now = Date.now() / 1000;
  const block = `after block ${expiryHeight.toLocaleString('en-US')}`;
  const day = expiryTime <= MAX_DATE ? `on ${formatDate(expiryTime)}` : '';
  let expired = '';
  if (expiryTime < now) expired = day;
  else if (network === 'mainnet' && expiryHeight < estimateHeight(now) - HEIGHT_MARGIN) expired = block;
  if (expired) {
    return [{ blocked: true, message: `This address expired ${expired}, so wallets must not pay it. Ask for a new one.` }];
  }
  const limits = [expiryHeight < Infinity ? block : '', day].filter(Boolean);
  if (limits.length === 0) return [];
  return [{ blocked: false, message: `This address expires ${limits.join(' or ')}. Wallets must not pay it after that.` }];
}

/** ZIP 316 and ZIP 273 rules on which receivers may share an address. */
function allowed({ shieldedOnly, receivers }: Revision2Address): boolean {
  const has = (name: Receiver) => receivers.includes(name);
  if (shieldedOnly && (has('p2pkh') || has('p2sh') || has('pq'))) return false;
  if (has('p2pkh') && has('p2sh')) return false;
  return !(has('pq') && (has('p2pkh') || has('p2sh') || has('sapling')));
}
