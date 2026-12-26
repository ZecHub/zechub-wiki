// Update of the Zallet page (checked 7 Nov 2026). Sources: the Zebra book page on Zallet (zebra.zfnd.org/user/zallet.html:
// beta.3 reads database format 28 written by Zebra 6.x and cannot read Zebra 7.0.0-rc.0 state (format 29); the release after
// beta.3 keeps only the Zebra backend; same machine as zebrad, zebrad built with the indexer feature (release binaries and
// images lack it), ports 8232/8230, unauthenticated indexer gRPC, no remote backend yet), the Zallet Book (beta warnings),
// and the Zcash Community Forum wallet tracker of Aug 20, 2026 (Zallet v0.1.0-beta.2, July 28, Ironwood-capable; beta.1
// around July 13). NU7 is not mentioned in any of them. YWallet replaced by Zkool in the comparison table (YWallet will
// not be updated for Ironwood). Not verified (original text kept): the zcashd halt block 3417100, zecd comparison cells,
// the RPC lists. Every edit is optional: if its text is not found it is skipped.
// Updated 26 Dec 2026 for NU8: Zallet v0.1.0-beta.5 changelogs (root and backends/zebra), released Dec 17, 2026.
const LINKS: Record<string, string> = {
  Zebra_Full_Node: "/zcash-tech/zebra-full-node",
  Zakura_Node: "/zcash-tech/zakura-node",
  Zaino: "/zcash-tech/zaino",
  Lightwallet_Nodes: "/zcash-tech/lightwallet-nodes",
  Full_Nodes: "/zcash-tech/full-nodes",
  ZECD: "/zcash-tech/zecd",
  Zcash_Wallet_Syncing: "/zcash-tech/zcash-wallet-syncing",
  Viewing_Keys: "/zcash-tech/viewing-keys",
};

const REQUIREMENTS = [
  "## Requirements and known issues",
  "",
  "From the [Zebra book page on Zallet](https://zebra.zfnd.org/user/zallet.html):",
  "",
  "- **Match the versions.** Zallet 0.1.0-beta.5 (17 December 2026) follows NU8 (block 3,685,000), and its `zebra` backend requires zebrad 8.0.0 or later, not an 8.0.0 release candidate ([backend changelog](https://github.com/zcash/zallet/blob/v0.1.0-beta.5/backends/zebra/CHANGELOG.md)). It reads database format 30, which Zebra 8 writes, and cannot read the format 29 state of Zebra 7.x, so upgrade both together.",
  "- **Same machine.** Zallet reads zebrad's cache directory directly, so it must run on the same machine as zebrad. A remote backend is only a proposal ([zcash/wallet issue 899](https://github.com/zcash/wallet/issues/899)).",
  "- **Indexer build.** zebrad must be built with the `indexer` feature. Release binaries and the published Docker images do not include it. Without it, Zallet starts but reads an empty spending-transaction index.",
  "- **Keep the indexer private.** The indexer gRPC service has no authentication. Bind it to loopback (the book uses 127.0.0.1:8230, with JSON-RPC on 127.0.0.1:8232).",
  "- **Backends.** From 0.1.0-beta.4, Zebra is Zallet's only chain backend. The Zaino backend was removed.",
  "",
].join("\n");

const EDITS: Array<[string, string]> = [
  [
    "- Latest published release: **v0.1.0-beta.4** (2 November 2026). It follows [NU7](NU7.md) and needs `zebrad` **7.0.0 or later**.",
    "- Latest published release: **v0.1.0-beta.5** (17 December 2026). It follows [NU8](/zcash-tech/nu8) and needs `zebrad` **8.0.0 or later**.",
  ],
  ["a `zebrad` 7.0.0 or later, built with the `indexer` feature", "a `zebrad` 8.0.0 or later, built with the `indexer` feature"],
  ["## Getting started", REQUIREMENTS + "\n---\n\n## Getting started"],
  ["| | Zallet | zecd | Zashi / ZODL / YWallet |", "| | Zallet | zecd | Zashi / ZODL / Zkool |"],
];

export function rewriteZalletGuide(original: string): string {
  if (!/^# Zallet\s*$/im.test(original)) return original;
  let t = original.replace(/\((\w+)\.md\)/g, (m, n: string) => (LINKS[n] ? "(" + LINKS[n] + ")" : m));
  for (const [a, b] of EDITS) if (t.includes(a)) t = t.replace(a, b);
  return t;
}
