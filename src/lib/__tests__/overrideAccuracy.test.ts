/**
 * Two rewritten pages stated less than the source page now does. Each fixture is
 * trimmed from the current source page (ZecHub/zechub main) and keeps the lines
 * the rewrite's guard looks for plus the corrected line. Each test checks that
 * the guard still fires and what the served page says.
 */

import { rewriteSecureMessengersGuide } from "@/lib/pageOverrides/secureMessengersGuide";
import { rewriteZeroAddressesGuide } from "@/lib/pageOverrides/zeroAddressesGuide";

describe("override accuracy", () => {
  it("Secure Messengers gives the memo size per shielded output, not per transaction (zechub#2961)", () => {
    const source = [
      "[![Edit Page](https://img.shields.io/badge/Edit-blue)](https://github.com/zechub/zechub/edit/main/site/Privacy_Tools/Secure_Messengers.md)",
      "",
      "# Secure Messengers",
      "",
      "* A Zcash memo travels inside a shielded payment: up to 512 bytes per shielded output, delivered once the transaction confirms and the recipient wallet syncs.",
      "",
      "**BisonRelay**",
      "",
      "- **Counting one memo per transaction.** Each shielded output has its own 512-byte memo field.",
      "",
      "**Session**",
      "",
    ].join("\n");
    const served = rewriteSecureMessengersGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## Options compared");
    expect(served).toContain("| Zcash encrypted memos | A Zcash wallet | Short private notes sent with a shielded payment | 512 bytes per shielded output,");
    expect(served).not.toContain("512 bytes per transaction");
  });

  it("Zcash Addresses says Ironwood keeps the address formats and the Orchard keys (zechub#3128)", () => {
    const source = [
      "[![Edit Page](https://img.shields.io/badge/Edit-blue)](https://github.com/zechub/zechub/edit/main/site/Zero_to_Zero_Knowledge/Zcash_Addresses.md)",
      "",
      "# Zero to Zero Knowledge: Transparent vs Shielded Transactions & Unified Addresses",
      "",
      "Ironwood (the new shielded pool) doesn't alter the address formats ([ZIP 229](https://zips.z.cash/zip-0229)). The same key material can spend and view notes in both pools, and payments between users are intended to create notes in Ironwood.",
      "",
    ].join("\n");
    const served = rewriteZeroAddressesGuide(source);
    expect(served).not.toBe(source);
    expect(served).toContain("## How a Unified Address works");
    const orchard = served.slice(served.indexOf("## Orchard and Actions"), served.indexOf("## Value balance and privacy"));
    expect(orchard).toContain(
      "Ironwood does not change address formats, and at the protocol level the same Orchard key material can spend and view notes in both pools ([ZIP 229](https://zips.z.cash/zip-0229)).",
    );
  });
});
