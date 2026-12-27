// NU8, Explained Simply (zcash-tech/nu8). The source (status of 16 Dec 2026) still says activation
// is pending: "due for activation", "No Mainnet activation date is set yet", "no Mainnet date".
// NU8 activated on Mainnet at block 3,685,000 on 17 December 2026 (Testnet: 4,726,000 on 11 December;
// block 3,685,000 mined 03:33 UTC per Blockchair). Facts follow ZIP 280 and the Zcash Evolution data.
// Every replacement must match exactly, otherwise the original markdown is returned untouched.
const EDITS: [string, string][] = [
  ["> **Status as of December 16, 2026:** NU8 is due for activation at block height 3,685,000. [ZIP 280](https://zips.z.cash/zip-0280) has Draft status. ",
   "> **Activated.** NU8 went live on Mainnet at block height **3,685,000** on 17 December 2026 ([ZIP 280](https://zips.z.cash/zip-0280)). It activated on Testnet earlier, at height **4,726,000** (11 December 2026)."],
  ["- NU8 is the next Zcash [network upgrade](/start-here/network-upgrades). Its job is to prepare Zcash for quantum computers.",
   "- NU8 is the newest Zcash [network upgrade](/start-here/network-upgrades), activated at block 3,685,000 on 17 December 2026. Its job is to prepare Zcash for quantum computers."],
  ["- Blocks stay at 25 seconds. No Mainnet activation date is set yet.",
   "- Blocks stay at 25 seconds. NU8 activated on Mainnet at block 3,685,000 on 17 December 2026."],
  ["- It has no Mainnet date. The activation height will be set in ZIP 280 once the specs are final.",
   "- It activated on Mainnet at block 3,685,000 (17 December 2026), on Testnet at 4,726,000 (11 December)."],
  ["Right now, nothing. When a wallet update with NU8 support is out and the activation height is set:",
   "NU8 is live. Once your wallet ships NU8 support:"],
];

export function rewriteNu8Guide(original: string): string {
  if (!/^# NU8, Explained Simply\s*$/im.test(original)) return original;
  let text = original;
  for (const [from, to] of EDITS) {
    if (!text.includes(from)) return original;
    text = text.replace(from, to);
  }
  return text;
}
