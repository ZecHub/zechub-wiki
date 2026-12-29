import { createRef, type ReactElement } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import BlockFeesChart from "../Charts/Zcash/BlockFeesChart";
import type { BlockFees } from "@/lib/chart/types";

// Give the real Recharts ResponsiveContainer fixed dimensions in JSDOM.
jest.mock("recharts", () => {
  const actual = jest.requireActual("recharts");
  const React = jest.requireActual("react");
  return {
    ...actual,
    ResponsiveContainer: (props: { children: ReactElement }) =>
      React.createElement(actual.ResponsiveContainer, {
        ...props,
        width: 800,
        height: 400,
        initialDimension: { width: 800, height: 400 },
      }),
  };
});

function mockMatchMedia(mobile: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: mobile && query.includes("640px"),
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

const realBlockFees: BlockFees[] = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), "public/data/zcash/blockFeesZEC.json"),
    "utf8",
  ),
);

const multiYearFixture: BlockFees[] = [
  { Date: "12/03/2019", Block: 648_992, Fees: 0.0001, TxCount: 4 },
  { Date: "12/11/2019", Block: 653_600, Fees: 0.0002, TxCount: 5 },
  { Date: "12/15/2019", Block: 658_000, Fees: 0.0003, TxCount: 6 },
  { Date: "06/01/2025", Block: 2_900_000, Fees: 0.0004, TxCount: 7 },
  { Date: "12/01/2025", Block: 3_150_000, Fees: 0.0005, TxCount: 8 },
  { Date: "01/01/2026", Block: 3_189_152, Fees: 0.0006, TxCount: 8 },
  {
    Date: "11/06/2026",
    Block: 3_543_968,
    Fees: 0.00003,
    MinerFees: 0.000012,
    NsmContribution: 0.000018,
    TxCount: 2,
  },
  {
    Date: "11/07/2026",
    Block: 3_544_736,
    Fees: 0.0021,
    MinerFees: 0.00084,
    NsmContribution: 0.00126,
    TxCount: 12,
  },
  {
    Date: "01/05/2027",
    Block: 3_750_000,
    Fees: 0.001,
    MinerFees: 0.0004,
    NsmContribution: 0.0006,
    TxCount: 5,
  },
  {
    Date: "01/10/2027",
    Block: 3_760_000,
    Fees: 0.0015,
    MinerFees: 0.0006,
    NsmContribution: 0.0009,
    TxCount: 6,
  },
];

function refLineStrokes(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll(".recharts-reference-line-line"),
  ).map((el) => el.getAttribute("stroke") ?? "");
}

function axisTickTexts(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll(".recharts-cartesian-axis-tick-value"),
  ).map((el) => el.textContent ?? "");
}

