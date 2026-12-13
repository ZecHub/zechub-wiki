<a href="https://github.com/zechub/zechub/edit/main/site/Start_Here/What_is_ZEC_and_Zcash.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Zcash Basics

## What is ZEC?

<iframe width="640" height="360" src="https://www.youtube.com/embed/J1Nr1VL5dGU" frameBorder="0" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>

ZEC is the digital currency of the Zcash blockchain. Like Bitcoin, it is held and sent without a bank or other intermediary. Unlike Bitcoin, a payment does not have to be public: the network can verify it without learning who paid whom or how much.

#### Why does a private currency matter?

On a public blockchain such as Bitcoin, every payment is visible to everyone, and addresses can often be linked to real people. Anyone who learns your address can read your balance and your history. Companies that analyze blockchains do this at scale.

Cash does not work that way. Zcash lets you choose when to disclose financial information, and to whom.

#### Resources

- [The Case for Zcash and Privacy](https://www.zcashzeal.org/blog/the-case-for-zcash-amp-privacy)
- [A Shielded Ecosystem](https://web.archive.org/web/20260903010654/https://electriccoin.co/blog/shielded-ecosystem/)
- [Zcash Privacy Recommendations](https://z.cash/support/security/privacy-security-recommendations/)

## What is Zcash?

Zcash is an open-source blockchain that implements the Zerocash protocol, which uses zero-knowledge proofs (zk-SNARKs) to protect [transaction metadata](https://nym.com/blog/what-is-metadata). Its first node software was derived from Bitcoin's codebase, and the network still uses proof of work and a 21 million coin cap. Privacy is the main difference.

#### Resources

- [The Basics](https://z.cash/the-basics/)
- [How It Works](https://z.cash/technology/)

## Shielded and transparent

Zcash has two kinds of addresses, and the difference decides how much a payment reveals.

| | Transparent | Shielded |
|--|--|--|
| Sender | Public | Hidden |
| Receiver | Public | Hidden |
| Amount | Public | Hidden |
| Memo | None | Encrypted note of up to 512 bytes |
| Works like | Bitcoin | Cash |

Money lives in separate pools: the transparent pool and the shielded pools (Sprout, Sapling, Orchard and Ironwood). Moving funds between the transparent pool and a shielded pool is public, and so is the amount moved. Only transfers that stay inside shielded pools are fully private. The [Shielded Pools](/using-zcash/shielded-pools) page explains each one, and [Unified Addresses](/zcash-tech/unified-addresses) show how one address can cover several pools.

## Disclosing on your terms

Privacy on Zcash is not the same as secrecy. If an accountant, auditor or counterparty needs to see your activity, you can share a [viewing key](/zcash-tech/viewing-keys). It gives read-only access to one account and cannot spend. Once given, it cannot be taken back, so share the narrowest key that answers the question.

## What Zcash does not do

- It does not make you anonymous by default. Using a transparent address, or moving money in and out of the shielded pools in recognizable amounts and at recognizable times, can leave a trail.
- It does not hide that a transaction happened, only what is inside it.
- It does not protect a device that has been compromised. Keep your seed phrase offline and private.

---

## Related pages

- [New User Guide](/start-here/new-user-guide) - step-by-step onboarding for new ZEC holders
- [Wallets](/using-zcash/wallets) - choose a shielded wallet to hold your ZEC
- [Buying ZEC](/using-zcash/buying-zec) - where and how to acquire ZEC
- [Shielded Pools](/using-zcash/shielded-pools) - how Zcash pools keep transactions private
- [Unified Addresses](/zcash-tech/unified-addresses) - one address for several pools
- [Viewing Keys](/zcash-tech/viewing-keys) - selective disclosure without giving up spending control
- [zk-SNARKs](/zcash-tech/zk-snarks) - the cryptography behind Zcash privacy
