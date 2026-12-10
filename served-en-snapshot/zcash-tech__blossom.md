
<a href="https://github.com/zechub/zechub/edit/main/site/Zcash_Tech/Blossom.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Blossom

Blossom made Zcash blocks arrive about twice as fast, without changing how much ZEC the network creates over time. It went live on mainnet at block 653,600 on December 11, 2019 (UTC).

> **Historical record.** This page describes Blossom as it was when it activated on December 11, 2019. Later network upgrades may have changed these rules. For the current state, see [Network Upgrades](/start-here/network-upgrades).

## At a glance

| | Before Blossom | After Blossom |
|---|---|---|
| **Target time between blocks** | 150 seconds | 75 seconds |
| **Block reward** | Full reward | Halved |
| **Halving interval** | 840,000 blocks | 1,680,000 blocks |
| **ZEC created per unit of time** | Unchanged | Unchanged |

Blossom is a Zcash [network upgrade](../start-here/network-upgrades), deployed by [ZIP 206](https://zips.z.cash/zip-0206). Its main consensus change is defined in [ZIP 208](https://zips.z.cash/zip-0208). The Electric Coin Company led and announced it.

## Why it matters

When you send ZEC, you wait for a block to confirm it. Blossom cut the expected wait for that first confirmation in half and let the chain carry more transactions in the same amount of time. It did this without creating more ZEC and without moving the timing of future halvings.

## Faster blocks

The target block spacing is the time the network aims for between one block and the next. Blossom dropped it from 150 to 75 seconds ([ZIP 208](https://zips.z.cash/zip-0208)). Blocks are found by proof of work, so the real gap varies, but the aim is now one block about every 75 seconds.

Two things follow:

1. **More capacity.** Blocks arrive about twice as often, so the chain can carry roughly double the transactions per unit of time.
2. **Quicker first confirmation.** You do not wait as long for the next block.

![Before Blossom the block target was 150 seconds with slower confirmations and lower throughput. After Blossom the target is 75 seconds with faster confirmations and roughly double the throughput](/content-images/blossom-block-spacing-50b6bfbacc.webp)

## Keeping issuance steady

Faster blocks raise a question: if Zcash made twice as many blocks and each still paid the same reward, the network would create ZEC twice as fast. Blossom avoids that in two steps:

1. It **halved the reward** paid per block.
2. It **doubled the halving interval**, from 840,000 to 1,680,000 blocks ([ZIP 208](https://zips.z.cash/zip-0208)).

Twice as many blocks, each paying half as much, adds up to the same ZEC per unit of time. The supply schedule and the timing of future halvings, in real time, did not change.

![How Blossom keeps issuance steady: 75 second blocks arrive twice as often, the per-block reward is halved, the halving interval is doubled, so total emission over time stays the same](/content-images/blossom-emission-balance-f2443e29ab.webp)

## A mandatory upgrade

Blossom was a bilateral consensus change, so every node had to upgrade to keep following the chain ([ZIP 206](https://zips.z.cash/zip-0206)). It activated at block 653,600 and carries its own consensus branch id, a tag that lets nodes and transactions confirm they follow the Blossom rules. It used Zcash's standard network upgrade mechanism ([ZIP 200](https://zips.z.cash/zip-0200)).

## Where Blossom fits

Blossom was Zcash's third network upgrade, after Overwinter and Sapling and before Heartwood and Canopy. Sapling reworked the shielded cryptography. Blossom was about scale and speed, and it added no new privacy features.

## Glossary

| Term | Plain-English meaning |
|---|---|
| Block target spacing | The time the network aims for between one block and the next |
| Block reward | The new ZEC created and paid out as each block is mined |
| Halving interval | How many blocks pass between each halving of the block reward |
| Consensus branch id | A tag that marks which set of network rules a node or transaction is following |
| Bilateral consensus change | A rule change that every node must adopt to stay on the network |
| Network upgrade (NU) | A coordinated change to Zcash's consensus rules, activated at a set block height |

## Common questions

<FaqItem q="Does Blossom change how much ZEC exists or when halvings happen?">

No. The per-block reward was halved and the halving interval was doubled at the same time, so the amount of ZEC created per unit of time, and the timing of future halvings, stayed the same.

</FaqItem>

<FaqItem q="Does Blossom change my ZEC or my privacy?">

No. Blossom changed block timing and reward math. It did not touch your balances or your shielded transactions.

</FaqItem>

<FaqItem q="What does 75 seconds actually mean?">

It is a target, not a guarantee. Blocks are found by proof of work, so the real gap between blocks varies. The network aims for one about every 75 seconds instead of every 150.

</FaqItem>

<FaqItem q="Did I have to do anything when Blossom activated?">

If you ran a full node, you needed to upgrade it, because Blossom was mandatory. If you used a wallet, you needed a version that supported the new rules.

</FaqItem>

<FaqItem q="Why halve the block reward at all?">

Because blocks now come twice as fast. Halving the per-block reward keeps the network from creating ZEC twice as quickly.

</FaqItem>

## Check your understanding

**Blossom made Zcash blocks arrive about twice as often. Why did that not double the rate at which new ZEC is created?**

Because Blossom also halved the reward paid per block and doubled the halving interval. Twice as many blocks, each paying half as much, adds up to the same amount of ZEC per unit of time.

## Resources

- [ZIP 208: Shorter Block Target Spacing](https://zips.z.cash/zip-0208)
- [ZIP 206: Deployment of the Blossom Network Upgrade](https://zips.z.cash/zip-0206)
- [Blossom Network Upgrade](https://z.cash/upgrade/blossom/)
- [Blossom Upgrade Improves Speed, Scalability, Capacity (Electric Coin Company)](https://electriccoin.co/blog/blossom-upgrade-improves-speed-scalability-capacity/)

## See also

- [Zcash Network Upgrades](../start-here/network-upgrades)
- [Zcash Monetary Policy](../start-here/zcash-monetary-policy)
- [What is ZEC and Zcash](../start-here/what-is-zec-and-zcash)
- [Full Nodes](../zcash-tech/full-nodes)
- [NU6.1](../zcash-tech/nu6-1)

---

Series: [Network Upgrades index](../start-here/network-upgrades) · Previous: [Sapling](../zcash-tech/sapling) · Next: [Heartwood](../zcash-tech/heartwood)
