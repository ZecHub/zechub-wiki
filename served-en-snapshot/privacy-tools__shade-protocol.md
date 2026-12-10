[![Edit Page](https://img.shields.io/badge/Edit-blue)](https://github.com/zechub/zechub/edit/main/site/Privacy_Tools/Shade_Protocol.md)

# Shade Protocol

Shade Protocol was a privacy-preserving DeFi ecosystem built on Secret Network. It offered a governance and treasury token, a privacy-focused stablecoin, lending and swaps, with balances and transactions kept encrypted.

> **Status: winding down.** In June 2026 the Shade team announced that the protocol was entering maintenance mode: ShadeX, SILK minting, bonds, analytics and SHD staking are being wound down, and the team is focused on Feather, a separate lending product ([The Road to Feather](https://forum.shadeprotocol.io/t/the-road-to-feather/593)). SHD holders could burn their tokens to register for a future Feather allocation, with no guaranteed amount; that window was later brought forward and has closed ([CryptoSlate, 21 August 2026](https://cryptoslate.com/holders-face-permanent-token-destruction-with-no-guarantee-of-value-as-immediate-deadline-looms-for-shades-privacy-protocol/)). Separately, SCRT Labs said it would end its own development of the Secret L1 on 1 September 2026. This page is kept as a record of what Shade was. Do not use it as a guide to an active privacy tool.

## What Shade was

Shade ran on Secret Network, a Cosmos-based layer 1 with **encrypted smart contracts**. Contract inputs, outputs and state are encrypted, so data stays off the public ledger. Developers could build apps with encrypted data on Secret and, through cross-chain messaging, on other blockchains.

![Secret Network Diagram](/content-images/1-yyZ5hFOw6z8zXX_rgJn5iw-9091067aa1.webp)

It also used two standard Cosmos components:

- **Cosmos SDK**, a modular framework for building interoperable blockchains.
- **Tendermint Core**, which provides Byzantine Fault Tolerant (BFT) consensus with fast finality.

![Cosmos SDK and Tendermint Core Diagram](/content-images/83dfbb311bfd6ce22d1c9468160d8e33b4c5ce8e-ed16bb7658.webp)

Together these let Shade offer encrypted transactions, private asset management and selective disclosure, while staying part of the wider Cosmos ecosystem.

## The two tokens

| Token | Role |
| --- | --- |
| **Shade (SHD)** | Treasury, governance and revenue-sharing token. Used for staking, governance proposals, liquidity provision and bonds. |
| **Silk (SILK)** | A privacy-focused stablecoin. Instead of tracking one currency, it was pegged to a weighted basket (USD, CAD, EUR, JPY, plus gold and Bitcoin) to avoid depending on a single peg. |

Both used **viewing keys**, so balances were hidden unless the owner chose to share them.

![Shade and Silk Tokens - Part 1](/content-images/9wTrxCdx8AoRcCwsGub13QXuY-807ed3b400.webp)

![Shade and Silk Tokens - Part 2](/content-images/IUC9YWfErTebCBsMkdbCnjSWGEY-4ed6d5cedf.webp)

## What it offered

- **Privacy.** Encrypted inputs, outputs and state kept balances and transaction history off the public ledger.
- **Stable value.** Silk aimed to hold its value without relying on the US dollar, using the Silk Currency Basket. The team argued that gold and Bitcoin held value better than traditional currencies.
- **Decentralized governance.** Token holders could propose changes and vote on the protocol's direction.
- **Interoperability.** Being in the Cosmos ecosystem let Shade interact with other chains while keeping those transfers confidential.

![Interoperability Diagram](/content-images/3zIwSJHEwP9tkn4aI0do0lhgFTE-2aed930de0.webp)

## Why it appears here

Shade is a separate project from Zcash. It is listed with other privacy tools because it applied similar ideas, encrypted state and selective disclosure, to DeFi. If you are looking for private ways to swap or hold value today, check the current state of any project before using it, and prefer tools you can verify.

## Links

- [Shade Protocol website](https://shadeprotocol.io/)
- [The Road to Feather](https://forum.shadeprotocol.io/t/the-road-to-feather/593)
- [What is Shade Protocol? (Medium)](https://medium.com/@shadeprotocoldevs/what-is-shade-protocol-efc1ef7aeabf)
- [Messari profile](https://messari.io/project/shade/profile)
