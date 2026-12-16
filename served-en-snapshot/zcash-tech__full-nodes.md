
<a href="https://github.com/zechub/zechub/edit/main/site/Zcash_Tech/Full_Nodes.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Full Nodes

A full node keeps a complete copy of the Zcash blockchain and checks every new block and transaction against the consensus rules. Running your own means you verify the chain yourself instead of trusting someone else's server.

## At a glance

<FaqGlance items='[{"label":"Zebra · Recommended","text":"Zcash Foundation, written in Rust. Independent implementation. Wallet is separate (Zallet).","href":"/zcash-tech/zebra-full-node"},{"label":"Zakura · Alternative","text":"Valar Group with Project Tachyon. Consensus-compatible fork of Zebra, wallet separate.","href":"/zcash-tech/zakura-node"},{"label":"zcashd · Retired","text":"Electric Coin Company. Original implementation with the wallet built in. Halted on 18 July 2026.","href":"/guides/migration-guide-zcashd-to-zebrad-zallet"}]' />

> **Which to use:** install Zebra (`zebrad`) today. zcashd is gone: its End-of-Support halt was reached on 18 July 2026 at block height 3417100, and those nodes no longer start. The node and the wallet are now separate programs, and Zallet runs against a node and holds the keys.

## Sync and requirements

