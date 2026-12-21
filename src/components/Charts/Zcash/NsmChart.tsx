import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { useResponsiveFontSize } from "@/hooks/useResponsiveFontSize";
import { DATA_URL } from "@/lib/chart/data-url";
import { RefObject, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartHeader from "../ChartHeader";
import ChartContainer from "./ChartContainer";

type NsmPoint = {
  Date: string;
  nsm: number;
};

type NsmChartProps = {
  chartRef: RefObject<HTMLDivElement | null>;
};

const SEED = 368.5844552;
const REISSUANCE_HEIGHT = 8_939_664;

async function getNsmData(url: string, signal: AbortSignal): Promise<NsmPoint[] | null> {
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = await res.json();
  return Array.isArray(data) ? data : null;
}

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3">
          <p className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
            {label}
          </p>
          {payload.map((entry: any, index: number) => (
            <p
              key={index}
              className="text-sm flex items-center gap-2"
              style={{ color: entry.color }}
            >
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="font-medium">NSM Value Balance:</span>
              <span className="font-semibold">
                {entry.value.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 8,
                })}
              </span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

export default function NsmChart({ chartRef, ...props }: NsmChartProps) {
  const [loading, setLoading] = useState(false);
  const [processedData, setProcessedData] = useState<NsmPoint[]>([]);
  const fontSize = useResponsiveFontSize();

  useEffect(() => {
    const controller = new AbortController();

    const fetchAllData = async () => {
      setLoading(true);
      try {
        const rawData = await getNsmData(DATA_URL.nsmUrl, controller.signal);
        if (rawData) {
          const sorted = [...rawData].sort(
            (a, b) => new Date(a.Date).getTime() - new Date(b.Date).getTime(),
          );
          const cleanedData = Array.from(
            new Map(sorted.map((item) => [item.Date, item])).values(),
          );
          const MAX_POINTS = 1200;
          const step = Math.max(1, Math.floor(cleanedData.length / MAX_POINTS));
          const sampled = cleanedData.filter((_, index) => index % step === 0);
          setProcessedData(sampled);
        }
      } catch (err) {
        console.error("Error fetching NSM data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
    return () => controller.abort();
  }, []);


  const latest = processedData[processedData.length - 1];
  const current = latest?.nsm || 0;
  const accumulated = Math.max(0, current - SEED);

  return (
    <ErrorBoundary fallback={"Failed to load NSM Chart"}>
      <ChartHeader title="Network Sustainability Mechanism" />

      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
        Value removed from circulation (ZIP 235/237). Reissuance begins at block{" "}
        {REISSUANCE_HEIGHT.toLocaleString()}.
      </p>

      <ChartContainer ref={chartRef} loading={loading}>
        <AreaChart data={processedData}>
          <defs>
            <linearGradient id="nsmGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity={0.05} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            strokeOpacity={0.15}
            stroke="#cbd5e1"
          />

          <XAxis
            dataKey="Date"
            tick={{
              fontSize: fontSize * 0.75,
              fill: "#64748b",
              fontWeight: 500,
            }}
            interval={Math.max(1, Math.floor(processedData.length / 10))}
            angle={-45}
            textAnchor="end"
            height={70}
          />

          <YAxis
            tick={{ fontSize, fill: "#64748b", fontWeight: 500 }}
            tickFormatter={(v) => v.toLocaleString()}
            domain={["auto", "auto"]}
          />

          <Tooltip content={<CustomTooltip />} />

          <Legend
            content={
              <div className="flex justify-center gap-8 text-sm mt-4">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-3 h-3 rounded-full bg-[#14b8a6]" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    NSM Value Balance
                  </span>
                </div>
              </div>
            }
          />

          <Area
            type="monotone"
            dataKey="nsm"
            stroke="#14b8a6"
            fill="url(#nsmGradient)"
            strokeWidth={2}
            name="NSM Value Balance"
          />
        </AreaChart>
      </ChartContainer>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
        <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-2xl p-4">
          <p className="text-xs text-teal-600 dark:text-teal-400 font-medium">
            Current NSM Value Balance
          </p>
          <p className="text-2xl font-semibold text-teal-700 dark:text-teal-300 mt-1">
            {current.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 8,
            })}
          </p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Historical Seed
          </p>
          <p className="text-2xl font-semibold text-slate-700 dark:text-slate-300 mt-1">
            {SEED.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 8,
            })}
          </p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Accumulated from Fees
          </p>
          <p className="text-2xl font-semibold text-slate-700 dark:text-slate-300 mt-1">
            {accumulated.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 8,
            })}
          </p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Reissuance Starts
          </p>
          <p className="text-2xl font-semibold text-slate-700 dark:text-slate-300 mt-1">
            {REISSUANCE_HEIGHT.toLocaleString()}
          </p>
        </div>
      </div>
    </ErrorBoundary>
  );
}
