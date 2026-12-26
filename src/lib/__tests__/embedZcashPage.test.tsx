import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

let currentSearchParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useSearchParams: () => currentSearchParams,
}));

jest.mock("@/components/Charts/Zcash/ShieldedSupplyChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-supply">Supply Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/DifficultyChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-difficulty">Difficulty Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/IssuanceChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-issuance">Issuance Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/LockboxChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-lockbox">Lockbox Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/NetInflowsOutflowsChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-flows">Flows Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/TransactionSummaryChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-tx-summary">Tx Summary Chart</div>,
}));
jest.mock("@/components/Charts/Zcash/PrivacySetVisualizationChart", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-privacy-set">Privacy Set Chart</div>,
}));
jest.mock("@/components/Charts/ChartFooter", () => ({
  __esModule: true,
  default: ({ lastUpdatedDate }: { lastUpdatedDate: string }) => (
    <div data-testid="chart-footer">{lastUpdatedDate}</div>
  ),
}));
jest.mock("@/hooks/useExportDashboardAsPNG", () => ({
  __esModule: true,
  default: () => ({
    divChartRef: { current: null },
    handleSaveToPng: jest.fn(),
  }),
}));

import ZcashEmbedPage from "@/app/[locale]/embed/zcash/page";

describe("/embed/zcash page", () => {
  const originalParent = window.parent;

  beforeEach(() => {
    jest.useFakeTimers();
    currentSearchParams = new URLSearchParams();
    document.documentElement.className = "";
    document.body.className = "";
  });

  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(window, "parent", {
      value: originalParent,
      configurable: true,
    });
  });

  it("renders immediately without blocking on an unused last-updated fetch", () => {
    render(<ZcashEmbedPage />);
    expect(screen.getByTestId("chart-supply")).toBeInTheDocument();
    expect(screen.getByTestId("chart-footer")).toHaveTextContent("supply");
  });

  it("opens the tab requested by ?tab= and falls back to supply for unknown tabs", () => {
    currentSearchParams = new URLSearchParams("tab=Lockbox");
    const { rerender } = render(<ZcashEmbedPage />);
    expect(screen.getByTestId("chart-lockbox")).toBeInTheDocument();

    currentSearchParams = new URLSearchParams("tab=not-a-real-tab");
    rerender(<ZcashEmbedPage />);
    expect(screen.getByTestId("chart-supply")).toBeInTheDocument();
  });

  it("switches tabs on click and notifies the parent iframe to resize", () => {
    const postMessage = jest.fn();
    Object.defineProperty(window, "parent", {
      value: { postMessage },
      configurable: true,
    });
    currentSearchParams = new URLSearchParams("embed=true&tab=supply");

    render(<ZcashEmbedPage />);
    act(() => {
      jest.advanceTimersByTime(150);
    });
    expect(postMessage).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Difficulty" }));
    expect(screen.getByTestId("chart-difficulty")).toBeInTheDocument();
    expect(screen.getByTestId("chart-footer")).toHaveTextContent("difficulty");

    act(() => {
      jest.advanceTimersByTime(150);
    });
    expect(postMessage).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "zechub-resize" }),
      "*",
    );
  });
});
