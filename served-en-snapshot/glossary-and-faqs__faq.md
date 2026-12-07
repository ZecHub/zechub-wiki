
# Frequently Asked Questions

A list of the most common questions about Zcash. For troubleshooting the Zcash client, please see the [official troubleshooting guide](https://zcash.readthedocs.io/en/latest/rtd_pages/troubleshooting_guide.html).

## Quick answers

<FaqGlance items='[{"label":"Buy ZEC","text":"On exchanges, DEXs or swap platforms.","href":"#how-can-i-acquire-zcash"},{"label":"Privacy","text":"Shielded transactions hide sender, amount and recipient.","href":"#is-zcash-really-private"},{"label":"zcashd","text":"Retired. Run Zebra, Zaino and Zallet instead.","href":"#zcashd-stopped-working-what-do-i-run-now"},{"label":"Ironwood","text":"Live since 28 July 2026. Shielded funds may need to move.","href":"#what-is-ironwood-and-do-i-need-to-do-anything"}]' />

## The basics

<FaqItem q="What is Zcash?">

Zcash is a digital currency with fast, confidential transactions and low fees. Privacy is the central feature of Zcash. It pioneered the use of zero-knowledge proofs to encrypt all transactions.

Several wallets are available for instant, mobile, secure and private payments: [Wallets](/using-zcash/wallets)

</FaqItem>

<FaqItem q="How can I acquire Zcash?">

You can buy ZEC on [custodial exchanges](/using-zcash/custodial-exchanges), [DEXs](/using-zcash/dex), or [centralized swap platforms](/using-zcash/centralized-swaps).

You can also purchase Zcash peer-to-peer or acquire it by mining.

</FaqItem>

<FaqItem q="What is the difference between Zcash and other cryptocurrencies?">

Zcash is fundamentally more private than Bitcoin or Ethereum. It offers fast block times (25 seconds since NU7 activated in November 2026, down from 75 seconds), low fees, and regular upgrades.

Users can choose between **Transparent** or **Shielded** transactions. For more information see [A Shielded Ecosystem](https://electriccoin.co/blog/shielded-ecosystem).

</FaqItem>

<FaqItem q="Is Zcash really Private?">

**Yes.** Zcash encrypts sender, amount, and recipient data for shielded transactions.

Zcash does **not**:

- Encrypt multisignature transactions (FROST integration pending)
- Protect against correlations with transparent transactions
- Hide IP addresses

Further reading: [A Shielded Ecosystem](https://web.archive.org/web/20260903010654/https://electriccoin.co/blog/shielded-ecosystem/)

</FaqItem>

<FaqItem q="How is the Zcash protocol governed?">

The protocol is governed by the **Zcash Improvement Proposal (ZIP)** process. Anyone can submit a draft ZIP. Drafts are debated by the community and accepted or rejected by the ZIP editors:

- [Daira Hopwood](https://twitter.com/feministPLT) (Electric Coin Company)
- [Deirdre Connolly](https://twitter.com/durumcrustulum) (Zcash Foundation)

Decisions are written into the specification and ratified on-chain when the network adopts them.

</FaqItem>

## Sending and receiving

<FaqItem q="Where is my Transaction?">

First read [our guide to block explorers](/guides/blockchain-explorers). Then check [Zcash Block Explorer](https://mainnet.zcashexplorer.app).

There is no fixed 25-minute expiry or automatic refund timer. Check the expiry height recorded by your wallet and whether the original payment was mined. If it expired without being mined, it did not settle on-chain; expiry does not create a refund transaction. Let the wallet sync before following its retry guidance. See [transaction troubleshooting](/using-zcash/transactions#troubleshooting-stuck-transactions) and [ZIP 203](https://zips.z.cash/zip-0203).

**Common reasons a transaction may not appear:**

- Loss of connectivity
- Transaction fee too low
- Network overload
- Too many transparent inputs (size too large)

**Tips to succeed:**

- Use a stable connection
- Pay the standard fee (or higher for priority)
- Wait and retry later
- Use fewer inputs to keep the transaction small

</FaqItem>

## Software and upgrades

<FaqItem q="zcashd stopped working, what do I run now?">

zcashd is retired. Version 6.20.0 shut itself down at block 3417100 on 18 July 2026, and it never supported Ironwood (NU6.3), so there is no later version to upgrade to.

Run the Z3 stack instead. Three programs split the job zcashd used to do alone:

- **[Zebra](/zcash-tech/zebra-full-node)** validates the chain
- **[Zaino](/zcash-tech/zaino)** indexes it and serves wallet data
- **[Zallet](/zcash-tech/zallet)** holds your funds

[Zakura](/zcash-tech/zakura-node) is an alternative full node. It also runs zcashd on top of itself, which helps if other software still expects the old interface.

Start with the [migration guide](/guides/migration-guide-zcashd-to-zebrad-zallet).

</FaqItem>

<FaqItem q="How do I move my zcashd wallet to Zallet?">

Zallet migrates an existing `wallet.dat`, so you keep your funds and addresses.

Back up `wallet.dat` first, then follow the [migration guide](/guides/migration-guide-zcashd-to-zebrad-zallet). Keep that backup until you have confirmed your balance in Zallet.

The [Zallet quick reference](/using-zcash/zallet-quick-reference-guide) covers everyday commands once you are across.

</FaqItem>

<FaqItem q="What is Ironwood, and do I need to do anything?">

Ironwood is network upgrade NU6.3, live on mainnet since block 3,428,143 on 28 July 2026. It adds a shielded pool built on a corrected circuit and seals the older [Orchard](/using-zcash/shielded-pools) pool, so anyone can verify that no ZEC was forged.

**If you hold shielded funds, they may need to move.** Value leaves Orchard only through [the turnstile](/zcash-tech/the-turnstile), and wallets handle the move at different times and in different ways. Ask your wallet provider before moving anything by hand.

Read [Ironwood](/zcash-tech/ironwood) for what changed and why.

</FaqItem>

<FaqItem q="Which full node should I run?">

**[Zebra](/zcash-tech/zebra-full-node)** is the direct replacement for zcashd and the node the migration guide assumes. Pick it unless you have a reason not to.

**[Zakura](/zcash-tech/zakura-node)** is a second implementation aimed at scale, with faster sync and native block pruning. Pick it if you need those, or if you depend on software that still speaks to zcashd.

Both validate the same chain, so this is an operational choice rather than a consensus one.

</FaqItem>

<FaqItem q="Where do I look up a term from a release note?">

See the [Zcash Library](/glossary-and-faqs/zcash-library). It covers the node and wallet software, the shielded pools, and the ZIP numbers that turn up most often.

</FaqItem>

## A few common misconceptions

| Misconception | Correct Answer |
| --- | --- |
| Is Zcash a centralised coin? | No. A trademark agreement prevents the Zcash Foundation or ECC from acting against community consensus. Governance is proven decentralised (see [Messari report](https://messari.io/report/decentralizing-zcash)). Community polls, ZecHub, and Zcash Foundation A/V Club all enable broad participation. |
| Does Zcash have a backdoor? | No. Neither Zcash nor any cryptographic software we have built contains a backdoor, and never will. |
| Is Zcash controlled by a corporation? | Incorrect. While we partner with companies for research, Zcash remains committed to decentralisation. Multiple autonomous organisations work together toward self-custody and privacy rights. |
| Zcash has limited privacy compared to other privacy coins | No. Monero/Grin-style privacy relies on decoys (which can be defeated). Zcash encrypts all shielded transaction data so every transaction in the pool is indistinguishable. See [Not Private Enough?](https://electriccoin.co/blog/not-private-enough-mixers-and-decoys-wont-protect-you-for-long/). |

**Last updated:** October 2026
**Want to contribute?** [Edit this page on GitHub](https://github.com/ZecHub/zechub/edit/main/site/Glossary_and_FAQs/FAQ.md)
