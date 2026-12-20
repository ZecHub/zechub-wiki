// Network Upgrades (start-here/network-upgrades). The source still lists NU7 as "upcoming, targeted 5 Nov 2026". NU7
// activated on Mainnet at block 3,543,405 on 6 November 2026. NU8 (ZIP 280) activated on Mainnet at block
// 3,685,000 on 17 December 2026 (Testnet: 4,726,000 on 11 December); facts follow the NU8 page and ZIP 280. The NU7 scope below follows ZIP 259 (ZIPs 207 rev 2, 214 rev 3,
// 218, 235, 237, 2003, 2008; ZIP 233, 234, 226 and 227 are not part of it). The unverified source claims "remaining Sprout
// funds become unspendable" and "reissued ... starting ~February 2031" were replaced by the rules the ZIPs state (ZIP 218:
// no Sprout JoinSplits in blocks; ZIP 2003: version 4 transactions disallowed; ZIP 237: reissuance starts at block 8,939,664).
// If the page does not have the expected anchors, the original markdown is returned untouched.
const ROW_ANCHOR =
  "| [NU7](../zcash-tech/nu7) | November 6, 2026 | 3,543,405 | 77190ad9 | 25-second blocks (ZIP 218), NSM fee recycling (ZIP 235+237), Sprout retirement (ZIP 2003) |";
const ROW_NEW =
  ROW_ANCHOR + "\n" +
  "| [**NU8**](https://zips.z.cash/zip-0280) | December 17, 2026 | 3,685,000 | 42e13092 | Bonsai post-quantum signatures for transparent addresses (ZIP 274), v7 transaction format (ZIP 248), no new deposits into Sapling (ZIP 219) |";

const HOW = [
  "## How a network upgrade works",
  "",
  "- **Activation height.** Every upgrade switches on at a specific block height, so all nodes change rules at the same block. The calendar date is only an estimate of when that block arrives.",
  "- **Branch ID.** Each upgrade has a consensus branch ID that transactions are signed against, so a transaction made for one upgrade is not valid under another ([ZIP 200](https://zips.z.cash/zip-0200)).",
  "- **Node operators must upgrade.** A node that does not upgrade before activation keeps following the old rules and drops off the network. See [Full Nodes](/zcash-tech/full-nodes).",
  "- **Most users only update their wallet.** Wallet apps handle new transaction rules. Your funds and addresses stay the same.",
  "",
].join("\n");

const NU7 = [
  "## NU7",
  "",
  "NU7 activated on Mainnet at block **3,543,405** on 6 November 2026 ([ZIP 259](https://zips.z.cash/zip-0259)). Its consensus branch ID is `0x77190ad9`. To follow the chain after activation, a node needs Zebra 7.0.0 or later, or Zakura 1.7.0 or later.",
  "",
  "What NU7 deploys (ZIP 259):",
  "",
  "- **25-second blocks** ([ZIP 218](https://zips.z.cash/zip-0218)): a block every 25 seconds instead of 75, with a third of the reward per block. Daily issuance stays about the same.",
  "- **Fee removal and the Network Sustainability Mechanism** ([ZIP 235](https://zips.z.cash/zip-0235), [ZIP 237](https://zips.z.cash/zip-0237)): 60% of each block's transaction fees leave circulation and are tracked in a balance that is reissued through block rewards from block 8,939,664 onward.",
  "- **No more version 4 transactions** ([ZIP 2003](https://zips.z.cash/zip-2003)). Blocks also stop accepting Sprout JoinSplits (ZIP 218).",
  "- **Funding streams** ([ZIP 214](https://zips.z.cash/zip-0214) revision 3, [ZIP 2008](https://zips.z.cash/zip-2008)): the two development funding streams are extended to the post-NU7 third halving, and a new recipient is added to the Zcash Community Grants stream.",
  "- Shielded action limits per block and a wider difficulty averaging window (17 to 102 blocks).",
  "",
  "NU7 does not include [Zcash Shielded Assets](/zcash-tech/zcash-shielded-assets): ZIP 259 does not list ZIP 226 or ZIP 227. For the numbers behind the new block schedule, see [Zcash Monetary Policy](/start-here/zcash-monetary-policy).",
  "",
].join("\n");

