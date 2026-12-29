import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import LinkabilityCheck from "../LinkabilityCheck";
import type { ShieldsPayload } from "@/lib/amilinkable/shields";

const DAY = 86_400;
const HUNDRED_ZEC = 10_000_000_000;
const realFetch = global.fetch;

/** A snapshot with one 100 ZEC deposit per entry, each that many days old. */
function snapshot(agesInDays: number[]): ShieldsPayload {
  const now = Math.floor(Date.now() / 1000);
  return {
    v: 1,
    generatedAt: new Date(now * 1000).toISOString(),
    tipHeight: 3_719_445,
    windowDays: 30,
    baseTime: now,
    pools: ["ironwood"],
    rows: agesInDays.map((age, i) => [-age * DAY, HUNDRED_ZEC, 0, i.toString(16).padStart(12, "0")]),
  };
}

async function check(agesInDays: number[]) {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => snapshot(agesInDays) }) as unknown as typeof fetch;
  render(<LinkabilityCheck />);
  fireEvent.change(screen.getByLabelText("Amount you plan to withdraw"), { target: { value: "100" } });
  const button = await screen.findByRole("button", { name: "Check linkability" });
  await act(async () => {
    fireEvent.click(button);
  });
}

afterEach(() => {
  global.fetch = realFetch;
});

describe("LinkabilityCheck headline", () => {
  it.each([3, 4, 9])("does not call %i older deposits a crowd", async (count) => {
    await check(Array.from({ length: count }, (_, i) => 8 + i));

    expect(screen.getByText("Low risk")).toBeInTheDocument();
    expect(screen.getByText(`Only ${count} deposits match this amount, but none in the last 7 days.`)).toBeInTheDocument();
    expect(screen.queryByText(/blends in with many/)).not.toBeInTheDocument();
  });

  it("still says an amount shared by 10 deposits blends in", async () => {
    await check(Array.from({ length: 10 }, (_, i) => 8 + i));

    expect(screen.getByText("Low risk")).toBeInTheDocument();
    expect(screen.getByText("This withdrawal blends in with many recent deposits.")).toBeInTheDocument();
  });

  it.each([
    ["one deposit from yesterday", [1], "This withdrawal may be linkable to a recent deposit."],
    ["one deposit from last week", [8], "This withdrawal may be linkable, though the link is weaker."],
    ["three deposits from yesterday", [1, 1, 1], "This withdrawal may be linkable, though the link is weaker."],
  ])("keeps the warning for %s", async (_name, ages, headline) => {
    await check(ages);

    expect(screen.getByText(headline)).toBeInTheDocument();
  });
});
