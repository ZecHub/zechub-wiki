import React, { RefObject, useState } from "react";
import { useNetworkParam } from "@/hooks/useNetworkParam";
import ChartFooter from "../../ChartFooter";
import { CardContent } from "@/components/UI/shadcn/card";
import TransparentSupplyChart from "./TransparentSupplyChart";
import TransparentSplitChart from "./TransparentSplitChart";
import PqActivityChart from "./PqActivityChart";

type ZcashChartProps = {
  divChartRef: RefObject<HTMLDivElement | null>;
  handleSaveToPng: (
    poolType: string,
    poolData: Record<
      string,
      {
        timestamp: string;
        supply: number;
      } | null
    >,
    toolType: string,
  ) => Promise<void>;
};

const CardContentTxn = (props: ZcashChartProps) => {
  const [network, setNetwork] = useNetworkParam();
  const [showSplit, setShowSplit] = useState(false);
  const [pqView, setPqView] = useState<"value" | "activity">("value");

  return (
    <CardContent>
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-4 mb-4">
        {/* Mainnet / Testnet switch */}
        <div className="relative flex rounded-full bg-slate-800/60 p-0.5 text-xs font-medium">
          <div
            className={`absolute top-0.5 bottom-0.5 rounded-full transition-all duration-200 shadow-sm ${
              network === "mainnet"
                ? "bg-emerald-700 left-0.5 right-[calc(50%+2px)]"
                : "bg-amber-700 left-[calc(50%+2px)] right-0.5"
            }`}
          />
          <button
            onClick={() => setNetwork("mainnet")}
            className={`relative z-10 px-3 py-0.5 rounded-full transition-colors ${
              network === "mainnet"
                ? "text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Mainnet
          </button>
          <button
            onClick={() => setNetwork("testnet")}
            className={`relative z-10 px-3 py-0.5 rounded-full transition-colors ${
              network === "testnet"
                ? "text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Testnet
          </button>
        </div>

        {/* Toggle which chart is shown */}
        <button
          onClick={() => setShowSplit((v) => !v)}
          className={`px-3 py-1 text-xs font-medium rounded-full border transition-colors ${
            showSplit
              ? "bg-emerald-700/20 border-emerald-600 text-emerald-300"
              : "bg-slate-800/40 border-slate-600 text-slate-400 hover:text-slate-200"
          }`}
        >
          {showSplit ? "Showing PQ / TU" : "Show PQ / TU"}
        </button>

        {/* Value / Activity sub-toggle, only when PQ is shown */}
        {showSplit && (
          <div className="relative flex rounded-full bg-slate-800/60 p-0.5 text-xs font-medium">
            <div
              className={`absolute top-0.5 bottom-0.5 rounded-full transition-all duration-200 shadow-sm ${
                pqView === "value"
                  ? "bg-emerald-700 left-0.5 right-[calc(50%+2px)]"
                  : "bg-sky-700 left-[calc(50%+2px)] right-0.5"
              }`}
            />
            <button
              onClick={() => setPqView("value")}
              className={`relative z-10 px-3 py-0.5 rounded-full transition-colors ${
                pqView === "value"
                  ? "text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Value
            </button>
            <button
              onClick={() => setPqView("activity")}
              className={`relative z-10 px-3 py-0.5 rounded-full transition-colors ${
                pqView === "activity"
                  ? "text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Activity
            </button>
          </div>
        )}
      </div>

      {/* Swap the chart */}
      {showSplit ? (
        pqView === "activity" ? (
          <PqActivityChart
            key={network}
            network={network}
            chartRef={props.divChartRef}
          />
        ) : (
          <TransparentSplitChart
            key={network}
            network={network}
            chartRef={props.divChartRef}
          />
        )
      ) : (
        <TransparentSupplyChart chartRef={props.divChartRef} network={network} />
      )}

      <ChartFooter
        imgLabel="supply"
        handleSaveToPng={props.handleSaveToPng}
        lastUpdatedDate={showSplit ? "transparent split" : "transparent"}
        network={network}
      />
    </CardContent>
  );
};

export default CardContentTxn;
