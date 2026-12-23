import { useEffect, useState, useMemo, RefObject } from "react";
import { useInMobile } from "@/hooks/useInMobile";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from "recharts";
import { DATA_URL } from "@/lib/chart/data-url";
import { getLockboxData, getSupplyData } from "@/lib/chart/helpers";
import {
  lockboxByDay,
  shieldedSupplyByDay,
  valueNear,
  type ByDay,
} from "@/lib/chart/shieldedSupply";

type ZcashDashboardProps = {
  chartRef: RefObject<HTMLDivElement | null>;
};

// Types
type ZcashRawData = {
  Dates: string;
  Transactions: string | number;
  Transparent_Transfer_TXs: string | number;
  Sapling_Transfer_TXs: string | number;
  Orchard_Transfer_TXs: string | number;
  Ironwood_Transfer_TXs: string | number;
  Total_Transfer_TXs: string | number;
  Total_Transparent_TXs: string | number;
  Coinbase_percent: string | number;
  Total_Sapling_TXs: string | number;
  Net_Sapling_Flow: string | number;
  Total_Orchard_TXs: string | number;
  Net_Orchard_Flow: string | number;
  Total_Ironwood_TXs: string | number;
  Net_Ironwood_Flow: string | number;
  Total_Shielded_Supply: string | number;
  Total_Lockbox_Supply: string | number;
  Zebra_Nodes: string | number;
  Zcashd_Nodes: string | number;
  Zakura_Nodes: string | number;
  Total_Node_Count: string | number;
  Closing_Price: string | number;
  Shielded_Market_Cap: string | number;
  Shielded_Transaction_Percentage: string | number;
};

type WeeklyData = {
  date: string;
  transactions: number;
  transparentTxs: number;
  saplingTxs: number;
  orchardTxs: number;
  ironwoodTxs: number;
  totalTransferTxs: number;
  totalTransparentTxs: number;
  totalSaplingTxs: number;
  totalOrchardTxs: number;
  totalIronwoodTxs: number;
  netSaplingFlow: number;
  netOrchardFlow: number;
  netIronwoodFlow: number;
  zebraNodes: number;
  zcashdNodes: number;
  zakuraNodes: number;
  totalNodes: number;
  closingPrice: number;
  shieldedPercentage: number;
};

// null where the daily files have nothing close to that date.
type ProcessedData = WeeklyData & {
  totalShieldedSupply: number | null;
  totalLockboxSupply: number | null;
  shieldedMarketCap: number | null;
};

type TabKey = "transactions" | "price" | "nodes" | "shielded";

// Utility Functions
const formatValue = (value: number): string => {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toFixed(0);
};

const formatCurrency = (value: number): string => {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  return `$${value.toFixed(2)}`;
};

const formatPercentage = (value: number): string => {
  return `${(value * 100).toFixed(1)}%`;
};

const calculateChange = (current: number, previous: number): number => {
  return previous ? ((current - previous) / previous) * 100 : 0;
};

const parseNumber = (value: string | number): number => {
  if (typeof value === "number") return isNaN(value) ? 0 : value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
};

const parseInt10 = (value: string | number): number => {
  if (typeof value === "number") return isNaN(value) ? 0 : Math.trunc(value);
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? 0 : parsed;
};

// Main Component
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;

    return (
      <div className="bg-white dark:bg-gray-800 p-4 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg">
        <p className="font-semibold text-gray-900 dark:text-white mb-2">
          {label}
        </p>
        {payload.map((entry: any, index: number) => {
          const formattedValue = entry.name.includes("%")
            ? formatPercentage(entry.value)
            : entry.dataKey === "closingPrice" ||
                entry.dataKey === "shieldedMarketCap"
              ? formatCurrency(entry.value)
              : formatValue(entry.value);
          return (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {`${entry.name}: ${formattedValue}`}
            </p>
          );
        })}
      </div>
    );
  };

  const StatCard = ({
    label,
    value,
    change,
  }: {
    label: string;
    value: string | number;
    change: number;
  }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
      <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
        {label}
      </div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1 truncate">
        {value}
      </div>
      <div
        className={`text-sm font-medium ${
          change >= 0 ? "text-green-600" : "text-red-600"
        }`}
      >
        {change >= 0 ? "+" : ""}
        {change.toFixed(1)}%
      </div>
    </div>
  );

  const TabButton = ({
    active,
    onClick,
    label,
  }: {
    active: boolean;
    onClick: () => void;
    label: string;
  }) => (
    <button
      onClick={onClick}
      className={`cursor-pointer px-4 py-2 text-sm font-medium rounded-lg transition-all ${
        active
          ? "bg-blue-600 text-white shadow-md"
          : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
      }`}
    >
      {label}
    </button>
  );

  const ChartWrapper = ({ children, isMobile }: { children: React.ReactElement; isMobile: boolean }) => (
    <div className={`w-full ${isMobile ? "h-[340px]" : "h-[450px]"}`}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );

