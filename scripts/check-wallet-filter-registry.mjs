// Wallet filter registry check and table generator.
//
// The wallet directory uses one canonical registry for every filter value. The
// registry is Dewey-decimal encoded: a category is an integer (1, 2, ...) and a
// value is <category>.<n> (1.1, 1.2, ...). There is no upper bound, so a
// category can grow by appending the next number without renumbering.
//
// This script:
//   * validates the registry shape, IDs, labels, aliases and definitions;
//   * requires every English definition to match the registry and rejects
//     dictionary definitions that are not registered labels (aliases included);
//   * renders one Markdown table per category; and
//   * by default checks that docs/wallet-filter-registry.md is current.
//
// Run:
//   node scripts/check-wallet-filter-registry.mjs
//   node scripts/check-wallet-filter-registry.mjs --write
//   node scripts/check-wallet-filter-registry.mjs --json

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  REGISTRY_SCHEME,
  REGISTRY_VERSION,
  readRegistryCsv,
} from "./lib/wallet-filter-registry-csv.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const registryPath = join(root, "src", "data", "walletFilterRegistry.csv");
const tablePath = join(root, "docs", "wallet-filter-registry.md");
const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");
const write = args.has("--write");

const EXPECTED_CATEGORIES = [
  "Devices",
  "Operating System",
  "Pools",
  "Wallet Support",
  "Features",
  "Stage",
  "Nym Mixnet",
  "Source",
  "Network Upgrades",
];

const normalize = (value) => value.trim().replace(/\s+/g, " ").toLowerCase();
const compact = (value) => normalize(value).replace(/[^a-z0-9]+/g, "");

const escapeCell = (value) =>
  String(value)
    .replace(/\r?\n+/g, " ")
    .replace(/\|/g, "\\|")
    .trim();

