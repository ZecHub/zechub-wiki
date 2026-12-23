/** @jest-environment node */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bech32m } from 'bech32';
import { f4jumble } from '../f4jumble';
import { addressNotices, readRevision2Address } from '../unifiedAddress';

// Official vectors: github.com/zcash/zcash-test-vectors/blob/master/test-vectors/json/unified_address_r2.json
const [, header, ...rows] = JSON.parse(readFileSync(join(__dirname, 'vectors', 'unified_address_r2.json'), 'utf8'));
const cols: string[] = header[0].split(', ');
const vectors = rows.map((r: unknown[]) => Object.fromEntries(cols.map((c, k) => [c, r[k]]))) as Record<string, any>[];

const P2PKH = '7bb83570b8fae146e03c5331a020b1e0892f631d';
const ORCHARD = vectors.find((v) => v.orchard_raw_addr)!.orchard_raw_addr;
const SAPLING = vectors.find((v) => v.sapling_raw_addr)!.sapling_raw_addr;
const EXPIRY_TIME = '80ea306a00000000'; // 1781590656, little-endian

/** Encodes a ZIP 316 Unified Address, for cases the official vectors don't include. */
function buildAddress(hrp: string, items: Array<[typecode: number, valueHex: string]>, padding = hrp): string {
  const pad = new Uint8Array(16);
  pad.set(new TextEncoder().encode(padding));
  const body = items.flatMap(([typecode, hex]) => [typecode, hex.length / 2, ...Buffer.from(hex, 'hex')]);
  return bech32m.encode(hrp, bech32m.toWords(f4jumble(Uint8Array.from([...body, ...pad]))), 2000);
}

/** The first mainnet receiver in zcash-test-vectors zip_0333.json. */
const PQ_RECEIVER = '01198acbcfdde71dd5f75de93181ae31f614872522646523a10cced7edfbb85f40';

describe('Revision 2 Unified Addresses', () => {
  it.each(vectors.map((v, i) => [i, v]))('official vector %i: receivers and expiry', (_i, v: any) => {
    expect(readRevision2Address(v.unified_addr)).toEqual({
      network: 'mainnet',
      shieldedOnly: v.unified_addr.startsWith('zu1'),
      receivers: [
        v.p2pkh_bytes && 'p2pkh',
        v.p2sh_bytes && 'p2sh',
        v.sapling_raw_addr && 'sapling',
        v.orchard_raw_addr && 'orchard',
      ].filter(Boolean),
      expiryHeight: v.expiry_height ?? undefined,
      expiryTime: v.expiry_time ?? undefined,
      unknown: [],
    });
  });

  it('finds a post-quantum receiver only when the address carries one', () => {
    expect(readRevision2Address(buildAddress('tu', [[0x04, PQ_RECEIVER]]))?.receivers).toEqual(['pq']);
    expect(readRevision2Address(buildAddress('tu', [[0x03, ORCHARD], [0x04, PQ_RECEIVER]]))?.receivers).toEqual(['orchard', 'pq']);
  });

  it.each([
    ['tutest', 'testnet'],
    ['turegtest', 'regtest'],
  ])('reads the network of %s', (hrp, network) => {
    expect(readRevision2Address(buildAddress(hrp, [[0x03, ORCHARD]]))?.network).toBe(network);
  });

  it('reads the shortest valid address, a tu with one P2PKH receiver', () => {
    expect(readRevision2Address(buildAddress('tu', [[0x00, P2PKH]]))?.receivers).toEqual(['p2pkh']);
  });

  it.each<[string, string, Array<[number, string]>]>([
    ['zu with a P2PKH receiver', 'zu', [[0x00, P2PKH], [0x03, ORCHARD]]],
    ['zu with a post-quantum receiver', 'zu', [[0x03, ORCHARD], [0x04, PQ_RECEIVER]]],
    ['post-quantum next to P2PKH', 'tu', [[0x00, P2PKH], [0x04, PQ_RECEIVER]]],
    ['post-quantum next to Sapling', 'tu', [[0x02, SAPLING], [0x04, PQ_RECEIVER]]],
    ['P2PKH next to P2SH', 'tu', [[0x00, P2PKH], [0x01, P2PKH], [0x03, ORCHARD]]],
    ['a receiver of the wrong length', 'tu', [[0x03, ORCHARD.slice(2)]]],
    ['an expiry height of the wrong length', 'tu', [[0x03, ORCHARD], [0xe0, '0000']]],
    ['the same receiver twice', 'tu', [[0x03, ORCHARD], [0x03, ORCHARD]]],
    ['items out of order', 'tu', [[0x03, ORCHARD], [0x00, P2PKH]]],
  ])('refuses %s', (_name, hrp, items) => {
    expect(readRevision2Address(buildAddress(hrp, items))).toBeNull();
  });

  it('lists the items it does not know instead of dropping them', () => {
    const address = buildAddress('tu', [[0x03, ORCHARD], [0x05, 'aabb'], [0xc5, 'aabb'], [0xe5, 'aabb']]);
    expect(readRevision2Address(address)).toMatchObject({ receivers: ['orchard'], unknown: [0x05, 0xc5, 0xe5] });
  });

  it('refuses an address whose prefix was changed to another network', () => {
    expect(readRevision2Address(buildAddress('tu', [[0x03, ORCHARD]], 'tutest'))).toBeNull();
  });

  it('refuses an address that is damaged, has no receiver, or is not Revision 2', () => {
    const good = vectors[0].unified_addr as string;
    expect(readRevision2Address(good.slice(0, -1) + (good.endsWith('q') ? 'p' : 'q'))).toBeNull();
    expect(readRevision2Address(buildAddress('tu', [[0xc0, '00'.repeat(20)], [0xe0, '01000000'], [0xe1, EXPIRY_TIME]]))).toBeNull();
    expect(readRevision2Address(buildAddress('u', [[0x03, ORCHARD]]))).toBeNull();
    expect(readRevision2Address('t1V9mnyk5Z5cTNMCkLbaDwSskgJZucTLdgW')).toBeNull();
    expect(readRevision2Address('')).toBeNull();
  });
});

