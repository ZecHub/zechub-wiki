import type { Network } from "@/lib/networkParam";
import { DATA_URL, DATE_URL } from "./data-url";
import {
  BlockchainInfo,
  Difficulty,
  Issuance,
  IssuanceParsed,
  LockBox,
  NetInOutflow,
  ShieldedAmountDatum,
  ShieldedTransactionDatum,
  ShieldedTxCount,
  ZecPrice,
  SupplyData,
  BlockFees,
  NetworkSolps,
  MiningHistoryResponse,
  MiningPoolDominanceResponse,
  MiningPoolsResponse,
} from "./types";

export async function getBlockchainData(
  url: string,
  signal?: AbortSignal,
): Promise<BlockchainInfo | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as BlockchainInfo;
  } catch {
    return null;
  }
}

// ZEC price + market cap via the cached same-origin CoinGecko proxy.
export async function getZecPrice(
  url: string,
  signal?: AbortSignal,
): Promise<ZecPrice | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const json = await res.json();
    const z = json?.zcash ?? {};
    return {
      usd: typeof z.usd === "number" ? z.usd : null,
      btc: typeof z.btc === "number" ? z.btc : null,
      usd_market_cap:
        typeof z.usd_market_cap === "number" ? z.usd_market_cap : null,
    };
  } catch {
    return null;
  }
}

export async function getIssuanceData(
  url: string,
  signal?: AbortSignal,
): Promise<IssuanceParsed[] | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;

    const data: any[] = await res.json(); // ← use any[] here

    const parsed = data.map((entry) => ({
      Date: entry.Date,
      zecIssuance: parseFloat(entry["ZEC Supply"]),
      zecSupply: parseFloat(entry["ZEC Supply"]),
      inflation: parseFloat(entry["Current Inflation (%)"]),
    }));

    return parsed;
  } catch {
    return null;
  }
}

// An empty history is valid. A failed feed must not count as zero supply.
export async function getSupplyData(
  url: string,
  signal?: AbortSignal,
): Promise<SupplyData[] | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

export async function getLastUpdatedDate(
  url: string,
  signal?: AbortSignal,
): Promise<string> {
  try {
    const res = await fetch(url, {
      signal,
      headers: {
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "ZecHub-App",
      },
    });
    if (!res.ok) return "N/A";
    const d = await res.json();
    return d[d.length - 1]?.commit?.committer?.date ?? "N/A";
  } catch {
    return "N/A";
  }
}

const testnetUrl = (url: string) => url.replace("/zcash/", "/zcash/testnet/");

// Tabs whose chart has a Mainnet / Testnet switch, and the files it loads on
// testnet. The other tabs always show mainnet data.
const TESTNET_DATA_URLS: Record<string, string[] | undefined> = {
  supply: [
    DATA_URL.sproutUrl,
    DATA_URL.saplingUrl,
    DATA_URL.orchardUrl,
    DATA_URL.ironwoodUrl,
  ].map(testnetUrl),
  "total supply": [testnetUrl(DATA_URL.totalSupplyUrl)],
  transparent: [testnetUrl(DATA_URL.transparentSupplyUrl)],
  "transparent split": [testnetUrl(DATA_URL.transparentSplitUrl)],
};

/** Commit lookup for a tab's data file, or null for testnet data, which has none. */
export function getCommitUrlForTab(
  tabLabel: string,
  network: Network = "mainnet",
): string | null {
  if (network === "testnet" && TESTNET_DATA_URLS[tabLabel]) return null;
  const urlMap: Record<string, string> = {
    supply: DATE_URL.shieldedUrl,
    difficulty: DATE_URL.difficultyUrl,
    issuance: DATE_URL.issuanceUrl,
    lockbox: DATE_URL.lockboxUrl,
    flows: DATE_URL.netInflowsOutflowsUrl,
    "tx summary": DATE_URL.txsummaryUrl,
    "privacy set": DATE_URL.shieldedTxCountUrl,
    rewards: DATE_URL.namadaRewardUrl,
    transparent: DATE_URL.transparentSupplyUrl,
    "transparent split": DATE_URL.transparentSplitUrl,
    "shielded stats": DATE_URL.zcashShieldedStatsUrl,
    "mining pools": "",
    "Halving Meter": "",
    "total supply": DATE_URL.totalSupplyUrl,
    ironwood: DATE_URL.ironwoodUrl, // ← added
  };
  return urlMap[tabLabel] || DATE_URL.defaultUrl;
}


const DATE_FIELDS = ["close", "Date", "Dates", "date", "timestamp"] as const;

