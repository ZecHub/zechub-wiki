import { createRef, type ComponentType, type ReactElement, type RefObject } from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import DifficultyChart from "../Charts/Zcash/DifficultyChart";
import NetworkSolpsChart from "../Charts/Zcash/NetworkSolpsChart";

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest
      .requireActual("react")
      .cloneElement(children, { width: 800, height: 400 }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

// Real samples from public/data/zcash. The last two share a month.
const files: Record<string, unknown> = {
  "/data/zcash/networksolps.json": [
    { Date: "11/28/2026", Networksolps: 34830305920 },
    { Date: "12/10/2026", Networksolps: 37757531966 },
    { Date: "12/12/2026", Networksolps: 42029091673 },
  ],
  "/data/zcash/difficulty.json": [
    { Date: "11/30/2026", Difficulty: "117525469.57661268" },
    { Date: "12/09/2026", Difficulty: "110713492.24020441" },
    { Date: "12/12/2026", Difficulty: "119115393.66229264" },
  ],
};

type Chart = ComponentType<{ chartRef: RefObject<HTMLDivElement | null> }>;

async function tooltipAt(Chart: Chart, clientX: number) {
  const { container } = render(
    <Chart chartRef={createRef<HTMLDivElement>()} />,
  );
  await waitFor(() =>
    expect(container.querySelector(".recharts-area-curve")).not.toBeNull(),
  );
  await act(async () => {
    fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
      clientX,
      clientY: 200,
    });
  });
  return waitFor(() => {
    const text = container.querySelector(
      ".recharts-tooltip-wrapper",
    )?.textContent;
    expect(text).toContain("2026");
    return text!;
  });
}

describe("mining chart tooltips", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn(async (input) => {
      const data = files[String(input)];
      if (!data) throw new Error(`Unexpected fetch: ${input}`);
      return { ok: true, json: async () => data };
    }) as jest.Mock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("groups the digits of a Network Solps value", async () => {
    expect(await tooltipAt(NetworkSolpsChart, 780)).toContain("42,029,091,673");
  });

  it("shows the sample day for Network Solps", async () => {
    expect(await tooltipAt(NetworkSolpsChart, 430)).toContain("Dec 10, 2026");
    expect(await tooltipAt(NetworkSolpsChart, 780)).toContain("Dec 12, 2026");
  });

  it("shows the sample day for Difficulty", async () => {
    expect(await tooltipAt(DifficultyChart, 430)).toContain("Dec 9, 2026");
    expect(await tooltipAt(DifficultyChart, 780)).toContain("Dec 12, 2026");
  });
});
