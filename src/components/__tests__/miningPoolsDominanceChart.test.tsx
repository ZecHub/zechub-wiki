import { createRef, type ReactElement } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import MiningPoolsDominanceChart from "../Charts/Zcash/MiningPoolsDominanceChart";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({}) }));

// Give Recharts a viewport in JSDOM.
jest.mock("recharts", () => {
  const charts = jest.requireActual("recharts");
  const react = jest.requireActual("react");
  return {
    ...charts,
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      react.cloneElement(children, { width: 800, height: 400 }),
  };
});

function response(range: string, name: string): Response {
  return {
    ok: true,
    json: async () => ({
      range,
      slug: null,
      buckets: [
        {
          timestamp: Date.UTC(2026, 0, 1) / 1000,
          total_blocks: 10,
          pools: [{ pool_name: name, block_count: 10, share_percentage: 100 }],
        },
      ],
    }),
  } as Response;
}

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

it("keeps the selected range when an earlier request settles late", async () => {
  let finishOld!: (value: Response) => void;
  const old = new Promise<Response>((resolve) => {
    finishOld = resolve;
  });
  global.fetch = jest.fn()
    .mockReturnValueOnce(old)
    .mockResolvedValueOnce(response("1w", "Weekly pool"));
  render(<MiningPoolsDominanceChart chartRef={createRef()} />);
  const range = screen.getByRole("combobox");
  fireEvent.change(range, { target: { value: "1w" } });
  await screen.findAllByText("Weekly pool");
  await act(async () => {
    finishOld(response("3m", "Quarterly pool"));
  });
  expect(range).toHaveValue("1w");
  expect(screen.queryAllByText("Quarterly pool")).toHaveLength(0);
  expect(screen.getAllByText("Weekly pool").length).toBeGreaterThan(0);
});

it("does not report empty data when a previous request aborts", async () => {
  let finishWeek!: (value: Response) => void;
  global.fetch = jest.fn()
    .mockImplementationOnce((_, { signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
    )
    .mockReturnValueOnce(new Promise<Response>((resolve) => {
      finishWeek = resolve;
    }));
  render(<MiningPoolsDominanceChart chartRef={createRef()} />);
  await act(async () => {
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "1w" } });
  });
  expect(screen.queryByText("No mining pool data available.")).toBeNull();
  await act(async () => {
    finishWeek(response("1w", "Weekly pool"));
  });
  expect(await screen.findByText("Weekly pool")).toBeInTheDocument();
});
