import { createRef, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TotalSupplyChart from "../Charts/Zcash/Supply/TotalSupplyChart";
import ShieldedSupplyChart from "../Charts/Zcash/ShieldedSupplyChart";
import TransparentCard from "../Charts/Zcash/Transparent/CardContent";

jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest.requireActual("react").cloneElement(children, { width: 800, height: 400 }),
}));

jest.mock("../Charts/ChartFooter", () => () => null);
jest.mock("../Charts/Zcash/Transparent/TransparentSupplyChart", () => ({
  __esModule: true,
  default: ({ network }: { network: string }) => (
    <div data-testid="transparent-network">{network}</div>
  ),
}));
jest.mock("@/components/UI/shadcn/card", () => ({
  CardContent: ({ children }: { children: ReactNode }) => children,
}));

jest.mock("@/lib/chart/helpers", () => ({
  ...jest.requireActual("@/lib/chart/helpers"),
  getTotalSupplyData: jest.fn(async () => []),
  getSupplyData: jest.fn(async () => []),
}));

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("shared ?network= URL param across supply charts", () => {
  it("keeps Total Supply, Shielded Supply, and Transparent charts in sync", async () => {
    render(
      <>
        <TotalSupplyChart chartRef={createRef<HTMLDivElement>()} />
        <ShieldedSupplyChart chartRef={createRef<HTMLDivElement>()} />
        <TransparentCard divChartRef={createRef<HTMLDivElement>()} handleSaveToPng={jest.fn()} />
      </>,
    );

    expect(await screen.findByText("Total Supply Overview")).toBeInTheDocument();
    expect(await screen.findByText("Shielded Supply Overview")).toBeInTheDocument();
    expect(screen.getByTestId("transparent-network")).toHaveTextContent("mainnet");

    const testnetButtons = screen.getAllByRole("button", { name: "Testnet" });
    fireEvent.click(testnetButtons[0]);

    expect(window.location.search).toBe("?network=testnet");
    expect(await screen.findByText("Testnet Total Supply Overview")).toBeInTheDocument();
    expect(await screen.findByText("Testnet Shielded Supply Overview")).toBeInTheDocument();
    expect(screen.getByTestId("transparent-network")).toHaveTextContent("testnet");

    const mainnetButtons = screen.getAllByRole("button", { name: "Mainnet" });
    fireEvent.click(mainnetButtons[1]);

    expect(window.location.search).toBe("");
    expect(await screen.findByText("Total Supply Overview")).toBeInTheDocument();
    expect(await screen.findByText("Shielded Supply Overview")).toBeInTheDocument();
    expect(screen.getByTestId("transparent-network")).toHaveTextContent("mainnet");
  });

  it("initializes all three charts on testnet when ?network=testnet is in the URL", async () => {
    window.history.replaceState(null, "", "/dashboard?network=testnet");

    render(
      <>
        <TotalSupplyChart chartRef={createRef<HTMLDivElement>()} />
        <ShieldedSupplyChart chartRef={createRef<HTMLDivElement>()} />
        <TransparentCard divChartRef={createRef<HTMLDivElement>()} handleSaveToPng={jest.fn()} />
      </>,
    );

    expect(await screen.findByText("Testnet Total Supply Overview")).toBeInTheDocument();
    expect(await screen.findByText("Testnet Shielded Supply Overview")).toBeInTheDocument();
    expect(screen.getByTestId("transparent-network")).toHaveTextContent("testnet");
  });
});
