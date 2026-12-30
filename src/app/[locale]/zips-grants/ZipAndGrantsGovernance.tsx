"use client";
import {
  Tabs,
  TabsContent,
  TabsList2,
  TabsTrigger,
} from "@/components/Charts/Tabs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import * as config from "@/config";
import { getZCGrantsData } from "../actions/google-sheets.action";
import { ZipAndGrantsChart } from "@/components/ZipsGrants/charts";
import { GrantList } from "@/components/ZipsGrants/GrantList";
import { GrantsStatus } from "@/components/ZipsGrants/GrantsStatus";
import ZipTracker from "../zips/ZipTracker";
import type { Zip } from "../zips/types";
import { Grant } from "@/types/grants";

const queryClient = new QueryClient();

export interface ZipsData {
  zips: Zip[];
  lastSyncedAt: string;
  source: "live" | "fallback";
}

interface ZipAndGrantsGovernanceProps {
  zipsData: ZipsData;
}

export const ZipAndGrantsGovernance = ({ zipsData }: ZipAndGrantsGovernanceProps) => {
  return (
    <QueryClientProvider client={queryClient}>
      <ZipAndGrants zipsData={zipsData} />
    </QueryClientProvider>
  );
};

function ZipAndGrants({ zipsData }: ZipAndGrantsGovernanceProps) {
  const [grants, setGrants] = useState<Grant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [grantError, setGrantError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [activeTab, setActiveTab] = useState("zips");

  useEffect(() => {
    const handleFetchZCGrants = async () => {
      try {
        const data = await getZCGrantsData();
        // The action catches a failed sheet request and returns undefined.
        if (!data) throw new Error("No grants data returned");
        setGrants(data);
      } catch (err: any) {
        console.error("handleFetchZCGrants:", err);
        setGrantError(err);
      } finally {
        setIsLoading(false);
      }
    };

    handleFetchZCGrants();
  }, [attempt]);

  const handleRetry = () => {
    setGrantError("");
    setIsLoading(true);
    setAttempt((n) => n + 1);
  };

  const tabLabels = ["ZIPs", "Grants", "Charts"];

  return (
    <section className="flex flex-col min-h-screen container mx-auto px-4 py-8 space-y-8">
      <div className="container flex py-4">
        <div className="flex justify-start gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Zcash <span className="text-gradient-zcash">Governance</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              ZIPs · Grants Proposals
            </p>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {({ activeTab, setActiveTab }: any) => (
          <>
            <TabsList2 className="dark:bg-inherit bg-inherit dark:text-primary border-b">
              {tabLabels.map((label) => (
                <TabsTrigger
                  key={label}
                  value={label.toLowerCase()}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  borderBottom={true}
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList2>
            <div className="mt-8">
              <TabsContent value="zips" activeTab={activeTab}>
                <ZipTracker
                  embedded
                  zips={zipsData.zips}
                  lastSyncedAt={zipsData.lastSyncedAt}
                  source={zipsData.source}
                />
              </TabsContent>

              <TabsContent value="grants" activeTab={activeTab}>
                <GrantList
                  grants={grants}
                  error={grantError}
                  isLoading={isLoading}
                  setError={setGrantError}
                  setIsLoading={setIsLoading}
                  onRetry={handleRetry}
                />
              </TabsContent>

              <TabsContent value="charts" activeTab={activeTab}>
                {isLoading || grantError ? (
                  <GrantsStatus
                    isLoading={isLoading}
                    error={grantError}
                    onRetry={handleRetry}
                  />
                ) : (
                  <ZipAndGrantsChart grants={grants} />
                )}
              </TabsContent>
            </div>
          </>
        )}
      </Tabs>

      <div className="text-center py-6 border-t border-border">
        <p className="text-xs text-muted-foreground">
          Data sourced from{" "}
          <a
            href={config.ZIPs_URL_PATH}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            GitHub/zcash/zips
          </a>{" "}
          and curated grants records from{" "}
          <a
            href={config.GOOGLE_ZCG_SPREADSHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            Zcash Grants (Google Sheet)
          </a>{" "}
        </p>
      </div>
    </section>
  );
}
