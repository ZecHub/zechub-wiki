import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { DATA_URL } from "@/lib/chart/data-url";
import { blockHeightToYear } from "@/lib/chart/helpers";
import { RefObject, useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartHeader from "../ChartHeader";
import ChartContainer from "./ChartContainer";

type PoolName = "sapling" | "orchard" | "ironwood";

type TransactionSummaryDatum = {
  height: number;
  sapling: number;
  orchard: number;
  ironwood?: number;
};

type YearlyTotals = Record<string, { sapling: number; orchard: number; ironwood: number }>;

type PrivacySetVisualizationChartProps = {
  chartRef: RefObject<HTMLDivElement | null>;
};

function PrivacySetVisualizationChart({
  chartRef,
}: PrivacySetVisualizationChartProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<YearlyTotals>({});
  const [viewMode, setViewMode] = useState<"linear" | "circular">("linear");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [targetPool, setTargetPool] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(DATA_URL.txsummaryUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw: TransactionSummaryDatum[] = await res.json();

        const totals: YearlyTotals = {};
        for (const { height, sapling, orchard, ironwood } of raw) {
          const year = String(blockHeightToYear(height));
          if (!totals[year]) totals[year] = { sapling: 0, orchard: 0, ironwood: 0 };
          totals[year].sapling += sapling;
          totals[year].orchard += orchard;
          totals[year].ironwood += ironwood ?? 0;
        }

        setData(totals);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const years = Object.keys(data).sort();

  const getCumulative = (pool: PoolName): [string, number][] => {
    let sum = 0;
    return years.map((y) => {
      sum += data[y]?.[pool] || 0;
      return [y, sum];
    });
  };

  const formatVal = (v: number) =>
    v >= 1e6
      ? `${(v / 1e6).toFixed(1)}M`
      : v >= 1e3
        ? `${(v / 1e3).toFixed(1)}k`
        : `${v}`;

  const saplingData = getCumulative("sapling");
  const orchardData = getCumulative("orchard");
  const ironwoodData = getCumulative("ironwood");

  // Prepare data for linear chart
  const linearChartData = years.map((year) => {
    const saplingCumulative = saplingData.find(([y]) => y === year)?.[1] || 0;
    const orchardCumulative = orchardData.find(([y]) => y === year)?.[1] || 0;
    const ironwoodCumulative = ironwoodData.find(([y]) => y === year)?.[1] || 0;
    return {
      year,
      sapling: saplingCumulative,
      orchard: orchardCumulative,
      ironwood: ironwoodCumulative,
    };
  });

  // Circular chart parameters
  const maxRadius = 180;
  const minRadius = 30;

  const sapStep = (maxRadius - minRadius) / Math.max(1, saplingData.length - 1);
  const orcStep = (maxRadius - minRadius) / Math.max(1, orchardData.length - 1);
  const iwStep = (maxRadius - minRadius) / Math.max(1, ironwoodData.length - 1);

  const renderCluster = (
    pool: PoolName,
    data: [string, number][],
    cx: number,
    color: string,
    step: number,
  ) =>
    data.map(([year, value], index) => {
      const id = `${pool}-${year}`;
      const isHovered = hoveredId === id;
      const r = minRadius + step * index;
      const fillOpacity = isHovered ? 0.35 : 0.2;
      const strokeWidth = isHovered ? 3 : 2;

      return (
        <g
          key={id}
          transform={`translate(${cx}, 300)`}
          style={{ cursor: "pointer" }}
          onMouseEnter={() => {
            setHoveredId(id);
            setTargetPool(pool);
          }}
          onMouseLeave={() => {
            setHoveredId(null);
            setTargetPool("");
          }}
          pointerEvents="visibleStroke"
        >
          <circle
            r={r}
            fill={color}
            stroke={color}
            fillOpacity={fillOpacity}
            strokeWidth={targetPool === pool ? 3 : strokeWidth}
            className="transition-all duration-150"
          />
          <text
            x={0}
            y={-r - 10}
            textAnchor="middle"
            fontSize={12}
            fill="#0f172a"
            className="dark:fill-slate-100"
          >
            {year}
          </text>
          <text
            x={0}
            y={r + 20}
            textAnchor="middle"
            fontSize={12}
            fill="#475569"
            className="dark:fill-slate-300"
          >
            {formatVal(value)}
          </text>
        </g>
      );
    });

  return (
    <ErrorBoundary fallback="Failed to load privacy set chart">
      <ChartHeader title="Shielded Transactions by Year">
        <button
          onClick={() =>
            setViewMode(viewMode === "linear" ? "circular" : "linear")
          }
          className="cursor-pointer px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-md transition-colors text-sm font-medium"
        >
          Switch to {viewMode === "linear" ? "Circular" : "Linear"} View
        </button>
      </ChartHeader>

      <p className="dark:text-slate-400 mt-[-20px] mb-12 text-sm font-light self-start">
        Cumulative count of transactions that use each pool. One transaction can
        use more than one pool.
      </p>

      {viewMode === "linear" ? (
        <ChartContainer ref={chartRef} loading={loading}>
          <LineChart
            width={500}
            height={400}
            data={linearChartData}
            margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
            className="mx-auto"
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#e2e8f0"
              className="dark:stroke-slate-700"
            />
            <XAxis
              dataKey="year"
              tick={{ fill: "#64748b" }}
              className="dark:fill-slate-400"
              label={{ value: "Year", position: "insideBottom", offset: -10 }}
            />
            <YAxis
              tick={{ fill: "#64748b" }}
              className="dark:fill-slate-400"
              tickFormatter={formatVal}
              label={{
                value: "Cumulative Transaction Count",
                angle: -90,
                position: "insideLeft",
                style: { textAnchor: "middle", fill: "#64748b" },
              }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;

                const { year } = payload[0].payload;

                return (
                  <div className="rounded-md px-3 py-2 shadow-md border text-sm bg-slate-800 border-slate-700 text-slate-100">
                    <p className="font-semibold">{year}</p>

                    {payload.map((entry, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between gap-4"
                        style={{ color: entry.color }}
                      >
                        <span>{entry.name}</span>
                        <span className="text-slate-50">
                         {formatVal(Number(entry.value ?? 0))}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              }}
            />
            <Legend wrapperStyle={{ paddingTop: "20px" }} iconType="line" />
            <Line
              type="monotone"
              dataKey="sapling"
              stroke="hsl(var(--chart-2))"
              strokeWidth={2}
              name="Sapling Pool"
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey="orchard"
              stroke="hsl(var(--chart-3))"
              strokeWidth={2}
              name="Orchard Pool"
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey="ironwood"
              stroke="#c2410c"
              strokeWidth={2}
              name="Ironwood Pool"
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ChartContainer>
      ) : (
        <div ref={chartRef} style={{ width: "100%", minHeight: "480px" }}>
          {loading ? (
            <div className="flex justify-center items-center w-full h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            </div>
          ) : (
            <div className="relative w-full">
              <div className="w-full max-w-[1200px] mx-auto px-4">
                <svg
                  viewBox="0 0 1000 600"
                  preserveAspectRatio="xMidYMid meet"
                  className="w-full h-[480px]"
                  role="img"
                >
                  {renderCluster(
                    "sapling",
                    saplingData,
                    0.2 * 1000,
                    "hsl(var(--chart-2))",
                    sapStep,
                  )}
                  {renderCluster(
                    "orchard",
                    orchardData,
                    0.5 * 1000,
                    "hsl(var(--chart-3))",
                    orcStep,
                  )}
                  {renderCluster(
                    "ironwood",
                    ironwoodData,
                    0.8 * 1000,
                    "#c2410c",
                    iwStep,
                  )}
                </svg>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex justify-center gap-6 md:mt-4 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 inline-block rounded-sm"
            style={{ background: "hsl(var(--chart-2))" }}
          />
          <p>Sapling Pool</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 inline-block rounded-sm"
            style={{ background: "hsl(var(--chart-3))" }}
          />
          <p>Orchard Pool</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 inline-block rounded-sm"
            style={{ background: "#c2410c" }}
          />
          <p>Ironwood Pool</p>
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default PrivacySetVisualizationChart;
