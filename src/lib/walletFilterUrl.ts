import {
  NETWORK_UPGRADE_CATEGORY,
  WALLET_FILTER_CATEGORIES,
  type WalletFilterCategory,
} from "./walletFilterInfo";

const FILTER_PARAM = "filter";

const CATEGORY_TOKENS: Record<WalletFilterCategory, string> = {
  Devices: "devices",
  "Operating System": "operatingSystem",
  Pools: "pools",
  "Wallet Support": "walletSupport",
  Features: "features",
  Stage: "stage",
  "Nym Mixnet": "nymMixnet",
  Source: "source",
  [NETWORK_UPGRADE_CATEGORY]: "networkUpgrades",
};

const CATEGORY_ALIASES: Record<string, WalletFilterCategory> = {
  device: "Devices",
  devices: "Devices",
  os: "Operating System",
  operatingSystem: "Operating System",
  system: "Operating System",
  pool: "Pools",
  pools: "Pools",
  support: "Wallet Support",
  walletSupport: "Wallet Support",
  feature: "Features",
  features: "Features",
  stage: "Stage",
  nym: "Nym Mixnet",
  nymMixnet: "Nym Mixnet",
  "nym-mixnet": "Nym Mixnet",
  source: "Source",
  nu: NETWORK_UPGRADE_CATEGORY,
  "network-upgrade": NETWORK_UPGRADE_CATEGORY,
  "network-upgrades": NETWORK_UPGRADE_CATEGORY,
  networkupgrade: NETWORK_UPGRADE_CATEGORY,
  networkupgrades: NETWORK_UPGRADE_CATEGORY,
  networkUpgrades: NETWORK_UPGRADE_CATEGORY,
};

const categoryByToken = new Map(
  WALLET_FILTER_CATEGORIES.map((category) => [
    CATEGORY_TOKENS[category].toLowerCase(),
    category,
  ]),
);

const categoryByAlias = new Map(
  Object.entries(CATEGORY_ALIASES).map(([alias, category]) => [
    alias.toLowerCase(),
    category,
  ]),
);

export type WalletFilterValueResolver = (
  category: WalletFilterCategory,
  value: string,
) => string | undefined;

export const toWalletFilterToken = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const words = trimmed
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9.]+/)
    .filter(Boolean);

  return words
    .map((word, index) => {
      if (index === 0) return word.toLowerCase();
      if (word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join("");
};

const resolveCategory = (raw: string): WalletFilterCategory | undefined => {
  const key = raw.trim().toLowerCase();
  return categoryByToken.get(key) ?? categoryByAlias.get(key);
};

const addEntry = (
  filters: Map<string, string>,
  category: WalletFilterCategory,
  rawValue: string,
  resolveValue?: WalletFilterValueResolver,
) => {
  const value = rawValue.trim();
  if (!value) return;

  const displayValue = resolveValue ? resolveValue(category, value) : value;
  if (!displayValue) return;

  const filter = `${category}:${displayValue}`;
  filters.set(filter, filter);
};

export const parseWalletFilters = (
  search: string,
  resolveValue?: WalletFilterValueResolver,
): string[] => {
  const params = new URLSearchParams(search);
  const filters = new Map<string, string>();

  params.getAll(FILTER_PARAM).forEach((raw) => {
    raw.split(",").forEach((entry) => {
      const separator = entry.indexOf(":");
      if (separator === -1) return;

      const category = resolveCategory(entry.slice(0, separator));
      if (!category) return;

      addEntry(filters, category, entry.slice(separator + 1), resolveValue);
    });
  });

  Object.entries(CATEGORY_ALIASES).forEach(([alias, category]) => {
    params.getAll(alias).forEach((raw) => {
      raw.split(",").forEach((value) => {
        addEntry(filters, category, value, resolveValue);
      });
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

  const filterParams = [...activeFilters]
    .sort((left, right) => left.localeCompare(right))
    .flatMap((filter) => {
      const separator = filter.indexOf(":");
      if (separator === -1) return [];

      const category = filter.slice(0, separator) as WalletFilterCategory;
      const value = filter.slice(separator + 1);
      const categoryToken = CATEGORY_TOKENS[category];
      if (!categoryToken) return [];

      return [
        `${FILTER_PARAM}=${encodeURIComponent(categoryToken)}:${encodeURIComponent(
          toWalletFilterToken(value),
        )}`,
      ];
    });

  const base = params.toString();
  return [base, ...filterParams].filter(Boolean).join("&");
};
