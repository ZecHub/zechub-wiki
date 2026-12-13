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
} from "recharts";
import { DATA_URL } from "@/lib/chart/data-url";

type Network = "mainnet" | "testnet";

type Point = {
  height: number;
  close?: string; // "MM/DD/YYYY" or ISO, matching transparent_supply.json
  transparent_total_zec: number;
  classic_zec: number;
  pq_zec: number;
  pq_created_zec: number;
  pq_spent_zec: number;
  pq_outputs_seen: number;
  pq_inputs_seen: number;
};

type Props = {
  network?: Network;
  chartRef?: React.RefObject<HTMLDivElement | null>;
};

function formatAxisDate(s: string) {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString(undefined, { month: "2-digit", day: "2-digit", year: "numeric" });
}

export default function TransparentSplitChart({
  network = "testnet",
  chartRef,
}: Props) {
  const [data, setData] = useState<Point[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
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

  const fmt = (n: number) =>
    n.toLocaleString(undefined, { maximumFractionDigits: 2 });

  return (
    <div className="w-full" ref={chartRef}>
      {latest && (
        <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div>
            <span className="text-slate-400">PQ / TU: </span>
            <span className="font-semibold text-emerald-400">
              {fmt(latest.pq_zec)} ZEC
            </span>
          </div>
          <div>
            <span className="text-slate-400">Created: </span>
            <span className="font-medium">{fmt(latest.pq_created_zec)}</span>
          </div>
          <div>
            <span className="text-slate-400">Spent: </span>
            <span className="font-medium">{fmt(latest.pq_spent_zec)}</span>
          </div>
          <div>
            <span className="text-slate-400">Classic T: </span>
            <span className="font-medium">{fmt(latest.classic_zec)}</span>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center h-96 text-slate-400">
          Loading {network} PQ transparent…
        </div>
      )}

      {!loading && (error || data.length === 0) && (
        <div className="flex items-center justify-center h-96 text-slate-400">
          {network === "mainnet"
            ? "Mainnet NU8 not active yet. No PQ transparent data available."
            : error || "No data"}
        </div>
      )}

      {!loading && data.length > 0 && (
        <ResponsiveContainer width="100%" height={420}>
          <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="pqGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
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
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as Point;
                return (
                  <div className="rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm shadow-lg">
                    <p className="mb-1 font-medium text-slate-100">
                      {p.close ? formatAxisDate(p.close) : `Height ${Number(label).toLocaleString()}`}
                    </p>
                    <p className="text-emerald-400">
                      PQ / TU: {fmt(p.pq_zec)} ZEC
                    </p>
                    <p className="text-slate-300 text-xs mt-1">
                      Created {fmt(p.pq_created_zec)} · Spent {fmt(p.pq_spent_zec)}
                    </p>
                    <p className="text-slate-500 text-xs">
                      Height {p.height.toLocaleString()}
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="pq_zec"
              name="PQ / TU"
              stroke="#10b981"
              fill="url(#pqGrad)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
