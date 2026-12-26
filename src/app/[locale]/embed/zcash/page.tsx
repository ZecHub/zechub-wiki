"use client";

import { useMemo, useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/UI/shadcn/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/Charts/Tabs";
import ShieldedSupplyChart from "@/components/Charts/Zcash/ShieldedSupplyChart";
import DifficultyChart from "@/components/Charts/Zcash/DifficultyChart";
import IssuanceChart from "@/components/Charts/Zcash/IssuanceChart";
import LockboxChart from "@/components/Charts/Zcash/LockboxChart";
import NetInflowsOutflowsChart from "@/components/Charts/Zcash/NetInflowsOutflowsChart";
import TransactionsSummaryChart from "@/components/Charts/Zcash/TransactionSummaryChart";
import PrivacySetVisualizationChart from "@/components/Charts/Zcash/PrivacySetVisualizationChart";
import ChartFooter from "@/components/Charts/ChartFooter";
import useExportDashboardAsPNG from "@/hooks/useExportDashboardAsPNG";
import { useNetworkParam } from "@/hooks/useNetworkParam";
import "@/components/Charts/index.css";

const TAB_LABELS = [
  "Supply",
  "Difficulty",
  "Issuance",
  "Lockbox",
  "Flows",
  "Tx Summary",
  "Privacy Set",
] as const;

const VALID_TABS = new Set<string>(
  TAB_LABELS.map((label) => label.toLowerCase())
);

function ZcashEmbedContent() {
  const searchParams = useSearchParams();
  const { divChartRef, handleSaveToPng } = useExportDashboardAsPNG();
  const [network] = useNetworkParam();

  // Get embed parameters
  const theme = searchParams?.get("theme") || "dark";
  const hideControls = searchParams?.get("hideControls") === "true";
  const isEmbed = searchParams?.get("embed") === "true";
  const requestedTab = searchParams?.get("tab")?.trim().toLowerCase() ?? "";
  const initialTab = VALID_TABS.has(requestedTab) ? requestedTab : "supply";

  const [tabSelection, setTabSelection] = useState<{
    requested: string;
    value: string;
  }>({
    requested: requestedTab,
    value: initialTab,
  });

  const activeTab =
    tabSelection.requested === requestedTab ? tabSelection.value : initialTab;

  const setActiveTab = (nextTab: string) => {
    setTabSelection({ requested: requestedTab, value: nextTab });
  };

  const darkClasses = useMemo(
    () => ["bg-slate-900", "text-white", "transition", "duration-500"],
    []
  );

  // Apply theme class to document root and body
  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.remove("dark");
      document.body.classList.remove(...darkClasses);
    } else {
      document.documentElement.classList.add("dark");
      document.body.classList.add(...darkClasses);
    }
  }, [theme, darkClasses]);

  // Send height to parent iframe for auto-resize
  useEffect(() => {
    if (isEmbed && window.parent !== window) {
      let timerId: ReturnType<typeof setTimeout> | null = null;

      const scheduleHeight = () => {
        if (timerId !== null) clearTimeout(timerId);
        timerId = setTimeout(() => {
          timerId = null;
          // Measure actual body height instead of scrollHeight
          const height = document.body.offsetHeight;
          window.parent.postMessage({ type: "zechub-resize", height }, "*");
        }, 100);
      };

      // Initial
      scheduleHeight();

      // Listen for window resizes
      window.addEventListener("resize", scheduleHeight);

      // ResizeObserver for dynamic content
      const observer =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(scheduleHeight)
          : null;
      observer?.observe(document.body);

      return () => {
        if (timerId !== null) clearTimeout(timerId);
        window.removeEventListener("resize", scheduleHeight);
        observer?.disconnect();
      };
    }
  }, [isEmbed, activeTab]);

  return (
    <div style={{ width: "100%", height: "100%" }}>
      {/* Charts Tabs */}
      <Card className="shadow-sm border border-gray-200 dark:border-slate-700">
        <CardHeader className="mb-4">
          <CardTitle className="text-xl">Analytics Charts</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {({ activeTab: currentTab, setActiveTab: onSelectTab }) => (
              <>
                <TabsList>
                  {TAB_LABELS.map((label) => (
                    <TabsTrigger
                      key={label}
                      value={label.toLowerCase()}
                      activeTab={currentTab}
                      setActiveTab={onSelectTab}
                    >
                      {label}
                    </TabsTrigger>
                  ))}
                </TabsList>

                <TabsContent value="supply" activeTab={currentTab}>
                  <ShieldedSupplyChart chartRef={divChartRef} />
                </TabsContent>

                <TabsContent value="difficulty" activeTab={currentTab}>
                  <DifficultyChart chartRef={divChartRef} />
                </TabsContent>

                <TabsContent value="issuance" activeTab={currentTab}>
                  {currentTab === "issuance" && (
                    <IssuanceChart chartRef={divChartRef} />
                  )}
                </TabsContent>

                <TabsContent value="lockbox" activeTab={currentTab}>
                  <LockboxChart chartRef={divChartRef} />
                </TabsContent>

                <TabsContent value="flows" activeTab={currentTab}>
                  <NetInflowsOutflowsChart color="red" chartRef={divChartRef} />
                </TabsContent>

                <TabsContent value="tx summary" activeTab={currentTab}>
                  <TransactionsSummaryChart chartRef={divChartRef} />
                </TabsContent>

                <TabsContent value="privacy set" activeTab={currentTab}>
                  <PrivacySetVisualizationChart chartRef={divChartRef} />
                </TabsContent>

                {!hideControls && (
                  <ChartFooter
                    imgLabel={currentTab}
                    handleSaveToPng={handleSaveToPng}
                    lastUpdatedDate={currentTab}
                    network={network}
                  />
                )}
              </>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ZcashEmbedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
            <p className="mt-4 text-muted-foreground">Loading...</p>
          </div>
        </div>
      }
    >
      <ZcashEmbedContent />
    </Suspense>
  );
}
