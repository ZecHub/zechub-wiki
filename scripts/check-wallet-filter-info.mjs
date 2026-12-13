// Wallet filter-info coverage REPORT (secretless — no translation, no network).
//
// Counts and lists the wallet filter values that still render with the generic
// fallback template because they have no hand-written definition in
// dictionaries/en.json → wallets.filterInfo.items.
//
// The filter values are NOT enumerated anywhere in the codebase: they are
// derived at runtime from the wallet content (Using_Zcash/Wallets.md) by
// WalletList.tsx. A value with no entry under
//   wallets.filterInfo.items.<Category>.<Value>
// falls back to the itemFallback template in FilterToggle.tsx. This script
// reads the same source and reproduces that set so an editor can see exactly
// which filters are missing a modal description before shipping content.
//
// Run:
//   node scripts/check-wallet-filter-info.mjs --wallets <path/to/Wallets.md>
//   node scripts/check-wallet-filter-info.mjs                # uses WALLETS_MD env
//   node scripts/check-wallet-filter-info.mjs --json         # machine-readable
//   node scripts/check-wallet-filter-info.mjs --strict       # exit 1 when missing
//
// If --wallets / WALLETS_MD are absent it tries the sibling content repo at
// ../zechub/site/Using_Zcash/Wallets.md (the default layout for this wiki).

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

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
const NETWORK_UPGRADE_VERSIONS = ["NU7", "NU8"];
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

const splitValues = (line) => {
  const value = line.split(": ")[1];
  return value
    ? [...new Set(value.split(" | ").map((s) => s.trim()).filter(Boolean))]
    : [];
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

const dictionary = JSON.parse(
  readFileSync(join(root, "dictionaries", "en.json"), "utf8"),
);
const items = dictionary.wallets?.filterInfo?.items ?? {};

if (!existsSync(walletsPath)) {
  console.error(
    `Wallets.md not found: ${walletsPath}\nPass --wallets <path> or set WALLETS_MD.`,
  );
  process.exit(2);
}
const wallets = parseWallets(readFileSync(walletsPath, "utf8"));
const filterValues = collectFilterValues(wallets);

const missing = [];
for (const [category, values] of Object.entries(filterValues)) {
  for (const value of values) {
    const defined = items[category]?.[value];
    if (defined === undefined || (typeof defined === "string" && defined.trim() === ""))
      missing.push({ category, value });
  }
}

if (asJson) {
  console.log(JSON.stringify({ missing, filterValues }, null, 2));
} else {
  const total = Object.values(filterValues).reduce((n, v) => n + v.length, 0);
  console.log(
    `Wallet filter-info coverage — ${total} filter values across ${Object.keys(filterValues).length} categories.`,
  );
  console.log(`Missing modal details (fall back to template): ${missing.length}`);
  console.log("");
  const byCategory = {};
  for (const { category, value } of missing) (byCategory[category] ??= []).push(value);
  for (const [category, values] of Object.entries(byCategory)) {
    console.log(`  ${category} (${values.length}):`);
    for (const v of values) console.log(`    - ${v}`);
  }
  if (!missing.length) console.log("  (none)");
}

if (strict && missing.length) process.exit(1);
process.exit(0);