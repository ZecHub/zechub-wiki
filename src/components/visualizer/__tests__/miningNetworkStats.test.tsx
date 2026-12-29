import { act, render, screen } from "@testing-library/react";
import { Mining } from "../blockchain-foundation/Mining";
import { STAGES, StageContent } from "../MiningHalo/MiningHaloContent";

const responses: Record<string, unknown> = {
  "/api/blockchain-data": { data: { blocks: 3726449 } },
  "/api/mining-history?range=1w": {
    range: "1w",
    buckets: [{ avg_network_hashrate_gsols: 41.9 }, { avg_network_hashrate_gsols: 43.47 }],
  },
  "/api/mining-pools?interval=24h": {
    interval: "24h",
    total_blocks: 3457,
    pools: [
      { pool_name: "Foundry", block_count: 1053, share_percentage: 30.46 },
      { pool_name: "ViaBTC", block_count: 961, share_percentage: 27.8 },
      { pool_name: "F2Pool", block_count: 466, share_percentage: 13.48 },
      { pool_name: "Luxor", block_count: 340, share_percentage: 9.84 },
      { pool_name: "Antpool", block_count: 173, share_percentage: 5 },
    ],
  },
};

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

const networkStats = STAGES.find((stage) => stage.type === "network-stats")!;

describe("Mining visualizer network stats", () => {
  it("shows the height, hashrate and pools the site's API returns", async () => {
    global.fetch = jest.fn(async (url: string) => ({
      ok: true,
      json: async () => responses[url],
    })) as unknown as typeof fetch;
    render(<StageContent stage={networkStats} isAnimating={false} />);

    expect(await screen.findByText("3,726,449")).toBeInTheDocument();
    expect(await screen.findByText("43.5")).toBeInTheDocument();
    expect(await screen.findByText("Foundry")).toBeInTheDocument();
    expect(screen.getByText("30.5%")).toBeInTheDocument();
    expect(screen.getByText("Others")).toBeInTheDocument();
    expect(screen.getByText("18.4%")).toBeInTheDocument();
  });

  it("shows no invented numbers when the API is down", async () => {
    global.fetch = jest.fn(async () => ({ ok: false })) as unknown as typeof fetch;
    render(<StageContent stage={networkStats} isAnimating={false} />);

    // Let the failed requests settle first: the dashes are also the loading state.
    await act(async () => {});
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.queryByText("Others")).not.toBeInTheDocument();
  });
});

it("does not call Equihash ASIC-resistant", () => {
  const equihash = STAGES.find((stage) => stage.type === "equihash")!;
  expect(`${equihash.subtitle} ${equihash.description}`).not.toMatch(/ASIC-resistant/i);

  const { container } = render(<Mining />);
  expect(container).not.toHaveTextContent(/ASIC-resistant/i);
});
