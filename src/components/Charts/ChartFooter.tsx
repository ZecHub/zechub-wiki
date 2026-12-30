import { useEffect, useState } from "react";
import { ExportButton } from "./ExportButton";
import SupplyDataLastUpdated from "./LastUpdated";
import {
  getCommitUrlForTab,
  getLastUpdatedDate,
  getLatestDataDateForTab,
} from "@/lib/chart/helpers";
import type { Network } from "@/lib/networkParam";

type ChartFooterProps = {
  lastUpdatedDate: string;
  handleSaveToPng: any;
  imgLabel: string;
  network?: Network;
};

const ChartFooter = (props: ChartFooterProps) => {
  const tab = props.lastUpdatedDate;
  const network = props.network ?? "mainnet";
  const [freshness, setFreshness] = useState<{
    tab: string;
    network: Network;
    date: Date | null;
  } | null>(null);
  const lastUpdated =
    freshness?.tab === tab && freshness.network === network ? freshness.date : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const fetchFreshness = async (): Promise<Date | null> => {
      try {
        // Prefer the latest date actually present in the data files for this tab.
        // This updates whenever the local (or remote) JSON is refreshed.
        const dataDate = await getLatestDataDateForTab(tab, signal, network);
        if (signal.aborted) return null;
        if (dataDate) {
          const d = new Date(dataDate);
          if (!isNaN(d.getTime())) {
            // Data dates are calendar days held as UTC midnight. Keep that day
            // for readers west of UTC, where local time is still the day before.
            return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
          }
        }

        // Fallback: GitHub commit date of the corresponding data file
        const commitUrl = getCommitUrlForTab(tab, network);
        if (!commitUrl) return null;
        const commitDate = await getLastUpdatedDate(commitUrl, signal);
        if (commitDate && commitDate !== "N/A") {
          const date = new Date(commitDate);
          if (!isNaN(date.getTime())) return date;
        }
      } catch (err) {
        if (!signal.aborted) console.error("Error fetching dashboard data:", err);
      }
      return null;
    };

    void fetchFreshness().then((date) => {
      if (!signal.aborted) setFreshness({ tab, network, date });
    });

    return () => {
      controller.abort();
    };
  }, [tab, network]);

  return (
    <>
      {lastUpdated && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 48,
          }}
        >
          <SupplyDataLastUpdated lastUpdated={lastUpdated} />

          <ExportButton
            handleSaveToPng={props.handleSaveToPng}
            imgLabel={props.imgLabel}
          />
        </div>
      )}
    </>
  );
};

export default ChartFooter;
