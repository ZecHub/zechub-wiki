import {
  WALLET_FILTER_REGISTRY,
  canonicalizeWalletFilterValue,
  compareWalletFilterValues,
  getWalletFilterCategoryDefinition,
  getWalletFilterCategoryOrder,
  getWalletFilterDefinition,
  getWalletFilterRegistryId,
  getWalletFilterValueOrder,
} from "../walletFilterRegistry";

describe("walletFilterRegistry", () => {
  it("contains one Dewey-decimal category per wallet filter group", () => {
    expect(getWalletFilterCategoryOrder()).toEqual([
      "Devices",
      "Operating System",
      "Pools",
      "Wallet Support",
      "Features",
      "Stage",
      "Nym Mixnet",
      "Source",
      "Network Upgrades",
    ]);
    expect(WALLET_FILTER_REGISTRY.categories).toHaveLength(9);
    expect(
      WALLET_FILTER_REGISTRY.categories.flatMap((category) => category.values),
    ).toHaveLength(123);
  });

  it("uses unique category-prefixed value ids without renumbering", () => {
    const ids = WALLET_FILTER_REGISTRY.categories.flatMap((category) =>
      category.values.map((value) => {
        expect(value.id.startsWith(`${category.id}.`)).toBe(true);
        return value.id;
      }),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(getWalletFilterRegistryId("Wallet Support", "MPC Vault")).toBe(
      "4.21",
    );
    expect(getWalletFilterRegistryId("Features", "ZNS Names")).toBe("5.58");
    expect(getWalletFilterRegistryId("Features", "ZEC Support")).toBe("5.64");
    expect(getWalletFilterRegistryId("Features", "Hardware Wallet Signing")).toBe(
      "5.65",
    );
  });

  it.each([
    ["Wallet Support", "Self-Custody", "Self-Custodial"],
    ["Wallet Support", "Unified Full Viewing Key (UFVK)", "UFVK"],
    ["Wallet Support", "Watch-only Monitoring", "Watch-only"],
    ["Wallet Support", "Watch-only Wallet", "Watch-only"],
    ["Wallet Support", "selfCustody", "Self-Custodial"],
    ["Features", "Payment Links", "Payment Request"],
    ["Features", "Payment Requests", "Payment Request"],
    ["Features", "Pool Transfers", "Pool Transfer"],
    ["Features", "poolTransfers", "Pool Transfer"],
    ["Features", ".zcash Names", "ZNS Names"],
    ["Features", "Private Payments", "Shielded Transactions"],
    ["Features", "Swap", "Swaps"],
    ["Features", "Air-Gap (QR) Signing", "Offline Signing"],
    ["Devices", "Web (Browser Extension)", "Web"],
    ["Devices", "Server (CLI / JSON-RPC API)", "Server"],
    ["Operating System", "Browser (Chrome Extension)", "Browser"],
    ["Features", "Batch Payouts", "Batch Payments"],
    ["Features", "Bitcoin Core-style |JSON-RPC", "RPC Interface"],
    ["Features", "Offline Signing (PCZT)", "Offline Signing"],
    ["Features", "Pool Transfer (Sapling to Ironwood)", "Pool Transfer"],
    [
      "Features",
      "Bonsai (Post-Quantum) Addresses",
      "Post-Quantum Transparent Address",
    ],
    [
      "Features",
      "Post-Quantum Vault (Bonsai)",
      "Post-Quantum Transparent Address",
    ],
    ["Pools", "Shielded", "Shielded (Pool Specification Not Disclosed)"],
    ["Pools", "Shielded (Sapling)", "Sapling"],
  ])("canonicalizes %s alias %s to %s", (category, alias, canonical) => {
    expect(canonicalizeWalletFilterValue(category, alias)).toBe(canonical);
  });

  it("returns the registry definition for a canonical value", () => {
    expect(getWalletFilterDefinition("Network Upgrades", "NU8")).toContain(
      "NU8",
    );
    expect(getWalletFilterDefinition("Network Upgrades", "NU8")).not.toMatch(
      /not active|next planned/,
    );
    expect(
      getWalletFilterCategoryDefinition("Network Upgrades"),
    ).toContain("network upgrades");
  });

  it("orders values by registry id and leaves unknown values last", () => {
    expect(getWalletFilterValueOrder("Features").slice(0, 3)).toEqual([
      "Address Book",
      "Address Check",
      "Address Rotation",
    ]);
    expect(compareWalletFilterValues("Features", "Voting", "Swaps")).toBeGreaterThan(
      0,
    );
    expect(
      compareWalletFilterValues("Features", "Unregistered", "ZNS Names"),
    ).toBeGreaterThan(0);
  });
});
