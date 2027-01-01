// Update of the Zakura Node page (checked 7 Nov 2026). Sources: Zakura v1.7.0 release notes (github.com/zakura-core/zakura,
// released Oct 22, 2026: NU7 on mainnet at height 3,543,405, older releases halt before NU7, mainnet end of support at height
// 3,640,098 est. Dec 4, 2026, config/DB changes), the Zakura README (nearly 5x faster sync, ~11 GB pruned snapshots, optional
// zcashd RPC compat mode, P2P v2 off by default with known DoS risks and not production-hardened, MIT/Apache-2.0), and a NU7
// explainer (Zebra 7.0.0+ or Zakura 1.7.0+ required, zcashd end of life July 2026). Removed: "DoS-resistant gossip" (README
// says the opposite for now), the "~300 GB for a full Zebra node" and Zebra "Partial" zcashd-RPC figures (no source), the
// "Led by" TL;DR line. Not verified (original text kept): the Valar Group / Project Tachyon collaboration and leads, the
// benchmark figures (Zakura's own), the Zakura Common numbers. The 1.8.3 release (5 Nov 2026) comes from nodeReleaseNotes.ts, checked on the releases page in an earlier session. Every edit is optional: if its text is not found it is skipped.
// Updated 22 Dec 2026 for NU8: Zakura v1.10.0 release notes (released Dec 14, 2026) and Zebra v8.0.0 release notes.
// The P2P default per network and the ignored peer_memory_budget_bytes line come from running zakurad 1.11.0 on 29 Dec 2026.
const TLDR = [
  "## TL;DR",
  "",
  "- Zakura is a Zcash full node written in Rust, forked from Zebra and consensus-compatible with it.",
  "- NU8 activated on December 17, 2026. Mainnet nodes need a Zakura or Zebra release that supports it. Each release stops at a set block, so install the newest one.",
  "- Native block pruning and published snapshots cut disk use and sync time, by the project's own figures.",
  "- An optional compatibility mode reproduces the legacy zcashd RPC interface.",
  "- The experimental P2P transport is off by default on Mainnet and not yet production-hardened. The generated config turns it on for other networks.",
  "",
].join("\n");

const NU7 = [
  "### NU8, NU7 and Ironwood",
  "",
  "NU8 activated on mainnet at block 3,685,000 on December 17, 2026. Zakura 1.10.0 (December 14, 2026) was the first stable release to follow the chain past it. The last block is 3,678,627 for every 1.9.x release, 3,728,739 (around December 29, 2026) for every 1.10.x release, and 3,752,904 (early January 2027) for 1.11.0. If you run a separate zcashd sidecar, it needs v1.4.0 or later. Each release stops at a set block a few weeks after it ships, so install the newest one from the [releases page](https://github.com/zakura-core/zakura/releases). Sources: release notes of [v1.10.0](https://github.com/zakura-core/zakura/releases/tag/v1.10.0) and [v1.11.0](https://github.com/zakura-core/zakura/releases/tag/v1.11.0).",
  "",
  "Earlier upgrades: Ironwood (NU6.3) activated on July 28, 2026, and NU7 at block 3,543,405 on November 6, 2026.",
  "",
  "#### Upgrading from before 1.7.0",
  "",
  "The 1.7.0 release notes list changes that can stop a node from starting. Check them if your node ran an older version:",
  "",
  "- `nat_traversal = true` and `qlog_dir` under `[network.zakura]` now fail at startup. Set `nat_traversal` to false or remove it.",
  "- `tracing.endpoint_addr` is removed. Set `tracing.filter` before startup instead.",
  "- Durations in weeks, months or years are rejected. Write them in days or smaller units.",
  "- TOML arrays used as config sections, such as `rpc = []`, are rejected.",
  "- Log targets change from `iroh` to `zakura_quic`, so update tracing filters.",
  "- Pruned databases no longer keep transparent address and spender indexes. Address balance, UTXO and history queries then return an explicit unavailable error. The database upgrade runs in place, and older binaries cannot open the upgraded state.",
  "",
  "Source: [Zakura v1.7.0 release notes](https://github.com/zakura-core/zakura/releases/tag/v1.7.0).",
  "",
].join("\n");

