import { createRef, type ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import TransparentCard from "../Charts/Zcash/Transparent/CardContent";
import TotalSupplyCard from "../Charts/Zcash/Supply/CardContentSupply";

jest.mock("../Charts/ChartFooter", () => (props: { imgLabel: string }) => (
  <span data-testid="export-label">{props.imgLabel}</span>
));
jest.mock("../Charts/Zcash/Transparent/TransparentSupplyChart", () => () => null);
jest.mock("../Charts/Zcash/Supply/TotalSupplyChart", () => () => null);
jest.mock("@/components/UI/shadcn/card", () => ({
  CardContent: ({ children }: { children: ReactNode }) => children,
}));

const originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => [] })) as jest.Mock;
});
afterEach(() => {
  global.fetch = originalFetch;
});

// The Shielded supply card exports as "supply-zechub-chart.png" (imgLabel = active tab).
describe("supply sub-tab PNG export names", () => {
  it("Transparent exports under its own name", () => {
    render(<TransparentCard divChartRef={createRef()} handleSaveToPng={jest.fn()} />);
    expect(screen.getByTestId("export-label")).toHaveTextContent(/^transparent$/);
  });

  it("Total Supply exports under its own name, not the literal 'activeTab'", () => {
    render(<TotalSupplyCard divChartRef={createRef()} handleSaveToPng={jest.fn()} />);
    expect(screen.getByTestId("export-label")).toHaveTextContent(/^total supply$/);
  });
});
