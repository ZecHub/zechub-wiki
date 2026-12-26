import { createRef } from "react";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import IssuanceChart from "@/components/Charts/Zcash/IssuanceChart";
import { useIssuanceData } from "../useIssuanceData";

const realFetch = globalThis.fetch;
const request = jest.fn();
const rows = Array.from({ length: 8 }, (_, i) => ({
  Date: `2026-01-0${i + 1} 00:00:00`,
  "ZEC Issuance": String(10 + i),
  "Current Inflation (%)": "2.5",
}));

beforeEach(() => {
  globalThis.fetch = request.mockReset();
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

it("replaces a failed request with a retry button that starts a fresh load", async () => {
  request
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementationOnce(() => new Promise(() => {}));
  render(<IssuanceChart chartRef={createRef<HTMLDivElement>()} />);
  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent(/issuance/i);
  expect(screen.queryByRole("status")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(request).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status")).toBeInTheDocument();
});

it("rejects HTTP errors and keeps weekly sampling after a successful retry", async () => {
  request
    .mockResolvedValueOnce({ ok: false, json: async () => rows })
    .mockResolvedValueOnce({ ok: true, json: async () => rows });
  const { result } = renderHook(() => useIssuanceData("/series"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.data).toEqual([]);

  act(() => result.current.retry());
  await waitFor(() => expect(result.current.data).toEqual([
    { date: "2026-01-01", issuance: 10, inflation: 2.5 },
    { date: "2026-01-08", issuance: 17, inflation: 2.5 },
  ]));
});

it("stops loading when the response is not valid JSON", async () => {
  request.mockResolvedValueOnce({
    ok: true,
    json: async () => { throw new SyntaxError("invalid JSON"); },
  });
  const { result } = renderHook(() => useIssuanceData("/series"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.data).toEqual([]);
});

it("cancels the request when the user leaves the tab", () => {
  request.mockImplementationOnce(() => new Promise(() => {}));
  const { unmount } = renderHook(() => useIssuanceData("/series"));
  const signal = request.mock.calls[0][1].signal;
  unmount();
  expect(signal.aborted).toBe(true);
});

