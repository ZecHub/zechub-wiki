import { createRef, type ReactElement } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import TransactionsSummaryChart from "../Charts/Zcash/TransactionSummaryChart";
import { blockHeightToWeek } from "@/lib/chart/helpers";

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest
      .requireActual("react")
      .cloneElement(children, { width: 800, height: 400 }),
}));

// flowbite-react pulls in an ESM-only dependency that Jest does not transform;
// the chart container only needs its loading spinner.

// Same shape as public/data/zcash/transaction_summary.json. The chart plots
// every 8,064th block plus the latest sample (25,000 here).
const sample = (height: number, sapling: number) => ({
  height,
  sapling,
  sapling_filter: sapling,
  orchard: 0,
  orchard_filter: 0,
  ironwood: 0,
  ironwood_filter: 0,
  transactions: sapling,
  transactions_filter: sapling,
});
const transactionSummary = [
  sample(8064, 1000),
  sample(16128, 10),
  sample(24192, 20),
  sample(25000, 5000),
];

async function renderChart() {
  const utils = render(
    <TransactionsSummaryChart chartRef={createRef<HTMLDivElement>()} />,
  );
  await waitFor(() =>
    expect(utils.container.querySelector(".recharts-wrapper")).not.toBeNull(),
  );
  return utils;
}

describe("Transactions Summary height range", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn(async (input) => {
      if (String(input) === "/data/zcash/transaction_summary.json") {
        return { ok: true, json: async () => transactionSummary };
      }
      throw new Error(`Unexpected fetch: ${input}`);
    }) as jest.Mock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("does not add blocks below Start Height to the first bar", async () => {
    const { container } = await renderChart();

    fireEvent.change(screen.getByLabelText(/^Start Height/), {
      target: { value: "16000" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /Cumulative/ }));

    // Hover the first bar (#16128).
    await act(async () => {
      fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
        clientX: 150,
        clientY: 200,
      });
    });

    const tooltip = await waitFor(() => {
      const el = container.querySelector(".recharts-tooltip-wrapper");
      expect(el?.textContent).toContain("16128");
      return el!;
    });
    // Only block 16,128 is in range; the 1,000 txs at 8,064 are not.
    expect(tooltip.textContent).toMatch(/Sapling Filter : 10(?!\d)/);
  });

  it.each([
    ["cumulative", false],
    ["per-period", true],
  ])(
    "does not plot the latest sample past End Height (%s)",
    async (_, uncheckCumulative) => {
      await renderChart();

      if (uncheckCumulative) {
        fireEvent.click(screen.getByRole("checkbox", { name: /Cumulative/ }));
      }
      expect(await screen.findByText("#25000")).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/^End Height/), {
        target: { value: "20000" },
      });

      await waitFor(() =>
        expect(screen.queryByText("#25000")).not.toBeInTheDocument(),
      );
      expect(screen.getByText("#16128")).toBeInTheDocument();
    },
  );
});

describe("Transactions Summary spam filter in the per-period bars", () => {
  const originalFetch = global.fetch;
  // 60,000 Sapling transactions in the week, 7,000 of them left once known
  // spam is removed. The *_filter fields hold the count that is left.
  const rows = [
    sample(8064, 1000),
    { ...sample(16128, 60000), sapling_filter: 7000, transactions_filter: 7000 },
    sample(24192, 20),
  ];

  beforeEach(() => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => rows,
    })) as jest.Mock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("shows the count without spam, and the full count when unticked", async () => {
    const { container } = await renderChart();
    fireEvent.click(screen.getByRole("checkbox", { name: /Cumulative/ }));

    const hoverSecondBar = async (expected: RegExp) => {
      await act(async () => {
        fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
          clientX: 430,
          clientY: 200,
        });
      });
      return waitFor(() => {
        const el = container.querySelector(".recharts-tooltip-wrapper");
        expect(el?.textContent).toContain("16128");
        expect(el?.textContent).toMatch(expected);
        return el!.textContent;
      });
    };

    const filtered = await hoverSecondBar(/Sapling Filter : 7000(?!\d)/);
    // The full count must not be stacked on top of the filtered one.
    expect(filtered).not.toMatch(/Sapling : /);

    fireEvent.click(screen.getByRole("checkbox", { name: /Filter Spam/ }));
    const unfiltered = await hoverSecondBar(/Sapling : 60000(?!\d)/);
    expect(unfiltered).not.toMatch(/Sapling Filter/);
  });
});

