import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import LinkabilityCheck from "../LinkabilityCheck";
import type { RecentRow } from "@/lib/amilinkable/recent";
import type { ShieldsPayload } from "@/lib/amilinkable/shields";

const START = 1_800_000_000; // unix seconds: 15 Jan 2027 08:00:00 UTC
const MINUTE = 60;
const realFetch = global.fetch;
let now = START;

/** The 30-day list, 40 minutes old: one deposit of 3 ZEC, nothing newer. */
const list: ShieldsPayload = {
  v: 1,
  generatedAt: new Date((START - 40 * MINUTE) * 1000).toISOString(),
  tipHeight: 3_722_000,
  windowDays: 30,
  baseTime: START - 41 * MINUTE,
  pools: ["ironwood"],
  rows: [[0, 300_000_000, 0, "111111111111"]],
};
const newDeposit = (time: number): RecentRow => [time, 723_400_000, "ironwood", "222222222222"];
const recent = (rows: RecentRow[]) => ({ v: 1, since: now - 180 * MINUTE, rows });
const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });
/** A server that never answers. Like a real request, it only ends when its signal says so. */
const hang = (init?: RequestInit) => new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("timed out"))));

let newest: (init?: RequestInit) => unknown;
let older: (init?: RequestInit) => unknown;
let current = list;
const calls = (path: string) => (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === path).length;

beforeEach(() => {
  now = START;
  current = list;
  jest.spyOn(Date, "now").mockImplementation(() => now * 1000);
  newest = () => answer(recent([]));
  older = () => answer(current);
  global.fetch = jest.fn(async (url: string, init?: RequestInit) => (url === "/api/amilinkable/shields" ? older(init) : newest(init))) as unknown as typeof fetch;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  global.fetch = realFetch;
});

async function check(amount: string) {
  fireEvent.change(screen.getByLabelText("Amount you plan to withdraw"), { target: { value: amount } });
  const button = await screen.findByRole("button", { name: "Check linkability" });
  await act(async () => {
    fireEvent.click(button);
  });
}

const wait = (seconds: number) => act(() => jest.advanceTimersByTimeAsync(seconds * 1000));

describe("LinkabilityCheck deposits", () => {
  it("counts a deposit made two minutes ago, which the 30-day list does not have yet", async () => {
    newest = () => answer(recent([newDeposit(now - 2 * MINUTE)]));
    render(<LinkabilityCheck />);
    await check("7.234");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(screen.getByText(/^2 deposits in the last 30 days, up to 15 Jan 2027 07:58 UTC\./)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("looks for new deposits again at every check, but not twice within seconds", async () => {
    render(<LinkabilityCheck />);
    await check("7.234");
    expect(await screen.findByText("No recent deposit matches this amount.")).toBeInTheDocument();
    expect(calls("/api/zecblock/deposits")).toBe(1);

    now += 5 * MINUTE;
    newest = () => answer(recent([newDeposit(now - MINUTE)]));
    await check("7.234");
    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(calls("/api/zecblock/deposits")).toBe(2);
    expect(calls("/api/amilinkable/shields")).toBe(1);
  });

  it.each([
    ["does not answer", () => Promise.reject(new Error("offline"))],
    ["answers with an error", () => answer({ error: "ZecBlock did not send the newest deposits." }, false)],
    ["answers something else", () => answer(list)],
  ])("still checks, and says what is missing, when the second source %s", async (_name, failing) => {
    newest = failing;
    render(<LinkabilityCheck />);
    await check("3");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 41 minutes ago (15 Jan 2027 07:19 UTC)");
    expect(calls("/api/amilinkable/shields")).toBe(1);
  });

  it("keeps what it had when a later check cannot reach the second source", async () => {
    newest = () => answer(recent([newDeposit(now - 2 * MINUTE)]));
    render(<LinkabilityCheck />);
    await check("7.234");
    now += 5 * MINUTE;
    newest = () => Promise.reject(new Error("offline"));
    await check("7.234");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 7 minutes ago (15 Jan 2027 07:58 UTC)");
  });

  it("loads the 30-day list again in a tab that was open for hours", async () => {
    render(<LinkabilityCheck />);
    await check("7.234");
    now += 5 * 60 * MINUTE;
    current = { ...list, baseTime: now - 20 * MINUTE, rows: [[0, 723_400_000, 0, "333333333333"]] };
    await check("7.234");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(calls("/api/amilinkable/shields")).toBe(2);
    expect(screen.queryByText(/newest deposits can't be loaded/)).not.toBeInTheDocument();
  });

  it("does so without the second source too, but not at every check", async () => {
    render(<LinkabilityCheck />);
    await check("7.234");
    now += 5 * 60 * MINUTE;
    newest = () => Promise.reject(new Error("offline"));
    current = { ...list, baseTime: now - 20 * MINUTE, rows: [[0, 723_400_000, 0, "333333333333"]] };
    await check("7.234");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 20 minutes ago (15 Jan 2027 12:40 UTC)");
    expect(calls("/api/amilinkable/shields")).toBe(2);

    now += 4 * MINUTE;
    await check("7.234");
    expect(calls("/api/amilinkable/shields")).toBe(2);
    now += MINUTE;
    await check("7.234");
    expect(calls("/api/amilinkable/shields")).toBe(3);
  });

  it("stops waiting for a second source that never answers", async () => {
    jest.useFakeTimers({ doNotFake: ["Date"] });
    newest = hang;
    render(<LinkabilityCheck />);
    await wait(9);
    expect(screen.getByRole("button", { name: "Loading recent deposits…" })).toBeDisabled();
    await wait(1);
    await check("3");
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
    await wait(10);

    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 41 minutes ago (15 Jan 2027 07:19 UTC)");
  });

  it("keeps the list it has when a new one never comes", async () => {
    jest.useFakeTimers({ doNotFake: ["Date"] });
    render(<LinkabilityCheck />);
    await check("7.234");
    now += 5 * 60 * MINUTE;
    older = hang;
    await check("3");
    await wait(10);

    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 6 hours ago (15 Jan 2027 07:19 UTC)");
  });

  it("takes the old verdict away while the next amount is being checked", async () => {
    render(<LinkabilityCheck />);
    await check("7.234");
    expect(screen.getByText("Low risk")).toBeInTheDocument();
    now += 5 * MINUTE;
    let send = () => {};
    newest = () => new Promise((resolve) => (send = () => resolve(answer(recent([])))));
    await check("3");
    expect(screen.queryByText("Low risk")).not.toBeInTheDocument();
    await act(async () => send());
    expect(screen.getByText("High risk")).toBeInTheDocument();
  });

  it("says how old its deposits are when the list itself has stopped", async () => {
    render(<LinkabilityCheck />);
    await check("7.234");
    now += 5 * 60 * MINUTE;
    await check("3");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("only knows deposits up to 6 hours ago (15 Jan 2027 07:19 UTC)");
  });

  it("is not fooled by a device clock that runs behind", async () => {
    const real = now;
    newest = () => answer({ v: 1, since: real - 180 * MINUTE, rows: [newDeposit(real - 2 * MINUTE)] });
    now -= 10 * MINUTE;
    render(<LinkabilityCheck />);
    await check("7.234");

    expect(await screen.findByText("High risk")).toBeInTheDocument();
  });
});
