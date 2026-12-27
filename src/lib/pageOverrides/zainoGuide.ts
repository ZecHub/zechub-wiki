// Update of the Zaino page (checked 6 Nov 2026 against the Zaino README (github.com/zingolabs/zaino) and the Z3 README
// (github.com/ZcashFoundation/z3)). Verified there: Zaino indexes finalized chain, best chain and mempool from Zebra;
// the default Z3 stack does not need standalone Zaino. Zallet dropped its Zaino backend in 0.1.0-beta.4 and reads Zebra's state (Zallet's
// CHANGELOG.md and backends/zebra at v0.1.0-beta.5, checked 26 Dec 2026). Z3 still pins the older beta.1 with embedded Zaino libraries;
// the indexer Compose profile starts Zaino (mainnet ports 8137 gRPC, 8237 JSON-RPC); JSON-RPC has no transport encryption
// and public binds are rejected unless a build feature is set; gRPC may bind publicly only with TLS; the optional
// metrics/admin listener is unauthenticated. The READMEs do not mention Ironwood, so the Ironwood status comes from the Zainod release announcements
// (forum.zcashcommunity.com/t/zainod-release-announcements/55845) and the 0.6.0 release notes (newreleases.io mirror):
// 0.6.0 (2026-07-13) added full Ironwood (NU6.3) support, upgrade before block 3,428,143, Zebra 6.0.0. NU7 (0.11.0) and NU8 (0.12.0) come from the
// release notes in Zaino's new repository (github.com/umbriel-sys/zaino/releases), checked 26 Dec 2026. The "Last updated: August 2026" line was removed (it goes stale). Every edit is optional.
const EDITS: Array<[string, string]> = [
  [
    "## Zaino and lightwalletd",
    "## Release status\n\nSince 0.11.0, Zaino is released from its new home at Umbriel Systems, [umbriel-sys/zaino](https://github.com/umbriel-sys/zaino/releases). Earlier versions came from Zingo Labs, which announced them on the [Zcash Community Forum](https://forum.zcashcommunity.com/t/zainod-release-announcements/55845). The releases relevant to network upgrades:\n\n| Version | Date | Relevant change |\n|---|---|---|\n| 0.4.0 | June 18, 2026 | NU6.2 support, announced as full parity with lightwalletd |\n| 0.6.0 | July 13, 2026 | Full Ironwood (NU6.3) support, built on Zebra 6.0.0. Operators had to upgrade before block 3,428,143 |\n| 0.8.0 | August 14, 2026 | Mempool upgrade with vulnerability mitigations |\n| 0.11.0 | December 4, 2026 | NU7 and Zebra 7 support |\n| 0.12.0 | December 16, 2026 | NU8 support. Needs zebrad 8.0.0 or Zakura 1.10.0, or later |\n\nNU8 activated on Mainnet at block 3,685,000, so run 0.12.0 or later. Version 0.11 keeps running and answering after that block, but its chain stops at the block before. Upgrade the validator first, then Zaino. The [0.12.0 release notes](https://github.com/umbriel-sys/zaino/releases/tag/zainod-0.12.0) have the steps. Z3's `indexer` profile still pins Zaino 0.6.0 and Zebra 6.2.3, which don't support NU7 or NU8, so its defaults no longer follow Mainnet.\n\n## Zaino and lightwalletd",
  ],
  [
    "* Zaino is active infrastructure, but operators should check the official Zaino and Z3 documentation for current deployment details before running it in production.",
    "* Since NU8 (Mainnet block 3,685,000), Zaino needs version 0.12.0 or later to follow the chain. Upgrade Zebra or Zakura first.",
  ],
  [
    "In the default Z3 deployment, Zebra and Zallet run together. Zallet reaches Zebra directly, so an operator running only a local wallet stack does not need to start the standalone Zaino service.",
    "In the default Z3 deployment, Zebra and Zallet run together. Zallet gets its chain data from Zebra, so an operator running only a local wallet stack does not need the standalone Zaino service. Since 0.1.0-beta.4, Zallet reads Zebra's state database directly and also uses Zebra's RPC. Versions up to 0.1.0-beta.3 had a Zaino backend, which embedded Zaino's indexer libraries. See [Z3 Stack](/zcash-tech/z3-stack) for the Zallet version Z3 pins, and [Zallet](/zcash-tech/zallet).",
  ],
  [
    "lightwalletd is the original light wallet server. Zaino is the Rust-based successor path for this role.",
    "[lightwalletd](/zcash-tech/lightwallet-nodes) is the original light wallet server. Zaino is the Rust-based successor path for this role.",
  ],
  [
    "Zaino exposes two kinds of network service. The gRPC service is the lightwallet-facing API. The JSON-RPC service is intended for loopback or trusted private networks unless an external layer provides protection. Do not expose an unauthenticated or unencrypted JSON-RPC endpoint to the public internet.",
    "Zaino exposes two kinds of network service. In Z3 the mainnet ports are 8137 for gRPC and 8237 for JSON-RPC.\n\n* **gRPC** is the lightwallet-facing API. It may bind to a public address only with TLS configured.\n* **JSON-RPC** has no transport encryption. It is meant for loopback or trusted private networks, and Zaino rejects public binds unless a build feature explicitly allows them. Do not expose it to the public internet.\n* The optional metrics and admin listener is unauthenticated and unencrypted. Keep it on a private network.",
  ],
  [
    "**Presenting planned features as already deployed.** Zaino is actively developed, so check the current release notes and docs before describing a feature as available.",
    "**Presenting planned features as already deployed.** The Zaino README describes the gRPC and JSON-RPC support as its scope. Check the current release notes and docs before describing a feature as available.",
  ],
  [
    "[Zaino GitHub repository](https://github.com/zingolabs/zaino)",
    "[Zaino GitHub repository](https://github.com/umbriel-sys/zaino)",
  ],
  [
    "[Zaino releases](https://github.com/zingolabs/zaino/releases)",
    "[Zaino releases](https://github.com/umbriel-sys/zaino/releases)",
  ],
  ["\n**Last updated:** August 2026\n", "\n"],
];

export function rewriteZainoGuide(original: string): string {
  if (!/^# Zaino Indexer\s*$/im.test(original)) return original;
  let t = original;
  for (const [a, b] of EDITS) if (t.includes(a)) t = t.replace(a, b);
  return t;
}
