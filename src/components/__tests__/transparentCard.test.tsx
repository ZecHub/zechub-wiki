import { createRef, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TransparentCard from "../Charts/Zcash/Transparent/CardContent";

jest.mock("../Charts/ChartFooter", () => () => null);
jest.mock("../Charts/Zcash/Transparent/TransparentSupplyChart", () => () => null);
jest.mock("@/components/UI/shadcn/card", () => ({
  CardContent: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: () =>
    jest.requireActual("react").createElement("div", { "data-testid": "plot" }),
}));

const row = {
  height: 3700000,
  pq_zec: 919,
  pq_created_zec: 920,
  pq_spent_zec: 1,
  classic_zec: 654,
  pq_outputs_seen: 432,
  pq_inputs_seen: 123,
};

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe.each([
  ["Value", "PQ / TU:"],
  ["Activity", "PQ outputs:"],
])("Transparent %s", (view, summary) => {
  it("drops the previous network's numbers and recovers after a failed request", async () => {
    global.fetch = jest.fn(async (input) =>
      String(input).includes("/testnet/")
        ? { ok: false, status: 503 }
        : { ok: true, json: async () => [row] },
    ) as jest.Mock;
    render(
      <TransparentCard divChartRef={createRef()} handleSaveToPng={jest.fn()} />,
    );
    click("Show PQ / TU");
    click(view);
    expect(await screen.findByText(summary)).toBeInTheDocument();

    click("Testnet");
    expect(screen.queryByText(summary)).not.toBeInTheDocument();
    expect(screen.queryByTestId("plot")).not.toBeInTheDocument();
    expect(await screen.findByText(/HTTP 503/)).toBeInTheDocument();
    expect(screen.queryByText(summary)).not.toBeInTheDocument();
    expect(screen.queryByTestId("plot")).not.toBeInTheDocument();

    click("Mainnet");
    expect(await screen.findByText(summary)).toBeInTheDocument();
    expect(screen.getByTestId("plot")).toBeInTheDocument();
    expect(screen.queryByText(/HTTP 503|NU8 not active/)).not.toBeInTheDocument();
  });

  it("reports an empty series without guessing the activation status", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [],
    })) as jest.Mock;
    render(
      <TransparentCard divChartRef={createRef()} handleSaveToPng={jest.fn()} />,
    );
    click("Show PQ / TU");
    click(view);
    expect(await screen.findByText(/No data for mainnet/)).toBeInTheDocument();
    expect(screen.queryByTestId("plot")).not.toBeInTheDocument();
  });
});