| | Zebra | Zakura |
|---|---|---|
| **Version to run** | The newest release on the [Zebra releases page](https://github.com/ZcashFoundation/zebra/releases) | The newest release on the [Zakura releases page](https://github.com/zakura-core/zakura/releases) |
| **Initial sync** | From genesis, about 20 hours per Zakura's own comparison | About 5x faster, per Zakura |
| **Fast start** | None | Chain snapshots: archive in about 37 minutes, pruned in under 2 minutes |
| **Disk (mainnet)** | About 300 GB and growing | About 11 GB with a pruned snapshot |
| **Hardware** | 4 cores, 16 GB RAM recommended (minimum 2 cores, 4 GB) | See the [download guide](https://zakura.com/download/) |
| **Ports** | 8233 mainnet, 18233 testnet | Same protocol ports |
| **More** | [Zebra Full Node](/zcash-tech/zebra-full-node) | [Zakura Node](/zcash-tech/zakura-node) |

Sync speeds and snapshot times for Zakura are the project's own figures, not independent tests.

Zebra and Zakura releases stop running on mainnet at an end-of-support block height built into each release (as little as four days and at most eight weeks after release for Zebra 7.x and 8.0), so a version number copied from a guide goes out of date: install the newest release and upgrade again before it stops.

> **NU8 upgrade:** NU8 activates on Mainnet at block **3,685,000** (around 03:22 UTC on 17 December 2026). Zebra 8.0.0 and later support it. Mainnet nodes must run a version that supports NU8 to follow the consensus chain after that height.
>
> NU8 adds V7 transactions and post-quantum transparent payments (Bonsai signatures). Funds already in Sapling can still be moved out, but no new value can enter the Sapling pool.
>
> **Database:** Zebra 8.0.0 moves the state database from format v29 to v30 on first start (no resync required). The move is one-way — earlier releases cannot read v30. Back up `state/v29` (outside the cache directory) before upgrading. Upgrading directly from Zebra 6.x requires a full resync.
>
> **End-of-support:** Zebra 8.0.0 stops on Mainnet after block 3,777,123 (around 19:00 UTC on 12 January 2027). Check the [Zebra releases](https://github.com/ZcashFoundation/zebra/releases) page for the current version and any later cutoffs.

## What a full node does

A full node runs a full copy of a blockchain and gives you access to the protocol's features. It holds a complete record of every transaction since genesis, so it can verify the validity of new transactions and blocks as they are added.

## The implementations

### Zebra

Zebra is an independent, production-ready full node created by the Zcash Foundation and written in Rust. It validates blocks and transactions, takes part in the peer-to-peer network and exposes an RPC interface for applications.

The wallet is a separate component: [Zallet](https://github.com/zcash/zallet) runs against a Zebra node and handles keys and balances. This replaces zcashd, which bundled the node and the wallet in one process.

To serve shielded light wallets, the node runs next to an indexer: the established [lightwalletd](https://github.com/zcash/lightwalletd) or the newer [Zaino](/zcash-tech/zaino).

- [GitHub](https://github.com/ZcashFoundation/zebra/)
- [The Zebra Book](https://zebra.zfnd.org), for set-up instructions
- [Zebra Full Node](/zcash-tech/zebra-full-node): install steps, configuration and hardware requirements

### Zakura

Zakura is a second consensus-compatible full node, forked from Zebra and developed by Valar Group together with Project Tachyon. It follows the same protocol rules and adds faster synchronization, block pruning and a zcashd RPC compatibility layer. See [Zakura Node](/zcash-tech/zakura-node).

### zcashd (retired)

> **zcashd has been retired.** The Electric Coin Company [announced the deprecation](https://z.cash/support/zcashd-deprecation/). The automatic End-of-Support halt was reached on 18 July 2026 at block height 3417100: every unmodified zcashd 6.20.0 node shut down at that height and refuses to restart, and the software does not support NU6.3. Use Zebra. If you hold a zcashd `wallet.dat`, follow the [Migration Guide: zcashd to zebrad/Zallet](/guides/migration-guide-zcashd-to-zebrad-zallet).

zcashd was the original full node for Zcash, developed and maintained by the Electric Coin Company, and it exposed its functions to applications through an RPC interface. [lightwalletd](https://github.com/zcash/lightwalletd) is an example of an application built on a full node so that developers can offer mobile-friendly shielded light wallets without talking to the node directly. Reference: [The zcashd book](https://zcash.github.io/zcash/).

## Why run your own node

- **Network health.** Every node supports decentralization, helps prevent adversarial control and keeps the network resilient to some forms of disruption. DNS seeders expose a list of reliable nodes so that transactions can propagate.
- **Independent verification.** You check every transaction and block yourself, which avoids some privacy risks of using a third-party service to verify for you.
- **Private connections.** Your own node can connect to the network over [Tor](https://zcash.github.io/zcash/user/tor.html), and other users can then reach your node privately through its .onion address.
- **Mining.** Miners need a full node for the mining RPCs such as `getblocktemplate` and `getmininginfo`. See [The Mining Guide](https://zcash.readthedocs.io/en/latest/rtd_pages/zcash_mining_guide.html) or the Community Forum page for [Zcash Miners](https://forum.zcashcommunity.com/c/mining/13).
- **Network data.** Example platforms: [Zcash Block Explorer](https://mainnet.zcashexplorer.app) and [Coin Metrics](https://docs.coinmetrics.io/info/assets/zec). You can also help by running tests, proposing improvements and providing metrics.

## Common mistakes

- Building or installing zcashd and expecting a working node. zcashd halted at the deprecation height and will not restart.
- Running a node and assuming your mobile wallet now uses it. A light wallet keeps talking to whatever server it is configured with until you point it at your own. See [Lightwallet Nodes](/zcash-tech/lightwallet-nodes).
- Running only `zebrad` and expecting light wallets to connect. The node needs an indexer next to it, either lightwalletd or [Zaino](/zcash-tech/zaino).
- Looking for wallet RPCs on the node. Keys and balances moved to Zallet.

## Related pages

- [Zebra Full Node](/zcash-tech/zebra-full-node) - install, configure, and run the recommended node
- [Zakura Node](/zcash-tech/zakura-node) - the second node implementation, forked from Zebra
- [Lightwallet Nodes](/zcash-tech/lightwallet-nodes) - the servers that light wallets query
- [Zaino](/zcash-tech/zaino) - the Rust indexer that serves light wallets
- [Zinder](/zcash-tech/zinder) - the Zcash Foundation's alpha indexer for Zebra and Zakura
- [Running Zcash Services on NixOS](/guides/zcash-nixos) - Zebra, Zakura and the indexers as sandboxed NixOS services with zcash.nix
- [Zcash Wallet Syncing](/zcash-tech/zcash-wallet-syncing) - why syncing works the way it does

## Further learning

- [Support documentation](https://zcash.readthedocs.io/en/latest/)
- [Discord server](https://discord.gg/zcash), or reach out on [X](https://X.com/ZecHub)
