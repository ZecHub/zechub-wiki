import { createRef, type ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { getSupplyData, getTotalSupplyData } from "@/lib/chart/helpers";
import TotalSupplyChart from "../Charts/Zcash/Supply/TotalSupplyChart";
import TransparentCard from "../Charts/Zcash/Transparent/CardContent";

jest.mock("@/lib/chart/helpers", () => ({
  getSupplyData: jest.fn(),
  getTotalSupplyData: jest.fn(),
  formatNumberShort: String,
}));
jest.mock("../Charts/ChartFooter", () => () => null);
jest.mock("../Charts/Zcash/ChartContainer", () => () => null);
jest.mock("../Charts/Zcash/Transparent/PqActivityChart", () => () => null);
jest.mock(
  "../Charts/Zcash/Transparent/TransparentSplitChart",
  () => () => null,
);
jest.mock("@/components/UI/shadcn/card", () => ({
  CardContent: ({ children }: { children: ReactNode }) => children,
}));

afterEach(() => {
  window.history.replaceState(null, "", "/");
  jest.resetAllMocks();
});

describe.each([
  {
    name: "Total",
    load: getTotalSupplyData,
    chart: () => <TotalSupplyChart chartRef={createRef<HTMLDivElement>()} />,
  },
  {
    name: "Transparent",
    load: getSupplyData,
    chart: () => (
      <TransparentCard
        divChartRef={createRef<HTMLDivElement>()}
        handleSaveToPng={jest.fn()}
      />
    ),
  },
])("$name supply", ({ load, chart }) => {
  const main = [{ close: "01/01/2027", supply: 123 }];
  const test = [{ close: "12/08/2026", supply: 456 }];

  it("falls back to All when the new network has no rows for the selected year", async () => {
    jest.mocked(load).mockResolvedValueOnce(main).mockResolvedValueOnce(test);
    render(chart());
    await screen.findByText("123 ZEC");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "2027" },
    });
    expect(screen.getByRole("combobox")).toHaveValue("2027");
    fireEvent.click(screen.getByText("Testnet"));
    await screen.findByRole("option", { name: "2026" });
    expect(screen.getByRole("combobox")).toHaveValue("all");
    expect(screen.getByText("456 ZEC")).toBeInTheDocument();
  });

  it("keeps a shared year and distinguishes a zero balance from no data", async () => {
    const zero = { close: "01/01/2025", supply: 0 };
    jest
      .mocked(load)
      .mockResolvedValueOnce([zero, ...main])
      .mockResolvedValueOnce([zero, ...test])
      .mockResolvedValueOnce([]);
    render(chart());
    await screen.findByText("123 ZEC");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "2025" },
    });
    fireEvent.click(screen.getByText("Testnet"));
    await screen.findByRole("option", { name: "2026" });
    expect(screen.getByRole("combobox")).toHaveValue("2025");
    expect(screen.getByText("0 ZEC")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Mainnet"));
    await screen.findByText("—");
    expect(screen.queryByText("0 ZEC")).not.toBeInTheDocument();
  });

  it("ignores a mainnet result that arrives after testnet", async () => {
    let finish!: (rows: typeof main) => void;
    const pending = new Promise<typeof main>((resolve) => {
      finish = resolve;
    });
    jest.mocked(load).mockReturnValueOnce(pending).mockResolvedValueOnce(test);
    render(chart());
    fireEvent.click(screen.getByText("Testnet"));
    await screen.findByText("456 ZEC");
    await act(async () => {
      finish(main);
    });
    expect(screen.getByText("456 ZEC")).toBeInTheDocument();
    expect(screen.queryByText("123 ZEC")).not.toBeInTheDocument();
  });
});
