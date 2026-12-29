import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { useResponsiveFontSize } from "@/hooks/useResponsiveFontSize";
import { DATA_URL } from "@/lib/chart/data-url";
import { getBlockFeesData } from "@/lib/chart/helpers";
import { BlockFees } from "@/lib/chart/types";
import { RefObject, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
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
const BLOSSOM_HEIGHT = 653_600;
const MEDIAN_WINDOW = 21;
const MAX_DISPLAY_POINTS = 700;
const ZAT = 1e8;

const COLOR_MEDIAN = "#fbbf24";
const COLOR_MINER = "#22d3ee";
const COLOR_NSM = "#a855f7";
const COLOR_RAW = "#f472b6";

function rollingMedian(
  values: (number | null)[],
  window: number,
): (number | null)[] {
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    const slice = values
      .slice(Math.max(0, i - half), i + half + 1)
      .filter((v): v is number => typeof v === "number" && v > 0)
      .sort((a, b) => a - b);
    if (!slice.length) return null;
    const mid = Math.floor(slice.length / 2);
    return slice.length % 2 ? slice[mid] : (slice[mid - 1] + slice[mid]) / 2;
  });
}

function extractYear(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const mdy = trimmed.match(/^\d{1,2}\/\d{1,2}\/(\d{4})/);
  if (mdy) return mdy[1];
  const ymd = trimmed.match(/^(\d{4})[-/]\d{1,2}[-/]\d{1,2}/);
  if (ymd) return ymd[1];
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : String(parsed.getUTCFullYear());
}

function toPositiveZats(zec: number | undefined): number | null {
  if (typeof zec !== "number" || !Number.isFinite(zec) || zec <= 0) {
    return null;
  }
  const zats = Math.round(zec * ZAT);
  return zats > 0 ? zats : null;
}

function downsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max) return arr;
  const step = Math.ceil(arr.length / max);
  const lastIndex = arr.length - 1;
  return arr.filter((_, i) => i % step === 0 || i === lastIndex);
}

function findReferenceBlock(
  points: { block: number }[],
  targetHeight: number,
  maxStartBlock = targetHeight,
): number | null {
  if (!points.length) return null;
  const first = points[0].block;
  const last = points[points.length - 1].block;
  if (first > maxStartBlock || last < targetHeight) return null;

  let best = points[0].block;
  let bestDist = Math.abs(best - targetHeight);
  for (let i = 1; i < points.length; i++) {
    const dist = Math.abs(points[i].block - targetHeight);
    if (dist < bestDist) {
      best = points[i].block;
      bestDist = dist;
    }
  }
  return best;
}

function niceLogDomain(values: number[], singleYear: boolean): [number, number] {
  const positive = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (!positive.length) return [100, 1_000_000];
  const lo = positive[Math.floor(positive.length * 0.01)] ?? positive[0];
  const hi =
    positive[Math.ceil(positive.length * 0.99) - 1] ??
    positive[positive.length - 1];
  const padLo = singleYear ? 0.2 : 0.25;
  const padHi = singleYear ? 3 : 2.5;
  const floor = Math.max(lo * padLo, 50);
  const ceil = Math.max(hi * padHi, floor * 2);
  return [floor, ceil];
}

function fmtZats(v: number): string {
  const z = Math.round(v);
  if (z >= 1_000_000) return `${(z / 1_000_000).toFixed(z >= 10_000_000 ? 0 : 1)}M`;
  if (z >= 1_000) return `${(z / 1_000).toFixed(z >= 10_000 ? 0 : 1)}k`;
  return z.toString();
}

function ModePill({
  value,
  onChange,
}: {
  value: "fees" | "nsm";
  onChange: (v: "fees" | "nsm") => void;
}) {
  return (
    <div className="inline-flex rounded-full bg-slate-200 dark:bg-slate-700 p-0.5 text-sm">
      <button
        type="button"
        onClick={() => onChange("fees")}
        className={`px-3 py-1 rounded-full transition-colors ${
          value === "fees"
            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
            : "text-slate-600 dark:text-slate-300"
        }`}
      >
        Block Fees
      </button>
      <button
        type="button"
        onClick={() => onChange("nsm")}
        className={`px-3 py-1 rounded-full transition-colors ${
          value === "nsm"
            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
            : "text-slate-600 dark:text-slate-300"
        }`}
      >
        NSM visualized
      </button>
    </div>
  );
}

