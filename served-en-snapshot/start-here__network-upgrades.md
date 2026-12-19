# Zcash Network Upgrades

Zcash improves through network upgrades: coordinated changes to the rules every node agrees on, each activated at a set block height. Most upgrades below have their own page that explains, in plain language, what it changed and why. New to Zcash? Read them in order, from Sprout to NU8.

For the visual story of how Zcash's privacy has evolved across these upgrades, see [The Evolution of Privacy](https://zechub.wiki/zcash-evolution). This page is the index. That one is the timeline.

<div className="hidden md:block">

| Upgrade | Activation (UTC) | Block | Branch id | What it changed |
|---|---|---|---|---|
| [Sprout](../zcash-tech/sprout) | October 28, 2016 | genesis | 00000000 | The launch: the first shielded pool and zk-SNARK private transactions |
| [Overwinter](../zcash-tech/overwinter) | June 26, 2018 | 347,500 | 5ba81b19 | Replay protection, transaction versioning, and expiry, so safe upgrades became possible |
| [Sapling](../zcash-tech/sapling) | October 29, 2018 | 419,200 | 76b809bb | Efficient shielded transactions, fast enough for phones and hardware wallets |
| [Blossom](../zcash-tech/blossom) | December 11, 2019 | 653,600 | 2bb40e60 | Faster blocks, about 75 seconds, and higher throughput |
| [Heartwood](../zcash-tech/heartwood) | July 16, 2020 | 903,000 | f5b9230b | Shielded mining rewards and lighter clients (FlyClient) |
| [Canopy](../zcash-tech/canopy) | November 18, 2020 | 1,046,400 | e9ff75a6 | The Development Fund, the first halving, and winding down the Sprout pool |
| [NU5](../zcash-tech/nu5) | May 31, 2022 | 1,687,104 | c2d6d0b4 | The Orchard pool on Halo 2 (no trusted setup), unified addresses, and v5 transactions |
| [NU6](../zcash-tech/nu6) | November 23, 2024 | 2,726,400 | c8e71055 | The Deferred Dev Fund Lockbox and a new development funding split |
| [NU6.1](../zcash-tech/nu6-1) | November 24, 2025 | 3,146,400 | 4dec4df0 | Community and coin-holder governance of that funding |
| [NU6.2](../zcash-tech/nu6-2) | June 3, 2026 | 3,364,600 | 5437f330 | An emergency fix that corrected the Orchard circuit |
| [Ironwood (NU6.3)](../zcash-tech/ironwood) | July 28, 2026 | 3,428,143 | 37a5165b | The Ironwood pool and a public turnstile that lets anyone audit the supply |
| [NU7](../zcash-tech/nu7) | November 6, 2026 | 3,543,405 | 77190ad9 | 25-second blocks (ZIP 218), NSM fee recycling (ZIP 235+237), Sprout retirement (ZIP 2003) |
| [**NU8**](https://zips.z.cash/zip-0280) | December 17, 2026 | 3,685,000 | 42e13092 | Bonsai post-quantum signatures for transparent addresses (ZIP 274), v7 transaction format (ZIP 248), no new deposits into Sapling (ZIP 219) |
| [NU8](../zcash-tech/nu8) | December 17, 2026 | 3,685,000 | 42e13092 | Post-quantum transparent addresses with Bonsai signatures (ZIP 273+274), no new deposits into Sapling (ZIP 219), v7 transactions (ZIP 248) |

</div>

<div className="md:hidden">

| Upgrade | Activation (UTC) |
|---|---|
| [Sprout](../zcash-tech/sprout)<br />The launch: the first shielded pool and zk-SNARK private transactions | October 28, 2016<br />Block genesis |
| [Overwinter](../zcash-tech/overwinter)<br />Replay protection, transaction versioning, and expiry, so safe upgrades became possible | June 26, 2018<br />Block 347,500 |
| [Sapling](../zcash-tech/sapling)<br />Efficient shielded transactions, fast enough for phones and hardware wallets | October 29, 2018<br />Block 419,200 |
| [Blossom](../zcash-tech/blossom)<br />Faster blocks, about 75 seconds, and higher throughput | December 11, 2019<br />Block 653,600 |
| [Heartwood](../zcash-tech/heartwood)<br />Shielded mining rewards and lighter clients (FlyClient) | July 16, 2020<br />Block 903,000 |
| [Canopy](../zcash-tech/canopy)<br />The Development Fund, the first halving, and winding down the Sprout pool | November 18, 2020<br />Block 1,046,400 |
| [NU5](../zcash-tech/nu5)<br />The Orchard pool on Halo 2 (no trusted setup), unified addresses, and v5 transactions | May 31, 2022<br />Block 1,687,104 |
| [NU6](../zcash-tech/nu6)<br />The Deferred Dev Fund Lockbox and a new development funding split | November 23, 2024<br />Block 2,726,400 |
| [NU6.1](../zcash-tech/nu6-1)<br />Community and coin-holder governance of that funding | November 24, 2025<br />Block 3,146,400 |
| [NU6.2](../zcash-tech/nu6-2)<br />An emergency fix that corrected the Orchard circuit | June 3, 2026<br />Block 3,364,600 |
| [Ironwood (NU6.3)](../zcash-tech/ironwood)<br />The Ironwood pool and a public turnstile that lets anyone audit the supply | July 28, 2026<br />Block 3,428,143 |
| [NU7](../zcash-tech/nu7)<br />25-second blocks (ZIP 218), NSM fee recycling (ZIP 235+237), Sprout retirement (ZIP 2003) | November 6, 2026<br />Block 3,543,405 |
| [**NU8**](https://zips.z.cash/zip-0280)<br />Bonsai post-quantum signatures for transparent addresses (ZIP 274), v7 transaction format (ZIP 248), no new deposits into Sapling (ZIP 219) | December 17, 2026<br />Block 3,685,000 |
| [NU8](../zcash-tech/nu8)<br />Post-quantum transparent addresses with Bonsai signatures (ZIP 273+274), no new deposits into Sapling (ZIP 219), v7 transactions (ZIP 248) | December 17, 2026<br />Block 3,685,000 |

</div>

Dates are shown in UTC. Some dashboards show them in local time, which is the same block and the same moment. The fixed trigger for every upgrade is its activation block height, not the calendar date.

### NU8 status

NU8 activated on Mainnet at height **3,685,000** ([ZIP 280](https://zips.z.cash/zip-0280), still Draft) on **17 December 2026** (03:33 UTC; the evening of 16 December in US time zones). It went live on public Testnet earlier, at height **4,726,000**. Node releases without NU8 Mainnet support stopped before the activation height; see the [NU8 page](../zcash-tech/nu8) for what changes and what to upgrade. Consensus branch ID: `0x42E13092`.

## How a network upgrade works

- **Activation height.** Every upgrade switches on at a specific block height, so all nodes change rules at the same block. The calendar date is only an estimate of when that block arrives.
- **Branch ID.** Each upgrade has a consensus branch ID that transactions are signed against, so a transaction made for one upgrade is not valid under another ([ZIP 200](https://zips.z.cash/zip-0200)).
- **Node operators must upgrade.** A node that does not upgrade before activation keeps following the old rules and drops off the network. See [Full Nodes](/zcash-tech/full-nodes).
- **Most users only update their wallet.** Wallet apps handle new transaction rules. Your funds and addresses stay the same.
## NU7

NU7 activated on Mainnet at block **3,543,405** on 6 November 2026 ([ZIP 259](https://zips.z.cash/zip-0259)). Its consensus branch ID is `0x77190ad9`. To follow the chain after activation, a node needs Zebra 7.0.0 or later, or Zakura 1.7.0 or later.

What NU7 deploys (ZIP 259):

- **25-second blocks** ([ZIP 218](https://zips.z.cash/zip-0218)): a block every 25 seconds instead of 75, with a third of the reward per block. Daily issuance stays about the same.
- **Fee removal and the Network Sustainability Mechanism** ([ZIP 235](https://zips.z.cash/zip-0235), [ZIP 237](https://zips.z.cash/zip-0237)): 60% of each block's transaction fees leave circulation and are tracked in a balance that is reissued through block rewards from block 8,939,664 onward.
- **No more version 4 transactions** ([ZIP 2003](https://zips.z.cash/zip-2003)). Blocks also stop accepting Sprout JoinSplits (ZIP 218).
- **Funding streams** ([ZIP 214](https://zips.z.cash/zip-0214) revision 3, [ZIP 2008](https://zips.z.cash/zip-2008)): the two development funding streams are extended to the post-NU7 third halving, and a new recipient is added to the Zcash Community Grants stream.
- Shielded action limits per block and a wider difficulty averaging window (17 to 102 blocks).

NU7 does not include [Zcash Shielded Assets](/zcash-tech/zcash-shielded-assets): ZIP 259 does not list ZIP 226 or ZIP 227. For the numbers behind the new block schedule, see [Zcash Monetary Policy](/start-here/zcash-monetary-policy).
## NU8

NU8 activated on Mainnet at block **3,685,000** on 17 December 2026 ([ZIP 280](https://zips.z.cash/zip-0280)). Its consensus branch ID is `0x42E13092`. It went live on public Testnet earlier, at height **4,726,000** (11 December 2026).

What NU8 deploys (ZIP 280):

- **Bonsai transparent addresses** ([ZIP 273](https://zips.z.cash/zip-0273), [ZIP 274](https://zips.z.cash/zip-0274)): transparent coins sent to the new address kind are spent with hash-based signatures, which known quantum attacks do not break. Old transparent addresses keep working as they are today.
- **No new value into Sapling** ([ZIP 219](https://zips.z.cash/zip-0219)): the pool becomes exit-only. Existing Sapling coins stay spendable.
- **Extensible transaction format v7** ([ZIP 248](https://zips.z.cash/zip-0248)) with explicit fees ([ZIP 2002](https://zips.z.cash/zip-2002)); formats v5 and v6 stay valid.
- **Funding** ([ZIP 1018](https://zips.z.cash/zip-1018)): the Zcash Community Grants stream moves into a lockbox for a future development and legal-defense fund.

See [NU8, Explained Simply](/zcash-tech/nu8) for the full walkthrough.
See the [Evolution of Privacy](https://zechub.wiki/zcash-evolution) timeline and [ZIP 259](https://zips.z.cash/zip-0259) for full details. Forum timeline: [NU7 Timeline](https://forum.zcashcommunity.com/t/nu7-timeline/57655).

## Related Pages

- [Zcash Improvement Proposals](/guides/zcash-improvement-proposals): the ZIPs that define each upgrade
- [Zcash Monetary Policy](/start-here/zcash-monetary-policy): block schedule, issuance and the NU7 changes
- [Full Nodes](/zcash-tech/full-nodes): run a node and keep it upgraded
- [Zcash Governance](/zcash-community/zcash-governance): how upgrades are proposed and decided