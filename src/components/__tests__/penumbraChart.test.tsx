import { act, fireEvent, render, screen } from "@testing-library/react";
import PenumbraChart from "../Charts/Penumbra/PenumbraChart";

// Radix Select does not open in jsdom; a native <select> drives the same
// value / onValueChange contract.
jest.mock("../UI/shadcn/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select
      aria-label="Filter by Token"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

describe("Penumbra dashboard metrics", () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      // Mirrors /api/prices/simple: unknown names are rejected.
      if (!url.includes("names=penumbra")) {
        return { ok: false, status: 400, json: async () => ({ error: "invalid names" }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          Penumbra: { usd: 0.5, btc: 0.000005, usd_market_cap: 1_000_000, usd_24h_vol: 1234 },
        }),
      };
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("keeps showing Penumbra metrics after choosing All Tokens", async () => {
    render(<PenumbraChart divChartRef={{ current: null }} />);
    expect(await screen.findByText("$1,000,000")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by Token"), {
      target: { value: "all" },
    });
    // Let any request the change triggers settle.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    for (const [url] of fetchMock.mock.calls) {
      expect(String(url)).toContain("names=penumbra");
    }
    expect(screen.getByText("Penumbra Metrics")).toBeInTheDocument();
    expect(screen.getByText("$1,000,000")).toBeInTheDocument();
    expect(screen.queryByText(/Error loading/)).not.toBeInTheDocument();
  });
});