const EDITS: Array<[string, string]> = [
  ["layer, currently **disabled by default**.", "layer, currently **disabled by default on Mainnet**."],
  ['- **Old generated configs and native P2P.** `zakurad generate` used to write `peer_memory_budget_bytes = 8589934592` (8 GiB). Since 1.8.3 that admits about half as many native P2P connections, and 4 GiB or less won\'t start a node that runs native P2P. Raise `[network.zakura] peer_memory_budget_bytes` to at least 15 GiB, or delete the line to use the new 15 GiB default ([v1.8.3](https://github.com/zakura-core/zakura/releases/tag/v1.8.3)).',
   '- **Old generated configs and native P2P.** `zakurad generate` used to write `peer_memory_budget_bytes`. Version 1.11.0 ignores that line and logs that it is deprecated: `[memory] budget` now sets the size. You can delete the old line.'],
  ['The 1.8.x releases are "Supported on Mainnet until block 3,643,309, around December 3, 2026", with upgrade warnings about three days earlier ([v1.8.8](https://github.com/zakura-core/zakura/releases/tag/v1.8.8)). Check the newest release before that date',
   'Version 1.11.0, for example, stops after block 3,752,904, in early January 2027 ([v1.11.0](https://github.com/zakura-core/zakura/releases/tag/v1.11.0)). Check for a newer release before yours stops'],
  ["Zakura publishes pre-built chain snapshots that dramatically reduce initial sync time:", "Zakura publishes pre-built chain snapshots that reduce initial sync time. The times below are the project's own figures:"],
  ["- Sub-500ms worst-case block propagation across the network\n- Mempool aggregation for more efficient transaction relay\n- DoS-resistant gossip protocol to improve network resilience",
   "- Sub-500ms worst-case block propagation across the network\n- Mempool aggregation for more efficient transaction relay\n\nThe README warns that this layer has known denial-of-service risks and is not yet production-hardened. In version 1.7.0 it moved to a Zakura-owned QUIC transport (`zakura-quic`), and earlier releases connect to it only over the legacy Zcash protocol."],
  ["| Status | Deprecated | Active | Active (v1.0.0 Jul 2026; v1.8.8 Nov 2026) |", "| Status | End of life (July 2026) | Active | Active |"],
  ["| zcashd RPC compat | Native | Partial | Yes (compat mode) |\n", ""],
  ["| Sync speed | Baseline | ~1× | ~5× faster |", "| Sync speed | Baseline | Reference | Nearly 5× faster (project figure) |"],
  ["## How Zakura Relates to Other Zcash Nodes", "## How Zakura Relates to Other Zcash Nodes\n\nThe comparison below follows the Zakura project's own description of the nodes."],
  ["(Zebra_Full_Node.md)", "(/zcash-tech/zebra-full-node)"],
  ["(Zaino.md)", "(/zcash-tech/zaino)"],
  ["(Full_Nodes.md)", "(/zcash-tech/full-nodes)"],
  ["(Lightwallet_Nodes.md)", "(/zcash-tech/lightwallet-nodes)"],
  ["a Rust-based indexer compatible with Zebra and Zakura", "a Rust-based indexer that reads chain data from a Zebra or Zakura validator"],
];

export function rewriteZakuraNodeGuide(original: string): string {
  if (!/^# Zakura Node\s*$/im.test(original)) return original;
  let t = original;
  t = t.replace(/## TL;DR[\s\S]*?(?=\n---)/, TLDR.trimEnd() + "\n");
  t = t.replace(/### Ironwood \(NU6\.3\) Compatible[\s\S]*?(?=\n---)/, NU7.trimEnd() + "\n");
  for (const [a, b] of EDITS) if (t.includes(a)) t = t.replace(a, b);
  return t;
}
