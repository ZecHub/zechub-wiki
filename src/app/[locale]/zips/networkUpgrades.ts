// Curated ZIP → network-upgrade membership.
// Primary source: the deployment ZIPs in zcash/zips (ZIP 201/205/206/250/251/252/253/255/257/258/259/280)
// Cross-checked against src/app/[locale]/zcash-evolution/data/networkUpgrade.ts
// Keep in sync when those deployment ZIPs or the evolution data change.

export const NETWORK_UPGRADES = [
  { id: "overwinter", label: "Overwinter", eraColor: "180 50% 40%" },
  { id: "sapling", label: "Sapling", eraColor: "45 90% 50%" },
  { id: "blossom", label: "Blossom", eraColor: "330 60% 55%" },
  { id: "heartwood", label: "Heartwood", eraColor: "15 70% 50%" },
  { id: "canopy", label: "Canopy", eraColor: "260 50% 55%" },
  { id: "nu5", label: "NU5", eraColor: "280 60% 55%" },
  { id: "nu6", label: "NU6", eraColor: "45 100% 55%" },
  { id: "nu6_1", label: "NU6.1", eraColor: "60 95% 55%" },
  { id: "nu6_2", label: "NU6.2", eraColor: "50 95% 58%" },
  { id: "nu6_3", label: "Ironwood", eraColor: "28 90% 42%" },
  { id: "nu7", label: "NU7", eraColor: "265 70% 52%" },
  { id: "nu8", label: "NU8", eraColor: "280 70% 50%" },
] as const;

export type NetworkUpgradeId = (typeof NETWORK_UPGRADES)[number]["id"];

const ZIP_TO_UPGRADES: Record<number, NetworkUpgradeId[]> = {
  // Overwinter
  143: ["overwinter"],
  201: ["overwinter", "nu7", "nu8"],
  202: ["overwinter"],
  203: ["overwinter"],

  // Sapling
  200: ["sapling", "nu7", "nu8"],
  205: ["sapling"],
  243: ["sapling"],

  // Blossom
  206: ["blossom"],
  208: ["blossom"],

  // Heartwood
  213: ["heartwood"],
  221: ["heartwood"],
  250: ["heartwood"],

  // Canopy
  207: ["canopy", "nu6", "nu7", "nu8"],
  211: ["canopy"],
  212: ["canopy"],
  214: ["canopy", "nu6", "nu6_1", "nu7", "nu8"],
  215: ["canopy"],
  251: ["canopy"],
  1014: ["canopy"],

  // NU5
  216: ["nu5"],
  224: ["nu5"],
  225: ["nu5"],
  239: ["nu5", "nu8"], // Relay of v5 transactions — updated again for NU8
  244: ["nu5"],
  252: ["nu5"],
  316: ["nu5", "nu8"], // Unified Addresses — updated again for NU8

  // NU6
  236: ["nu6"],
  1015: ["nu6"],
  2001: ["nu6"],
  253: ["nu6"],

  // NU6.1
  255: ["nu6_1"],
  271: ["nu6_1"],
  1016: ["nu6_1"],

  // NU6.2
  257: ["nu6_2"],
  256: ["nu6_2"], // Consensus bug fixes between NU6.1 and NU6.2

  // Ironwood (NU6.3)
  258: ["nu6_3"],
  229: ["nu6_3"], // Version 6 Transaction Format
  2005: ["nu6_3"],
  2006: ["nu6_3"], // Restricting Transfers into the Orchard Pool

  // NU7
  259: ["nu7"],
  218: ["nu7"],
  235: ["nu7"],
  237: ["nu7"],
  2003: ["nu7"],
  2008: ["nu7"],

  // NU8
  280: ["nu8"],
  219: ["nu8"],
  233: ["nu8"],
  248: ["nu8"],
  273: ["nu8"],
  274: ["nu8"],
  1018: ["nu8"],
  2002: ["nu8"],
  317: ["nu8"],
  333: ["nu8"],
};

export function getNetworkUpgrades(num: number): NetworkUpgradeId[] {
  return ZIP_TO_UPGRADES[num] ?? [];
}

/** Most recent upgrade a ZIP belongs to (last in NETWORK_UPGRADES order). */
export function primaryUpgrade(num: number): NetworkUpgradeId | null {
  const ups = getNetworkUpgrades(num);
  if (ups.length === 0) return null;
  const order = NETWORK_UPGRADES.map((u) => u.id);
  return ups.reduce((best, id) =>
    order.indexOf(id) > order.indexOf(best) ? id : best,
  );
}

export function upgradeLabel(id: string): string {
  return NETWORK_UPGRADES.find((u) => u.id === id)?.label ?? id;
}

export function upgradeEraColor(id: string): string {
  return NETWORK_UPGRADES.find((u) => u.id === id)?.eraColor ?? "240 5% 50%";
}