// NU7 (ZIP 259) activated at 3,543,405 and cut the target block spacing from
// 75 s to 25 s (ZIP 218): a week is 8,064 blocks before and 24,192 after.
describe("blockHeightToWeek", () => {
  it("counts 8,064-block weeks before NU7", () => {
    expect(blockHeightToWeek(8_063)).toBe(0);
    expect(blockHeightToWeek(8_064)).toBe(1);
    expect(blockHeightToWeek(3_540_096)).toBe(439);
    expect(blockHeightToWeek(3_540_096 - 1)).toBe(438);
  });

  it("counts 24,192-block weeks after NU7", () => {
    const start = 3_557_670; // first week boundary after NU7
    expect(blockHeightToWeek(start)).toBe(440);
    expect(blockHeightToWeek(start + 24_191)).toBe(440);
    expect(blockHeightToWeek(start + 24_192)).toBe(441);
    expect(blockHeightToWeek(start + 10 * 24_192)).toBe(450);
  });

  it("gives the week that straddles NU7 a full week of target time", () => {
    // 3,309 blocks at 75 s + 14,265 blocks at 25 s = 604,800 s.
    expect(blockHeightToWeek(3_543_404)).toBe(439);
    expect(blockHeightToWeek(3_543_405)).toBe(439);
    expect(blockHeightToWeek(3_557_669)).toBe(439);
    expect(blockHeightToWeek(3_557_670)).toBe(440);
  });
});

describe("Transactions Summary bars around NU7", () => {
  const originalFetch = global.fetch;
  // One sample every 1,152 blocks, like transaction_summary.json.
  const rows = Array.from({ length: 67 }, (_, i) =>
    sample(3_532_032 + i * 1_152, 100),
  );

  beforeEach(() => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => rows,
    })) as jest.Mock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it.each(["cumulative", "per-period"])(
    "keeps the last sample when the selection lies within one week (%s)",
    async (mode) => {
      const { container } = await renderChart();
      fireEvent.change(screen.getByLabelText(/^Start Height/), {
        target: { value: "3541000" },
      });
      fireEvent.change(screen.getByLabelText(/^End Height/), {
        target: { value: "3545000" },
      });
      if (mode === "per-period") {
        fireEvent.click(screen.getByRole("checkbox", { name: /Cumulative/ }));
      }

      // Four samples, all between the weekly ticks at 3540096 and 3558528.
      await waitFor(() => {
        const ticks = container.querySelectorAll(".recharts-xAxis-tick-labels tspan");
        expect([...ticks].map((el) => el.textContent)).toEqual(["#3544704"]);
      });

      if (mode === "per-period") {
        await act(async () => {
          fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
            clientX: 400,
            clientY: 200,
          });
        });
        await waitFor(() =>
          expect(
            container.querySelector(".recharts-tooltip-wrapper"),
          ).toHaveTextContent(/Sapling Filter : 400(?!\d)/),
        );
      }
    },
  );

  it("plots one bar per week of target block time", async () => {
    const { container } = await renderChart();
    fireEvent.click(screen.getByRole("checkbox", { name: /Cumulative/ }));
    await screen.findByText("#3608064");

    const plotted = [
      ...container.querySelectorAll(".recharts-xAxis-tick-labels tspan"),
    ].map((el) => el.textContent);
    expect(plotted).toEqual([
      "#3532032",
      "#3540096", // last week before NU7
      "#3558528", // week straddling NU7 (3,543,405)
      "#3582720", // 24,192 blocks later
      "#3606912",
      "#3608064", // latest sample
    ]);
  });
});
