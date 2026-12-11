import {
  NETWORK_UPGRADE_CATEGORY,
  WALLET_FILTER_CATEGORIES,
  type WalletFilterCategory,
} from "./walletFilterInfo";

const FILTER_PARAM = "filter";

const CATEGORY_ALIASES: Record<string, WalletFilterCategory> = {
  device: "Devices",
  os: "Operating System",
  system: "Operating System",
  pool: "Pools",
  support: "Wallet Support",
  feature: "Features",
  features: "Features",
  stage: "Stage",
  nym: "Nym Mixnet",
  "nym-mixnet": "Nym Mixnet",
  source: "Source",
  nu: NETWORK_UPGRADE_CATEGORY,
  "network-upgrade": NETWORK_UPGRADE_CATEGORY,
  networkupgrade: NETWORK_UPGRADE_CATEGORY,
  networkUpgrades: NETWORK_UPGRADE_CATEGORY,
};

const categoryByLowercase = new Map(
  WALLET_FILTER_CATEGORIES.map((category) => [category.toLowerCase(), category]),
);

const resolveCategory = (raw: string): WalletFilterCategory | undefined =>
  categoryByLowercase.get(raw.trim().toLowerCase());

const normalizeFilterValue = (
  category: WalletFilterCategory,
  value: string,
) => {
  const trimmed = value.trim();

  if (category === "Devices") {
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
  }

  if (category === NETWORK_UPGRADE_CATEGORY) {
    return trimmed.toUpperCase();
  }

  return trimmed;
};

const addEntry = (
  filters: Map<string, string>,
  rawCategory: string,
  rawValue: string,
) => {
  const category = resolveCategory(rawCategory);
  if (!category) return;

  const value = normalizeFilterValue(category, rawValue);
  if (!value) return;

  const filter = `${category}:${value}`;
  filters.set(filter, filter);
};

export const parseWalletFilters = (search: string): string[] => {
  const params = new URLSearchParams(search);
  const filters = new Map<string, string>();

  params.getAll(FILTER_PARAM).forEach((raw) => {
    raw.split(",").forEach((entry) => {
      const separator = entry.indexOf(":");
      if (separator === -1) return;

      addEntry(
        filters,
        entry.slice(0, separator),
        entry.slice(separator + 1),
      );
    });
  });

  Object.entries(CATEGORY_ALIASES).forEach(([alias, category]) => {
    params.getAll(alias).forEach((raw) => {
      raw.split(",").forEach((value) => addEntry(filters, category, value));
    });
  });

  return [...filters.keys()];
};

export const buildWalletFilterSearch = (
  search: string,
  activeFilters: string[],
): string => {
  const params = new URLSearchParams(search);

  params.delete(FILTER_PARAM);
  Object.keys(CATEGORY_ALIASES).forEach((alias) => params.delete(alias));

  [...activeFilters]
    .sort((left, right) => left.localeCompare(right))
    .forEach((filter) => params.append(FILTER_PARAM, filter));

  return params.toString();
};
