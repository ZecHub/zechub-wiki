// Wallet filter-info coverage and registry REPORT (secretless — no translation, no network).
//
// The filter values are NOT enumerated in WalletList.tsx: they are derived at
// runtime from the wallet content (Using_Zcash/Wallets.md). This script reads
// the same source and checks three things:
//
//   1. Every canonical value has a hand-written definition in
//      dictionaries/en.json → wallets.filterInfo.items, otherwise FilterToggle
//      falls back to the generic template.
//   2. Every raw value used by a wallet is registered in
//      src/data/walletFilterRegistry.csv, either as a canonical label or an
//      alias. Unregistered values would be invisible to the filter registry and
//      are reported with the wallet and line that use them. A value that is
//      canonical in a different category is reported separately so it can be
//      moved to the right line in Wallets.md.
//   3. Every dictionary definition is a canonical registry label. Leftover
//      alias or duplicate definitions are reported as unknown so they cannot
//      silently drift away from the registry.
//
// Run:
//   node scripts/check-wallet-filter-info.mjs --wallets <path/to/Wallets.md>
//   node scripts/check-wallet-filter-info.mjs                # uses WALLETS_MD env
//   node scripts/check-wallet-filter-info.mjs --json         # machine-readable
//   node scripts/check-wallet-filter-info.mjs --strict       # exit 1 on gaps
//
// If --wallets / WALLETS_MD are absent it tries the sibling content repo at
// ../zechub/site/Using_Zcash/Wallets.md (the default layout for this wiki).

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readRegistryCsv } from "./lib/wallet-filter-registry-csv.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");
const strict = args.has("--strict");

const flagPath = (() => {
  const i = process.argv.indexOf("--wallets");
  return i > -1 ? process.argv[i + 1] : undefined;
})();
const walletsPath =
  flagPath ||
  process.env.WALLETS_MD ||
  join(root, "..", "zechub", "site", "Using_Zcash", "Wallets.md");

// The filter categories the UI renders, and the WalletList.tsx field that
// contributes each category's values. "Source" is not derived from content —
// it is a fixed pair.
const NETWORK_UPGRADE_VERSIONS = ["NU8"];
const CATEGORY_FIELDS = [
  ["Devices", "devices"],
  ["Operating System", "operatingSystem"],
  ["Pools", "pools"],
  ["Wallet Support", "walletSupport"],
  ["Features", "features"],
  ["Stage", "stage"],
  ["Nym Mixnet", "nymMixnet"],
  ["Network Upgrades", "networkUpgrades"],
];
const VALUE_LINES = [
  ["- Devices:", "Devices"],
  ["- Operating System:", "Operating System"],
  ["- Pools:", "Pools"],
  ["- Wallet Support:", "Wallet Support"],
  ["- Features:", "Features"],
];
const SOURCE = ["Open Source", "Closed Source"];

