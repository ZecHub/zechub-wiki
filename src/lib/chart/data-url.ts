export const DATA_URL = {
  defaultUrl: "/data/zcash/shielded_supply.json",
  sproutUrl: "/data/zcash/sprout_supply.json",
  saplingUrl: "/data/zcash/sapling_supply.json",
  totalSupplyUrl: "/data/zcash/total_supply.json",
  orchardUrl: "/data/zcash/orchard_supply.json",
  txsummaryUrl: "/data/zcash/transaction_summary.json",
  transparentSupplyUrl: "/data/zcash/transparent_supply.json",
  transparentSplitUrl: "/data/zcash/transparent_split_series.json",
  netInflowsOutflowsUrl: "/data/zcash/netinflowoutflow.json",
  difficultyUrl: "/data/zcash/difficulty.json",
  lockboxUrl: "/data/zcash/lockbox.json",
  nsmUrl: "/data/zcash/nsm.json",
  ironwoodUrl: "/data/zcash/ironwood_supply.json",
  shieldedTxCountUrl: "/data/zcash/shieldedtxcount.json",
  issuanceUrl: "/data/zcash/issuance.json",
  zcashShieldedStatsUrl: "/data/zcash/shieldedStatsJSON.json",
  shieldedUrl:
    "/api/data-updated?path=public/data/zcash/shielded_supply.json",
  namadaSupplyUrl: "/data/namada/namada_supply.json",
  // On-chain data (blocks, circulation, shielded pool value) via Cipherscan,
  // server-side + edge-cached — see pages/api/blockchain-data.
  blockchainDataUrl: "/api/blockchain-data",
  // Live ZEC price + market cap via the cached CoinGecko proxy (same-origin).
  pricesUrl:
    "/api/prices/simple?ids=zcash&vs_currencies=usd%2Cbtc&include_market_cap=true",
  namadaRewardUrl: "/data/namada/namada_rewards_rate.json",
  blockFeesUrl: "/data/zcash/blockFeesZEC.json",
  networkSolpsUrl: "/data/zcash/networksolps.json",
  daoProps: "/data/juno/zechub.json",
  miningHistoryUrl: "/api/mining-history",
  miningPoolsUrl: "/api/mining-pools",
  miningPoolsDominanceUrl: "/api/mining-pools-dominance",
} as const;

// All "last updated" lookups go through the same-origin /api/data-updated proxy
// (server-side GitHub token + caching) instead of the browser hitting
// api.github.com directly.
export const DATE_URL = {
  defaultUrl:
    "/api/data-updated?path=public/data/zcash/shielded_supply.json",
  sproutUrl:
    "/api/data-updated?path=public/data/zcash/sprout_supply.json",
  saplingUrl:
    "/api/data-updated?path=public/data/zcash/sapling_supply.json",
  orchardUrl:
    "/api/data-updated?path=public/data/zcash/orchard_supply.json",
  txsummaryUrl:
    "/api/data-updated?path=public/data/zcash/transaction_summary.json",
  transparentSupplyUrl:
    "/api/data-updated?path=public/data/zcash/transparent_supply.json",
  transparentSplitUrl:
    "/api/data-updated?path=public/data/zcash/transparent_split_series.json",
  netInflowsOutflowsUrl:
    "/api/data-updated?path=public/data/zcash/netinflowoutflow.json",
  difficultyUrl:
    "/api/data-updated?path=public/data/zcash/difficulty.json",
  lockboxUrl:
    "/api/data-updated?path=public/data/zcash/lockbox.json",
  ironwoodUrl:
    "/api/data-updated?path=public/data/zcash/ironwood_supply.json",
  shieldedTxCountUrl:
    "/api/data-updated?path=public/data/zcash/shieldedtxcount.json",
  issuanceUrl:
    "/api/data-updated?path=public/data/zcash/issuance.json",
  shieldedUrl:
    "/api/data-updated?path=public/data/zcash/shielded_supply.json",
  namadaSupplyUrl:
    "/api/data-updated?path=public/data/namada/namada_supply.json",
  blockchainDataUrl: "/api/blockchain-data",
  namadaRewardUrl:
    "/api/data-updated?path=public/data/namada/namada_rewards_rate.json",
  zcashShieldedStatsUrl:
    "/api/data-updated?path=public/data/zcash/shieldedStatsJSON.json",
  totalSupplyUrl:
    "/api/data-updated?path=public/data/zcash/total_supply.json",
} as const;
