"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import {
  DEFAULT_NETWORK,
  NETWORK_PARAM,
  type Network,
  networkFromParam,
} from "@/lib/networkParam";

/**
 * Drop-in replacement for `useState<Network>("mainnet")` that keeps the choice
 * in the `?network=` query param instead of in component state.
 *
 * The param is the single source of truth: reading it makes the chart's
 * network linkable and survive a reload, and writing it with the History API
 * (so Next keeps `useSearchParams` in step) lets Back/Forward move between
 * networks without a server round trip. Mainnet is the default and drops the
 * param, so links made before this change still open on mainnet.
 *
 * The whole URL is preserved on write, so a locale prefix and any other params
 * (e.g. an open tool) stay put.
 */
export function useNetworkParam(): [Network, (next: Network) => void] {
  const searchParams = useSearchParams();
  const network = networkFromParam(searchParams);

  const setNetwork = useCallback(
    (next: Network) => {
      if (next === network) return;
      const url = new URL(window.location.href);
      if (next === DEFAULT_NETWORK) url.searchParams.delete(NETWORK_PARAM);
      else url.searchParams.set(NETWORK_PARAM, next);
      window.history.pushState(null, "", url);
    },
    [network],
  );

  return [network, setNetwork];
}
