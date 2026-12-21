// CoinGecko coin *ids* for the DAO treasury coins the allocation chart prices.
//
// Shared by the client (src/components/DAO/TreasuryTab.tsx requests exactly
// this set) and the server proxy (src/app/api/prices/simple/route.ts accepts
// `ids` only as `zcash` or this exact set). One constant on both sides keeps
// the request and the allow-list from drifting apart.

// Dataset ticker (public/data/juno/ZecHub_Treasury.json) -> CoinGecko id.
export const DAO_COINGECKO_IDS: Readonly<Record<string, string>> = {
  JUNO: "juno-network",
  UATOM: "cosmos",
  OSMO: "osmosis",
  PENUMBRA: "penumbra",
  TNAM1Q9GR66CVU4HRZM0SD5KMLNJJE82GS3XLFG3V6NU7: "namada",
};

/** The `ids` value for the DAO prices, in the proxy's canonical (sorted) form. */
export const DAO_PRICE_IDS = [...new Set(Object.values(DAO_COINGECKO_IDS))]
  .sort()
  .join(",");