const NU8 = [
  "## NU8",
  "",
  "NU8 activated on Mainnet at block **3,685,000** on 17 December 2026 ([ZIP 280](https://zips.z.cash/zip-0280)). Its consensus branch ID is `0x42E13092`. It went live on public Testnet earlier, at height **4,726,000** (11 December 2026).",
  "",
  "What NU8 deploys (ZIP 280):",
  "",
  "- **Bonsai transparent addresses** ([ZIP 273](https://zips.z.cash/zip-0273), [ZIP 274](https://zips.z.cash/zip-0274)): transparent coins sent to the new address kind are spent with hash-based signatures, which known quantum attacks do not break. Old transparent addresses keep working as they are today.",
  "- **No new value into Sapling** ([ZIP 219](https://zips.z.cash/zip-0219)): the pool becomes exit-only. Existing Sapling coins stay spendable.",
  "- **Extensible transaction format v7** ([ZIP 248](https://zips.z.cash/zip-0248)) with explicit fees ([ZIP 2002](https://zips.z.cash/zip-2002)); formats v5 and v6 stay valid.",
  "- **Funding** ([ZIP 1018](https://zips.z.cash/zip-1018)): the Zcash Community Grants stream moves into a lockbox for a future development and legal-defense fund.",
  "",
  "See [NU8, Explained Simply](/zcash-tech/nu8) for the full walkthrough.",
  "",
].join("\n");

// The five-column table is too wide for a phone, so phones get a compact two-column table (upgrade with what it
// changed, and activation date with block; the branch id stays in the full table). The full table is kept for wider screens.
function withMobileTable(text: string): string {
  const m = text.match(/^\| Upgrade \|[^\n]*\n\|[-| ]+\n(?:\|[^\n]*(?:\n|$))+/m);
  if (!m) return text;
  const rows = m[0]
    .trimEnd()
    .split("\n")
    .slice(2)
    .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
    .filter((c) => c.length >= 5)
    .map((c) => `| ${c[0]}<br />${c[4]} | ${c[1]}<br />Block ${c[2]} |`);
  if (!rows.length) return text;
  const small = ["| Upgrade | Activation (UTC) |", "|---|---|", ...rows].join("\n");
  const block = `<div className="hidden md:block">\n\n${m[0].trimEnd()}\n\n</div>\n\n<div className="md:hidden">\n\n${small}\n\n</div>\n`;
  return text.replace(m[0], block);
}

const RELATED = [
  "## Related Pages",
  "",
  "- [Zcash Improvement Proposals](/guides/zcash-improvement-proposals): the ZIPs that define each upgrade",
  "- [Zcash Monetary Policy](/start-here/zcash-monetary-policy): block schedule, issuance and the NU7 changes",
  "- [Full Nodes](/zcash-tech/full-nodes): run a node and keep it upgraded",
  "- [Zcash Governance](/zcash-community/zcash-governance): how upgrades are proposed and decided",
].join("\n");

export function rewriteNetworkUpgradesGuide(original: string): string {
  if (!/^# Zcash Network Upgrades\s*$/im.test(original)) return original;
  const a = original.indexOf("### NU7 status");
  const b = original.indexOf("See the [Evolution of Privacy]");
  if (a < 0 || b < a || !original.includes(ROW_ANCHOR)) return original;
  let text = original.replace(ROW_ANCHOR, ROW_NEW);
  const i = text.indexOf("### NU7 status");
  const j = text.indexOf("See the [Evolution of Privacy]");
  text = text.slice(0, i) + HOW + NU7 + NU8 + text.slice(j);
  text = text.replace("from Sprout to Ironwood.", "from Sprout to NU8.");
  text = text.replace("Every upgrade below has its own page", "Most upgrades below have their own page");
  return withMobileTable(text).trimEnd() + "\n\n" + RELATED;
}
