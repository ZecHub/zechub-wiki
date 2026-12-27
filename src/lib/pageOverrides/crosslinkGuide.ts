// Condensed rewrite of "Crosslink Protocol". The source repeats the same points in the TL;DR, the
// introduction, "Aims and Objectives" and the miners section; this version says each once, keeps the three
// diagrams, the video and the technical terms (LOG_fin, LOG_ba, L, Safety Mode), and drops the claim that
// staking gives coinholders voting rights over upgrades, which is not part of the Crosslink design as
// described by Shielded Labs. If the source no longer has this shape, it is returned untouched.
export function rewriteCrosslinkGuide(original: string): string {
  if (!/^# Crosslink Protocol\s*$/im.test(original)) return original;
  if (!original.includes("### Bounded Availability and Safety Mode") || !original.includes("### Where Crosslink stands")) return original;

  const fm = original.match(/^---\n[\s\S]*?\n---\n/)?.[0] ?? "";
  const edit = original.match(/<a href="https:\/\/github\.com[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
  const img = (id: string) => original.match(new RegExp(`!\\[[^\\]]*\\]\\(/content-images/${id}[^)]*\\)`))?.[0];
  const imgIntro = img("a2ffb19d");
  const imgAnalogy = img("b34afda4");
  const imgLedgers = img("fd039664");
  const video = original.match(/<div className="my-8[\s\S]*?<iframe[\s\S]*?\/>\s*<\/div>/)?.[0];
  if (!imgIntro || !imgAnalogy || !imgLedgers || !video) return original;

  return `${fm}
${edit}

# Crosslink Protocol

Crosslink is a proposed design for the next stage of Zcash consensus: a hybrid of Proof-of-Work (PoW) and Proof-of-Stake (PoS). Miners keep producing blocks, and a group of staked validators adds a second layer that makes blocks final. It is developed by Shielded Labs.

> **Status:** Crosslink is a proposal. It is not active on Zcash mainnet and would have to go through Zcash's standard governance process first. It runs today on Shielded Labs' Feature Net, a public test network.

## At a glance

| | |
|---|---|
| **What it is** | A hybrid PoW/PoS design that combines PoW with a Byzantine Fault Tolerance (BFT) protocol |
| **Main guarantee** | Assured finality as long as either PoW or PoS remains secure |
| **Two ledgers** | A finalized ledger (\`LOG_fin\`) and a lower-latency ledger (\`LOG_ba\`) |
| **Fail-safe** | Safety Mode pauses economic activity if finality falls too far behind |
| **Reward split (current proposal)** | 40% miners / 40% PoS (36% stakers, 4% finalizers) / 20% Dev Fund |
| **Who builds it** | Shielded Labs, with partners such as ZODL |
| **Where it runs** | The Crosslink Feature Net (test network) |

## Why a hybrid design

- **Less dependence on mining hardware.** Staking lets more coinholders help secure the network, instead of only specialized ASIC operators.
- **Stronger security.** Staked validators add protection against chain reorganization and 51% attacks.
- **Lower energy use.** Part of the security moves from computation to stake.
- **A gradual path.** A hybrid is a first step towards pure PoS. It lets mining and staking coexist, and it limits risk while validator stake and confidence grow. Ethereum has run a similar approach in production.

${imgIntro}

## How it works

Crosslink gives Zcash two views of the same chain:

- **Finalized ledger (\`LOG_fin\`).** Once a block is in it, it will not roll back, as long as either the BFT protocol or the PoW chain stays secure. It stays live even under network partitions, with a latency slightly more than double the current Zcash blockchain for equivalent confirmations.
- **Lower-latency ledger (\`LOG_ba\`).** The fast view. It extends the finalized ledger by no more than *L* blocks, and its security and latency are no worse than Zcash's today. In the simplified Crosslink 2* design it is a PoW chain.

${imgLedgers}

**Finalizers.** Validators called finalizers sign off on blocks based on staked ZEC. Stakers delegate coins to a finalizer, and the finalizers with the most stake vote to finalize blocks. Older documents call them notaries. Early phases use a fixed set, and later phases elect them by stake.

**Crosslink 2.** This simplified design unifies the BFT proposers with the miners. That means fewer structural changes and it allows a "dummy" BFT layer, which makes it easier to prototype and deploy.

### Safety Mode

If the finalized ledger falls behind the lower-latency ledger by more than *L* blocks, Crosslink enters **Safety Mode**. PoW block production continues, so basic security holds, but economic activity pauses until finality catches up. This guards against the fast ledger running far ahead of what is final, and it supports recovery from exceptional events such as a major attack.

## An analogy

${imgAnalogy}

A parcel service issues two documents for one delivery. The **tracking scan** appears quickly and is occasionally corrected. The **signed delivery receipt** arrives later, but once it exists nobody disputes it. The lower-latency ledger is the scan and the finalized ledger is the receipt. Safety Mode is the depot refusing to pay out against scans alone while signed receipts have stopped arriving.

## Where Crosslink stands

Crosslink is still a proposal. Shielded Labs' [Crosslink FAQ](https://shieldedlabs.net/crosslink-faq/) says it "would need to go through the standard Zcash governance process" before it could activate on mainnet.

What exists today is the **Feature Net**: a test network run by Shielded Labs, with its own test coin, cTAZ, where anyone can mine, stake and run a finalizer. [Version 14](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v14), released on 1 October 2026, started as plain proof-of-work and switched Crosslink on in stages: staking from block 20,736, the first roster of finalizers taken at block 34,560, and BFT finality from block 36,288. Later releases upgrade the same network: [version 15](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v15) at PoW height 55,296, [version 17](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v17) (5 November 2026) at height 165,000, and [version 18](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v18) (17 November 2026) at block 189,000. Versions [19](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v19) (24 November), [20](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v20) (2 December), [21](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v21) (8 December) and [22](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v22) (17 December 2026) followed on the same network with no new upgrade heights, each able to talk to nodes on the version before it. Version 22 upgrades the node's database the first time it starts, so take a backup before updating. It stops at block 342,376, around 7 January 2027. Starting with [version 16](https://github.com/ShieldedLabs/crosslink_monolith/releases/tag/v16), each version stops running two weeks after it ships, so always run the [latest release](https://github.com/ShieldedLabs/crosslink_monolith/releases/latest).

A few things on this page have moved since it was written:

- **The role called a notary here is called a finalizer** in Shielded Labs' software and release notes. Stakers delegate coins to a finalizer, and the finalizers with the most stake vote to finalize blocks.
- **The code has moved.** The zebra-crosslink repository was retired on 12 November 2026. Feature Net releases come from [crosslink_monolith](https://github.com/ShieldedLabs/crosslink_monolith/releases), and the design is written up in the [Crosslink book](https://shieldedlabs.github.io/crosslink_book/).
- **Staking uses the Ironwood pool.** The [Crosslink FAQ](https://shieldedlabs.net/crosslink-faq/) still says holders stake from Orchard, but Orchard has been spend-only since [Ironwood](/zcash-tech/ironwood) activated, and Shielded Labs has confirmed that staking now happens from Ironwood. Stakers disclose only their stake size, rounded to powers of 10.
- **The reward split is fixed in the current proposal,** not phased in over time: 40% to miners, 40% to proof-of-stake rewards (split 90/10 between stakers and finalizers, so 36% and 4%), and 20% to the Dev Fund. No new coins are created.
- **Finality timing isn't decided.** Something like 10 blocks is a reasonable example, but Shielded Labs hasn't committed to a number. Crosslink is built as a safety mechanism first; faster finality is welcome but secondary.
- **Misbehaving finalizers are handled by users.** The design relies on user-activated slashing: users can coordinate a hard fork that burns all stake delegated to a misbehaving finalizer, so stakers share responsibility for the finalizer they choose. Shielded Labs has drafted a feature in its software to make that coordination easy.

These points were checked with Shielded Labs in December 2026 and are also covered in [a forum explainer reviewed by Shielded Labs](https://forum.zcashcommunity.com/t/no-take-backs-crosslink/60102).

To try it, follow the [Crosslink Feature Net](/guides/crosslink-feature-net) guide. To watch the network without running anything, open the Crosslink tab on [ZecHub Tools](https://zechub.wiki/tools?tool=crosslink).

## What it means for miners

Under the current proposal, miners would receive 40% of each block reward, with another 40% going to proof-of-stake rewards (36% to stakers, 4% to finalizers) and 20% to the Dev Fund. Rewards come from the existing issuance, so the 21 million cap is unchanged. Miners keep producing blocks. Anyone, miners included, can also stake ZEC or run a finalizer. PoW itself does not go away: even in Safety Mode, mining continues.

## Common mistakes

- **Treating it as active.** It is a proposal with a test network, not a mainnet rule.
- **Assuming PoS replaces mining.** It is a hybrid. PoW block production continues alongside staked validation.
- **Reading finality as faster confirmation.** Finality adds rollback safety, not speed. The lower-latency ledger is the fast view.
- **Confusing the two ledgers.** \`LOG_ba\` is not a separate chain: it extends the finalized ledger by at most *L* blocks.

## Related pages

- [Crosslink Feature Net](/guides/crosslink-feature-net): install the desktop app, stake to a finalizer and check your position.
- [Zebra Full Node](/zcash-tech/zebra-full-node): the client Crosslink 2* is planned to be integrated into.
- [Full Nodes](/zcash-tech/full-nodes): how nodes validate consensus rules today.
- [Network Upgrades](/start-here/network-upgrades): how consensus rule changes reach the network.
- [Zcash Monetary Policy](/start-here/zcash-monetary-policy): the block reward structure Crosslink would redistribute.

## Resources

- [Crosslink: Incentivized Feature Net (Zcash Community Forum)](https://forum.zcashcommunity.com/t/crosslink-incentivized-feature-net/55210)
- [Crosslink at Shielded Labs](https://shieldedlabs.net/crosslink/) and the [Feature Net releases](https://github.com/ShieldedLabs/crosslink_monolith/releases)
- [The Crosslink book](https://shieldedlabs.github.io/crosslink_book/)

${video}
`;
}