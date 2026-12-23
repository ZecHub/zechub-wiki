/*
 * F4Jumble (ZIP 316), the unkeyed 4-round Feistel construction applied to the
 * raw encoding of Unified Addresses and Viewing Keys before Bech32m encoding.
 */
import { blake2b } from '@noble/hashes/blake2.js';

const L_H = 64;
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

function H(i: number, u: Uint8Array, len: number) {
  const p = new Uint8Array(16);
  p.set(ascii('UA_F4Jumble_H'));
  p[13] = i;
  return blake2b(u, { dkLen: len, personalization: p });
}

function G(i: number, u: Uint8Array, len: number) {
  const out = new Uint8Array(Math.ceil(len / L_H) * L_H);
  const p = new Uint8Array(16);
  p.set(ascii('UA_F4Jumble_G'));
  p[13] = i;
  for (let j = 0; j * L_H < len; j++) {
    p[14] = j & 0xff;
    p[15] = j >> 8;
    out.set(blake2b(u, { dkLen: L_H, personalization: p }), j * L_H);
  }
  return out.subarray(0, len);
}

function xor(a: Uint8Array, b: Uint8Array) {
  return a.map((v, k) => v ^ b[k]);
}

function rounds(m: Uint8Array, inverse: boolean) {
  if (m.length < 38 || m.length > 4194368) throw new Error('Invalid encoded length');
  const lL = Math.min(L_H, m.length >> 1);
  const lR = m.length - lL;
  let left = m.subarray(0, lL);
  let right = m.subarray(lL);
  // Forward: G0, H0, G1, H1. Inverse: H1, G1, H0, G0.
  const order = inverse ? [1, 0] : [0, 1];
  for (const i of order) {
    if (inverse) {
      left = xor(left, H(i, right, lL));
      right = xor(right, G(i, left, lR));
    } else {
      right = xor(right, G(i, left, lR));
      left = xor(left, H(i, right, lL));
    }
  }
  const out = new Uint8Array(m.length);
  out.set(left);
  out.set(right, lL);
  return out;
}

export const f4jumble = (m: Uint8Array) => rounds(m, false);
export const f4jumbleInv = (m: Uint8Array) => rounds(m, true);
