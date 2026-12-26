/**
 * URL state for the network toggle on the analytics charts.
 *
 * Several charts on /dashboard can show either mainnet or testnet data. The
 * choice used to live in component state only, so it could not be linked,
 * survive a reload, or move with the browser's back button. These helpers put
 * it in a `?network=` query param instead:
 *
 *   /dashboard                  mainnet, the default
 *   /dashboard?network=testnet  the same chart on testnet
 *
 * Mainnet is the default and leaves no param, so every link that worked before
 * still opens on mainnet. Kept free of React so it can be unit tested on its
 * own and shared by any chart that reads the toggle.
 */

export const NETWORK_PARAM = "network";

export const NETWORKS = ["mainnet", "testnet"] as const;
export type Network = (typeof NETWORKS)[number];

export const DEFAULT_NETWORK: Network = "mainnet";

/**
 * The minimum of URLSearchParams this module needs, so tests (and the Next.js
 * ReadonlyURLSearchParams) can both satisfy it.
 */
export type ReadableParams = { get(name: string): string | null };

/**
 * Read the selected network out of a query string.
 *
 * Only an exact "testnet" (any casing, trimmed) selects testnet; anything else
 * — a missing param, an unknown value, a typo — resolves to mainnet, the safe
 * default, rather than rendering nothing.
 */
export function networkFromParam(
  params: ReadableParams | null | undefined,
): Network {
  const raw = params?.get(NETWORK_PARAM)?.trim().toLowerCase() ?? "";
  return raw === "testnet" ? "testnet" : DEFAULT_NETWORK;
}

/**
 * The query string for a given network, including the leading "?"; an empty
 * string for mainnet so the address stays a bare /dashboard.
 */
export function networkQuery(network: Network): string {
  return network === DEFAULT_NETWORK
    ? ""
    : `?${NETWORK_PARAM}=${encodeURIComponent(network)}`;
}
