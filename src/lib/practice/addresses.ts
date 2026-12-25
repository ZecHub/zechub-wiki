// Addresses for practice only. They start like real ones, but every one of them
// contains a character that a real address can't have: "0" in t1 (Base58 has no
// zero), "i" in u1 and zs1 (Bech32 has no i). So no wallet accepts them, and no
// real ZEC can be sent to them by mistake.

export const ADDRESSES = {
  you: "u1practiceyxx823p4znzylzj4ytsmnpxlyaqpadk6jsxrpn98gue70cce2js72m5qsmwrufyzfl20255equml2yl26gwqu8snt2",
  youPublic: "t1practice0h13r4wVxM5n9nxJq6H2K2jGM",
  ana: "u1practicedzackz6qhexngwt2fv44acftk2sgxnm6gadxj0993w0env80hd3nz9upp4szmdurv6y4s48ygsynp28qjwtm9ys9xm",
  shop: "t1practice0yLzaYBBWEcMwFxQV7JGQqg59",
  ben: "zs1practice2qw0wnzv752kf2cnx5ekysnr5mjrqlqr7vmzwspuf60ygetjys22q47yp2yj00sc005",
  exchange: "t1practice0mEwMAGyKnvZ1istrgtW6m1HX",
} as const;

/** Other people whose payments also show up on the pretend chain. */
export const STRANGERS = [
  "t1practice02ZdeKnAsVudvhEBzcAQ8N7S3",
  "t1practice02xcQfFzaz8mz8D1GxzqZQjog",
  "t1practice0TBpRLmr9V1NDw6wVtdhezbYt",
  "t1practice01TBxbSUYCEDZhkYxv5rGfiyf",
  "t1practice0wBn9bzyLmue4g5zvL3FjqjYY",
  "t1practice095CnP1y9zy7i6XM4FatZw9ak",
  "t1practice0vkjMKdXFk9gQNUnvLqBdiF8y",
  "t1practice0G213h9mT2afL79EwAkNM1Pbc",
] as const;

export const ALL_PRACTICE_ADDRESSES: readonly string[] = [
  ...Object.values(ADDRESSES),
  ...STRANGERS,
];

/** The start and the end, the way wallets and block explorers shorten them. */
export function shortAddress(address: string): string {
  return `${address.slice(0, address.indexOf("practice") + 8)}…${address.slice(-4)}`;
}
