import { Card, CardContent, CardHeader, CardTitle } from "@/components/UI/shadcn/card";
import { RefObject, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import CardContentShielded from "./Shielded/CardContent";
import CardContentTxn from "./Transparent/CardContent";
import { ZcashMetrics } from "./ZcashMetrics/ZcashMetrics";
import CardContentSupply from "./Supply/CardContentSupply";
import HeroPopoverTabs from "../HeroPopoverTabs";
import NetworkUpgradesChart from "./NetworkUpgradesChart";
import PriceTrend from "../PriceTrend";

type ZcashChartProps = {
  divChartRef: RefObject<HTMLDivElement | null>;
  handleSaveToPng: (
    poolType: string,
    poolData: Record<string, { timestamp: string; supply: number } | null>,
    toolType: string
  ) => Promise<void>;
};

type SupplyType = "shielded" | "transparent" | "totalSupply";

const CHART_PARAM = "chart";

function ZcashChart(props: ZcashChartProps) {
  const { t } = useLanguage();
  const chartT = t?.pages?.dashboard?.charts?.zcashChart;
  const router = useRouter();
  const pathname = usePathname();

  const [supplyTab, setSupplyTab] = useState<SupplyType>("shielded");
  const [activeTab, setActiveTab] = useState("supply");

  const tabs = [
    { value: "supply", label: chartT?.supply || "Supply" },
    { value: "difficulty", label: chartT?.difficulty || "Difficulty" },
    { value: "issuance", label: chartT?.issuance || "Issuance" },
    { value: "lockbox", label: chartT?.lockbox || "Lockbox" },
    { value: "nsm", label: chartT?.nsm || "NSM" },
    { value: "flows", label: chartT?.flows || "Flows" },
    { value: "tx summary", label: chartT?.txSummary || "TX Summary" },
    { value: "privacy set", label: chartT?.privacySet || "Privacy Set" },
    { value: "shielded stats", label: chartT?.shieldedStats || "Shielded Stats" },
    { value: "block fees", label: chartT?.blockFees || "Block Fees" },
    { value: "network solps", label: chartT?.networkSolps || "Network Solps" },
    { value: "mining pools", label: chartT?.miningPools || "Mining Pools" },
    { value: "halving meter", label: chartT?.halvingMeter || "Halving Meter" },
    { value: "network upgrades", label: "Network Upgrades" },
    { value: "price", label: chartT?.price || "Price" },
  ];

  const validValues = tabs.map((t) => t.value);

  // Read ?chart= after mount so the server render stays stable.
  // Same pattern as the parent dashboard's ?tab= effect.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const chart = params.get(CHART_PARAM);
    if (chart && validValues.includes(chart)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveTab(chart);
    }
    // validValues is derived from static tabs; no need to re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTabChange = (newTab: string) => {
    if (supplyTab !== "shielded") {
      setSupplyTab("shielded");
    }
    setActiveTab(newTab);

    if (!pathname) return;
    const params = new URLSearchParams(window.location.search);
    if (newTab === "supply") {
      params.delete(CHART_PARAM);
    } else {
      params.set(CHART_PARAM, newTab);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <ZcashMetrics />
      <Card className="shadow-sm border border-gray-200 dark:border-slate-700">
        <CardHeader className="mb-4">
          <CardTitle className="text-xl">
            {chartT?.title || "Analytics Charts"}
          </CardTitle>
        </CardHeader>

        <HeroPopoverTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          supplyTab={supplyTab}
          setSupplyTab={(tab) => setSupplyTab(tab as SupplyType)}
        />

        {/* Supply sub-tabs */}
        {supplyTab === "shielded" &&
          activeTab !== "price" &&
          activeTab !== "network upgrades" && (
            <CardContentShielded
              {...props}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
        {supplyTab === "transparent" && <CardContentTxn {...props} />}
        {supplyTab === "totalSupply" && <CardContentSupply {...props} />}

        {/* New standalone tab */}
        {activeTab === "network upgrades" && <NetworkUpgradesChart />}
        {activeTab === "price" && (
          <CardContent>
            <PriceTrend />
          </CardContent>
        )}
      </Card>
    </div>
  );
}

export default ZcashChart;
