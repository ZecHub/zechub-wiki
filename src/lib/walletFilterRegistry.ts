import registryCsv from "@/data/walletFilterRegistry.csv";
import { parseCsv } from "@/lib/csv";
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

const REGISTRY_COLUMNS = ["id", "label", "aliases", "definition"] as const;
const REGISTRY_VERSION = 1;
const REGISTRY_SCHEME = "Dewey-decimal wallet filter registry";

const parseRegistryCsv = (text: string): WalletFilterRegistryCategory[] => {
  const rows = parseCsv(text).filter((row) =>
    row.some((cell) => cell.trim() !== ""),
  );
  const [header, ...dataRows] = rows;

  if (
    !header ||
    header.length !== REGISTRY_COLUMNS.length ||
    header.some((cell, index) => cell.trim() !== REGISTRY_COLUMNS[index])
  ) {
    throw new Error(
      `Wallet filter registry CSV header must be ${REGISTRY_COLUMNS.join(",")}`,
    );
  }

  const categories: WalletFilterRegistryCategory[] = [];
  const categoryById = new Map<string, WalletFilterRegistryCategory>();

  for (const row of dataRows) {
    if (row.length !== REGISTRY_COLUMNS.length) {
      throw new Error(
        `Wallet filter registry CSV row must have ${REGISTRY_COLUMNS.length} columns: ${row.join(",")}`,
      );
    }

    const [id, label, aliases, definition] = row;
    if (id.includes(".")) continue;

    if (categoryById.has(id)) {
      throw new Error(`Duplicate wallet filter category id ${id}`);
    }

    if (aliases.trim()) {
      throw new Error(`Wallet filter category ${id} must not have aliases`);
    }

    const category: WalletFilterRegistryCategory = {
      id,
      name: label as WalletFilterCategory,
      description: definition,
      values: [],
    };

    categories.push(category);
    categoryById.set(id, category);
  }

  for (const row of dataRows) {
    const [id, label, aliases, definition] = row;
    if (!id.includes(".")) continue;

    const categoryId = id.slice(0, id.indexOf("."));
    const category = categoryById.get(categoryId);
    if (!category) {
      throw new Error(
        `Wallet filter registry value ${id} has no category ${categoryId}`,
      );
    }

    category.values.push({
      id,
      label,
      ...(aliases.trim()
        ? {
            aliases: aliases
              .split("|")
              .map((alias) => alias.trim())
              .filter(Boolean),
          }
        : {}),
      definition,
    });
  }

  return categories;
};

export const WALLET_FILTER_REGISTRY: WalletFilterRegistry = {
  version: REGISTRY_VERSION,
  scheme: REGISTRY_SCHEME,
  categories: parseRegistryCsv(registryCsv),
};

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
