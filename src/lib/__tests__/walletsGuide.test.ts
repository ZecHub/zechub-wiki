/**
 * The Wallets guide puts the small "-icon" variant of each wallet logo next to
 * the wallet's name. The source page usually links the full logo (zodl.webp),
 * but some entries already link the icon file (onekey-icon.webp), and those
 * must not get a second "-icon" suffix.
 */

import { rewriteWalletsGuide } from "@/lib/pageOverrides/walletsGuide";

function wallet(name: string, url: string, logo: string): string {
  return [
    `## [${name}](${url})`,
    `![logo](/content-images/wallets/${logo} "${name}")`,
    "- Devices: Mobile",
    "- Pools: Transparent | Shielded",
  ].join("\n");
}

const page = [
  "# Wallets",
  "",
  wallet("ZODL", "https://zodl.com", "zodl.webp"),
  "",
  "---",
  "",
  wallet("OneKey Wallet", "https://onekey.so/", "onekey-icon.webp"),
  "",
  "---",
  "",
].join("\n");

describe("wallets guide logo icons", () => {
  it("uses the -icon variant of a full logo", () => {
    expect(rewriteWalletsGuide(page)).toContain('<img src="/content-images/wallets/zodl-icon.webp" alt="ZODL logo"');
  });

  it("keeps a logo that is already the -icon variant", () => {
    const out = rewriteWalletsGuide(page);
    expect(out).toContain('<img src="/content-images/wallets/onekey-icon.webp" alt="OneKey Wallet logo"');
    expect(out).not.toContain("-icon-icon");
  });

  it("uses the standalone Zcash logo for Zallet without rewriting its path", () => {
    const zallet = wallet("Zallet", "https://github.com/zcash/zallet", "zallet.webp")
      .replace("/content-images/wallets/zallet.webp", "/Logo/zcash-logo.png");
    const out = rewriteWalletsGuide(page + "\n" + zallet);
    expect(out).toContain('<img src="/Logo/zcash-logo.png" alt="Zallet logo"');
    expect(out).not.toContain("zcash-logo-icon");
  });
});
