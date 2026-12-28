# Wallet feature guide

The wallet directory separates content from identity. `Wallets.md` lists what a
wallet supports, while `src/data/walletFilterRegistry.csv` is the canonical
table for every filter value. The columns are `id,label,aliases,definition`;
category rows use a bare integer id and value rows use `<category>.<n>`. Each
value has a permanent ID such as `4.12` or `5.55`. Never renumber an existing
value; append the next free number when a category grows.
Use the category that matches the claim: `Devices` for where the wallet runs,
`Pools` for shielded/transparent support, `Wallet Support` for address, key,
hardware, and custody features, `Features` for optional capabilities, `Stage`
for maturity, and `Network Upgrades` for NU compatibility. If a value already
exists under a slightly different spelling, add that spelling as an alias
instead of creating a near-duplicate.

To add a feature to an existing wallet, edit only that wallet's relevant line in
`Wallets.md`, for example `- Features: Address Book | Voting | Pool Transfer`.
Use the canonical label from the registry when possible; aliases such as
`Pool Transfers` still resolve, but the canonical label keeps the card and URL
stable. If the feature is new, append a row to the correct registry category
with the next ID, write a short Markdown definition, separate known aliases
with `|`, and mirror the exact English definition under `dictionaries/en.json` →
`wallets.filterInfo.items`. Do not add separate dictionary entries for alias
spellings; aliases live only in the registry and resolve to the canonical label.
Put hardware, viewing-key, and self-custody claims
under `Wallet Support`, not `Features`; that is where contributors and readers
expect to compare wallets. The check reports a value that is canonical in a
different category, so move it to the matching content line instead of
registering a duplicate label. Because `filterInfo.items` is translated, adding
an English definition also adds a dictionary key; every locale must include that
key, and `yarn check:dictionaries --strict` fails an English-only addition.

Before opening a PR, run the parity checks from the wiki repository:

```bash
yarn generate:wallet-filter-registry
yarn check:wallet-filters
yarn check:dictionaries --strict
```

`check:wallet-filters` verifies that every raw value in `Wallets.md` is
registered as a label or alias, reports unregistered values with the wallet and
line that use them, reports alias values that should be canonicalized, requires
every English definition to match the registry byte-for-byte, and rejects
unknown dictionary definitions. The registry check
also validates category/value IDs, aliases, required categories, and the
generated Markdown tables. CI runs the same checks against
`ZecHub/zechub@main`, so the fastest review path is a small registry change, a
matching English definition, and a content update that uses the canonical
label.
