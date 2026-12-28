import type { ReactElement } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ChainStatePage from "@/components/Charts/Zcash/ChainState/ChainStatePage";

// JSDOM has no layout measurements; give the charts a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest.requireActual("react").cloneElement(children, { width: 800, height: 400 }),
}));

const counts = {
  expiry: { total: 20, zero: 6, nonzero: 14, pre_overwinter: 4, zero_fraction: 0.3 },
  counts: { blocks: 576, txs: 24 },
  shielded: { sapling_spends: 0, sapling_outputs: 0, orchard_actions: 0, ironwood_actions: 0, sprout_joinsplits: 0 },
  types: {
    v1: 3, v2: 1, v3: 0, v4: 20, v5: 0, v6: 0, other: 0, coinbase: 576, user: 24,
    fully_shielded: 0, mixed: 0, transparent_only: 24, shielded_coinbase: 1, transparent_coinbase: 575,
  },
  addresses: { unique_receivers: 1, total_receiving_outputs: 1 },
  blocks: { blocks: 576, total_txs: 24, avg_txs_per_block: 1, max_txs_per_block: 1 },
  locktime: { nonzero: 0, zero: 24, high_sequence: 24 },
  spends: {
    indexer_populated: true, probed: 0, outpoint_hits: 0, sapling_nullifier_hits: 0,
    orchard_nullifier_hits: 0, ironwood_nullifier_hits: 0, sprout_nullifier_hits: 0,
  },
};
const scan = {
  ...counts,
  // The scan counts value that enters a pool as negative.
  shielded_coinbases: [{
    height: 500, sapling_outputs: 0, orchard_actions: 0, ironwood_actions: 1,
    sapling_value_balance: 0, orchard_value_balance: 0, ironwood_value_balance: -41666668,
  }],
  per_day: [{ day: 0, start: 0, end: 575, ...counts }],
};

const originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => scan })) as jest.Mock;
});
afterEach(() => {
  global.fetch = originalFetch;
});

async function openChart(id: string) {
  render(<ChainStatePage />);
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: id } });
}

async function checkBlock(height: string) {
  await openChart("shielded_cb");
  fireEvent.change(screen.getByPlaceholderText("Block height"), { target: { value: height } });
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
}

describe("Chain State page", () => {
  it("doesn't call a block transparent when the data ends before it", async () => {
    await checkBlock("576");

    expect(screen.getByText("Block 576 isn't in this data yet. It ends at block 575.")).toBeInTheDocument();
    expect(screen.queryByText(/no shielded outputs/)).not.toBeInTheDocument();
  });

  it("still knows the last block of the data", async () => {
    await checkBlock("575");

    expect(screen.getByText("Transparent coinbase (no shielded outputs)")).toBeInTheDocument();
  });

  it("shows a reward without a minus sign", async () => {
    await checkBlock("500");

    expect(screen.getByText("Ironwood (1 actions, 0.4167 ZEC)")).toBeInTheDocument();
  });

  it("doesn't offer a number of unspent notes, which nobody can count from outside", async () => {
    await openChart("txs");

    expect(screen.queryByRole("option", { name: "Unspent notes" })).not.toBeInTheDocument();
  });

  it("names Sprout's two directions the way the chart draws them", async () => {
    await openChart("value");
    fireEvent.click(screen.getByRole("button", { name: "i" }));

    expect(screen.getByText(/vpub_old \(entered\) and vpub_new \(left\)/)).toBeInTheDocument();
  });
});
