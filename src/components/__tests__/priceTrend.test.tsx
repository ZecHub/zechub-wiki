import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import PriceTrend from "@/components/Charts/PriceTrend";

jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest.requireActual("react").cloneElement(children, { width: 800, height: 400 }),
}));

const originalFetch = global.fetch;

function priceHistory(first: number, last: number) {
  return {
    ok: true,
    json: async () => ({ prices: [[1_798_070_400_000, first], [1_798_156_800_000, last]] }),
  };
}

afterEach(() => {
  global.fetch = originalFetch;
});

it("recovers from a failed request when another range loads", async () => {
  const user = userEvent.setup();
  const next = Promise.withResolvers<ReturnType<typeof priceHistory>>();
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockReturnValueOnce(next.promise);

  render(<PriceTrend />);
  await screen.findByText("Price trend is temporarily unavailable.");
  await user.click(screen.getByRole("button", { name: "30D" }));

  expect(screen.queryByText("Price trend is temporarily unavailable.")).not.toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  await act(async () => { next.resolve(priceHistory(100, 120)); });
  expect(screen.getByText("+20.00% over 30 days")).toBeInTheDocument();
  expect(screen.getByRole("application")).toBeInTheDocument();
  expect(screen.queryByText("Price trend is temporarily unavailable.")).not.toBeInTheDocument();
});

it("does not label the previous series as the selected range while loading", async () => {
  const user = userEvent.setup();
  const next = Promise.withResolvers<ReturnType<typeof priceHistory>>();
  global.fetch = jest.fn()
    .mockResolvedValueOnce(priceHistory(100, 110))
    .mockReturnValueOnce(next.promise);

  render(<PriceTrend />);
  await screen.findByText("+10.00% over 7 days");
  await user.click(screen.getByRole("button", { name: "30D" }));

  expect(screen.queryByText("+10.00% over 30 days")).not.toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  await act(async () => { next.resolve(priceHistory(100, 130)); });
  expect(screen.getByText("+30.00% over 30 days")).toBeInTheDocument();
});

it("ignores a superseded request that finishes while the new range is pending", async () => {
  const user = userEvent.setup();
  const previous = Promise.withResolvers<ReturnType<typeof priceHistory>>();
  const next = Promise.withResolvers<ReturnType<typeof priceHistory>>();
  const fetchMock = jest.fn()
    .mockReturnValueOnce(previous.promise)
    .mockReturnValueOnce(next.promise);
  global.fetch = fetchMock;

  render(<PriceTrend />);
  await user.click(screen.getByRole("button", { name: "30D" }));
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => { previous.resolve(priceHistory(100, 110)); });

  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  expect(screen.queryByText("+10.00% over 30 days")).not.toBeInTheDocument();
  await act(async () => { next.resolve(priceHistory(100, 130)); });
  expect(screen.getByText("+30.00% over 30 days")).toBeInTheDocument();
});
