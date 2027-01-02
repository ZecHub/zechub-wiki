import { useEffect, useMemo, useState } from "react";
import type { SupplyData } from "@/lib/chart/types";
import type { Network } from "@/lib/networkParam";

type Loader = (url: string, signal?: AbortSignal) => Promise<SupplyData[]>;

function yearOf(row: SupplyData) {
  return new Date(row.close).getFullYear().toString();
}

export function useSupplyHistory(
  network: Network,
  mainUrl: string,
  load: Loader,
) {
  const url =
    network === "mainnet"
      ? mainUrl
      : mainUrl.replace("/zcash/", "/zcash/testnet/");
  const [history, setHistory] = useState<{ url: string; rows: SupplyData[] }>();
  const [requestedYear, setSelectedYear] = useState("all");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function fetchHistory() {
      try {
        const rows = await load(url, signal);
        if (!signal.aborted) setHistory({ url, rows });
      } catch {
        if (!signal.aborted) setHistory({ url, rows: [] });
      }
    }

    fetchHistory();
    return () => controller.abort();
  }, [url, load]);

  // The network label changes before the new request resolves.
  const rows = history?.url === url ? history.rows : undefined;
  const years = useMemo(() => {
    const valid = rows?.filter(
      (row) => row?.close && !isNaN(Date.parse(row.close)),
    );
    return ["all", ...Array.from(new Set(valid?.map(yearOf))).sort()];
  }, [rows]);

  // A native select displays its first option when its value is missing.
  // Use that same fallback for the chart and the headline amount.
  const selectedYear = years.includes(requestedYear) ? requestedYear : "all";
  const filteredData = useMemo(() => {
    if (!rows) return [];
    return selectedYear === "all"
      ? rows
      : rows.filter((row) => yearOf(row) === selectedYear);
  }, [rows, selectedYear]);

  return {
    loading: rows === undefined,
    years,
    selectedYear,
    setSelectedYear,
    filteredData,
    latestSupply: filteredData[filteredData.length - 1]?.supply,
  };
}