export default function BlockFeesChart({ chartRef }: BlockFeesChartProps) {
  const [blockFees, setBlockFees] = useState<BlockFees[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [showNsm, setShowNsm] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const fontSize = useResponsiveFontSize();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fetchAllData = async () => {
      setLoading(true);
      try {
        const data = await getBlockFeesData(
          DATA_URL.blockFeesUrl,
          controller.signal,
        );
        if (!controller.signal.aborted && data) {
          setBlockFees(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Error fetching block fees:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    fetchAllData();
    return () => controller.abort();
  }, []);

  const nsmRows = useMemo(
    () => blockFees.filter((d) => d.Block >= NU7_HEIGHT),
    [blockFees],
  );

  const hasNsmData = nsmRows.length > 0;
  const firstNu7Block = nsmRows[0]?.Block ?? null;

  const modeRows = showNsm ? nsmRows : blockFees;

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const d of modeRows) {
      const year = extractYear(d.Date);
      if (year) years.add(year);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [modeRows]);

  const effectiveYear =
    selectedYear !== "all" && availableYears.includes(selectedYear)
      ? selectedYear
      : "all";

  const { displayData, yDomain, blossomBlock, nu7Block } = useMemo(() => {
    const filtered =
      effectiveYear === "all"
        ? modeRows
        : modeRows.filter((d) => extractYear(d.Date) === effectiveYear);

    const feesZec = filtered.map((d) => {
      const v = Number(d.Fees);
      return Number.isFinite(v) && v > 0 ? v : null;
    });
    const mediansZec = rollingMedian(feesZec, MEDIAN_WINDOW);

    const rows = filtered.map((d, i) => {
      const minerFees =
        d.Block >= NU7_HEIGHT ? toPositiveZats(d.MinerFees) : null;
      const nsmContribution =
        d.Block >= NU7_HEIGHT ? toPositiveZats(d.NsmContribution) : null;
      return {
        block: d.Block,
        fees: feesZec[i] != null ? toPositiveZats(feesZec[i]!) : null,
        minerFees,
        nsmContribution,
        nsmBand:
          minerFees != null && nsmContribution != null
            ? ([minerFees, minerFees + nsmContribution] as [number, number])
            : null,
        median: mediansZec[i] != null ? toPositiveZats(mediansZec[i]!) : null,
        date: d.Date,
      };
    });

    const sampled = downsample(rows, isMobile ? 400 : MAX_DISPLAY_POINTS);

    const domainSource = showNsm
      ? sampled.flatMap((r) => [r.minerFees, r.nsmContribution, r.fees])
      : sampled.map((r) => r.median);
    const domainValues = domainSource.filter(
      (v): v is number => typeof v === "number" && v > 0,
    );

    const blossom = showNsm
      ? null
      : findReferenceBlock(sampled, BLOSSOM_HEIGHT);
    const nu7 =
      firstNu7Block != null
        ? findReferenceBlock(sampled, NU7_HEIGHT, firstNu7Block)
        : null;

    return {
      displayData: sampled,
      yDomain: niceLogDomain(domainValues, showNsm || effectiveYear !== "all"),
      blossomBlock: blossom,
      nu7Block: nu7,
    };
  }, [modeRows, effectiveYear, isMobile, showNsm, firstNu7Block]);

  const handleModeChange = (next: "fees" | "nsm") => {
    const nextShowNsm = next === "nsm";
    setShowNsm(nextShowNsm);
    if (nextShowNsm && selectedYear !== "all") {
      const hasYearInNsm = nsmRows.some(
        (d) => extractYear(d.Date) === selectedYear,
      );
      if (!hasYearInNsm) setSelectedYear("all");
    }
  };

  return (
    <ErrorBoundary fallback={"Failed to load Block Fees Chart"}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <ChartHeader title="Block Fees" />

        <div className="flex flex-wrap items-center gap-3">
          {hasNsmData && (
            <ModePill
              value={showNsm ? "nsm" : "fees"}
              onChange={handleModeChange}
            />
          )}

          <div className="flex items-center gap-2">
            <label
              htmlFor="year-filter"
              className="text-sm text-slate-600 dark:text-slate-300"
            >
              Year:
            </label>
            <select
              id="year-filter"
              value={effectiveYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="cursor-pointer px-3 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <ChartContainer ref={chartRef} loading={loading}>
        <AreaChart
          data={displayData}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.08} />
          <XAxis
            dataKey="block"
            tick={{ fontSize: isMobile ? 10 : fontSize, fill: "#94a3b8" }}
            interval={Math.max(0, Math.floor(displayData.length / 8))}
          />
          <YAxis
            scale="log"
            domain={yDomain}
            allowDataOverflow
            tickFormatter={fmtZats}
            tick={{ fontSize: isMobile ? 10 : fontSize, fill: "#94a3b8" }}
            width={isMobile ? 44 : 56}
            label={{
              value: "zats",
              angle: -90,
              position: "insideLeft",
              offset: 8,
              style: { fill: "#64748b", fontSize: 11 },
            }}
          />
          {blossomBlock != null && (
            <ReferenceLine
              x={blossomBlock}
              stroke="#64748b"
              strokeDasharray="3 3"
              strokeOpacity={0.6}
            />
          )}
          {nu7Block != null && (
            <ReferenceLine
              x={nu7Block}
              stroke="#a855f7"
              strokeDasharray="3 3"
              strokeOpacity={0.7}
            />
          )}
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload;
              const { date, block, fees } = row;
              const visible = payload
                .map((e) => {
                  const value =
                    e.dataKey === "nsmBand"
                      ? row.nsmContribution
                      : Array.isArray(e.value)
                        ? Number(e.value[1]) - Number(e.value[0])
                        : e.value;
                  return {
                    dataKey: e.dataKey,
                    name: e.name,
                    color: e.color,
                    value,
                  };
                })
                .filter((e) => e.value != null && Number(e.value) > 0)
                .sort((a, b) =>
                  a.dataKey === "minerFees" && b.dataKey === "nsmBand"
                    ? -1
                    : a.dataKey === "nsmBand" && b.dataKey === "minerFees"
                      ? 1
                      : 0,
                );
              if (!visible.length && !fees) return null;
              return (
                <div className="rounded-md px-3 py-2 shadow-md border text-sm bg-slate-800 border-slate-700 text-slate-100">
                  <p className="font-semibold">Block {block}</p>
                  <p className="text-xs text-slate-400 mb-2">{date}</p>
                  {fees != null && (
                    <div
                      className="flex justify-between gap-4"
                      style={{ color: COLOR_RAW }}
                    >
                      <span>Raw</span>
                      <span className="text-slate-50">
                        {Number(fees).toLocaleString()} zats
                      </span>
                    </div>
                  )}
                  {visible.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between gap-4"
                      style={{ color: entry.color }}
                    >
                      <span>{entry.name}</span>
                      <span className="text-slate-50">
                        {Number(entry.value).toLocaleString()} zats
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
                style={{ paddingTop: 12 }}
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300"
              >
                {showNsm ? (
                  <>
                    <div
                      className="flex items-center gap-2 cursor-help"
                      title="40% of block fees paid to the miner (post-NU7)"
                    >
                      <span
                        className="w-3 h-3 inline-block rounded-sm"
                        style={{ background: COLOR_MINER }}
                      />
                      <p>Miner (40%)</p>
                    </div>
                    <div
                      className="flex items-center gap-2 cursor-help"
                      title="60% of block fees reserved by the Network Sustainability Mechanism (post-NU7)"
                    >
                      <span
                        className="w-3 h-3 inline-block rounded-sm"
                        style={{ background: COLOR_NSM }}
                      />
                      <p>NSM (60%)</p>
                    </div>
                  </>
                ) : (
                  <div
                    className="flex items-center gap-2 cursor-help"
                    title="21-point rolling median of block fees, smoothing short spikes"
                  >
                    <span
                      className="w-4 h-0.5 inline-block"
                      style={{ background: COLOR_MEDIAN }}
                    />
                    <p>21-pt Median</p>
                  </div>
                )}
                <div
                  className="flex items-center gap-2 cursor-help"
                  title="Exact fee total for the hovered block, shown in the tooltip only"
                >
                  <span
                    className="w-3 h-3 inline-block rounded-sm"
                    style={{ background: COLOR_RAW }}
                  />
                  <p>Raw</p>
                </div>
                {blossomBlock != null && (
                  <div
                    className="flex items-center gap-2 cursor-help"
                    title="Blossom activation (block 653,600) — block time 150s → 75s"
                  >
                    <span
                      className="w-4 h-0.5 inline-block"
                      style={{
                        background:
                          "repeating-linear-gradient(90deg, #64748b 0 3px, transparent 3px 6px)",
                      }}
                    />
                    <p className="text-slate-500">Blossom</p>
                  </div>
                )}
                {nu7Block != null && (
                  <div
                    className="flex items-center gap-2 cursor-help"
                    title="NU7 activation (block 3,543,405) — 40/60 fee split, block time 75s → 25s"
                  >
                    <span
                      className="w-4 h-0.5 inline-block"
                      style={{
                        background:
                          "repeating-linear-gradient(90deg, #a855f7 0 3px, transparent 3px 6px)",
                      }}
                    />
                    <p className="text-purple-400">NU7</p>
                  </div>
                )}
              </div>
            )}
          />

          {showNsm ? (
            <>
              <Area
                type="monotone"
                dataKey="nsmBand"
                name="NSM (60%)"
                stroke={COLOR_NSM}
                fill={COLOR_NSM}
                fillOpacity={0.45}
                strokeWidth={1.5}
                connectNulls
                dot={false}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="minerFees"
                name="Miner (40%)"
                stroke={COLOR_MINER}
                fill={COLOR_MINER}
                fillOpacity={0.45}
                strokeWidth={1.5}
                connectNulls
                dot={false}
                isAnimationActive={false}
              />
            </>
          ) : (
            <Area
              type="monotone"
              dataKey="median"
              name="21-pt Median"
              stroke={COLOR_MEDIAN}
              fill="none"
              strokeWidth={isMobile ? 2 : 2.5}
              connectNulls
              dot={false}
              isAnimationActive={false}
            />
          )}
        </AreaChart>
      </ChartContainer>
    </ErrorBoundary>
  );
}
