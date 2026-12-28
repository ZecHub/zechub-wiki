import type { Issuance } from "@/lib/chart/types";
import { useEffect, useState } from "react";

type IssuancePoint = { date: string; issuance: number; inflation: number };

export const useIssuanceData = (url: string) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ url: string; data: IssuancePoint[] }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      try {
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const rows: Issuance[] = await response.json();
        const data = rows
          .filter((_, i) => i % 7 === 0)
          .map((row) => ({
            date: row.Date.split(" ")[0],
            issuance: parseFloat(row["ZEC Issuance"]),
            inflation: parseFloat(row["Current Inflation (%)"]),
          }));

        if (!signal.aborted) setResult({ url, data });
      } catch {
        if (!signal.aborted) setResult({ url, data: [] });
      }
    };

    void load();
    return () => controller.abort();
  }, [url, attempt]);

  const retry = () => {
    setResult(undefined);
    setAttempt((n) => n + 1);
  };

  const loading = result?.url !== url;
  return { data: loading ? [] : result.data, loading, retry };
};

