import { createRef, type ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import NetInflowsOutflowsChart from "../Charts/Zcash/NetInflowsOutflowsChart";

// Give the chart a fixed viewport in JSDOM and open the first tooltip.
jest.mock("recharts", () => {
  const charts = jest.requireActual("recharts");
  const react = jest.requireActual("react");
  return {
    ...charts,
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      react.cloneElement(children, { width: 800, height: 400 }),
    Tooltip: (props: object) =>
      react.createElement(charts.Tooltip, { ...props, defaultIndex: 0 }),
  };
});

jest.mock("@/lib/chart/helpers", () => ({
  ...jest.requireActual("@/lib/chart/helpers"),
  getNetInOutflowData: async () => [
    {
      Date: "2024-12-01",
      "Net Sapling Flow": "-4982",
      "Net Orchard Flow": "-15568",
      "Net Ironwood Flow": "0",
    },
  ],
}));

// Run with TZ=America/Los_Angeles to catch a UTC midnight shifting into November.
it("keeps the published flow date on the axis and in the tooltip", async () => {
  render(<NetInflowsOutflowsChart chartRef={createRef()} />);
  expect(await screen.findByText("Dec 2024")).toBeInTheDocument();
  expect(await screen.findByText("December 1st, 2024")).toBeInTheDocument();
});