describe("BlockFeesChart", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("renders both Blossom and NU7 reference lines on mobile even when downsampling drops exact block 653600", async () => {
    mockMatchMedia(true);
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => realBlockFees,
    })) as jest.Mock;

    const { container } = render(
      <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
    );
    await waitFor(() =>
      expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
    );

    const strokes = refLineStrokes(container);
    expect(strokes).toContain("#64748b"); // Blossom
    expect(strokes).toContain("#a855f7"); // NU7
    expect(screen.getByText("Blossom")).toBeInTheDocument();
    expect(screen.getByText("NU7")).toBeInTheDocument();
  });

  it("retains the latest block after downsampling on real data", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => realBlockFees,
    })) as jest.Mock;

    const { container } = render(
      <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
    );
    await waitFor(() =>
      expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
    );

    const latest = realBlockFees[realBlockFees.length - 1];
    await act(async () => {
      fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
        clientX: 792,
        clientY: 200,
      });
    });

    await waitFor(() => {
      const tooltip = container.querySelector(".recharts-tooltip-wrapper");
      expect(tooltip?.textContent).toContain(`Block ${latest.Block}`);
    });
  });

  it("fills both Miner (40%) and NSM (60%) areas on the log Y-axis and shows split zats in the tooltip", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => realBlockFees,
    })) as jest.Mock;

    const { container } = render(
      <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
    );
    await waitFor(() =>
      expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
    );

    fireEvent.click(screen.getByRole("button", { name: "NSM visualized" }));
    await waitFor(() =>
      expect(screen.getByText("Miner (40%)")).toBeInTheDocument(),
    );

    const areaPaths = Array.from(
      container.querySelectorAll(".recharts-area-area"),
    ).map((el) => ({
      fill: el.getAttribute("fill"),
      d: el.getAttribute("d") ?? "",
    }));

    expect(areaPaths).toHaveLength(2);
    const minerArea = areaPaths.find((p) => p.fill === "#22d3ee");
    const nsmArea = areaPaths.find((p) => p.fill === "#a855f7");
    expect(minerArea?.d).toMatch(/^M[\d.]+,[\d.]+/);
    expect(nsmArea?.d).toMatch(/^M[\d.]+,[\d.]+/);
    expect(minerArea?.d).not.toContain("NaN");
    expect(nsmArea?.d).not.toContain("NaN");

    // Hover the first post-NU7 block (3543968: 3,000 zats = 1,200 miner + 1,800 NSM).
    await act(async () => {
      fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
        clientX: 56,
        clientY: 200,
      });
    });

    await waitFor(() => {
      const text =
        container.querySelector(".recharts-tooltip-wrapper")?.textContent ?? "";
      expect(text).toContain("Block 3543968");
      expect(text).toContain(`Raw${(3000).toLocaleString()} zats`);
      expect(text).toContain(`Miner (40%)${(1200).toLocaleString()} zats`);
      expect(text).toContain(`NSM (60%)${(1800).toLocaleString()} zats`);
    });
  });

  it("filters by year in NSM visualized mode, limits year options to post-NU7 years, and resets incompatible years", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => multiYearFixture,
    })) as jest.Mock;

    const { container } = render(
      <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
    );
    await waitFor(() =>
      expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
    );

    const yearSelect = screen.getByLabelText("Year:") as HTMLSelectElement;
    expect(Array.from(yearSelect.options).map((o) => o.value)).toEqual([
      "all",
      "2027",
      "2026",
      "2025",
      "2019",
    ]);

    // Select a pre-NU7 year, then switch to NSM visualized: should reset to All
    // and only list years with post-NU7 blocks.
    fireEvent.change(yearSelect, { target: { value: "2025" } });
    expect(yearSelect.value).toBe("2025");

    fireEvent.click(screen.getByRole("button", { name: "NSM visualized" }));
    await waitFor(() =>
      expect(screen.getByText("Miner (40%)")).toBeInTheDocument(),
    );

    expect(yearSelect.value).toBe("all");
    expect(Array.from(yearSelect.options).map((o) => o.value)).toEqual([
      "all",
      "2027",
      "2026",
    ]);

    // Filtering NSM visualized to 2027 keeps only 2027 blocks and hides the NU7 line.
    fireEvent.change(yearSelect, { target: { value: "2027" } });
    await waitFor(() => {
      const ticks = axisTickTexts(container);
      expect(ticks).toContain("3750000");
      expect(ticks).not.toContain("3543968");
    });
    expect(refLineStrokes(container)).toEqual([]);
    expect(screen.queryByText("NU7")).not.toBeInTheDocument();

    // Filtering NSM visualized to 2026 shows 2026 post-NU7 blocks and the NU7 line.
    fireEvent.change(yearSelect, { target: { value: "2026" } });
    await waitFor(() => {
      const ticks = axisTickTexts(container);
      expect(ticks).toContain("3543968");
      expect(ticks).not.toContain("3750000");
    });
    expect(refLineStrokes(container)).toEqual(["#a855f7"]);
    expect(screen.getByText("NU7")).toBeInTheDocument();
  });

  it("shows Blossom and NU7 reference lines and legend entries only when the selected year spans them", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => multiYearFixture,
    })) as jest.Mock;

    const { container } = render(
      <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
    );
    await waitFor(() =>
      expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
    );

    const yearSelect = screen.getByLabelText("Year:") as HTMLSelectElement;

    // 2019 spans Blossom only.
    fireEvent.change(yearSelect, { target: { value: "2019" } });
    await waitFor(() => {
      expect(refLineStrokes(container)).toEqual(["#64748b"]);
    });
    expect(screen.getByText("Blossom")).toBeInTheDocument();
    expect(screen.queryByText("NU7")).not.toBeInTheDocument();

    // 2025 spans neither upgrade.
    fireEvent.change(yearSelect, { target: { value: "2025" } });
    await waitFor(() => {
      expect(refLineStrokes(container)).toEqual([]);
    });
    expect(screen.queryByText("Blossom")).not.toBeInTheDocument();
    expect(screen.queryByText("NU7")).not.toBeInTheDocument();

    // 2026 spans NU7 only.
    fireEvent.change(yearSelect, { target: { value: "2026" } });
    await waitFor(() => {
      expect(refLineStrokes(container)).toEqual(["#a855f7"]);
    });
    expect(screen.queryByText("Blossom")).not.toBeInTheDocument();
    expect(screen.getByText("NU7")).toBeInTheDocument();

    // 2027 is strictly after NU7, so neither line renders.
    fireEvent.change(yearSelect, { target: { value: "2027" } });
    await waitFor(() => {
      expect(refLineStrokes(container)).toEqual([]);
    });
    expect(screen.queryByText("Blossom")).not.toBeInTheDocument();
    expect(screen.queryByText("NU7")).not.toBeInTheDocument();
  });

  it("ignores aborted fetches without clearing state or throwing on unmount", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    let resolveFetch!: (value: unknown) => void;
    global.fetch = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise((resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
          resolveFetch = resolve;
        }),
    ) as jest.Mock;

    try {
      const { unmount } = render(
        <BlockFeesChart chartRef={createRef<HTMLDivElement>()} />,
      );
      unmount();
      resolveFetch({ ok: true, json: async () => multiYearFixture });
      await act(async () => {
        await Promise.resolve();
      });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
