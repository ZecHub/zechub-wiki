import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { useResponsiveFontSize } from "@/hooks/useResponsiveFontSize";
import { DATA_URL } from "@/lib/chart/data-url";
import { getBlockFeesData } from "@/lib/chart/helpers";
import { BlockFees } from "@/lib/chart/types";
import * as dateFns from "date-fns";
import { RefObject, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartContainer from "./ChartContainer";
import ChartHeader from "../ChartHeader";

type BlockFeesChartProps = {
  chartRef: RefObject<HTMLDivElement | null>;
};

const NU7_HEIGHT = 3_543_405;

function rollingMedian(values: number[], window: number): number[] {
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    const slice = values
      .slice(Math.max(0, i - half), i + half + 1)
      .filter((v) => Number.isFinite(v) && v > 0)
      .sort((a, b) => a - b);
    if (!slice.length) return 0;
    const mid = Math.floor(slice.length / 2);
    return slice.length % 2 ? slice[mid] : (slice[mid - 1] + slice[mid]) / 2;
  });
}

export default function BlockFeesChart({ chartRef }: BlockFeesChartProps) {
  const [blockFees, setBlockFees] = useState<BlockFees[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const fontSize = useResponsiveFontSize();

  useEffect(() => {
    const controller = new AbortController();

    const fetchAllData = async () => {
      setLoading(true);

      try {
        const [blockFeesData] = await Promise.all([
          getBlockFeesData(DATA_URL.blockFeesUrl, controller.signal),
        ]);

        if (blockFeesData) {
          setBlockFees(blockFeesData);
        }
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();

    return () => {
      controller.abort();
    };
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    blockFees.forEach((d) => {
      if (d.Date) {
        try {
          const year = dateFns.format(new Date(d.Date), "yyyy");
          years.add(year);
        } catch {
          // ignore bad dates
        }
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [blockFees]);

  const parsedData = useMemo(() => {
    let filtered = blockFees;

    if (selectedYear !== "all") {
      filtered = blockFees.filter((d) => {
        if (!d.Date) return false;
        try {
          return dateFns.format(new Date(d.Date), "yyyy") === selectedYear;
        } catch {
          return false;
        }
      });
    }

    const fees = filtered.map((d) => Number(d.Fees) || 0);
    const medians = rollingMedian(fees, 7);

    return filtered.map((d, i) => ({
      block: d.Block,
      fees: Number(d.Fees) || 0,
      minerFees: d.Block >= NU7_HEIGHT ? (d.MinerFees ?? null) : null,
      nsmContribution:
        d.Block >= NU7_HEIGHT ? (d.NsmContribution ?? null) : null,
      median: medians[i] > 0 ? medians[i] : null,
      date: d.Date,
    }));
  }, [blockFees, selectedYear]);

  return (
    <ErrorBoundary fallback={"Failed to load Block Fees Chart"}>
      <div className="flex items-center justify-between mb-4">
        <ChartHeader title="Block Fees" />

        <div className="flex items-center gap-2">
          <label
            htmlFor="year-filter"
            className="text-sm text-slate-600 dark:text-slate-300"
          >
            Filter by Year:
          </label>
          <select
            id="year-filter"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="cursor-pointer px-3 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Years</option>
            {availableYears.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ChartContainer ref={chartRef} loading={loading}>
        <AreaChart data={parsedData}>
          <defs>
            <linearGradient id="blockFeesGradient" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="hsl(var(--chart-4))"
                stopOpacity={0.8}
              />
              <stop
                offset="95%"
                stopColor="hsl(var(--chart-4))"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
          <XAxis dataKey="block" tick={{ fontSize, fill: "#94a3b8" }} />
          <YAxis
            scale="log"
            domain={[0.00001, "auto"]}
            allowDataOverflow
            tickFormatter={(v) =>
              v >= 1
                ? v.toFixed(2)
                : v >= 0.001
                ? v.toFixed(4)
                : v.toExponential(0)
            }
            tick={{ fontSize, fill: "#94a3b8" }}
            width={70}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;

              const { date, block } = payload[0].payload;

              return (
                <div className="rounded-md px-3 py-2 shadow-md border text-sm bg-slate-800 border-slate-700 text-slate-100">
                  <p className="font-semibold">Block {block}</p>
                  <p className="text-xs text-slate-400 mb-2">{date}</p>

                  {payload.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between gap-4"
                      style={{ color: entry.color }}
                    >
                      <span>{entry.name}</span>
                      <span className="text-slate-50">
                        {typeof entry.value === "number"
                          ? entry.value.toFixed(6)
                          : entry.value}{" "}
                        ZEC
                      </span>
                    </div>
                  ))}
                </div>
              );
            }}
          />

          <Legend
            verticalAlign="bottom"
            align="center"
            content={() => (
              <div
                style={{ paddingTop: 20 }}
                className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-slate-300"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 inline-block rounded-sm"
                    style={{ background: "hsl(var(--chart-4))" }}
                  />
                  <p>Total Fees</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 inline-block rounded-sm"
                    style={{ background: "#22c55e" }}
                  />
                  <p>Miner Fees (40%)</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 inline-block rounded-sm"
                    style={{ background: "#f59e0b" }}
                  />
                  <p>NSM (60%)</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-0.5 inline-block"
                    style={{
                      background: "#e2e8f0",
                      borderTop: "2px dashed #e2e8f0",
                    }}
                  />
                  <p>7-pt Median</p>
                </div>
              </div>
            )}
          />
          <Area
            type="monotone"
            dataKey="fees"
            name="Total Fees"
            stroke="hsl(var(--chart-4))"
            fill="url(#blockFeesGradient)"
            fillOpacity={0.25}
            strokeWidth={1.5}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="minerFees"
            name="Miner Fees (40%)"
            stroke="#22c55e"
            fill="#22c55e"
            fillOpacity={0.15}
            strokeWidth={1.5}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="nsmContribution"
            name="NSM (60%)"
            stroke="#f59e0b"
            fill="#f59e0b"
            fillOpacity={0.15}
            strokeWidth={1.5}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="median"
            name="7-pt Median"
            stroke="#e2e8f0"
            fill="none"
            strokeWidth={2}
            strokeDasharray="4 3"
            dot={false}
            connectNulls
          />
        </AreaChart>
      </ChartContainer>
    </ErrorBoundary>
  );
}