function parseFlexibleDate(s: string): Date | null {
  if (!s) return null;
  const str = String(s).trim();

  // MM/DD/YYYY
  const mdy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mdy) {
    const d = new Date(`${mdy[3]}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}T00:00:00Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  // YYYY/MM/DD
  const ymdSlash = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (ymdSlash) {
    const d = new Date(`${ymdSlash[1]}-${ymdSlash[2].padStart(2, "0")}-${ymdSlash[3].padStart(2, "0")}T00:00:00Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  // YYYY-MM-DD (and optional time) or other ISO-like
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

function extractLatestDateFromArray(arr: unknown[]): Date | null {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  // Rows dated after today are projections, not data: issuance.json carries the
  // issuance schedule out to 2031. They must not be shown as "Last updated".
  const now = Date.now();
  let best: Date | null = null;
  // Prefer the tail of the series (files are chronological)
  const start = Math.max(0, arr.length - 40);
  for (let i = arr.length - 1; i >= start; i--) {
    const item = arr[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;
    for (const f of DATE_FIELDS) {
      const raw = item[f];
      if (raw == null) continue;
      const d = parseFlexibleDate(String(raw));
      if (d && d.getTime() <= now && (!best || d > best)) best = d;
    }
  }
  return best;
}

/** Data file URLs that back each dashboard tab. Supply checks every pool file the chart actually loads. */
export function getDataUrlsForTab(
  tabLabel: string,
  network: Network = "mainnet",
): string[] {
  if (network === "testnet" && TESTNET_DATA_URLS[tabLabel]) {
    return TESTNET_DATA_URLS[tabLabel];
  }
  const map: Record<string, string | string[]> = {
    supply: [
      DATA_URL.sproutUrl,
      DATA_URL.saplingUrl,
      DATA_URL.orchardUrl,
      DATA_URL.ironwoodUrl,
      DATA_URL.defaultUrl, // shielded_supply.json aggregate
    ],
    difficulty: DATA_URL.difficultyUrl,
    issuance: DATA_URL.issuanceUrl,
    lockbox: DATA_URL.lockboxUrl,
    flows: DATA_URL.netInflowsOutflowsUrl,
    "tx summary": DATA_URL.txsummaryUrl,
    "privacy set": DATA_URL.shieldedTxCountUrl,
    rewards: DATA_URL.namadaRewardUrl,
    transparent: DATA_URL.transparentSupplyUrl,
    "transparent split": DATA_URL.transparentSplitUrl,
    "shielded stats": DATA_URL.zcashShieldedStatsUrl,
    "total supply": DATA_URL.totalSupplyUrl,
    "network solps": DATA_URL.networkSolpsUrl,
    "block fees": DATA_URL.blockFeesUrl,
    ironwood: DATA_URL.ironwoodUrl,
    nsm: DATA_URL.nsmUrl,
  };
  const v = map[tabLabel];
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).filter(Boolean);
}

/**
 * Latest date present in the data files for a given dashboard tab.
 * Returns an ISO string, or null if no date could be extracted.
 */
export async function getLatestDataDateForTab(
  tabLabel: string,
  signal?: AbortSignal,
  network: Network = "mainnet",
): Promise<string | null> {
  const urls = getDataUrlsForTab(tabLabel, network);
  if (!urls.length) return null;

  const dates: Date[] = [];
  await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, { signal });
        if (!res.ok) return;
        const data = await res.json();
        const arr = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.series)
              ? data.series
              : null;
        if (arr) {
          const d = extractLatestDateFromArray(arr);
          if (d) dates.push(d);
        }
      } catch {
        /* ignore individual file failures */
      }
    }),
  );

  if (!dates.length) return null;
  const max = dates.reduce((a, b) => (a > b ? a : b));
  return max.toISOString();
}

export async function getShieldedTxCount(
  url: string,
  signal?: AbortSignal,
): Promise<ShieldedTxCount[] | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    return (await res.json()) as ShieldedTxCount[];
  } catch {
    return null;
  }
}

