import DefaultSelect from "@/components/DefaultSelect";
import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { useInMobile } from "@/hooks/useInMobile";
import { useResponsiveFontSize } from "@/hooks/useResponsiveFontSize";
import { DATA_URL } from "@/lib/chart/data-url";
import { formatNumberShort, getSupplyData } from "@/lib/chart/helpers";
import { SupplyData } from "@/lib/chart/types";
import { RefObject, useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartHeader from "../../ChartHeader";
import ChartContainer from "../ChartContainer";

type Network = "mainnet" | "testnet";

type TransparentSupplyChartProps = {
  chartRef: RefObject<HTMLDivElement | null>;
  network: Network;
};

export default function TransparentSupplyChart({
  chartRef,
  network,
}: TransparentSupplyChartProps) {
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState("all");
  const [supplyData, setSupplyData] = useState<SupplyData[]>([]);
  const fontSize = useResponsiveFontSize();
  const isMobile = useInMobile();

  useEffect(() => {
    const controller = new AbortController();
    const fetchSupplyData = async () => {
      setLoading(true);
      try {
        const mainUrl = DATA_URL.transparentSupplyUrl;
        const url =
          network === "mainnet"
            ? mainUrl
            : mainUrl.replace("/zcash/", "/zcash/testnet/");
        const supply = await getSupplyData(url, controller.signal);
        setSupplyData(supply || []);
      } catch (err) {
        console.error("Error fetching supply data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSupplyData();
    return () => controller.abort();
  }, [network]);

  const extractYear = useCallback((dateStr: string) => {
    const parsed = new Date(dateStr);
    return parsed.getFullYear().toString();
  }, []);

  const getAvailableYears = useCallback(() => {
    const validData = supplyData.filter(
      (d) => d && d.close && !isNaN(new Date(d.close).getTime())
    );
    if (validData.length === 0) return ["all"];
    const years = [...new Set(validData.map((d) => extractYear(d.close)))].sort();
    return ["all", ...years];
  }, [supplyData, extractYear]);

  const filteredData = useMemo(() => {
    return selectedYear === "all"
      ? supplyData
      : supplyData.filter((d) => extractYear(d.close) === selectedYear);
  }, [supplyData, selectedYear, extractYear]);

  const latestSupply = filteredData[filteredData.length - 1]?.supply || 0;

  const chartTitle = `${network === "testnet" ? "Testnet " : ""}Transparent Supply Overview`;

  return (
    <ErrorBoundary fallback={"Failed to load Transparent Supply Chart"}>
      <ChartHeader title={chartTitle}>
        <div className="flex flex-wrap gap-16 items-center">
          <div className="flex gap-2 items-center">
            <label className="text-sm font-medium">Year</label>
            <DefaultSelect
              value={selectedYear}
              onChange={setSelectedYear}
              options={getAvailableYears().map((year) => year.toString())}
              className="w-28 dark:border-slate-700"
              optionClassName="hover:cursor-pointer bg-slate-50 dark:bg-slate-800"
              renderOption={(year) => (year === "all" ? "All" : year)}
            />
          </div>
          <div className="text-sm">
            <span className="font-medium">Total Transparent:</span>{" "}
            {latestSupply.toLocaleString()} ZEC
          </div>
        </div>
      </ChartHeader>

      <ChartContainer ref={chartRef} loading={loading}>
        <AreaChart data={filteredData}>
          <defs>
            <linearGradient id="supplyGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--chart-7))" stopOpacity={0.6} />
              <stop offset="95%" stopColor="hsl(var(--chart-7))" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="close"
            tick={{ fontSize: fontSize * 0.75, fill: "#94a3b8" }}
            interval={Math.max(1, Math.floor(filteredData.length / 10))}
            angle={-45}
            textAnchor="end"
            height={70}
          />
          <YAxis
            tick={{ fontSize, fill: "#94a3b8" }}
            tickFormatter={(val) => formatNumberShort(val)}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div
                  className="rounded-md px-3 py-2 shadow-md border text-sm"
                  style={{
                    backgroundColor: "#1e293b",
                    borderColor: "#334155",
                    color: "#f1f5f9",
                  }}
                >
                  <p className="text-slate-100 font-semibold mb-2">{label}</p>
                  <div
                    className="flex justify-between gap-4"
                    style={{ color: "hsl(var(--chart-7))" }}
                  >
                    <span>Supply</span>
                    <span className="text-slate-50">
                      {payload[0]?.value?.toLocaleString()} ZEC
                    </span>
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="supply"
            stroke="hsl(var(--chart-7))"
            fill="url(#supplyGradient)"
            name="Transparent Supply"
          />
        </AreaChart>
      </ChartContainer>
    </ErrorBoundary>
  );
}
