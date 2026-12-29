import { act, fireEvent, render, screen } from "@testing-library/react";
import NetworkUpgradesChart from "../Charts/Zcash/NetworkUpgradesChart";

const mainnetPayload = {
  lastUpdated: "2026-12-20",
  upgrades: [
    { id: "m1", name: "MainnetUpgrade", activationHeight: 1000, status: "pending" },
  ],
};

const testnetPayload = [
  { id: "t1", name: "TestnetUpgrade", activationHeight: 2000, status: "pending" },
];

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState(null, "", "/");
});

describe("NetworkUpgradesChart with shared ?network= param", () => {
  it("loads testnet upgrades directly when ?network=testnet is in the URL", async () => {
    window.history.replaceState(null, "", "/dashboard?network=testnet");
    global.fetch = jest.fn(async (input) => ({
      ok: true,
      json: async () =>
        String(input).includes("testnet") ? testnetPayload : mainnetPayload,
    })) as jest.Mock;

    render(<NetworkUpgradesChart />);

    expect(await screen.findByText("TestnetUpgrade")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "/data/zcash/network_upgrades_testnet.json",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("refetches on toggle and popstate, and clears lastUpdated for array responses", async () => {
    global.fetch = jest.fn(async (input) => ({
      ok: true,
      json: async () =>
        String(input).includes("testnet") ? testnetPayload : mainnetPayload,
    })) as jest.Mock;

    render(<NetworkUpgradesChart />);

    expect(await screen.findByText("MainnetUpgrade")).toBeInTheDocument();
    expect(screen.getByText("Last updated: 2026-12-20")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Testnet" }));
    expect(window.location.search).toBe("?network=testnet");
    expect(await screen.findByText("TestnetUpgrade")).toBeInTheDocument();
    expect(screen.queryByText("MainnetUpgrade")).not.toBeInTheDocument();
    expect(screen.queryByText("Last updated: 2026-12-20")).not.toBeInTheDocument();

    act(() => {
      window.history.replaceState(null, "", "/dashboard");
      window.dispatchEvent(new Event("popstate"));
    });
    expect(await screen.findByText("MainnetUpgrade")).toBeInTheDocument();
  });

  it("clears previous network rows on fetch failure and ignores a late aborted response", async () => {
    let resolveMainnet!: (value: Response) => void;
    const mainnetPromise = new Promise<Response>((resolve) => {
      resolveMainnet = resolve;
    });

    global.fetch = jest.fn((input) => {
      if (String(input).includes("testnet")) {
        return Promise.resolve({
          ok: true,
          json: async () => testnetPayload,
        } as Response);
      }
      return mainnetPromise;
    }) as jest.Mock;

    render(<NetworkUpgradesChart />);
    fireEvent.click(screen.getByRole("button", { name: "Testnet" }));
    expect(await screen.findByText("TestnetUpgrade")).toBeInTheDocument();

    await act(async () => {
      resolveMainnet({
        ok: true,
        json: async () => mainnetPayload,
      } as Response);
    });
    expect(screen.getByText("TestnetUpgrade")).toBeInTheDocument();
    expect(screen.queryByText("MainnetUpgrade")).not.toBeInTheDocument();

    global.fetch = jest.fn(async () => ({ ok: false, status: 503 })) as jest.Mock;
    fireEvent.click(screen.getByRole("button", { name: "Mainnet" }));

    expect(await screen.findByText(/Failed to load mainnet data/)).toBeInTheDocument();
    expect(screen.queryByText("TestnetUpgrade")).not.toBeInTheDocument();
  });
});