export async function getMiningHistory(
  url: string,
  range: string,
  signal?: AbortSignal,
): Promise<MiningHistoryResponse | null> {
  try {
    const res = await fetch(`${url}?range=${encodeURIComponent(range)}`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as MiningHistoryResponse;
  } catch {
    return null;
  }
}

export async function getMiningPools(
  url: string,
  interval: string,
  signal?: AbortSignal,
): Promise<MiningPoolsResponse | null> {
  try {
    const res = await fetch(`${url}?interval=${encodeURIComponent(interval)}`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as MiningPoolsResponse;
  } catch {
    return null;
  }
}

export async function getMiningPoolsDominance(
  url: string,
  range: string,
  signal?: AbortSignal,
): Promise<MiningPoolDominanceResponse | null> {
  try {
    const res = await fetch(`${url}?range=${encodeURIComponent(range)}`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as MiningPoolDominanceResponse;
  } catch {
    return null;
  }
}

export async function getLockboxData(
  url: string,
  signal?: AbortSignal,
): Promise<LockBox[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getNetInOutflowData(
  url: string,
  signal?: AbortSignal,
): Promise<NetInOutflow[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getDifficultyData(
  url: string,
  signal?: AbortSignal,
): Promise<Difficulty[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getNetworkSolpsData(
  url: string,
  signal?: AbortSignal,
): Promise<NetworkSolps[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getTotalSupplyData(
  url: string,
  signal?: AbortSignal,
): Promise<any[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getBlockFeesData(
  url: string,
  signal?: AbortSignal,
): Promise<BlockFees[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error(err.message || err);
    return [];
  }
}

export async function getNamadaSupply(
  url: string,
  signal?: AbortSignal,
): Promise<any[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error("Error fetching Namada supply:", err.message || err);
    return [];
  }
}

export async function getDaoProps(
  url: string,
  signal?: AbortSignal,
): Promise<any[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      console.warn(`Fetch failed: ${res.status} ${res.statusText}`);
      return [];
    }
    return await res.json();
  } catch (err: any) {
    if (err.name === "AbortError") console.warn("Fetch aborted.");
    else console.error("Error fetching Doa Props:", err.message || err);
    return [];
  }
}

export async function fetchTransactionData(
  url: string,
): Promise<Array<ShieldedTransactionDatum>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  return await response.json();
}

export async function fetchShieldedSupplyData(
  url: string,
  signal?: AbortSignal,
): Promise<Array<ShieldedAmountDatum>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  return await response.json();
}

export function formatDate(s: string | null): string {
  if (!s) return "N/A";
  const d = new Date(s);
  return isNaN(d.getTime()) ? "N/A" : d.toLocaleDateString();
}

// Height of the first mainnet block mined in each calendar year (UTC).
const YEAR_START_HEIGHTS: ReadonlyArray<readonly [year: number, height: number]> = [
  [2017, 37_422],
  [2018, 246_629],
  [2019, 455_853],
  [2020, 676_616],
  [2021, 1_096_214],
  [2022, 1_514_349],
  [2023, 1_932_712],
  [2024, 2_351_032],
  [2025, 2_770_557],
  [2026, 3_189_008],
];

// NU7 activated at this mainnet block (ZIP 259). The timestamp is the
// activation block's header time. ZIP 218 sets the new 25-second target.
const NU7_ACTIVATION_HEIGHT = 3_543_405;
const NU7_ACTIVATION_TIME_MS = Date.UTC(2026, 10, 6, 2, 34, 2);
const NU7_BLOCK_SPACING_MS = 25_000;

/**
 * Calendar year (UTC) for a block height. Use known year boundaries through
 * NU7, then estimate the timestamp from the activation block and target spacing.
 */
export function blockHeightToYear(height: number): number {
  if (height >= NU7_ACTIVATION_HEIGHT) {
    const estimatedTime = NU7_ACTIVATION_TIME_MS +
      (height - NU7_ACTIVATION_HEIGHT) * NU7_BLOCK_SPACING_MS;
    return new Date(estimatedTime).getUTCFullYear();
  }
  for (let i = YEAR_START_HEIGHTS.length - 1; i >= 0; i--) {
    if (height >= YEAR_START_HEIGHTS[i][1]) return YEAR_START_HEIGHTS[i][0];
  }
  return 2016;
}

// A week is 8,064 blocks at 75 s. ZIP 218 cuts the target to 25 s at NU7,
// so from then on one block is a third of a 75-second block.
const BLOCKS_PER_WEEK_75S = 8_064;
const NU7_SPACING_RATIO = 3;

/**
 * Week number for a block height, counted in target block time: weeks of
 * 8,064 blocks before NU7 and 24,192 blocks after it.
 */
export function blockHeightToWeek(height: number): number {
  const in75sBlocks = height <= NU7_ACTIVATION_HEIGHT
    ? height
    : NU7_ACTIVATION_HEIGHT + (height - NU7_ACTIVATION_HEIGHT) / NU7_SPACING_RATIO;
  return Math.floor(in75sBlocks / BLOCKS_PER_WEEK_75S);
}

export function transformSupplyData(
  d: SupplyData | null,
): { timestamp: string; supply: number } | null {
  return d ? { timestamp: d.close, supply: d.supply } : null;
}

// ==================== UPDATED FOR IRONWOOD ====================

export type PoolType = "sprout" | "sapling" | "orchard" | "ironwood";

export const getColorForPool = (poolKey: PoolType): string => {
  switch (poolKey) {
    case "sprout":
      return "hsl(var(--chart-1))";
    case "sapling":
      return "hsl(var(--chart-2))";
    case "orchard":
      return "hsl(var(--chart-3))";
    case "ironwood":
      return "hsl(15 82% 50%)"; // Rusty red for Ironwood
    default:
      return "#999999";
  }
};

// ============================================================

export function formatNumberShort(num: number): string {
  const absNum = Math.abs(num);
  const sign = num < 0 ? "-" : "";
  if (absNum >= 1_000_000_000)
    return `${sign}${(absNum / 1_000_000_000).toFixed(1)}B`;
  if (absNum >= 1_000_000) return `${sign}${(absNum / 1_000_000).toFixed(1)}M`;
  if (absNum >= 1_000) return `${sign}${(absNum / 1_000).toFixed(1)}k`;
  return `${sign}${absNum.toLocaleString()}`;
}

export function ipfsToHttp(ipfsUrl: string) {
  return ipfsUrl.replace("ipfs://", "https://ipfs.daodao.zone/ipfs/");
}