const renderCategoryTable = (category) => {
  const rows = category.values.map((value) => {
    const aliases = value.aliases?.length ? value.aliases.join(", ") : "—";
    return `| ${value.id} | ${escapeCell(value.label)} | ${escapeCell(
      aliases,
    )} | ${escapeCell(value.definition)} |`;
  });

  return [
    `## ${category.id}. ${category.name}`,
    "",
    category.description,
    "",
    "| ID | Label | Aliases | Definition |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
};

const renderDocument = (registry) =>
  [
    "# Wallet filter registry",
    "",
    "This is the canonical Dewey-decimal registry for the wallet directory filters.",
    "Wallet content still writes the human-readable label; the wiki resolves it",
    "through this registry, so variants such as `Pool Transfers` and `Pool Transfer`",
    "share one filter option.",
    "",
    "New to the wallet directory? Read the [wallet feature guide](./wallet-feature-guide.md)",
    "before editing the registry or `Wallets.md`.",
    "",
    "**To add a value**",
    "",
    "1. Append a row to `src/data/walletFilterRegistry.csv` with the next free",
    "   number (for example, `5.65`). The columns are `id,label,aliases,definition`;",
    "   category rows use a bare integer id and value rows use `<category>.<n>`.",
    "   Never renumber an existing entry.",
    "2. Write a non-empty Markdown definition. Separate multiple aliases with",
    "   `|`. Mirror the same text under `dictionaries/en.json` →",
    "   `wallets.filterInfo.items`; this check enforces English parity. Alias",
    "   spellings do not get separate dictionary entries.",
    "3. Run `node scripts/check-wallet-filter-registry.mjs --write` to update this",
    "   page, then `node scripts/check-wallet-filter-info.mjs --strict` to confirm",
    "   every value used in `Wallets.md` is registered and every dictionary",
    "   definition is known to the registry.",
    "",
    "The tables below are generated. Edit the CSV registry, not this file.",
    "",
    ...registry.categories.map(renderCategoryTable),
  ].join("\n");

const errors = [];

let registry;
try {
  registry = readRegistryCsv(registryPath);
} catch (error) {
  console.error(`Could not read ${registryPath}: ${error.message}`);
  process.exit(2);
}

if (registry.version !== REGISTRY_VERSION)
  errors.push(`version must be ${REGISTRY_VERSION}`);
if (registry.scheme !== REGISTRY_SCHEME)
  errors.push(`scheme must be ${JSON.stringify(REGISTRY_SCHEME)}`);
if (!Array.isArray(registry.categories) || registry.categories.length === 0) {
  errors.push("categories must be a non-empty array");
}

let englishItems = {};
try {
  const english = JSON.parse(
    readFileSync(join(root, "dictionaries", "en.json"), "utf8"),
  );
  englishItems = english.wallets?.filterInfo?.items ?? {};
} catch (error) {
  errors.push(`Could not read dictionaries/en.json: ${error.message}`);
}

const categoryIds = new Set();
const categoryNames = new Set();
const valueIds = new Set();

for (const category of registry.categories ?? []) {
  const categoryId = String(category.id ?? "");
  if (!/^\d+$/.test(categoryId) || Number(categoryId) < 1) {
    errors.push(`invalid category id: ${JSON.stringify(category.id)}`);
  }
  if (categoryIds.has(categoryId))
    errors.push(`duplicate category id: ${categoryId}`);
  categoryIds.add(categoryId);

  if (!EXPECTED_CATEGORIES.includes(category.name)) {
    errors.push(`unexpected category name: ${JSON.stringify(category.name)}`);
  }
  if (categoryNames.has(category.name))
    errors.push(`duplicate category name: ${category.name}`);
  categoryNames.add(category.name);

  if (!String(category.description ?? "").trim())
    errors.push(`${category.name}: category description is empty`);

  if (!Array.isArray(category.values) || category.values.length === 0) {
    errors.push(`${category.name}: values must be a non-empty array`);
    continue;
  }

  const labels = new Set();
  const aliasRecords = [];

  for (const value of category.values) {
    const id = String(value.id ?? "");
    const onId = `${category.name} / ${value.label ?? "(missing label)"}`;
    if (!/^\d+\.\d+$/.test(id) || !id.startsWith(`${categoryId}.`)) {
      errors.push(
        `${onId}: id ${JSON.stringify(value.id)} must be ${categoryId}.n`,
      );
    }
    if (valueIds.has(id)) errors.push(`${onId}: duplicate value id ${id}`);
    valueIds.add(id);

    const label = String(value.label ?? "").trim();
    if (!label) errors.push(`${onId}: label is empty`);
    const labelKey = compact(label);
    if (labels.has(labelKey)) errors.push(`${onId}: duplicate label`);
    labels.add(labelKey);

    if (!String(value.definition ?? "").trim())
      errors.push(`${onId}: definition is empty`);

    const englishDefinition = englishItems[category.name]?.[label];
    if (englishDefinition === undefined) {
      errors.push(`${onId}: missing dictionaries/en.json definition`);
    } else if (
      String(englishDefinition).trim() !== String(value.definition ?? "").trim()
    ) {
      errors.push(
        `${onId}: dictionaries/en.json definition differs from the registry`,
      );
    }

    if (value.aliases !== undefined && !Array.isArray(value.aliases)) {
      errors.push(`${onId}: aliases must be an array`);
      continue;
    }

    for (const alias of value.aliases ?? []) {
      const aliasLabel = String(alias ?? "").trim();
      if (!aliasLabel) errors.push(`${onId}: alias is empty`);
      aliasRecords.push({ aliasLabel, aliasKey: compact(aliasLabel), onId });
    }
  }

  const aliasKeys = new Set();
  for (const { aliasLabel, aliasKey, onId } of aliasRecords) {
    if (aliasKeys.has(aliasKey))
      errors.push(`${onId}: duplicate alias ${JSON.stringify(aliasLabel)}`);
    if (labels.has(aliasKey))
      errors.push(
        `${onId}: alias ${JSON.stringify(aliasLabel)} collides with a label`,
      );
    aliasKeys.add(aliasKey);
  }
}

for (const expected of EXPECTED_CATEGORIES) {
  if (!categoryNames.has(expected)) errors.push(`missing category: ${expected}`);
}

const categoryOrder = (registry.categories ?? []).map(
  (category) => category.name,
);
if (categoryOrder.join("|") !== EXPECTED_CATEGORIES.join("|")) {
  errors.push(
    `categories must stay in this order: ${EXPECTED_CATEGORIES.join(", ")}`,
  );
}

const canonicalLabelsByCategory = new Map(
  (registry.categories ?? []).map((category) => [
    category.name,
    new Set(category.values.map((value) => value.label)),
  ]),
);
for (const [category, definitions] of Object.entries(englishItems)) {
  const labels = canonicalLabelsByCategory.get(category);
  if (!labels) {
    errors.push(
      `dictionaries/en.json: unknown category ${JSON.stringify(category)}`,
    );
    continue;
  }
  for (const key of Object.keys(definitions)) {
    if (!labels.has(key)) {
      errors.push(
        `dictionaries/en.json: unknown definition ${category} / ${JSON.stringify(key)}`,
      );
    }
  }
}

const networkUpgrades = registry.categories?.find(
  (category) => category.name === "Network Upgrades",
);
for (const version of ["NU7", "NU8"]) {
  if (
    !networkUpgrades?.values?.some(
      (value) => normalize(value.label) === version.toLowerCase(),
    )
  ) {
    errors.push(`Network Upgrades: missing ${version}`);
  }
}

if (errors.length) {
  if (asJson) {
    console.log(JSON.stringify({ ok: false, errors }, null, 2));
  } else {
    console.error(`Wallet filter registry — ${errors.length} error(s):`);
    for (const error of errors) console.error(`  - ${error}`);
  }
  process.exit(1);
}

const document = renderDocument(registry);

if (write) {
  writeFileSync(tablePath, document.endsWith("\n") ? document : document + "\n");
  if (!asJson) console.log(`Wrote ${tablePath}`);
} else if (!existsSync(tablePath)) {
  console.error(`Missing ${tablePath}. Run with --write to generate it.`);
  process.exit(1);
} else {
  const current = readFileSync(tablePath, "utf8");
  if (current !== document && current !== document + "\n") {
    console.error(
      `${tablePath} is out of date. Run with --write to regenerate it.`,
    );
    process.exit(1);
  }
}

const totalValues = registry.categories.reduce(
  (count, category) => count + category.values.length,
  0,
);
const totalAliases = registry.categories.reduce(
  (count, category) =>
    count +
    category.values.reduce(
      (aliases, value) => aliases + (value.aliases?.length ?? 0),
      0,
    ),
  0,
);

if (asJson) {
  console.log(
    JSON.stringify(
      {
        ok: true,
        categories: registry.categories.length,
        values: totalValues,
        aliases: totalAliases,
        tables: tablePath,
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `Wallet filter registry — ${registry.categories.length} categories, ${totalValues} values, ${totalAliases} aliases.`,
  );
  console.log(`Tables are current: ${tablePath}`);
}
