"use client";

import { useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { DATA_URL } from "@/lib/chart/data-url";

type Network = "mainnet" | "testnet";

type Point = {
  height: number;
  close?: string;
  pq_outputs_seen: number;
  pq_inputs_seen: number;
};

type ActivityPoint = Point & {
  outputs: number;
  inputs: number;
  delta_outputs: number;
  delta_inputs: number;
};

type Props = {
  network?: Network;
  chartRef?: React.RefObject<HTMLDivElement | null>;
};

function formatAxisDate(s: string) {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

export default function PqActivityChart({
  network = "testnet",
  chartRef,
}: Props) {
  const [data, setData] = useState<ActivityPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [perStep, setPerStep] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData([]);

    const url =
      network === "mainnet"
        ? DATA_URL.transparentSplitUrl
        : DATA_URL.transparentSplitUrl.replace("/zcash/", "/zcash/testnet/");

    (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          if (res.status === 404) throw new Error("No data yet");
          throw new Error(`HTTP ${res.status}`);
        }
        const json: Point[] = await res.json();
        if (cancelled) return;

        const withDeltas: ActivityPoint[] = json.map((p, i) => {
          const prev = i > 0 ? json[i - 1] : undefined;
          return {
            ...p,
            outputs: p.pq_outputs_seen,
            inputs: p.pq_inputs_seen,
            delta_outputs: prev
              ? p.pq_outputs_seen - prev.pq_outputs_seen
              : p.pq_outputs_seen,
            delta_inputs: prev
              ? p.pq_inputs_seen - prev.pq_inputs_seen
              : p.pq_inputs_seen,
          };
        });

        setData(withDeltas);
        setLoading(false);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [network]);

  const latest = data.length > 0 ? data[data.length - 1] : null;
  const hasDates = data.some((p) => p.close);

  const outputsKey = perStep ? "delta_outputs" : "outputs";
  const inputsKey = perStep ? "delta_inputs" : "inputs";

  return (
    <div className="w-full" ref={chartRef}>
      {latest && (
        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-slate-400">PQ outputs: </span>
            <span className="font-semibold text-emerald-400">
              {latest.outputs.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-slate-400">PQ spends: </span>
            <span className="font-semibold text-sky-400">
              {latest.inputs.toLocaleString()}
            </span>
          </div>
          <button
            onClick={() => setPerStep((v) => !v)}
            className={`ml-auto px-3 py-1 text-xs font-medium rounded-full border transition-colors ${
              perStep
                ? "bg-sky-700/20 border-sky-600 text-sky-300"
                : "bg-slate-800/40 border-slate-600 text-slate-400 hover:text-slate-200"
            }`}
          >
            {perStep ? "Per step" : "Cumulative"}
          </button>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center h-96 text-slate-400">
          Loading {network} PQ activity…
        </div>
      )}

      {!loading && (error || data.length === 0) && (
        <div className="flex items-center justify-center h-96 text-slate-400">
          {network === "mainnet"
            ? "Mainnet NU8 not active yet. No PQ activity data available."
            : error || "No data"}
        </div>
      )}

      {!loading && data.length > 0 && (
        <ResponsiveContainer width="100%" height={420}>
          <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="outGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="inGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
            <XAxis
              dataKey={hasDates ? "close" : "height"}
              tickFormatter={(v) =>
                hasDates ? formatAxisDate(String(v)) : Number(v).toLocaleString()
              }
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              angle={hasDates ? -45 : 0}
              textAnchor={hasDates ? "end" : "middle"}
              height={hasDates ? 70 : 30}
              minTickGap={hasDates ? 40 : 50}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              tickFormatter={(v) =>
                v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))
              }
              width={48}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as ActivityPoint;
                return (
                  <div className="rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm shadow-lg">
                    <p className="mb-1 font-medium text-slate-100">
                      {p.close
                        ? formatAxisDate(p.close)
                        : `Height ${p.height.toLocaleString()}`}
                    </p>
                    <p className="text-emerald-400">
                      Outputs: {p.outputs.toLocaleString()}
                      {perStep && ` (+${p.delta_outputs.toLocaleString()})`}
                    </p>
                    <p className="text-sky-400">
                      Spends: {p.inputs.toLocaleString()}
                      {perStep && ` (+${p.delta_inputs.toLocaleString()})`}
                    </p>
                    <p className="text-slate-500 text-xs mt-1">
                      Height {p.height.toLocaleString()}
                    </p>
                  </div>
                );
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, color: "#94a3b8" }}
              formatter={(value) =>
                value === outputsKey ? "PQ outputs" : "PQ spends"
              }
            />
            <Area
              type="monotone"
              dataKey={outputsKey}
              name={outputsKey}
              stroke="#10b981"
              fill="url(#outGrad)"
              strokeWidth={2}
              dot={false}
            />
            <Area
              type="monotone"
              dataKey={inputsKey}
              name={inputsKey}
              stroke="#38bdf8"
              fill="url(#inGrad)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
