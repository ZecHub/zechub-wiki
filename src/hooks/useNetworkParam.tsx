"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_NETWORK,
  NETWORK_PARAM,
  type Network,
  networkFromParam,
} from "@/lib/networkParam";

const NETWORK_CHANGE_EVENT = "zechub:network-param-change";

function subscribeLocationSearch(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(NETWORK_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(NETWORK_CHANGE_EVENT, onStoreChange);
  };
}

function getLocationSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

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
  // Outside Next's App Router (e.g. unit tests), useSearchParams() is null;
  // fall back to window.location.search so pushState updates still propagate.
  const fallbackSearch = useSyncExternalStore(
    subscribeLocationSearch,
    getLocationSearch,
    () => "",
  );
  const network = networkFromParam(
    searchParams ?? new URLSearchParams(fallbackSearch),
  );

  const setNetwork = useCallback(
    (next: Network) => {
      if (next === network) return;
      const url = new URL(window.location.href);
      if (next === DEFAULT_NETWORK) url.searchParams.delete(NETWORK_PARAM);
      else url.searchParams.set(NETWORK_PARAM, next);
      window.history.pushState(null, "", url);
      window.dispatchEvent(new Event(NETWORK_CHANGE_EVENT));
    },
    [network],
  );

  return [network, setNetwork];
}
