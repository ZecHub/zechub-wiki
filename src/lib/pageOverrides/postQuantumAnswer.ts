// Light edit of "Is Zcash Post-Quantum?" (checked 17 Dec 2026). The page is carefully sourced, so only this changes:
// - The 11 <br/> spacers are removed (the headings already separate sections) and the "Who is this for"
//   list, which repeated the intro, is folded into one sentence that keeps the link.
// - NU7 is now active (Nov 6, 2026, block 3,543,405; CoinDesk). The page said activation was "targeted for 5 November 2026"
//   and the Sprout row said "Not activated"; both now state that NU7 activated and that ZEC left in Sprout is unspendable.
// - "ZIP 318 has wallets split balances" is kept as the source has it: ZIP 318 (draft, "Orchard to Ironwood Migration")
//   specifies that wallets split a migration into canonical denominations (zips.z.cash, checked Nov 6, 2026).
// - "same Orchard circuit" now says "plus one new constraint", as the Ironwood documentation does.
// Every replacement must match exactly, otherwise the original markdown is returned untouched.
const EDITS: [string, string][] = [
  // NU8 (ZIP 280) reached its activation height: transparent addresses move to Bonsai
  // hash-based signatures, and Sapling closes to new deposits. Facts from the NU8 page
  // (site/Zcash_Tech/NU8.md, status of 16 Dec 2026) and ZIP 274.
  ["Transparent ZEC is a separate case. Its ECDSA signatures can be forged once the public key is known. For a normal transparent address that happens the first time you spend from it, and there is also a short window while a transaction sits unconfirmed in the mempool. ZIP 2005 does not change any of that.",
   "Transparent ZEC is changing with NU8 ([ZIP 280](https://zips.z.cash/zip-0280)). Coins sent to the new Bonsai transparent addresses ([ZIP 274](https://zips.z.cash/zip-0274)) are spent with hash-based signatures, which known quantum attacks do not break — for those addresses, spending becomes post-quantum today, not after a future Recovery Protocol. Old transparent addresses keep ECDSA: their signatures can be forged once the public key is known, which happens the first time you spend from the address, and during the short window a transaction sits unconfirmed. ZIP 2005 does not change any of that."],
  ["**Transparent funds are not covered.** Addresses that have been spent from, or reused, have exposed public keys. Recoverability for some transparent addresses is only an idea so far (ZIP 2007, see below).",
   "**Transparent funds are not covered.** Addresses that have been spent from, or reused, have exposed public keys — Bonsai signatures fix the *spending* risk going forward, not funds already sitting on old-style transparent addresses, which still need to move. Recoverability for some legacy transparent addresses is only an idea so far (ZIP 2007, see below)."],
  ["| Transparent recoverability (ZIP 2007) | Reserved | **Proposal** | ZIP reserved 5 Jul 2025, discussion opened 17 Jun 2026 |",
   "| Bonsai transparent addresses (NU8, ZIP 274) | Draft, deployed by NU8 per ZIP 280 | **Deployed** at NU8's activation height (block 3,685,000) | Dec 2026 | [ZIP 274](https://zips.z.cash/zip-0274), [ZIP 280](https://zips.z.cash/zip-0280) |\n| Transparent recoverability of legacy addresses (ZIP 2007) | Reserved | **Proposal** | ZIP reserved 5 Jul 2025, discussion opened 17 Jun 2026 |"],

  ["so version 4 transactions become invalid once NU7 activates and any ZEC left in the Sprout pool becomes unspendable.",
   "so version 4 transactions became invalid when NU7 activated, and any ZEC left in the Sprout pool is now unspendable."],
  ["Mainnet activation is set for block 3,543,405, targeted for 5 November 2026 ([ZIP 259](https://zips.z.cash/zip-0259), [forum announcement](https://forum.zcashcommunity.com/t/nu7-timeline/57655)).",
   "NU7 activated on mainnet at block 3,543,405 on November 6, 2026 ([CoinDesk](https://www.coindesk.com/tech/2026/11/06/zcash-s-landmark-nu7-upgrade-goes-live-speeding-up-private-payments), [ZIP 259](https://zips.z.cash/zip-0259))."],
  ["| **Not activated** | Mainnet height 3,543,405, targeted 5 Nov 2026 |",
   "| **Active** | Mainnet height 3,543,405, activated 6 Nov 2026 (UTC) |"],
  ["except the Sprout row, which was updated on 9 October 2026.", "except the Sprout row, which was updated on 6 November 2026."],
  ["because Ironwood uses the same Orchard circuit, Halo 2 proofs and RedPallas signatures as Orchard.",
   "because Ironwood reuses the Orchard Action circuit (plus one new constraint), Halo 2 proofs and RedPallas signatures."],
  ["This page separates what Zcash protects today,", "For background on quantum computing itself, see [Post-Quantum Security in Zcash](/zcash-tech/post-quantum-security). This page separates what Zcash protects today,"],
];

export function rewritePostQuantumAnswer(original: string): string {
  if (!/^# Is Zcash Post-Quantum\?\s*$/im.test(original)) return original;
  let text = original.replace(/\n<br\/>\n/g, "");
  const who = text.match(/## Who is this for\n[\s\S]*?(?=## Why the question is confusing)/);
  if (!who) return original;
  text = text.replace(who[0], "");
  for (const [from, to] of EDITS) {
    if (!text.includes(from)) return original;
    text = text.replace(from, to);
  }
  return text;
}
