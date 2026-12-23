import { createRef, type ReactElement } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import ShieldedStats from "../Charts/Zcash/Shielded/ShieldedStatsPro";

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest
      .requireActual("react")
      .cloneElement(children, { width: 800, height: 400 }),
}));

// Two weekly rows of public/data/zcash/shieldedStatsJSON.json. Their shielded
// supply and market cap have the lockbox in them.
const shieldedStats = [
  {
    Dates: "2026/09/13",
    Transactions: 66034,
    Total_Node_Count: 99,
    Total_Shielded_Supply: 4958682.70603603,
    Total_Lockbox_Supply: 62937.75,
    Closing_Price: 1061.77,
    Shielded_Market_Cap: 5264979787.14,
    Shielded_Transaction_Percentage: 0.47,
  },
  {
    Dates: "2026/09/20",
    Transactions: 103820,
    Total_Node_Count: 115,
    Total_Shielded_Supply: 4975736.21558406,
    Total_Lockbox_Supply: 64448.0625,
    Closing_Price: 1508.84,
    Shielded_Market_Cap: 7507589506.24,
    Shielded_Transaction_Percentage: 0.56,
  },
];

// The last row of each daily file on the same two dates. The four pools add up
// to 4,895,744 and 4,911,133 ZEC.
const dailyFiles: Record<string, unknown> = {
  "/data/zcash/sprout_supply.json": [
    { close: "09/13/2026", supply: 22591 },
    { close: "09/20/2026", supply: 22478 },
  ],
  "/data/zcash/sapling_supply.json": [
    { close: "09/13/2026", supply: 511507 },
    { close: "09/20/2026", supply: 504219 },
  ],
  "/data/zcash/orchard_supply.json": [
    { close: "09/13/2026", supply: 417513 },
    { close: "09/20/2026", supply: 409893 },
  ],
  "/data/zcash/ironwood_supply.json": [
    { close: "09/13/2026", supply: 3944133 },
    { close: "09/20/2026", supply: 3974543 },
  ],
  "/data/zcash/lockbox.json": [
    { Date: "09/13/2026", lockbox: 62946.1875, coinholders_fund: 0 },
    { Date: "09/20/2026", lockbox: 64482.1875, coinholders_fund: 0 },
  ],
};

async function openTab(name: string) {
  const { container } = render(
    <ShieldedStats chartRef={createRef<HTMLDivElement>()} />,
  );
  fireEvent.click(await screen.findByRole("button", { name }));
  return container;
}

async function hoverChart(container: HTMLElement, clientX: number) {
  await act(async () => {
    fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
      clientX,
      clientY: 200,
    });
  });
  return waitFor(() => {
    const el = container.querySelector(".recharts-tooltip-wrapper");
    expect(el?.textContent).toContain("2026/09/20");
    return el!;
  });
}

describe("Shielded Stats", () => {
  const originalFetch = global.fetch;

  function serve(files: Record<string, unknown>) {
    global.fetch = jest.fn(async (input) =>
      String(input) in files
        ? { ok: true, json: async () => files[String(input)] }
        : { ok: false, status: 404, statusText: "Not Found" },
    ) as jest.Mock;
  }

  beforeEach(() => {
    serve({ "/data/zcash/shieldedStatsJSON.json": shieldedStats, ...dailyFiles });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("shows closing price and market cap as USD in the tooltip", async () => {
    const container = await openTab("Price & Market Cap");

    // Hover the right-hand (latest) data point.
    const tooltip = await hoverChart(container, 700);

    expect(tooltip.textContent).toContain("Closing Price: $1508.84");
    // 4,911,133 shielded ZEC at $1,508.84.
    await waitFor(() =>
      expect(tooltip.textContent).toContain("Shielded Market Cap: $7.41B"),
    );
  });

  it("does not count the lockbox as shielded supply", async () => {
    const container = await openTab("Shielded Metrics");
    const tooltip = await hoverChart(container, 700);

    await waitFor(() =>
      expect(tooltip.textContent).toContain("Shielded Supply: 4.9M"),
    );
    expect(tooltip.textContent).toContain("Lockbox Supply: 64.5K");
  });

  it("says so, and shows no total, when a pool file does not load", async () => {
    const { "/data/zcash/sapling_supply.json": _sapling, ...rest } = dailyFiles;
    serve({ "/data/zcash/shieldedStatsJSON.json": shieldedStats, ...rest });

    const container = await openTab("Shielded Metrics");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Some supply data couldn't be loaded",
    );
    const tooltip = await hoverChart(container, 700);
    expect(tooltip.textContent).toContain("Lockbox Supply: 64.5K");
    expect(tooltip.textContent).not.toContain("Shielded Supply");

    // The other tabs don't use the pools and still work.
    fireEvent.click(screen.getByRole("button", { name: "Network Nodes" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps plain counts on the other tabs", async () => {
    const container = await openTab("Network Nodes");
    const tooltip = await hoverChart(container, 700);

    expect(tooltip.textContent).toContain("Total Nodes: 115");
    expect(tooltip.textContent).not.toContain("$");
  });
});
