# Wallet filter registry

This is the canonical Dewey-decimal registry for the wallet directory filters.
Wallet content still writes the human-readable label; the wiki resolves it
through this registry, so variants such as `Pool Transfers` and `Pool Transfer`
share one filter option.

New to the wallet directory? Read the [wallet feature guide](./wallet-feature-guide.md)
before editing the registry or `Wallets.md`.

**To add a value**

1. Append a row to `src/data/walletFilterRegistry.csv` with the next free
   number (for example, `5.65`). The columns are `id,label,aliases,definition`;
   category rows use a bare integer id and value rows use `<category>.<n>`.
   Never renumber an existing entry.
2. Write a non-empty Markdown definition. Separate multiple aliases with
   `|`. Mirror the same text under `dictionaries/en.json` →
   `wallets.filterInfo.items`; this check enforces English parity. Alias
   spellings do not get separate dictionary entries.
3. Run `node scripts/check-wallet-filter-registry.mjs --write` to update this
   page, then `node scripts/check-wallet-filter-info.mjs --strict` to confirm
   every value used in `Wallets.md` is registered and every dictionary
   definition is known to the registry.

The tables below are generated. Edit the CSV registry, not this file.

## 1. Devices

Filter by the kind of device the wallet runs on. **Mobile** wallets run as an app on a phone or tablet, while **Desktop** wallets run as a program on a computer. Many wallets support more than one device.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 1.1 | Mobile | — | **Mobile** means the wallet runs as an app on a phone or tablet. Mobile wallets usually sync through a lightwallet server instead of storing the full blockchain, which makes them convenient for everyday payments. |
| 1.2 | Desktop | — | **Desktop** means the wallet runs as an application on a computer. Depending on the wallet, it may sync a full node or connect to a lightwallet server. |
| 1.3 | Web | Web (Browser Extension) | **Web** means the wallet runs in the browser, usually as a browser extension or a web page. Browser extensions are installed into your browser like any other extension. |
| 1.4 | Hardware | — | **Hardware** means the wallet runs on a dedicated physical device, such as a hardware wallet, that keeps your keys offline. |
| 1.5 | Server | Server (CLI / JSON-RPC API) | **Server** means the wallet runs as a background service on a server and is controlled from the command line or by other software, not through an app screen. |

## 2. Operating System

Filter by the operating system the wallet supports, such as Windows, macOS, Linux, Android or iOS. Pick one or several operating systems to see only wallets that run on them.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 2.1 | Android | — | **Android** – the wallet runs as an app on Android devices. |
| 2.2 | iOS | — | **iOS** – the wallet runs as an app on iOS devices. |
| 2.3 | Windows | — | **Windows** – the wallet runs on the Windows operating system. |
| 2.4 | macOS | — | **macOS** – the wallet runs on macOS. |
| 2.5 | Linux | — | **Linux** – the wallet runs on Linux distributions. |
| 2.6 | Browser | Browser (Chrome Extension) | **Browser** – the wallet runs inside a browser, usually as a browser extension or a web page. Even as an extension it is still installed, just into the browser rather than as a standalone app. |
| 2.7 | Android (In Development) | — | **Android (In Development)** – the Android app is not yet released; development is still in progress. |

## 3. Pools

Filter by the Zcash privacy pools a wallet can send and receive funds from. To learn more about pools, see [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). Note that the newer **Ironwood** pool supersedes the earlier **Orchard** pool.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 3.1 | Transparent | — | **Transparent** means the wallet supports transparent ZEC, whose transactions are visible on the public blockchain. Transparent addresses start with `t` and do not hide the sender, receiver, or amount. See [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools) to understand how this differs from shielded pools. |
| 3.2 | Sprout | — | **Sprout** was Zcash's first shielded pool, introduced at launch. It is no longer recommended for new transactions. Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |
| 3.3 | Sapling | Shielded (Sapling) | **Sapling** is an older Zcash shielded pool introduced in 2018, where funds are private. Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |
| 3.4 | Orchard | — | **Orchard** is a Zcash shielded pool introduced in NU5 where funds are private. Think of a pool like a private room: anyone can throw money in, but only you can see and spend your own share. Ironwood is the newer pool that supersedes Orchard. Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |
| 3.5 | Ironwood | — | **Ironwood** is Zcash's newest shielded pool, where funds are private. It supersedes the earlier **Orchard** pool. Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |
| 3.6 | Penumbra Shielded | — | **Penumbra Shielded** means the wallet supports Penumbra's shielded assets, a separate privacy-focused network with its own shielded pool. Learn more at [Penumbra](https://penumbra.fi/learn). |
| 3.7 | RAILGUN (0zkUSDC) | — | **RAILGUN (0zkUSDC)** means the wallet supports RAILGUN's private 0zkUSDC asset, a shielded (privacy-preserving) version of USDC. Learn more at [RAILGUN](https://railgun.org). |
| 3.8 | Shielded (Pool Specification Not Disclosed) | Shielded | **Shielded (Pool Specification Not Disclosed)** means the wallet supports a shielded pool but does not publish which pool specification it uses, so its privacy guarantees cannot be independently verified. Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |

