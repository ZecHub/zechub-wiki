/** @jest-environment node */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bech32, bech32m } from 'bech32';
import { blake2b } from '@noble/hashes/blake2.js';
import { f4jumble, f4jumbleInv } from '../f4jumble';
import { inspectViewingKey, ViewingKeyError } from '../viewingKey';

// Official vectors: github.com/zcash/zcash-test-vectors/tree/master/test-vectors/json
function vectors(name: string) {
  const [, header, ...rows] = JSON.parse(readFileSync(join(__dirname, 'vectors', `${name}.json`), 'utf8'));
  const cols: string[] = header[0].split(', ');
  return rows.map((r: unknown[]) => Object.fromEntries(cols.map((c, k) => [c, r[k]]))) as Record<string, any>[];
}
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const unhex = (h: string) => Uint8Array.from(Buffer.from(h, 'hex'));

function expectItems(key: string, want: Array<[number, string | null]>) {
  const r = inspectViewingKey(key);
  const got = r.components.map((c) => [c.typecode, hex(c.bytes)]);
  expect(got).toEqual(want.filter(([, b]) => b !== null));
  return r;
}

describe('F4Jumble (f4jumble.json)', () => {
  const tv = vectors('f4jumble');
  it.each(tv.map((v, i) => [i, v]))('vector %i both directions', (_i, v: any) => {
    expect(hex(f4jumble(unhex(v.normal)))).toBe(v.jumbled);
    expect(hex(f4jumbleInv(unhex(v.jumbled)))).toBe(v.normal);
  });
});

describe('F4Jumble long (f4jumble_long.json)', () => {
  it.each(vectors('f4jumble_long').map((v) => [v.length, v]))('length %i', (len, v: any) => {
    const m = Uint8Array.from({ length: len as number }, (_, k) => k & 0xff);
    const j = f4jumble(m);
    expect(hex(blake2b(j))).toBe(v.jumbled_hash);
    expect(f4jumbleInv(j)).toEqual(m);
  }, 60_000);
});

describe('UFVK revision 0 (unified_full_viewing_keys.json)', () => {
  it.each(vectors('unified_full_viewing_keys').map((v, i) => [i, v]))('vector %i', (_i, v: any) => {
    const r = expectItems(v.unified_fvk, [
      [0x00, v.t_key_bytes], [0x02, v.sapling_fvk_bytes], [0x03, v.orchard_fvk_bytes], [v.unknown_fvk_typecode, v.unknown_fvk_bytes],
    ]);
    expect([r.kind, r.network, r.revision]).toEqual(['ufvk', 'mainnet', 0]);
  });
});

describe('UIVK revision 0 (unified_incoming_viewing_keys.json)', () => {
  it.each(vectors('unified_incoming_viewing_keys').map((v, i) => [i, v]))('vector %i', (_i, v: any) => {
    const r = expectItems(v.unified_ivk, [
      [0x00, v.t_key_bytes], [0x02, v.sapling_ivk_bytes], [0x03, v.orchard_ivk_bytes], [v.unknown_ivk_typecode, v.unknown_ivk_bytes],
    ]);
    expect([r.kind, r.network, r.revision]).toEqual(['uivk', 'mainnet', 0]);
  });
});

describe('UFVK + UIVK revision 2 (unified_viewing_keys_r2.json)', () => {
  const le = (n: number | null, size: number) =>
    n === null ? null : hex(Uint8Array.from({ length: size }, (_, k) => Math.floor(n / 256 ** k) % 256));
  it.each(vectors('unified_viewing_keys_r2').map((v, i) => [i, v]))('vector %i', (_i, v: any) => {
    const meta: Array<[number, string | null]> = [[0xe0, le(v.expiry_height, 4)], [0xe1, le(v.expiry_time, 8)]];
    const f = expectItems(v.unified_fvk, [
      [0x00, v.t_p2pkh_fvk_bytes], [0x01, v.p2sh_fvk_bytes], [0x02, v.sapling_fvk_bytes], [0x03, v.orchard_fvk_bytes], ...meta,
    ]);
    const i = expectItems(v.unified_ivk, [
      [0x00, v.t_p2pkh_ivk_bytes], [0x01, v.p2sh_ivk_bytes], [0x02, v.sapling_ivk_bytes], [0x03, v.orchard_ivk_bytes], ...meta,
    ]);
    expect([f.kind, f.revision, i.kind, i.revision]).toEqual(['ufvk', 2, 'uivk', 2]);
  });
});