describe('addressNotices', () => {
  const notices = (...items: Array<[number, string]>) => addressNotices(buildAddress('zu', [[0x03, ORCHARD], ...items]));

  it('gives both limits when an address has both', () => {
    expect(notices([0xe0, '80f0fa02'], [0xe1, '8007bff400000000'])).toEqual([
      {
        blocked: false,
        message: 'This address expires after block 50,000,000 or on 13 February 2100. Wallets must not pay it after that.',
      },
    ]);
  });

  it('blocks an address when either limit has passed', () => {
    const byHeight = 'This address expired after block 1,000,000, so wallets must not pay it. Ask for a new one.';
    const byTime = 'This address expired on 1 July 2026, so wallets must not pay it. Ask for a new one.';
    expect(notices([0xe0, '40420f00'])).toEqual([{ blocked: true, message: byHeight }]);
    expect(notices([0xe0, '40420f00'], [0xe1, '8007bff400000000'])).toEqual([{ blocked: true, message: byHeight }]);
    expect(notices([0xe0, '80f0fa02'], [0xe1, '8058446a00000000'])).toEqual([{ blocked: true, message: byTime }]);
  });

  it('does not call an address expired while the chain may still be before its block', () => {
    jest.useFakeTimers({ now: new Date('2026-12-17T03:33:10Z') }); // NU8 activated here, at block 3,685,000.
    try {
      expect(notices([0xe0, '88393800'])).toEqual([ // Block 3,684,744: passed, but within the estimate's error.
        { blocked: false, message: 'This address expires after block 3,684,744. Wallets must not pay it after that.' },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('gives only the block on testnet, whose height it cannot estimate', () => {
    expect(addressNotices(buildAddress('zutest', [[0x03, ORCHARD], [0xe0, '40420f00']]))).toEqual([
      { blocked: false, message: 'This address expires after block 1,000,000. Wallets must not pay it after that.' },
    ]);
  });

  it('blocks an address with an unknown item that wallets must understand', () => {
    expect(notices([0xe5, 'aabb'])).toEqual([
      { blocked: true, message: "This address has a required item (type 0xe5) that this tool doesn't know, so it can't be used here." },
    ]);
    expect(notices([0xc5, 'aabb'])).toEqual([]);
  });

  it('says nothing about a time too far away to be a date', () => {
    expect(notices([0xe1, 'ffffffffffffffff'])).toEqual([]);
  });

  it('says nothing for an address without an expiry', () => {
    expect(notices()).toEqual([]);
    expect(addressNotices('t1V9mnyk5Z5cTNMCkLbaDwSskgJZucTLdgW')).toEqual([]);
  });
});
