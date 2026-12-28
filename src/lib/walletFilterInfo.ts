export const WALLET_FILTER_CATEGORIES = [
  "Devices",
  "Operating System",
  "Pools",
  "Wallet Support",
  "Features",
  "Stage",
  "Nym Mixnet",
  "Source",
  "Network Upgrades",
] as const;

export type WalletFilterCategory = (typeof WALLET_FILTER_CATEGORIES)[number];

export const NETWORK_UPGRADE_CATEGORY = "Network Upgrades" as const;

export const NETWORK_UPGRADE_VERSIONS = ["NU8"] as const;

export interface WalletNetworkUpgrade {
  version: string;
  status: string;
}

export const normalizeNetworkUpgradeVersion = (version: string) =>
  version.trim().toUpperCase();

export const compareNetworkUpgradeVersions = (a: string, b: string) => {
  const parse = (version: string) =>
    normalizeNetworkUpgradeVersion(version)
      .replace(/^NU/, "")
      .split(".")
      .map((part) => Number.parseInt(part, 10) || 0);

  const left = parse(a);
  const right = parse(b);
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }

  return a.localeCompare(b);
};

const SUPPORTED_NETWORK_UPGRADE_STATUSES = new Set([
  "compatible",
  "ready",
  "compatible for transparent zec",
]);

export const isNetworkUpgradeCompatible = (status?: string) =>
  SUPPORTED_NETWORK_UPGRADE_STATUSES.has(status?.trim().toLowerCase() ?? "");

export const getWalletNetworkUpgrades = (wallet: {
  nu7?: string;
  networkUpgrades?: WalletNetworkUpgrade[];
}): WalletNetworkUpgrade[] => {
  const upgrades = wallet.networkUpgrades ?? [];
  const hasNu7 = upgrades.some(
    (upgrade) => normalizeNetworkUpgradeVersion(upgrade.version) === "NU7",
  );

  if (!hasNu7 && wallet.nu7) {
    return [{ version: "NU7", status: wallet.nu7 }, ...upgrades];
  }

  return upgrades;
};

export const walletSupportsNetworkUpgrade = (
  wallet: {
    nu7?: string;
    networkUpgrades?: WalletNetworkUpgrade[];
  },
  version: string,
) => {
  const normalizedVersion = normalizeNetworkUpgradeVersion(version);

  return getWalletNetworkUpgrades(wallet).some(
    (upgrade) =>
      normalizeNetworkUpgradeVersion(upgrade.version) === normalizedVersion &&
      isNetworkUpgradeCompatible(upgrade.status),
  );
};

export const getNetworkUpgradeFilterValues = (
  wallets: {
    nu7?: string;
    networkUpgrades?: WalletNetworkUpgrade[];
  }[],
): string[] => {
  const versions = new Set<string>(NETWORK_UPGRADE_VERSIONS);

  wallets.forEach((wallet) => {
    getWalletNetworkUpgrades(wallet).forEach((upgrade) => {
      versions.add(normalizeNetworkUpgradeVersion(upgrade.version));
    });
  });

  return [...versions].sort(compareNetworkUpgradeVersions);
};
