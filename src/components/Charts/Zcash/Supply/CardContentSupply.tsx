import React, { RefObject, useState } from "react";
import { CardContent } from "@/components/UI/shadcn/card";
import TotalSupplyChart from "./TotalSupplyChart";
import ChartFooter from "../../ChartFooter";
import { useNetworkParam } from "@/hooks/useNetworkParam";

type ZcashChartProps = {
  divChartRef: RefObject<HTMLDivElement | null>;
  handleSaveToPng: (
    poolType: string,
    poolData: Record<
      string,
      {
        timestamp: string;
        supply: number;
      } | null
    >,
    toolType: string
  ) => Promise<void>;
};

const CardContentSupply = (props: ZcashChartProps) => {
  const [network] = useNetworkParam();

  return (
    <div>
      <CardContent>
        <TotalSupplyChart chartRef={props.divChartRef} />
        <ChartFooter
          imgLabel={"activeTab"}
          handleSaveToPng={props.handleSaveToPng}
          lastUpdatedDate={"total supply"}
          network={network}
        />
      </CardContent>
    </div>
  );
};

export default CardContentSupply;