export default function ZcashDashboard({ chartRef }: ZcashDashboardProps) {
  const isMobile = useInMobile();
  const [weekly, setWeekly] = useState<WeeklyData[]>([]);
  const [supply, setSupply] = useState<{ shielded: ByDay; lockbox: ByDay } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("transactions");

  // Transactions tab toggles
  const [transparentVisible, setTransparentVisible] = useState(true);
  const [saplingVisible, setSaplingVisible] = useState(true);
  const [orchardVisible, setOrchardVisible] = useState(true);
  const [ironwoodVisible, setIronwoodVisible] = useState(true);
  const [shieldedPctVisible, setShieldedPctVisible] = useState(true);

  // Price & Market Cap tab toggles
  const [closingPriceVisible, setClosingPriceVisible] = useState(true);
  const [shieldedMarketCapVisible, setShieldedMarketCapVisible] = useState(true);

  // Network Nodes tab toggles
  const [zcashdNodesVisible, setZcashdNodesVisible] = useState(true);
  const [zebraNodesVisible, setZebraNodesVisible] = useState(true);
  const [zakuraNodesVisible, setZakuraNodesVisible] = useState(true);
  const [totalNodesVisible, setTotalNodesVisible] = useState(true);

  // Shielded Metrics tab toggles
  const [shieldedSupplyVisible, setShieldedSupplyVisible] = useState(true);
  const [lockboxSupplyVisible, setLockboxSupplyVisible] = useState(true);
  const [saplingTxsVisible, setSaplingTxsVisible] = useState(true);
  const [orchardTxsVisible, setOrchardTxsVisible] = useState(true);
  const [ironwoodTxsVisible, setIronwoodTxsVisible] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(DATA_URL.zcashShieldedStatsUrl);
        if (!response.ok)
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const rawData: ZcashRawData[] = await response.json();

        const processed = rawData.map((item) => ({
          date: item.Dates,
          transactions: parseInt10(item.Transactions),
          transparentTxs: parseInt10(item.Transparent_Transfer_TXs),
          saplingTxs: parseInt10(item.Sapling_Transfer_TXs),
          orchardTxs: parseInt10(item.Orchard_Transfer_TXs),
          ironwoodTxs: parseInt10(item.Ironwood_Transfer_TXs),
          totalTransferTxs: parseInt10(item.Total_Transfer_TXs),
          totalTransparentTxs: parseInt10(item.Total_Transparent_TXs),
          totalSaplingTxs: parseInt10(item.Total_Sapling_TXs),
          totalOrchardTxs: parseInt10(item.Total_Orchard_TXs),
          totalIronwoodTxs: parseInt10(item.Total_Ironwood_TXs),
          netSaplingFlow: parseNumber(item.Net_Sapling_Flow),
          netOrchardFlow: parseNumber(item.Net_Orchard_Flow),
          netIronwoodFlow: parseNumber(item.Net_Ironwood_Flow),
          zebraNodes: parseInt10(item.Zebra_Nodes),
          zcashdNodes: parseInt10(item.Zcashd_Nodes),
          zakuraNodes: parseInt10(item.Zakura_Nodes),
          totalNodes: parseInt10(item.Total_Node_Count),
          closingPrice: parseNumber(item.Closing_Price),
          shieldedPercentage: parseNumber(item.Shielded_Transaction_Percentage),
        }));

        setWeekly(processed);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    Promise.all([
      getSupplyData(DATA_URL.sproutUrl, signal),
      getSupplyData(DATA_URL.saplingUrl, signal),
      getSupplyData(DATA_URL.orchardUrl, signal),
      getSupplyData(DATA_URL.ironwoodUrl, signal),
      getLockboxData(DATA_URL.lockboxUrl, signal),
    ]).then(([sprout, sapling, orchard, ironwood, lockbox]) => {
      if (signal.aborted) return;
      setSupply({
        shielded: shieldedSupplyByDay({ sprout, sapling, orchard, ironwood }),
        lockbox: lockboxByDay(lockbox),
      });
    });

    return () => controller.abort();
  }, []);

  // Supply and market cap come from the daily pool files, like the Supply tab.
  // The weekly file's own Total_Shielded_Supply and Shielded_Market_Cap have the
  // lockbox in them.
  const data = useMemo<ProcessedData[]>(
    () =>
      weekly.map((week) => {
        const shielded = supply && valueNear(supply.shielded, week.date);
        return {
          ...week,
          totalShieldedSupply: shielded,
          totalLockboxSupply: supply && valueNear(supply.lockbox, week.date),
          shieldedMarketCap: shielded && shielded * week.closingPrice,
        };
      }),
    [weekly, supply],
  );

  const supplyIncomplete =
    supply !== null &&
    ((activeTab === "price" && supply.shielded.size === 0) ||
      (activeTab === "shielded" &&
        (supply.shielded.size === 0 || supply.lockbox.size === 0)));

  const stats = useMemo(() => {
    if (data.length < 2) return [];
    const latest = data[data.length - 1];
    const previous = data[data.length - 2];

    return [
      {
        label: "Price",
        value: formatCurrency(latest.closingPrice),
        change: calculateChange(latest.closingPrice, previous.closingPrice),
      },
      {
        label: "Total Transactions",
        value: formatValue(latest.transactions),
        change: calculateChange(latest.transactions, previous.transactions),
      },
      {
        label: "Shielded TX %",
        value: formatPercentage(latest.shieldedPercentage),
        change: calculateChange(
          latest.shieldedPercentage,
          previous.shieldedPercentage,
        ),
      },
      {
        label: "Total Nodes",
        value: latest.totalNodes.toFixed(0),
        change: calculateChange(latest.totalNodes, previous.totalNodes),
      },
    ];
  }, [data]);

  const commonAxisProps = {
    stroke: "#64748b",
    fontSize: 12,
  };

  const commonXAxisProps = {
    ...commonAxisProps,
    dataKey: "date",
    angle: -45,
    textAnchor: "end" as const,
    height: 80,
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-gray-600 dark:text-gray-400">
          Loading Zcash data...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-red-600 dark:text-red-400">Error: {error}</div>
      </div>
    );
  }

  return (
    <div ref={chartRef} className="w-full max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Zcash Network Analytics
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Comprehensive overview of Zcash network metrics and performance
          indicators
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "transactions" as TabKey, label: "Transfer Transactions" },
          { key: "price" as TabKey, label: "Price & Market Cap" },
          { key: "nodes" as TabKey, label: "Network Nodes" },
          { key: "shielded" as TabKey, label: "Shielded Metrics" },
        ].map((tab) => (
          <TabButton
            key={tab.key}
            active={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            label={tab.label}
          />
        ))}
      </div>

      <div className="bg-white dark:bg-gray-900 py-4 md:p-6 rounded-lg border border-gray-200 dark:border-gray-700">
        {/* Transactions tab */}
        {activeTab === "transactions" && (
          <ChartWrapper isMobile={isMobile}>
            <ComposedChart
              data={data}
              barCategoryGap={isMobile ? 25 : 40}
              barGap={isMobile ? 6 : 12}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e5e7eb"
                className="dark:stroke-slate-700"
              />
              <XAxis
                {...commonXAxisProps}
                angle={isMobile ? -30 : -45}
                fontSize={isMobile ? 10 : 12}
                height={isMobile ? 65 : 80}
                interval={isMobile ? 10 : 3}
              />
              <YAxis {...commonAxisProps} tickFormatter={formatValue} />
              <YAxis
                yAxisId="right"
                orientation="right"
                {...commonAxisProps}
                tickFormatter={formatPercentage}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                content={() => (
                  <div
                    className={`flex flex-wrap justify-center gap-6 text-sm mt-4 ${
                      isMobile ? "gap-3 text-xs" : ""
                    }`}
                  >
                    <button
                      onClick={() => setTransparentVisible(!transparentVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        transparentVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#3b82f6" }}
                      />
                      <span>Transparent</span>
                    </button>
                    <button
                      onClick={() => setSaplingVisible(!saplingVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        saplingVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#10b981" }}
                      />
                      <span>Sapling</span>
                    </button>
                    <button
                      onClick={() => setOrchardVisible(!orchardVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        orchardVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#8b5cf6" }}
                      />
                      <span>Orchard</span>
                    </button>
                    <button
                      onClick={() => setIronwoodVisible(!ironwoodVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        ironwoodVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#f97316" }}
                      />
                      <span>Ironwood</span>
                    </button>
                    <button
                      onClick={() => setShieldedPctVisible(!shieldedPctVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        shieldedPctVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#eab308" }}
                      />
                      <span>Shielded %</span>
                    </button>
                  </div>
                )}
              />
              <Bar
                dataKey="transparentTxs"
                name="Transparent"
                fill="#3b82f6"
                opacity={0.9}
                barSize={isMobile ? 8 : 2}
                hide={!transparentVisible}
              />
              <Bar
                dataKey="saplingTxs"
                name="Sapling"
                fill="#10b981"
                opacity={0.9}
                barSize={isMobile ? 8 : 2}
                hide={!saplingVisible}
              />
              <Bar
                dataKey="orchardTxs"
                name="Orchard"
                fill="#8b5cf6"
                opacity={0.9}
                barSize={isMobile ? 8 : 2}
                hide={!orchardVisible}
              />
              <Bar
                dataKey="ironwoodTxs"
                name="Ironwood"
                fill="#f97316"
                opacity={0.9}
                barSize={isMobile ? 8 : 2}
                hide={!ironwoodVisible}
              />
              <Line
                type="monotone"
                dataKey="shieldedPercentage"
                name="Shielded %"
                stroke="#eab308"
                strokeWidth={3}
                yAxisId="right"
                dot={false}
                hide={!shieldedPctVisible}
              />
            </ComposedChart>
          </ChartWrapper>
        )}

        {/* Price & Market Cap tab */}
        {activeTab === "price" && (
          <ChartWrapper isMobile={isMobile}>
            <ComposedChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e5e7eb"
                className="dark:stroke-slate-700"
              />
              <XAxis
                {...commonXAxisProps}
                angle={isMobile ? -30 : -45}
                fontSize={isMobile ? 10 : 12}
                height={isMobile ? 65 : 80}
                interval={isMobile ? 10 : 3}
              />
              <YAxis
                yAxisId="left"
                {...commonAxisProps}
                tickFormatter={formatCurrency}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                {...commonAxisProps}
                tickFormatter={formatCurrency}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                content={() => (
                  <div
                    className={`flex flex-wrap justify-center gap-6 text-sm mt-4 ${
                      isMobile ? "gap-3 text-xs" : ""
                    }`}
                  >
                    <button
                      onClick={() =>
                        setClosingPriceVisible(!closingPriceVisible)
                      }
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        closingPriceVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#10b981" }}
                      />
                      <span>Closing Price</span>
                    </button>
                    <button
                      onClick={() =>
                        setShieldedMarketCapVisible(!shieldedMarketCapVisible)
                      }
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        shieldedMarketCapVisible
                          ? ""
                          : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#3b82f6" }}
                      />
                      <span>Shielded Market Cap</span>
                    </button>
                  </div>
                )}
              />
              <Area
                yAxisId="left"
                dataKey="shieldedMarketCap"
                name="Shielded Market Cap"
                fill="#3b82f6"
                stroke="#3b82f6"
                fillOpacity={0.2}
                hide={!shieldedMarketCapVisible}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="closingPrice"
                name="Closing Price"
                stroke="#10b981"
                strokeWidth={3}
                dot={false}
                hide={!closingPriceVisible}
              />
            </ComposedChart>
          </ChartWrapper>
        )}

        {/* Network Nodes tab */}
        {activeTab === "nodes" && (
          <ChartWrapper isMobile={isMobile}>
            <ComposedChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e5e7eb"
                className="dark:stroke-slate-700"
              />
              <XAxis
                {...commonXAxisProps}
                angle={isMobile ? -30 : -45}
                fontSize={isMobile ? 10 : 12}
                height={isMobile ? 65 : 80}
                interval={isMobile ? 10 : 3}
              />
              <YAxis {...commonAxisProps} />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                content={() => (
                  <div
                    className={`flex flex-wrap justify-center gap-6 text-sm mt-4 ${
                      isMobile ? "gap-3 text-xs" : ""
                    }`}
                  >
                    <button
                      onClick={() => setZcashdNodesVisible(!zcashdNodesVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        zcashdNodesVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#3b82f6" }}
                      />
                      <span>Zcashd Nodes</span>
                    </button>
                    <button
                      onClick={() => setZebraNodesVisible(!zebraNodesVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        zebraNodesVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#10b981" }}
                      />
                      <span>Zebra Nodes</span>
                    </button>
                    <button
                      onClick={() => setZakuraNodesVisible(!zakuraNodesVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        zakuraNodesVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#ec4899" }}
                      />
                      <span>Zakura Nodes</span>
                    </button>
                    <button
                      onClick={() => setTotalNodesVisible(!totalNodesVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        totalNodesVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#f59e0b" }}
                      />
                      <span>Total Nodes</span>
                    </button>
                  </div>
                )}
              />
              <Bar
                dataKey="zcashdNodes"
                name="Zcashd Nodes"
                fill="#3b82f6"
                opacity={0.8}
                hide={!zcashdNodesVisible}
              />
              <Bar
                dataKey="zebraNodes"
                name="Zebra Nodes"
                fill="#10b981"
                opacity={0.8}
                hide={!zebraNodesVisible}
              />
              <Bar
                dataKey="zakuraNodes"
                name="Zakura Nodes"
                fill="#ec4899"
                opacity={0.8}
                hide={!zakuraNodesVisible}
              />
              <Line
                type="monotone"
                dataKey="totalNodes"
                name="Total Nodes"
                stroke="#f59e0b"
                strokeWidth={3}
                dot={false}
                hide={!totalNodesVisible}
              />
            </ComposedChart>
          </ChartWrapper>
        )}

        {/* Shielded Metrics tab */}
        {activeTab === "shielded" && (
          <ChartWrapper isMobile={isMobile}>
            <ComposedChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e5e7eb"
                className="dark:stroke-slate-700"
              />
              <XAxis
                {...commonXAxisProps}
                angle={isMobile ? -30 : -45}
                fontSize={isMobile ? 10 : 12}
                height={isMobile ? 65 : 80}
                interval={isMobile ? 10 : 3}
              />
              <YAxis
                yAxisId="left"
                {...commonAxisProps}
                tickFormatter={formatValue}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                {...commonAxisProps}
                tickFormatter={formatValue}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                content={() => (
                  <div
                    className={`flex flex-wrap justify-center gap-6 text-sm mt-4 ${
                      isMobile ? "gap-3 text-xs" : ""
                    }`}
                  >
                    <button
                      onClick={() =>
                        setShieldedSupplyVisible(!shieldedSupplyVisible)
                      }
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        shieldedSupplyVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#3b82f6" }}
                      />
                      <span>Shielded Supply</span>
                    </button>
                    <button
                      onClick={() =>
                        setLockboxSupplyVisible(!lockboxSupplyVisible)
                      }
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        lockboxSupplyVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#8b5cf6" }}
                      />
                      <span>Lockbox Supply</span>
                    </button>
                    <button
                      onClick={() => setSaplingTxsVisible(!saplingTxsVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        saplingTxsVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#10b981" }}
                      />
                      <span>Sapling TXs</span>
                    </button>
                    <button
                      onClick={() => setOrchardTxsVisible(!orchardTxsVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        orchardTxsVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#f59e0b" }}
                      />
                      <span>Orchard TXs</span>
                    </button>
                    <button
                      onClick={() => setIronwoodTxsVisible(!ironwoodTxsVisible)}
                      className={`flex items-center gap-2 cursor-pointer transition-colors ${
                        ironwoodTxsVisible ? "" : "opacity-40 line-through"
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm"
                        style={{ background: "#f97316" }}
                      />
                      <span>Ironwood TXs</span>
                    </button>
                  </div>
                )}
              />
              <Area
                yAxisId="left"
                dataKey="totalShieldedSupply"
                name="Shielded Supply"
                fill="#3b82f6"
                stroke="#3b82f6"
                fillOpacity={0.2}
                hide={!shieldedSupplyVisible}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="totalLockboxSupply"
                name="Lockbox Supply"
                stroke="#8b5cf6"
                strokeWidth={2}
                dot={false}
                hide={!lockboxSupplyVisible}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalSaplingTxs"
                name="Sapling TXs"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                hide={!saplingTxsVisible}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalOrchardTxs"
                name="Orchard TXs"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                hide={!orchardTxsVisible}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalIronwoodTxs"
                name="Ironwood TXs"
                stroke="#f97316"
                strokeWidth={2}
                dot={false}
                hide={!ironwoodTxsVisible}
              />
            </ComposedChart>
          </ChartWrapper>
        )}

        {supplyIncomplete && (
          <p
            role="status"
            className="mt-4 text-center text-sm text-gray-600 dark:text-gray-400"
          >
            Some supply data couldn&apos;t be loaded, so this chart is incomplete.
            Reload the page to try again.
          </p>
        )}
      </div>
    </div>
  );
}