/** Replicate parseMarkdown.ts enough to collect the filter-relevant fields. */
function parseWallets(md) {
  const cleaned = md
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join("\n");

  return cleaned
    .split("---")
    .map((section) => {
      const wallet = {
        title: "",
        status: "",
        devices: [],
        operatingSystem: [],
        pools: [],
        walletSupport: [],
        features: [],
        stage: "",
        nymMixnet: "",
        nu7: "",
        networkUpgrades: [],
      };
      for (const line of section.trim().split("\n")) {
        if (line.startsWith("## [")) {
          const m = line.match(/^## \[(.*?)\]/);
          if (m) wallet.title = m[1];
        } else if (line.startsWith("- Status:")) {
          const at = line.indexOf(": ");
          if (at > -1) wallet.status = line.slice(at + 2).split(" | ")[0].trim();
        } else if (line.startsWith("- Devices:")) {
          wallet.devices = splitValues(line);
        } else if (line.startsWith("- Operating System:")) {
          wallet.operatingSystem = splitValues(line);
        } else if (line.startsWith("- Pools:")) {
          wallet.pools = splitValues(line);
        } else if (line.startsWith("- Wallet Support:")) {
          wallet.walletSupport = splitValues(line);
        } else if (line.startsWith("- Features:")) {
          wallet.features = splitValues(line);
        } else if (line.startsWith("- Stage:")) {
          const v = line.split(": ")[1];
          if (v) wallet.stage = v.trim();
        } else if (line.startsWith("- Nym Mixnet:")) {
          const v = line.split(": ")[1];
          if (v) wallet.nymMixnet = v.trim();
        } else if (/^- NU\d+(?:\.\d+)?:/i.test(line)) {
          const m = line.match(/^- (NU\d+(?:\.\d+)?):\s*(.+)$/i);
          if (m) {
            const version = m[1].toUpperCase();
            const status = m[2].trim();
            if (version === "NU7") wallet.nu7 = status;
            const existing = wallet.networkUpgrades.findIndex(
              (upgrade) => upgrade.version === version,
            );
            if (existing > -1)
              wallet.networkUpgrades[existing] = { version, status };
            else wallet.networkUpgrades.push({ version, status });
          }
        }
      }
      return wallet;
    })
    .filter((w) => w.title);
}

// Keep in sync with src/lib/parseMarkdown.ts.
function splitWalletValues(value) {
  return value
    // Preserve compound labels that use a pipe inside the label itself.
    .replace(/Linux \(x86_64\s*\|\s*aarch64\)/gi, "Linux (x86_64 / aarch64)")
    .replace(/Bitcoin Core-style\s*\|\s*JSON-RPC/gi, "Bitcoin Core-style JSON-RPC")
    .split(/\s*\|\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

const splitValues = (line) => {
  const value = line.split(": ")[1];
  return value ? [...new Set(splitWalletValues(value))] : [];
};

/** Build the per-category value sets, mirroring WalletList.tsx (excl. deprecated). */
function collectFilterValues(wallets) {
  const sets = Object.fromEntries(
    CATEGORY_FIELDS.map(([category]) => [category, new Set()]),
  );
  for (const w of wallets) {
    if ((w.status || "").toLowerCase() === "deprecated") continue;
    for (const [category, field] of CATEGORY_FIELDS) {
      if (category === "Network Upgrades") {
        NETWORK_UPGRADE_VERSIONS.forEach((version) => sets[category].add(version));
        for (const { version } of w.networkUpgrades ?? []) sets[category].add(version);
        if (w.nu7) sets[category].add("NU7");
        continue;
      }
      const value = w[field];
      if (Array.isArray(value)) value.forEach((v) => v && sets[category].add(v));
      else if (value) sets[category].add(value);
    }
  }
  sets.Source = new Set(SOURCE);
  const out = {};
  for (const [category, set] of Object.entries(sets))
    out[category] = [...set].sort((a, b) => a.localeCompare(b));
  return out;
}

/** Collect wallet/line context for every raw value used by active wallets. */
function collectValueOccurrences(md, deprecatedTitles) {
  const occurrences = [];
  let title = "";
  const lines = md.split("\n");

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.startsWith("## [")) {
      const match = line.match(/^## \[(.*?)\]/);
      title = match ? match[1] : "";
      continue;
    }
    if (!title || deprecatedTitles.has(title)) continue;

    for (const [prefix, category] of VALUE_LINES) {
      if (!line.startsWith(prefix)) continue;
      const value = line.slice(prefix.length).trim();
      for (const item of splitWalletValues(value)) {
        if (item)
          occurrences.push({
            category,
            value: item,
            wallet: title,
            line: index + 1,
          });
      }
    }

    if (line.startsWith("- Stage:")) {
      const value = line.slice("- Stage:".length).trim();
      if (value)
        occurrences.push({
          category: "Stage",
          value,
          wallet: title,
          line: index + 1,
        });
    }

    if (line.startsWith("- Nym Mixnet:")) {
      const value = line.slice("- Nym Mixnet:".length).trim();
      if (value)
        occurrences.push({
          category: "Nym Mixnet",
          value,
          wallet: title,
          line: index + 1,
        });
    }

    const networkUpgrade = line.match(/^- (NU\d+(?:\.\d+)?):\s*(.+)$/i);
    if (networkUpgrade) {
      occurrences.push({
        category: "Network Upgrades",
        value: networkUpgrade[1].toUpperCase(),
        wallet: title,
        line: index + 1,
      });
    }
  }

  return occurrences;
}

const normalize = (value) => value.trim().replace(/\s+/g, " ").toLowerCase();
const compact = (value) => normalize(value).replace(/[^a-z0-9]+/g, "");

// Keep in sync with src/lib/walletFeatureLinks.ts. A trailing platform
// qualifier is display-only; filter values and registry lookups use the base
// feature name.
const PLATFORM_QUALIFIER =
  /\s*\((?:desktop|mobile|web|ios|android|windows|macos|linux)(?:\s+only)?\)\s*$/i;
const baseFeatureName = (value) => value.replace(PLATFORM_QUALIFIER, "").trim();
const registryLookupValue = (category, value) =>
  category === "Features" ? baseFeatureName(value) : value;

const registry = readRegistryCsv(
  join(root, "src", "data", "walletFilterRegistry.csv"),
);
const registryCategories = new Map(
  registry.categories.map((category) => [category.name, category]),
);
const canonicalCategoryByValue = new Map();
for (const category of registry.categories) {
  for (const value of category.values) {
    canonicalCategoryByValue.set(
      `label:${normalize(value.label)}`,
      category.name,
    );
    canonicalCategoryByValue.set(
      `compact:${compact(value.label)}`,
      category.name,
    );
  }
}

const findCanonicalCategory = (value) => {
  const needle = normalize(value);
  if (!needle) return undefined;
  return (
    canonicalCategoryByValue.get(`label:${needle}`) ??
    canonicalCategoryByValue.get(`compact:${compact(value)}`)
  );
};

function findRegistryEntry(category, value) {
  const registryCategory = registryCategories.get(category);
  if (!registryCategory) return undefined;
  const candidate = registryLookupValue(category, value);
  const needle = normalize(candidate);
  const compactNeedle = compact(candidate);
  if (!needle) return undefined;
  return registryCategory.values.find(
    (entry) =>
      normalize(entry.label) === needle ||
      compact(entry.label) === compactNeedle ||
      entry.aliases?.some(
        (alias) => normalize(alias) === needle || compact(alias) === compactNeedle,
      ),
  );
}

const dictionary = JSON.parse(
  readFileSync(join(root, "dictionaries", "en.json"), "utf8"),
);
const items = dictionary.wallets?.filterInfo?.items ?? {};

const canonicalLabelsByCategory = new Map(
  registry.categories.map((category) => [
    category.name,
    new Set(category.values.map((value) => value.label)),
  ]),
);
const unknownDefinitions = [];
for (const [category, definitions] of Object.entries(items)) {
  const labels = canonicalLabelsByCategory.get(category);
  if (!labels) {
    unknownDefinitions.push({ category, value: "*" });
    continue;
  }
  for (const value of Object.keys(definitions)) {
    if (!labels.has(value)) unknownDefinitions.push({ category, value });
  }
}

if (!existsSync(walletsPath)) {
  console.error(
    `Wallets.md not found: ${walletsPath}\nPass --wallets <path> or set WALLETS_MD.`,
  );
  process.exit(2);
}
const walletsMarkdown = readFileSync(walletsPath, "utf8");
const wallets = parseWallets(walletsMarkdown);
const filterValues = collectFilterValues(wallets);

const deprecatedTitles = new Set(
  wallets
    .filter((wallet) => (wallet.status || "").toLowerCase() === "deprecated")
    .map((wallet) => wallet.title),
);
const occurrences = collectValueOccurrences(
  walletsMarkdown,
  deprecatedTitles,
);
const occurrencesByValue = new Map();
for (const occurrence of occurrences) {
  const key = `${occurrence.category}\0${occurrence.value}`;
  if (!occurrencesByValue.has(key)) occurrencesByValue.set(key, []);
  occurrencesByValue.get(key).push({
    wallet: occurrence.wallet,
    line: occurrence.line,
  });
}

const unregistered = [];
const crossCategoryValues = [];
const aliasValues = [];
const canonicalFilterValues = {};
for (const [category, values] of Object.entries(filterValues)) {
  const canonical = new Set();
  for (const value of values) {
    const entry = findRegistryEntry(category, value);
    if (!entry) {
      const canonicalCategory = findCanonicalCategory(
        registryLookupValue(category, value),
      );
      if (canonicalCategory && canonicalCategory !== category) {
        crossCategoryValues.push({
          category,
          value,
          canonicalCategory,
          occurrences: occurrencesByValue.get(`${category}\0${value}`) ?? [],
        });
        continue;
      }
      unregistered.push({
        category,
        value,
        occurrences: occurrencesByValue.get(`${category}\0${value}`) ?? [],
      });
      continue;
    }
    if (value !== entry.label) {
      aliasValues.push({
        category,
        value,
        canonical: entry.label,
        occurrences: occurrencesByValue.get(`${category}\0${value}`) ?? [],
      });
    }
    canonical.add(entry.label);
  }
  canonicalFilterValues[category] = [...canonical].sort((a, b) =>
    a.localeCompare(b),
  );
}

const missing = [];
for (const [category, values] of Object.entries(canonicalFilterValues)) {
  for (const value of values) {
    const defined = items[category]?.[value];
    if (
      defined === undefined ||
      (typeof defined === "string" && defined.trim() === "")
    )
      missing.push({ category, value });
  }
}

const total = Object.values(canonicalFilterValues).reduce(
  (count, values) => count + values.length,
  0,
);

if (asJson) {
  console.log(
    JSON.stringify(
      {
        missing,
        unregistered,
        crossCategoryValues,
        aliasValues,
        unknownDefinitions,
        filterValues,
        canonicalFilterValues,
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `Wallet filter-info coverage — ${total} canonical values across ${Object.keys(canonicalFilterValues).length} categories.`,
  );
  console.log(`Missing modal details (fall back to template): ${missing.length}`);
  console.log("");
  const byCategory = {};
  for (const { category, value } of missing) (byCategory[category] ??= []).push(value);
  for (const [category, values] of Object.entries(byCategory)) {
    console.log(`  ${category} (${values.length}):`);
    for (const value of values) console.log(`    - ${value}`);
  }
  if (!missing.length) console.log("  (none)");

  console.log("");
  console.log(
    `Wallet filter registry coverage — ${Object.values(filterValues).reduce(
      (count, values) => count + values.length,
      0,
    )} raw values; unregistered: ${unregistered.length}`,
  );
  if (unregistered.length) {
    for (const { category, value, occurrences: usedBy } of unregistered) {
      const context = usedBy.length
        ? usedBy
            .map(({ wallet, line }) => `${wallet} (line ${line})`)
            .join(", ")
        : "fixed value";
      console.log(`  - ${category} / "${value}" — ${context}`);
    }
  } else {
    console.log("  (none)");
  }

  console.log("");
  console.log(
    `Values canonical in another category (move to the matching line): ${crossCategoryValues.length}`,
  );
  if (crossCategoryValues.length) {
    for (const {
      category,
      value,
      canonicalCategory,
      occurrences: usedBy,
    } of crossCategoryValues) {
      const context = usedBy.length
        ? usedBy
            .map(({ wallet, line }) => `${wallet} (line ${line})`)
            .join(", ")
        : "fixed value";
      console.log(
        `  - ${category} / "${value}" -> ${canonicalCategory} — ${context}`,
      );
    }
  } else {
    console.log("  (none)");
  }

  console.log("");
  console.log(
    `Alias values (accepted; canonical label preferred): ${aliasValues.length}`,
  );
  if (aliasValues.length) {
    for (const {
      category,
      value,
      canonical,
      occurrences: usedBy,
    } of aliasValues) {
      const context = usedBy.length
        ? usedBy
            .map(({ wallet, line }) => `${wallet} (line ${line})`)
            .join(", ")
        : "fixed value";
      console.log(`  - ${category} / "${value}" -> "${canonical}" — ${context}`);
    }
  } else {
    console.log("  (none)");
  }

  console.log("");
  console.log(
    `Unknown dictionary definitions (not in the registry): ${unknownDefinitions.length}`,
  );
  if (unknownDefinitions.length) {
    for (const { category, value } of unknownDefinitions) {
      console.log(`  - ${category} / ${JSON.stringify(value)}`);
    }
  } else {
    console.log("  (none)");
  }
}

if (
  strict &&
  (missing.length || unregistered.length || unknownDefinitions.length)
)
  process.exit(1);
process.exit(0);
