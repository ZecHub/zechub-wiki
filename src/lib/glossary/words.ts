import type { LibraryEntry } from "./library";
import spellings from "./spellings.json" with { type: "json" };

/**
 * How translated articles write a word when they don't write it like the translated Library. An empty
 * list means that the translated entry is about something else, so the word isn't explained there.
 */
const MORE: { [locale: string]: { [entry: string]: string[] } } = spellings;

/**
 * The entries of the Zcash Library that articles explain, and how English articles write them.
 *
 * Left out on purpose: everyday words ("Block", "Wallet"), entries that are lists of links
 * ("Blogs", "Events") and people or companies. An entry that the Library doesn't have yet is
 * simply not explained. It starts to work on the day somebody adds it there.
 */
const WORDS: { [entry: string]: readonly string[] } = {
  "Anonymity Set": ["anonymity set"],
  "Auto-shielding": ["auto-shielding", "auto-shield"],
  Blossom: ["Blossom"],
  Canopy: ["Canopy"],
  Crosslink: ["Crosslink"],
  Deshielding: ["deshielding", "deshield", "unshielding"],
  ECDSA: ["ECDSA"],
  "Encrypted Memos": ["encrypted memo", "memo field", "memo"],
  Equihash: ["Equihash"],
  "Fiat-Shamir": ["Fiat-Shamir"],
  "Formal Verification": ["formal verification"],
  "Founders Reward": ["founders reward", "founders' reward"],
  FROST: ["FROST"],
  "Full Node": ["full node"],
  Halo: ["Halo", "Halo 2", "Halo2"],
  Heartwood: ["Heartwood"],
  "HD Wallet": ["HD wallet", "hierarchical deterministic wallet"],
  Ironwood: ["Ironwood", "NU6.3"],
  JubJub: ["JubJub", "Jubjub"],
  librustzcash: ["librustzcash"],
  lightwalletd: ["lightwalletd"],
  Mempool: ["mempool"],
  "Merkle Tree": ["Merkle tree"],
  Multisignature: ["multisig", "multisignature", "multi-signature"],
  "Network Sustainability Mechanism (NSM)": ["network sustainability mechanism", "NSM"],
  "Note Commitment": ["note commitment"],
  "Note commitment tree": ["note commitment tree"],
  NU5: ["NU5"],
  NU6: ["NU6"],
  NU7: ["NU7"],
  NU8: ["NU8"],
  Nullifier: ["nullifier"],
  "Oblivious Synchronization": ["oblivious synchronization", "oblivious sync"],
  Orchard: ["Orchard"],
  Overwinter: ["Overwinter"],
  "PCD (Proof-Carrying Data)": ["proof-carrying data", "PCD"],
  "PIR (Private Information Retrieval)": ["private information retrieval", "PIR"],
  "Quantum Recoverability": ["quantum recoverability"],
  "Recovery Phrase": ["recovery phrase", "seed phrase", "secret passphrase"],
  Sapling: ["Sapling"],
  "Selective Disclosure": ["selective disclosure"],
  "Shielded Address": ["shielded address", "z-address", "z-addr", "zaddr"],
  "Shielded Transaction": ["shielded transaction"],
  "Sol/s": ["Sol/s"],
  "Spending Key": ["spending key"],
  Sprout: ["Sprout"],
  Tachyon: ["Tachyon"],
  TAZ: ["TAZ"],
  Testnet: ["testnet"],
  "Trailing Finality Layer (TFL)": ["trailing finality layer", "TFL"],
  "Transaction Expiry": ["transaction expiry", "expiry height"],
  "Transparent Address": ["transparent address", "t-address", "t-addr", "taddr"],
  "Transparent Transaction": ["transparent transaction"],
  "Trusted Setup": ["trusted setup"],
  Turnstile: ["turnstile"],
  "Unified Address": ["unified address"],
  "Viewing Key": ["viewing key", "view key"],
  "Z3 stack": ["Z3 stack"],
  Zaino: ["Zaino"],
  Zakura: ["Zakura"],
  Zallet: ["Zallet"],
  Zatoshi: ["zatoshi"],
  zcashd: ["zcashd"],
  Zebra: ["Zebra", "zebrad"],
  Zerocash: ["Zerocash"],
  "Zero-Knowledge Proof": ["zero-knowledge proof", "ZKP"],
  ZIP: ["ZIP"],
  "zk-SNARKs": ["zk-SNARK", "zkSNARK", "SNARK"],
  "ZSA (Zcash Shielded Assets)": ["Zcash shielded assets", "ZSA"],
};

const links = (markdown: string) => [...markdown.matchAll(/\]\((https?:[^)\s]+)/g)].map(([, url]) => url);

/**
 * Which translated entry belongs to which English one. Translations are made from the English page
 * and can lag behind it. Within a letter with as many rows as in English the place decides.
 * Otherwise only an entry with the same name counts: no explanation is better than a wrong one.
 */
export function alignLibrary(english: LibraryEntry[], translated: LibraryEntry[]): Map<string, LibraryEntry> {
  const under = (entries: LibraryEntry[], letter: string) => entries.filter((entry) => entry.letter === letter);
  const pairs = english.flatMap((entry): [string, LibraryEntry][] => {
    const here = under(english, entry.letter);
    const there = under(translated, entry.letter);
    const other = here.length === there.length ? there[here.indexOf(entry)] : there.find(({ term }) => term === entry.term);
    if (!other) return [];
    const [ours, theirs] = [links(entry.definition), links(other.definition)];
    if (ours.length + theirs.length > 0 && !ours.some((url) => theirs.includes(url))) return [];
    return [[entry.term, other]];
  });
  return new Map(pairs);
}

/** "公開型アドレス（Transparent Address）" has two names: the translated one and the English one. */
const namesOf = (term: string) => [term.replace(/\s*[(（].*$/, ""), ...[...term.matchAll(/[(（]([^()（）]+)[)）]/g)].map(([, inside]) => inside)];

/** Every spelling to look for in one language, by the name of the English entry. */
export function formsFor(locale: string, english: LibraryEntry[], translated: LibraryEntry[]): { [entry: string]: string[] } {
  const aligned = alignLibrary(english, translated);
  const entries = new Set(english.map(({ term }) => term));
  return Object.fromEntries(
    Object.entries(WORDS).flatMap(([entry, ours]) => {
      const found = aligned.get(entry);
      const more = MORE[locale]?.[entry];
      if (!found || more?.length === 0) return [];
      if (locale === "en") return [[entry, [...ours]]];
      const theirs = namesOf(found.term)
        // "ZSA (Zcash)" is no reason to explain every "Zcash" as ZSA.
        .filter((name) => name.length > 1 && (name === entry || !entries.has(name)))
        .map((name) => (namesOf(entry).includes(name) || /\s/.test(name) ? name : name.toLocaleLowerCase(locale)));
      const known = new Set(ours.map((name) => name.toLowerCase()));
      return [[entry, [...ours, ...theirs.filter((name) => !known.has(name.toLowerCase())), ...(more ?? [])]]];
    }),
  );
}
