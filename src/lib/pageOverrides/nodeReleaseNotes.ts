// Small, guarded additions to the Zebra and Zakura pages so the version they name is current.
// Checked on the projects' GitHub releases pages on 22 Dec 2026: NU8 (mainnet height 3,685,000, 17 Dec 2026) needs
// Zebra 8.0.0 or Zakura 1.11.0. Release numbers move often, so both notes name the minimum and point to the releases
// pages. If the expected text is missing the page is returned untouched.
export function rewriteZebraNode(original: string): string {
  const h1 = "# Zebra Full Node";
  if (!original.includes(h1) || original.includes("NU8 support:")) return original;
  // Facts below come from the Zebra v8.0.0 release notes and the Zallet v0.1.0-beta.5 changelogs. Every edit is optional.
  const callout = `${h1}

> **NU8 support:** NU8 activated on mainnet at block height 3,685,000 on 17 December 2026. Only Zebra 8.0.0 (15 December 2026) and later follow the chain past it. Zebra publishes releases often and each one stops at a set block height, so install the newest one from the [Zebra releases](https://github.com/ZcashFoundation/zebra/releases). See [Upgrading to Zebra 8](#upgrading-to-zebra-8).`;
  const upgrading = `## Upgrading to Zebra 8

From the [v8.0.0 release notes](https://github.com/ZcashFoundation/zebra/releases/tag/v8.0.0):

- **Release candidates.** 8.0.0-rc.0 and 8.0.0-rc.1 stopped at block 3,680,355, before NU8. Replace them too.
- **Database.** Coming from 7.x, stop \`zebrad\` and any software that reads its database, and copy \`state/v29\` to a place outside \`state.cache_dir\`. The first start of Zebra 8 converts the state to v30 without a resync if the node is on the correct chain. Zebra 7.x cannot read v30, so going back needs that copy. Upgrading directly from 6.x means a full resync.
- **Software that reads Zebra's database.** Start Zebra 8 first, then builds that can read v30. [Zallet](/zcash-tech/zallet) 0.1.0-beta.5 needs Zebra 8.0.0 or later, and beta.4 and earlier can't open its wallet database afterwards, so back that up as well ([Zallet changelog](https://github.com/zcash/zallet/blob/v0.1.0-beta.5/CHANGELOG.md)).
- **zcashd-compat sidecar.** It must be \`zebra-compat-v1.4.0\`. Earlier builds can't follow NU8.
- **Mining.** Zebra 8 doesn't start if \`mining.miner_address\` is a Sapling-only address. Use a transparent address or a Unified Address with an Orchard receiver.`;
  let t = original.replace(h1, callout);
  if (t.includes("## Running Zebra")) t = t.replace("## Running Zebra", upgrading + "\n\n## Running Zebra");
  const mistake = "- Treating an unexpected resync as a fault. A database version change triggers one by design.";
  if (t.includes(mistake))
    t = t.replace(mistake, "- Treating an unexpected resync as a fault. Some database version changes trigger one by design; the release notes say which.\n- Upgrading Zebra without upgrading the software that reads its database, such as Zallet or Zaino. They need builds that match the new format.");
  t = t.replace(
    "- Zebra starts an initial sync on every internal database version change, which can mean a full chain download during version upgrades.",
    "- Some database version changes need a new initial sync, which can mean a full chain download during version upgrades. Zebra 8 converts a 7.x database without one.",
  );
  return t;
}

export function rewriteZakuraNode(original: string): string {
  let md = original;
  md = md.replace(
    "Version 1.0.0 was released on July 15, 2026.",
    "Version 1.0.0 was released on July 15, 2026, and version 1.10.0 (December 14, 2026) added NU8 support. New releases are frequent, so check the [Zakura releases](https://github.com/zakura-core/zakura/releases) for the current one.",
  );
  md = md.replace("Active (v1.0.0, Jul 2026)", "Active");
  return md;
}
