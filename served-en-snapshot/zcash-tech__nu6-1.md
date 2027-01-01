
<a href="https://github.com/zechub/zechub/edit/main/site/Zcash_Tech/NU6_1.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# NU6.1

NU6.1 went live on Zcash mainnet at block 3,146,400 (November 24, 2025 UTC).

> **Historical record.** This page describes NU6.1 as it was when it activated on November 24, 2025. Later network upgrades may have changed these rules. For the current state, see [Network Upgrades](/start-here/network-upgrades).

NU6.1 is a Zcash [network upgrade](../start-here/network-upgrades), defined in [ZIP 255](https://zips.z.cash/zip-0255), that set up a new funding and governance model for Zcash's development. It decides where a slice of the block rewards goes and who controls it, and it also shipped a few smaller technical fixes. NU6.1 was endorsed by both the Electric Coin Company and the Zcash Foundation.

## At a glance

| | |
|---|---|
| **Activated** | Mainnet block 3,146,400, November 24, 2025 (UTC) |
| **Deployed by** | [ZIP 255](https://zips.z.cash/zip-0255) |
| **Consensus branch id** | 4dec4df0 |
| **Funding model** | [ZIP 1016](https://zips.z.cash/zip-1016): 8% of the block reward to Zcash Community Grants, 12% to a fund that coin holders control |
| **Lockbox** | One-time disbursement of its balance, 78,750 ZEC, in the activation block ([ZIP 271](https://zips.z.cash/zip-0271)) |
| **Duration** | Until the third halving, now block 6,132,390 after NU7 shortened block times. The 8% part ended early, at [NU8](/zcash-tech/nu8) |
| **Smaller fixes** | Orchard unshielding in RPC methods; zcashd wallet builds version 5 transactions by default |
| **Endorsed by** | Electric Coin Company and Zcash Foundation |

## Why it matters

Most software is paid for by a company. Zcash is a decentralized network with no single owner, so it faces a hard question: how does it fund the people who keep building it, in a way the community trusts? NU6.1 is Zcash's current answer. It routes part of every block reward into two pools, one for community grants and one that coin holders themselves control.

![The NU6.1 funding split: most of each block reward goes to miners, 8 percent to Zcash Community Grants, and 12 percent to a coin-holder-controlled fund](/content-images/nu6-1-funding-split-890dcf6881.webp)

## Visual analogy

NU6.1 turns the family safe from the NU6 story into a managed account with written rules. The 12% share stops being "money nobody can touch" and becomes "money the shareholders vote on": either release it for ecosystem work or keep it locked. The 8% stream to community grants keeps flowing automatically, like a standing order — no vote needed.


## The funding model

NU6.1 splits each block reward into three parts.

1. The largest share, about 80 percent, goes to the miners who secure the network.
2. 8 percent goes to Zcash Community Grants (ZCG), which funds work by and for the community.
3. 12 percent goes to a new fund that coin holders control, seeded by the Deferred Dev Fund Lockbox.

The rules of this model are defined in [ZIP 1016](https://zips.z.cash/zip-1016), and they stay in place until the third Zcash halving, which gives the community time to see how it works before making it permanent or changing it. That halving was planned for block 4,406,400. The shorter 25-second blocks introduced by NU7 (ZIP 218, active since November 6, 2026) moved it to block 6,132,390.

## Who controls the coin-holder fund

The 12 percent stream is the new idea. Instead of a company or a foundation deciding how to spend it, coin holders decide together whether to release those funds or hold them.

1. The Deferred Dev Fund Lockbox, created in the earlier NU6 upgrade, seeds this fund.
2. Under ZIP 1016, grant applications go to community review and then a quarterly coin-holder vote. A grant needs at least 420,000 ZEC voting (2% of the eventual supply) and a simple majority. Coin holders are never required to fund a grant, so the money can also stay unspent.
3. This gives the people who hold ZEC a direct voice in how Zcash funds its future. Key-holder organizations hold the multisig keys and administer the fund according to the votes. They can veto a passed grant only for legal or reporting reasons, or if two or more of them object on principle, and they cannot override a coin-holder rejection.

![The NU6.1 governance flow: the Deferred Dev Fund Lockbox seeds the coin-holder fund, and coin holders decide whether to distribute grants or hold the funds](/content-images/nu6-1-governance-21210bcc35.webp)

## The one-time disbursement

[ZIP 271](https://zips.z.cash/zip-0271) added a single payment from the lockbox. In the coinbase transaction of the NU6.1 activation block, the whole lockbox balance, 78,750 ZEC, was paid to a 2-of-3 multisig held by the Zcash Foundation, the Electric Coin Company and Shielded Labs. The key-holders then distribute it as grants under the ZIP 1016 rules. ZIP 271 says the payment supports the funding model while a future lockbox disbursement mechanism is developed.

## The smaller fixes

NU6.1 also cleaned up two technical things.

1. Before NU6.1, some RPC methods did not correctly recognize funds being unshielded from the Orchard pool, so balances and fees could look wrong in wallets and explorers. NU6.1 fixed that.
2. It changed the zcashd wallet default to build version 5 transactions, the format first introduced in NU5, instead of version 4. Version 4 transactions stay valid.

## How Zcash funding evolved

NU6.1 is one step in a longer story about how Zcash pays for its own development.

1. Canopy (2020) ended the original founders reward and created a [development fund](../start-here/development-fund).
2. NU6 (2024) set up the Deferred Dev Fund Lockbox, reserving a share of issuance for future community-decided grants.
3. NU6.1 (2025) answered the question NU6 left open, who decides and how, by continuing 8 percent of the block reward to community grants and directing 12 percent into a coin-holder-controlled fund seeded by that reserve.

![How Zcash funding evolved: Canopy created the development fund, NU6 set up the lockbox, and NU6.1 set the rules for who controls it](/content-images/nu6-1-funding-history-bcf6a94ad4.webp)

## Common Mistakes

- **Saying "NU6.1 created the lockbox".** The lockbox was created by NU6 in 2024; NU6.1 created the governance that decides how the reserved value is used.
- **Calling the 12% a company payout.** No company receives it — coin holders collectively decide releases, which is the whole point of the upgrade.
- **Assuming the model is permanent.** ZIP 1016 runs until the third halving; after that the community can keep, change, or end the model.
- **Expecting wallets to change anything for users.** The funding split happens at the protocol level; balances and payments are unaffected.
- **Mixing the two small fixes with the funding change.** The Orchard RPC recognition fix and the zcashd v5-transaction default are unrelated cleanups that shipped in the same upgrade.


## Where funding stands today

[NU8](/zcash-tech/nu8) changed the 8% part on December 17, 2026, at block 3,685,000. The Zcash Community Grants stream ended, and the same 8% now goes to the Future Dev and Legal Defense Fund Lockbox until the third halving ([ZIP 1018](https://zips.z.cash/zip-1018)). No rule for spending from that lockbox exists yet. The 12% stream did not change. This followed a debate that began in October 2026 ([Unchained](https://unchainedcrypto.com/zcash-developers-split-over-where-grants-programs-8-block-share-should-go/)).

## Glossary

| Term | Plain-English meaning |
|---|---|
| Block reward | The new ZEC created and paid out as each block is mined |
| Zcash Community Grants (ZCG) | A committee that funds work by and for the Zcash community |
| Deferred Dev Fund Lockbox | A reserve set up in NU6 that holds a share of issuance for future community-decided grants |
| Coin-holder fund | The NU6.1 fund, seeded by the lockbox, that ZEC holders collectively control |
| Halving | The scheduled event where the block reward is cut in half |
| Network upgrade (NU) | A coordinated change to Zcash's consensus rules, activated at a set block height |

## Common questions

<FaqItem q="Does NU6.1 change my ZEC or my privacy?">

No. NU6.1 is about how development is funded, not about transactions or privacy. Your funds and shielded transactions are unaffected.

</FaqItem>

<FaqItem q="Where does the funding money come from?">

From block rewards, the new ZEC issued as blocks are mined. A share is routed to the grant and coin-holder funds instead of all of it going to miners.

</FaqItem>

<FaqItem q="What is the coin-holder fund for?">

Ecosystem grants that coin holders collectively choose to fund, or to hold if they prefer to wait.

</FaqItem>

<FaqItem q="Is this permanent?">

No. The model runs until the third halving, and then the community can keep it, change it, or replace it.

</FaqItem>

<FaqItem q="How is NU6.1 different from NU6?">

NU6 created the lockbox. NU6.1 set the rules for who controls it and how the money is split.

</FaqItem>

## Check your understanding

**NU6 reserved a pool of funds in a lockbox but left one big question unanswered. What was it, and how did NU6.1 answer it?**

The open question was who decides how the lockbox funds are used. NU6.1 answered it by splitting the money: 8 percent to Zcash Community Grants, and 12 percent to a fund that coin holders themselves control, choosing whether to distribute it or hold it.

## Resources

- [ZIP 255: Deployment of the NU6.1 Network Upgrade](https://zips.z.cash/zip-0255)
- [ZIP 1016: Community and Coinholder Funding Model](https://zips.z.cash/zip-1016)
- [ZIP 271: Dev Fund Extension and One-Time Disbursement](https://zips.z.cash/zip-0271)
- [Network Upgrade 6.1](https://z.cash/upgrade/nu6-1/)

## See also

- [Zcash Network Upgrades](../start-here/network-upgrades)
- [Development Fund](../start-here/development-fund)
- [Zcash Monetary Policy](../start-here/zcash-monetary-policy)
- [Zcash Governance](../zcash-community/zcash-governance)
- [NU6.2](../zcash-tech/nu6-2)
- [What is ZEC and Zcash](../start-here/what-is-zec-and-zcash)

## Related Pages

| Page | Why it is related |
|---|---|
| [NU6](./NU6.md) | created the lockbox that seeds the coin-holder fund |
| [NU6.2](./NU6_2.md) | next upgrade in the series — Orchard circuit repair |
| [Canopy](./Canopy.md) | origin of the development-fund model NU6.1 reformed |
| [Development Fund](../start-here/development-fund) | full funding-history context |

---

Series: [Network Upgrades index](../start-here/network-upgrades) · Previous: [NU6](../zcash-tech/nu6) · Next: [NU6.2](../zcash-tech/nu6-2)
