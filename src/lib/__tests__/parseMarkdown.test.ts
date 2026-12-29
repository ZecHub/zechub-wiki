
/**
 * Unit tests for the wallet-directory parser
 * (site/Using_Zcash/Wallets.md).
 */

import { parseMarkdown } from "../parseMarkdown";

const md = `
## [Active](https://active.example)
![logo](/img/a.webp "Active")
- Devices: Mobile
- Pools: Transparent | Sapling | Orchard | Ironwood
- NU7: Compatible
- NU8: Compatible
- Nym Mixnet: Supported
- Source Code: https://github.com/example/active
- Source: Open Source
- Stage: Beta

---

## [Gone](https://gone.example)
- Devices: Desktop
- Status: Deprecated | End-of-life: halted before NU6.3 | use Zallet

---

## [Bare](https://bare.example)
- Status: Deprecated
`;

describe("parseMarkdown", () => {
  const [active, gone, bare] = parseMarkdown(md);

  it("reads NU7 compatibility and the release stage", () => {
    expect(active.stage).toBe("Beta");
    expect(active.status).toBe("");
    expect(active.statusReason).toBe("");
    expect(active.nu7).toBe("Compatible");
    expect(active.networkUpgrades).toEqual([
      { version: "NU7", status: "Compatible" },
      { version: "NU8", status: "Compatible" },
    ]);
    expect(active.nymMixnet).toBe("Supported");
    expect(active.sourceCode).toBe(
      "https://github.com/example/active"
    );
    expect(active.source).toBe("Open Source");
    expect(active.pools).toEqual([
      "Transparent",
      "Sapling",
      "Orchard",
      "Ironwood",
    ]);
  });

  it("keeps the complete deprecation reason", () => {
    expect(gone.status).toBe("Deprecated");
    expect(gone.statusReason).toBe(
      "End-of-life: halted before NU6.3 | use Zallet"
    );
  });

  it("accepts a status with no reason", () => {
    expect(bare.status).toBe("Deprecated");
    expect(bare.statusReason).toBe("");
  });

  it("reads the explicit source label independently of the source URL", () => {
    const [closed] = parseMarkdown(`
## [Closed](https://closed.example)
- Source Code: https://github.com/example/closed
- Source: Closed Source
    `);

    expect(closed.sourceCode).toBe("https://github.com/example/closed");
    expect(closed.source).toBe("Closed Source");
  });

  it("reads all NU7 compatibility values", () => {
    const statuses = [
      "Compatible",
      "Compatible for Transparent ZEC",
      "In Progress",
      "Not Ready",
      "Not Verified",
    ];

    statuses.forEach((status) => {
      const result = parseMarkdown(`
## [Test](https://example.com)
- NU7: ${status}
      `);

      expect(result[0].nu7).toBe(status);
    });
  });

  it("reads every network upgrade version, not just NU7", () => {
    const [wallet] = parseMarkdown(`
## [Test](https://example.com)
- NU7: Compatible
- NU8: In Progress
- NU6.3: Compatible
    `);

    expect(wallet.networkUpgrades).toEqual([
      { version: "NU6.3", status: "Compatible" },
      { version: "NU7", status: "Compatible" },
      { version: "NU8", status: "In Progress" },
    ]);
  });

  it("preserves compound filter values and handles compact separators", () => {
    const [wallet] = parseMarkdown(`
## [Server](https://server.example)
- Devices: Server (CLI / JSON-RPC API)
- Operating System: Linux (x86_64 | aarch64)
- Features: Batch Payouts | Bitcoin Core-style |JSON-RPC |Testnet Support
`);
    expect(wallet.devices).toEqual(["Server (CLI / JSON-RPC API)"]);
    expect(wallet.operatingSystem).toEqual(["Linux (x86_64 / aarch64)"]);
    expect(wallet.features).toEqual(["Batch Payouts", "Bitcoin Core-style JSON-RPC", "Testnet Support"]);
  });
});
