import registryData from "@/data/walletFilterRegistry.json";
import type { WalletFilterCategory } from "@/lib/walletFilterInfo";

export interface WalletFilterRegistryValue {
  id: string;
  label: string;
  aliases?: string[];
  definition: string;
}

export interface WalletFilterRegistryCategory {
  id: string;
  name: WalletFilterCategory;
  description: string;
  values: WalletFilterRegistryValue[];
}

export interface WalletFilterRegistry {
  version: number;
  scheme: string;
  categories: WalletFilterRegistryCategory[];
}

export const WALLET_FILTER_REGISTRY =
  registryData as unknown as WalletFilterRegistry;

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

const compact = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, "");

const CATEGORY_BY_NAME = new Map<string, WalletFilterRegistryCategory>();
const VALUE_INDEX_BY_CATEGORY = new Map<
  string,
  Map<string, WalletFilterRegistryValue>
>();
const CATEGORY_ORDER: WalletFilterCategory[] = [];
const VALUE_ORDER_BY_CATEGORY = new Map<string, string[]>();
const VALUE_ORDER_INDEX_BY_CATEGORY = new Map<string, Map<string, number>>();

for (const category of WALLET_FILTER_REGISTRY.categories) {
  CATEGORY_BY_NAME.set(category.name, category);
  CATEGORY_ORDER.push(category.name);

  const valueIndex = new Map<string, WalletFilterRegistryValue>();
  const valueLabels = category.values.map((value) => value.label);
  const orderIndex = new Map(
    valueLabels.map((label, index) => [label, index]),
  );

  for (const value of category.values) {
    for (const key of [value.label, ...(value.aliases ?? [])]) {
      valueIndex.set(`label:${normalize(key)}`, value);
      valueIndex.set(`compact:${compact(key)}`, value);
    }
  }

  VALUE_INDEX_BY_CATEGORY.set(category.name, valueIndex);
  VALUE_ORDER_BY_CATEGORY.set(category.name, valueLabels);
  VALUE_ORDER_INDEX_BY_CATEGORY.set(category.name, orderIndex);
}

export const getWalletFilterRegistryCategory = (
  category: string,
): WalletFilterRegistryCategory | undefined => CATEGORY_BY_NAME.get(category);

export const getWalletFilterRegistryEntry = (
  category: string,
  value: string,
): WalletFilterRegistryValue | undefined => {
  const valueIndex = VALUE_INDEX_BY_CATEGORY.get(category);
  if (!valueIndex) return undefined;

  const needle = normalize(value);
  if (!needle) return undefined;

  return (
    valueIndex.get(`label:${needle}`) ??
    valueIndex.get(`compact:${compact(value)}`)
  );
};

export const canonicalizeWalletFilterValue = (
  category: string,
  value: string,
): string =>
  getWalletFilterRegistryEntry(category, value)?.label ?? value.trim();

export const getWalletFilterDefinition = (
  category: string,
  value: string,
): string | undefined =>
  getWalletFilterRegistryEntry(category, value)?.definition;

export const getWalletFilterCategoryDefinition = (
  category: string,
): string | undefined => getWalletFilterRegistryCategory(category)?.description;

export const getWalletFilterRegistryId = (
  category: string,
  value: string,
): string | undefined => getWalletFilterRegistryEntry(category, value)?.id;

export const getWalletFilterCategoryOrder = (): WalletFilterCategory[] =>
  CATEGORY_ORDER;

export const getWalletFilterValueOrder = (category: string): string[] =>
  VALUE_ORDER_BY_CATEGORY.get(category) ?? [];

export const getWalletFilterValueIndex = (
  category: string,
  value: string,
): number => {
  const orderIndex = VALUE_ORDER_INDEX_BY_CATEGORY.get(category);
  if (!orderIndex) return Number.MAX_SAFE_INTEGER;

  const canonical = canonicalizeWalletFilterValue(category, value);
  return orderIndex.get(canonical) ?? Number.MAX_SAFE_INTEGER;
};

export const compareWalletFilterValues = (
  category: string,
  left: string,
  right: string,
): number =>
  getWalletFilterValueIndex(category, left) -
    getWalletFilterValueIndex(category, right) || left.localeCompare(right);
