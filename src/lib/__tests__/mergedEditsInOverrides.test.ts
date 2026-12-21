/**
 * Six pages are served from a rewrite in src/lib/pageOverrides, so an edit merged
 * into the source page in ZecHub/zechub does not reach readers unless the rewrite
 * carries it too. Each fixture below is trimmed from the current source page
 * (ZecHub/zechub main) and keeps the lines the rewrite's guard looks for plus the
 * line the merged edit added. Each test checks that the guard still fires and
 * that the added text is in the served page.
 */

import { rewriteZcashResourcesPage } from "@/lib/pageOverrides/zcashResourcesPage";
import { rewriteWalletSyncing } from "@/lib/pageOverrides/walletSyncingGuide";
import { rewriteZodlPage } from "@/lib/pageOverrides/zodlPage";
import { rewriteShieldedPoolsGuide } from "@/lib/pageOverrides/shieldedPoolsGuide";
import { rewriteHashFunctionsGuide } from "@/lib/pageOverrides/hashFunctionsGuide";
import { rewriteZcashLabsPage } from "@/lib/pageOverrides/zcashLabsPage";

describe("merged source edits shown on override pages", () => {
  it("Zcash Resources names Zakura as another node option (zechub#3144)", () => {
    const source = [
      "# Zcash Resources",
      "",
      "**[Zcash GitHub](https://github.com/zcash/zcash)**",
      "",
      "Got coding chops and want to dive deeper into the technical side of Zcash? The Zcash GitHub Repo is the repository for zcashd, the first Zcash node implementation. zcashd reached its automatic end-of-support halt on 18 July 2026 and is no longer maintained, and the download page this entry used to link to is no longer served. The maintained stack is [Zebra](https://github.com/ZcashFoundation/zebra) for the node and [Zallet](https://github.com/zcash/zallet) for the wallet — see the [zcashd to Zebra and Zallet migration guide](https://zechub.wiki/guides/migration-guide-zcashd-to-zebrad-zallet). [Zakura](https://github.com/zakura-core/zakura), a full node forked from Zebra, is another node option and has a zcashd compatibility mode.",
      "",
    ].join("\n");
    const served = rewriteZcashResourcesPage(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## Code and technical documentation");
    const zakura =
      "[Zakura](https://github.com/zakura-core/zakura), a full node forked from Zebra, is another node option and has a zcashd compatibility mode.";
    // once in the table, once in the phone cards
    expect(served.split(zakura).length - 1).toBe(2);
    expect(served).not.toContain("compatibility mode..");
  });

  it("Zcash Wallet Syncing links Wallet Birthday Height under Related pages (zechub#2861)", () => {
    const source = [
      "# Zcash Wallet Syncing",
      "",
      '<a href="">',
      '    <img src="/content-images/363d08df-b7b7-461b-a386-251d9ad702ca-a857cd8385.webp" alt="" width="140" height="150"/>',
      "</a>",
      "",
      '<a href="">',
      '    <img src="/content-images/eee7e08d-5c98-4c88-a48e-12f7a92a195f-316493530f.webp" alt="" width="110" height="230"/>',
      "</a>",
      "",
      "- [Wallet Birthday Height](/using-zcash/wallet-birthday-height) — the block a wallet starts scanning from when you restore it.",
      "",
    ].join("\n");
    const served = rewriteWalletSyncing(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## Approaches at a glance");
    const related = served.slice(served.indexOf("## Related pages"), served.indexOf("## Resources"));
    expect(related).toContain(
      "- [Wallet Birthday Height](/using-zcash/wallet-birthday-height) - the block a wallet starts scanning from when you restore it\n",
    );
  });

  it("ZODL says Android 3.20.0 uses an Oblivious HTTP relay by default (zechub#2763)", () => {
    const source = [
      '# <img src="/content-images/198608b2-9059-4cb7-aeb8-9354971376fd-d67c2d46f5.webp" alt="ZODL Logo" width="50"/> ZODL (Zcash Open Development Lab)',
      "",
      "- **Private Connection (OHTTP):** Since Android 3.20.0, wallet server requests go through an [Oblivious HTTP](/zcash-tech/oblivious-http) relay by default, so ZODL's servers don't see your IP address",
      "",
    ].join("\n");
    const served = rewriteZodlPage(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## Protocol work");
    const wallet = served.slice(served.indexOf("## The Zodl wallet"), served.indexOf("## Protocol work"));
    expect(wallet).toContain(
      "- Since Android 3.20.0, wallet server requests go through an [Oblivious HTTP](/zcash-tech/oblivious-http) relay by default, so ZODL's servers don't see your IP address.",
    );
    expect(served).not.toMatch(/iOS[^\n]*Oblivious HTTP/);
  });

  it("Shielded Pools links Orchard's shielded protocol to the Orchard page (zechub#2855)", () => {
    const source = [
      "# Zcash Value Pools ",
      "",
      "## TL;DR",
      "",
      "The Orchard Shielded Pool was activated on May 31, 2022 as part of the NU5 network upgrade. Orchard introduced a new [shielded protocol](/zcash-tech/orchard) that eliminated the need for a trusted setup and became the primary shielded pool used by Unified Addresses (UAs).",
      "",
    ].join("\n");
    const served = rewriteShieldedPoolsGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("Zcash has **five value pools**");
    expect(served).toContain(
      "It introduced a [shielded protocol](/zcash-tech/orchard) with no trusted setup, based on **Actions**",
    );
  });

  it("Hash Functions points to the Equihash page (zechub#2852)", () => {
    const source = [
      "# Zero to Zero Knowledge: Hash Functions",
      "",
      "#### 5. Equihash (Zcash Mining)",
      "**Equihash** is the hashing algorithm used in mining Zcash. It's also used by networks such as Komodo & Horizen. See [Equihash](/zcash-tech/equihash) for how the puzzle works and how Zcash uses it.",
      "",
    ].join("\n");
    const served = rewriteHashFunctionsGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## Properties of a cryptographic hash function");
    const pow = served.slice(served.indexOf("### Proof of work: Equihash"), served.indexOf("## Further reading"));
    expect(pow).toContain("See [Equihash](/zcash-tech/equihash) for how the puzzle works and how Zcash uses it.");
  });

  it("Zcash Labs lists its developer tools (zechub#2762)", () => {
    const source = [
      "# Zcash Labs",
      "",
      "Zcash Labs positions itself as a **go to market** organization for Zcash. In the context of **go to market**, this means helping bring Zcash technology from existing technical capabilities to implementations that can be used by businesses and users. To achieve this goal, Zcash Labs combines consulting, solutions engineering, technical integration, infrastructure operations, product management, early-stage funding, financial underwriting, and co-marketing into a single approach oriented toward product launches and real-world use.",
      "",
      "## Developer Tools",
      "",
      "Zcash Labs also publishes open-source developer tooling on **[GitHub](https://github.com/zcashlabs)**. This includes **zcash.js**, a TypeScript/JavaScript SDK (see the [Zcash JS Developer Guide](/guides/zcash-js)); **Thus Spoke Zakura**, a disposable Regtest environment with a node, light wallet server, dashboard and faucet (see [Thus Spoke Zakura on Akash](/guides/thus-spoke-zakura-akash)); and **zcash-skills**, a set of agent skills that give AI coding agents current knowledge of Zcash's protocol, libraries and tools (see [Zcash Agent Skills](/guides/zcash-agent-skills)).",
      "",
    ].join("\n");
    const served = rewriteZcashLabsPage(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## How it is funded");
    const tools = served.slice(served.indexOf("## Developer tools"), served.indexOf("## Questions raised by the community"));
    expect(tools).toContain("[GitHub](https://github.com/zcashlabs)");
    expect(tools).toContain("**zcash.js**, a TypeScript/JavaScript SDK (see the [Zcash JS Developer Guide](/guides/zcash-js))");
    expect(tools).toContain("**Thus Spoke Zakura**, a disposable Regtest environment");
    expect(tools).toContain("[Thus Spoke Zakura on Akash](/guides/thus-spoke-zakura-akash)");
    expect(tools).toContain("**zcash-skills**, a set of agent skills");
    expect(tools).toContain("[Zcash Agent Skills](/guides/zcash-agent-skills)");
    // the open zechub#2946 extends this paragraph; it is not merged and not carried here
    expect(served).not.toContain("zecstack");
    expect(served).not.toContain("ztreamer");
  });
});