describe('Sapling extended FVK (ZIP 32)', () => {
  const rows = [...vectors('sapling_zip32'), ...vectors('sapling_zip32_hard')];
  it.each(rows.map((v, i) => [i, v]))('sapling_zip32 xfvk %i encoded as zxviews', (_i, v: any) => {
    const r = inspectViewingKey(bech32.encode('zxviews', bech32.toWords(unhex(v.xfvk)), 1000));
    expect(hex(r.components[0].bytes)).toBe(v.ak + v.nk + v.ovk + v.dk);
    expect(r.kind).toBe('sapling-extfvk');
  });
  const lrz = JSON.parse(readFileSync(join(__dirname, 'vectors', 'librustzcash_encoding.json'), 'utf8'));
  it.each(lrz.sapling_extfvk.map((s: string) => [s]) as [string][])('librustzcash string %s', (s: string) => {
    const r = inspectViewingKey(s);
    expect(r.network).toBe(s.startsWith('zxviews') ? 'mainnet' : s.includes('regtest') ? 'regtest' : 'testnet');
    expect(r.zip32).toEqual({ depth: 0, childIndex: 0, hardened: false, parentTag: '00000000' });
  });
  it.each(lrz.sapling_extsk.map((s: string) => [s]) as [string][])('spending key %s is refused', (s: string) => {
    expect(() => inspectViewingKey(s)).toThrow(/SPENDING key/);
  });
});

describe('rejections', () => {
  const ufvk = vectors('unified_full_viewing_keys')[0].unified_fvk as string;
  const err = (s: string) => {
    try {
      inspectViewingKey(s);
    } catch (e) {
      expect(e).toBeInstanceOf(ViewingKeyError);
      return (e as Error).message;
    }
    throw new Error('accepted');
  };
  // Build a UVK from raw TLV bytes, padded with `padHrp`.
  const build = (hrp: string, tlv: number[], padHrp = hrp) => {
    const pad = new Uint8Array(16);
    pad.set(new TextEncoder().encode(padHrp));
    return bech32m.encode(hrp, bech32m.toWords(f4jumble(Uint8Array.from([...tlv, ...pad]))), 8192);
  };
  const sapling = [0x02, 64, ...new Array(64).fill(7)];
  const orchard = [0x03, 64, ...new Array(64).fill(9)];

  it('a hand-built UIVK decodes', () => expect(inspectViewingKey(build('uivk', [...sapling, ...orchard])).components).toHaveLength(2));
  it('bad checksum', () => expect(err(ufvk.slice(0, -1) + (ufvk.endsWith('q') ? 'p' : 'q'))).toMatch(/Checksum/));
  it('wrong padding', () => expect(err(build('uivk', sapling, 'uivktest'))).toMatch(/Padding/));
  it('out of order', () => expect(err(build('uivk', [...orchard, ...sapling]))).toMatch(/out of order/));
  it('wrong length', () => expect(err(build('uivk', [0x02, 63, ...new Array(63).fill(7)]))).toMatch(/expected 64/));
  it('rev 0 with MUST-understand metadata', () => expect(err(build('uivk', [...sapling, 0xe0, 4, 1, 0, 0, 0]))).toMatch(/MUST-understand/));
  it('rev 0 transparent-only', () => expect(err(build('uivk', [0x00, 65, ...new Array(65).fill(2)]))).toMatch(/Sapling or Orchard/));
  it('rev 2 unknown MUST-understand', () => expect(err(build('uvi', [...sapling, 0xe5, 1, 0]))).toMatch(/Unsupported/));
  it('address', () => expect(err('u1qpatys4zruk99pg59gcscrt7y6akvl9vrhcfyhm9yxvxz7h87q6n8cgrzzpe9zru68uq39uhmlpp5uefxu0su5uqyqfe5zp3tycn0ecl')).toMatch(/address/));
  it('xprv', () => expect(err('xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi')).toMatch(/SPENDING/));
  it('WIF', () => expect(err('L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ')).toMatch(/SPENDING/));
  it('seed phrase', () => expect(err('abandon '.repeat(23) + 'art')).toMatch(/SEED PHRASE/));
  it('garbage', () => expect(err('hello world')).toMatch(/Not a recognised/));
});