## 4. Wallet Support

Filter by the address and key features a wallet supports, such as unified addresses, hardware wallets like Keystone, or offline signing.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 4.1 | Seed Phrase | — | **Seed Phrase** – the wallet uses a recovery phrase to back up and restore your keys. |
| 4.2 | 12-Word Seed Phrase | — | **12-Word Seed Phrase** – the wallet uses a 12-word recovery phrase to back up and restore your keys. |
| 4.3 | 24-Word Seed Phrase | — | **24-Word Seed Phrase** – the wallet uses a 24-word recovery phrase to back up and restore your keys. |
| 4.4 | Viewing Keys | — | **Viewing Keys** – keys that let you or a third party view an account's transactions without being able to spend. See [Viewing Keys](https://zechub.wiki/zcash-tech/viewing-keys). |
| 4.5 | UFVK | Unified Full Viewing Key (UFVK) | **UFVK** (Unified Full Viewing Key) lets you watch an account's transactions without spending. Share one to show an accountant or monitor activity. See [Viewing Keys](https://zechub.wiki/zcash-tech/viewing-keys). |
| 4.6 | Watch-only | Watch-only Monitoring, Watch-only Wallet | **Watch-only** – the wallet can monitor an account's balances and transactions without holding the spending keys. This is useful for tracking a wallet you do not control. |
| 4.7 | Unified Address | — | **Unified Address** is a Zcash address format that can contain shielded and transparent receivers in one address. Wallets that support it can use the receiver that fits the payment while remaining compatible with different address types. See [Unified Addresses](https://zechub.wiki/using-zcash/unified-addresses). |
| 4.8 | Spending Key | — | **Spending Key** – the secret key that authorizes spending your shielded funds. |
| 4.9 | Private Key | — | **Private Key** – the wallet lets you import and manage your raw private keys directly. |
| 4.10 | Wallet Import | — | **Wallet Import** – the wallet can import keys or a recovery phrase from another wallet. |
| 4.11 | Full Node | — | **Full Node** – the wallet can run a full node, downloading and verifying the entire blockchain by itself. |
| 4.12 | Self-Custodial | Self-Custody | **Self-Custodial** – you hold and control your own keys and funds, with no third party in control. |
| 4.13 | Hardware | — | **Hardware** – the wallet keeps your keys on a dedicated physical hardware device, keeping them offline and safe from malware. |
| 4.14 | Ledger | — | **Ledger** – the wallet works with Ledger hardware wallets to keep your keys offline. See [Ledger Zcash](https://www.ledger.com/coin/wallet/zcash) for Zcash support. |
| 4.15 | Keystone | — | **Keystone** – a hardware wallet made by Keystone that keeps your keys offline. Manage your wallet in the [Keystone web UI](https://keystonewallet.com). |
| 4.16 | SafePal | — | **SafePal** – the wallet works with SafePal hardware wallets to keep your keys offline. |
| 4.17 | Trezor | — | **Trezor** – the wallet works with Trezor hardware wallets to keep your keys offline. See [Trezor Zcash](https://trezor.io/coins/wallet/zcash) for Zcash support. |
| 4.18 | Leek | — | **Leek** – a hardware wallet for Zcash that keeps your keys offline. |
| 4.19 | Cold Signing | — | **Cold Signing** – the wallet can sign transactions offline, without an internet connection. |
| 4.20 | Offline Signing | — | **Offline Signing** – similar to cold signing; the private key never leaves the offline device. |
| 4.21 | MPC Vault | — | **MPC Vault** – the wallet uses multi-party computation to split your keys across devices, so no single device ever holds the full key. |
| 4.22 | QR Code Transaction Signing | — | **QR Code Transaction Signing** – the wallet can sign a transaction by scanning a QR code, usually to approve the transaction on another device. |
| 4.23 | Secure Key Storage | — | **Secure Key Storage** – the wallet stores keys in the device's protected keystore or secure hardware instead of exposing them to the app. |

## 5. Features

Filter by optional features a wallet offers, such as voting, transparent exchange addresses, pool transfers or background sync.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 5.1 | Address Book | — | **Address Book** – the wallet lets you save and reuse your frequent recipient addresses. |
| 5.2 | Address Check | — | **Address Check** – the wallet validates or double-checks addresses before sending to avoid mistakes. |
| 5.3 | Address Rotation | — | **Address Rotation** – the wallet generates a fresh shielded address for each transaction to improve privacy. |
| 5.4 | AI Agent (MCP) | — | **AI Agent (MCP)** – the wallet can be controlled by AI agents through the Model Context Protocol. |
| 5.5 | Atomic Swaps | — | **Atomic Swaps** – the wallet can swap ZEC for other assets without a trusted intermediary. See [Zcash DEX](https://zechub.wiki/using-zcash/dex). |
| 5.6 | Automatic Shielding | — | **Automatic Shielding** means the wallet moves transparent ZEC into a shielded pool automatically. This reduces how often funds remain visible on the public blockchain, but it does not replace your own privacy practices. |
| 5.7 | Background Sync | — | **Background Sync** – the wallet synchronises its address pool in the background, keeping balances up-to-date without user interaction. |
| 5.8 | Balance Chart | — | **Balance Chart** – the wallet shows a chart of your balance over time. |
| 5.9 | Batch Payments | Batch Payouts | **Batch Payments** – the wallet can send payments to multiple recipients in one transaction. |
| 5.10 | CipherPay | — | **CipherPay** – a payment feature that lets you pay for content and subscriptions with ZEC. |
| 5.11 | Command Line Interface | — | **Command Line Interface** – the wallet offers a terminal interface for scripting and power users. |
| 5.12 | Cross-Chain Bridge | — | **Cross-Chain Bridge** – the wallet can move assets between Zcash and other blockchains. |
| 5.13 | CrossPay | — | **CrossPay** – a payment feature for paying online merchants with ZEC. See [CrossPay with Zashi](https://zodl.com/private-cross-chain-payments-with-zashi-crosspay/) for details. |
| 5.14 | DApp Connections | — | **DApp Connections** – the wallet can connect to and interact with decentralized applications. |
| 5.15 | Discord Bot | — | **Discord Bot** – the wallet can be used through a Discord bot. |
| 5.16 | Encrypted Backup | — | **Encrypted Backup** – the wallet backs up your data in an encrypted form. |
| 5.17 | Fiat Off-ramp | — | **Fiat Off-ramp** – the wallet lets you convert ZEC into fiat currency. |
| 5.18 | Financial Insights | — | **Financial Insights** – the wallet offers analytics on your balances and spending. |
| 5.19 | Flexa Payments | — | **Flexa Payments** – the wallet works with Flexa for in-store and online retail payments. See [Flexa Payments](https://flexa.co/payments). |
| 5.20 | Gift Cards | — | **Gift Cards** – the wallet lets you buy gift cards using ZEC. |
| 5.21 | I2P Support | — | **I2P Support** – the wallet can route traffic through the I2P anonymity network. |
| 5.22 | Lending & Borrowing | — | **Lending & Borrowing** – the wallet supports lending or borrowing assets. |
| 5.23 | Local Node Support | — | **Local Node Support** – the wallet can connect to and use your own local node. |
| 5.24 | Memo Viewing | — | **Memo Viewing** – the wallet can read the encrypted memos attached to shielded transactions. |
| 5.25 | Messenger | — | **Messenger** – the wallet includes an encrypted messaging feature. |
| 5.26 | Multi Account | — | **Multi Account** – the wallet supports multiple accounts. |
| 5.27 | Multi Coin | — | **Multi Coin** – the wallet supports multiple cryptocurrencies besides ZEC. |
| 5.28 | Multisig | — | **Multisig** – the wallet requires multiple signatures before funds can be spent. |
| 5.29 | Multisig - FROST | — | **Multisig - FROST** – the wallet uses the FROST threshold signature scheme for multisig. |
| 5.30 | NEAR Intents | — | **NEAR Intents** – the wallet supports intent-based exchanges on NEAR for fast, low-friction swaps. |
| 5.31 | Offline Signing | Air-Gapped Signing, Air-Gap (QR) Signing, Offline Signing (PCZT) | **Offline Signing** – the wallet can sign transactions without exposing keys online. |
| 5.32 | OHTTP | — | **OHTTP** – the wallet uses Oblivious HTTP to hide request metadata from intermediaries. |
| 5.33 | P2P Payments | — | **P2P Payments** – the wallet supports direct peer-to-peer payments. |
| 5.34 | P2P Trading | — | **P2P Trading** – the wallet supports trading directly with other users. |
| 5.35 | Passphrase Protection | — | **Passphrase Protection** – the wallet supports an extra passphrase to protect your recovery phrase. |
| 5.36 | Payment Request | Payment Links, Payment Requests | **Payment Request** – the wallet can generate payment request URIs. See [Using Zcash / Payment Request URIs](https://zechub.wiki/using-zcash/payment-request-uris). |
| 5.37 | PepperSync | — | **PepperSync** – a synchronization feature that protects your metadata while syncing. |
| 5.38 | Pool Transfer | Pool Transfers, Pool Transfer (Sapling to Ironwood) | **Pool Transfer** – moving ZEC between the transparent and shielded pools (for example, from Transparent to Orchard). Learn more at [Using Zcash / Shielded Pools](https://zechub.wiki/using-zcash/shielded-pools). |
| 5.39 | QR Payments | QR Code Payments | **QR Payments** – the wallet supports paying by scanning or showing QR codes. |
| 5.40 | Reproducible Build | — | **Reproducible Build** – the wallet's builds are reproducible, so anyone can verify the release matches the source. |
| 5.41 | RPC Interface | Bitcoin Core-style JSON-RPC | **RPC Interface** – the wallet exposes a remote procedure call interface for developers. |
| 5.42 | Secure Enclave | — | **Secure Enclave** – the wallet stores keys in the device's hardware secure enclave. |
| 5.43 | Security Key Support | — | **Security Key Support** – the wallet supports hardware security keys for signing. |
| 5.44 | Shielded Memo | — | **Shielded Memo** – the wallet supports private encrypted memos attached to shielded transactions. See [Using Zcash / Memos](https://zechub.wiki/using-zcash/memos). |
| 5.45 | Shielded Transactions | Private Payments | **Shielded Transactions** – the wallet supports private shielded transactions that hide sender, receiver, and amount. See [Using Zcash / Transactions](https://zechub.wiki/using-zcash/transactions). |
| 5.46 | Shielded USDC | — | **Shielded USDC** – the wallet supports a shielded (private) version of the USDC stablecoin. |
| 5.47 | Spend before Sync | — | **Spend before Sync** – the wallet lets you spend before it has fully synced the blockchain. |
| 5.48 | Swaps | Cross-Chain Swaps, Decentralized Exchange (DEX), Swap | **Swaps** – the wallet supports swapping ZEC for other assets. See [Zcash DEX](https://zechub.wiki/using-zcash/dex). |
| 5.49 | Testnet Support | — | **Testnet Support** – the wallet can be used on the Zcash testnet for testing. |
| 5.50 | TEX Address | — | **TEX Address** – a transparent-address-exchange format that lets you send ZEC to or from an exchange address. See [Using Zcash / Transparent Exchange Addresses](https://zechub.wiki/using-zcash/transparent-exchange-addresses). |
| 5.51 | Tor Support | — | **Tor Support** – the wallet can route traffic through the Tor network for privacy. |
| 5.52 | Transaction Export | — | **Transaction Export** – the wallet can export your transaction history. |
| 5.53 | Transaction History | — | **Transaction History** – the wallet shows a full history of your transactions. |
| 5.54 | Transaction Notifications | Payment Notifications | **Transaction Notifications** – the wallet notifies you when you send or receive funds. |
| 5.55 | Voting | — | **Voting** – the wallet supports on-chain governance voting for Zcash improvement proposals. |
| 5.56 | Wallet Recovery | — | **Wallet Recovery** – the wallet can recover your funds from a recovery phrase. |
| 5.57 | X Tipping | — | **X Tipping** – the wallet supports tipping on X (Twitter). |
| 5.58 | ZNS Names | .zcash Names | **ZNS Names** – the wallet supports human-readable names from the Zcash Name Service. See the [ZNS documentation](https://zns.tech/). |
| 5.59 | Biometric Authentication | — | **Biometric Authentication** – the wallet can unlock or approve actions with a fingerprint, face, or other biometric check. |
| 5.60 | Multi-Chain | — | **Multi-Chain** – the wallet supports assets or transactions on more than one blockchain, not only Zcash. |
| 5.61 | Offline Private Key Storage | — | **Offline Private Key Storage** – the wallet keeps private keys offline, separate from the networked device that signs or broadcasts transactions. |
| 5.62 | On-Demand Shielding | — | **On-Demand Shielding** – the wallet can shield transparent ZEC when you choose, rather than only automatically. |
| 5.63 | QR Code Communication | — | **QR Code Communication** – the wallet exchanges addresses, payment requests, or signing data with another device by showing or scanning QR codes. |
| 5.64 | ZEC Support | — | **ZEC Support** – the wallet supports Zcash (ZEC) as an asset, including sending, receiving, or holding it. |
| 5.65 | Hardware Wallet Signing | — | **Hardware Wallet Signing** – the wallet can sign transactions using a dedicated hardware wallet, keeping your keys offline. |
| 5.66 | Post-Quantum Transparent Address | Post-Quantum Transparent Address (Bonsai), Bonsai (Post-Quantum) Addresses, Post-Quantum Vault (Bonsai) | **Post-Quantum Transparent Address** – the wallet can receive and hold ZEC at a Bonsai address, the transparent address type that came with NU8 and is designed to resist quantum computers. Amounts and addresses are still public. |
| 5.67 | Send to Post-Quantum Address | — | **Send to Post-Quantum Address** – the wallet can pay a post-quantum (Bonsai) address, but this does not mean that it can create one to receive ZEC. |
| 5.68 | Cross-Chain Payments | Cross-Chain Payments (NEAR) | **Cross-Chain Payments** – the wallet can use ZEC to pay someone who receives another asset on a different blockchain. |
| 5.69 | Deposit Webhooks | — | **Deposit Webhooks** – the wallet can notify another program, such as a shop or exchange backend, when a payment arrives. |
| 5.70 | Multi Wallet | — | **Multi Wallet** – one installation can manage several separate wallets. |

## 6. Stage

Filter by how mature and ready a wallet is, from early **In Progress** builds to **Production** wallets that are actively maintained and released.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 6.1 | Production | — | **Production** – the wallet is actively maintained and released. |
| 6.2 | Beta | — | **Beta** – features are functional but may still have bugs. |
| 6.3 | In Progress | — | **In Progress** – development is ongoing, releases are irregular. |
| 6.4 | Not Ready | — | **Not Ready** – the wallet does not yet meet the project’s readiness criteria. |
| 6.5 | Not Verified | — | **Not Verified** – the wallet’s status has not been assessed. |

## 7. Nym Mixnet

Filter by whether the wallet routes Zcash traffic through the Nym mixnet for enhanced network privacy.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 7.1 | Supported | — | **Supported** – the wallet routes traffic through the Nym mixnet for enhanced network privacy. The Nym mixnet mixes network traffic to protect your metadata; learn more at [Nym](https://nymtech.net). |

## 8. Source

Filter by whether the wallet's source code is open and publicly reviewable, or closed.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 8.1 | Open Source | — | **Open Source** means the wallet's source code is publicly available for review and reuse. The wallet card links to the repository when one is listed. |
| 8.2 | Closed Source | — | **Closed Source** means the wallet's source code is not published for public review. You can still check the wallet's website and independent reviews before using it. |

## 9. Network Upgrades

Filter by the Zcash network upgrades a wallet supports. Each option is a network upgrade version; selecting one shows wallets that report compatibility with it. The compatibility status is also shown on each wallet card.

| ID | Label | Aliases | Definition |
| --- | --- | --- | --- |
| 9.1 | NU7 | — | **NU7** is a Zcash network upgrade, active since November 2026. It introduced 25-second target blocks, the Network Sustainability Mechanism, and the end of version 4 transactions. Wallets marked **Compatible** or **Compatible for Transparent ZEC** are included; **In Progress**, **Not Ready**, and **Not Verified** are not. |
| 9.2 | NU8 | — | **NU8** is a Zcash network upgrade, active on Mainnet since block 3,685,000 (17 December 2026). It introduced post-quantum transparent addresses and version 7 transactions, and closed the Sapling pool to new funds. Wallets marked **Compatible** or **Compatible for Transparent ZEC** are included; **In Progress**, **Not Ready**, and **Not Verified** are not. See [Zakura's NU8 guide](https://zakura.com/nu8/) for details. |
