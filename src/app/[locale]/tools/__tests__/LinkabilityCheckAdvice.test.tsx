import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import LinkabilityCheck from "../LinkabilityCheck";
import type { ShieldsPayload } from "@/lib/amilinkable/shields";

const HOUR = 3_600;
const DAY = 24 * HOUR;
const FIVE_ZEC = 500_000_000;
const realFetch = global.fetch;

/** 39 made-up deposits a little above 5 ZEC; none fits 4.99985 ZEC plus a usual fee. */
const crowd: [number, number][] = Array.from({ length: 39 }, (_, i) => [(i + 1) * 5 * HOUR, FIVE_ZEC + 20_011 + i * 1_013]);

function snapshot(deposits: [ageSeconds: number, amountZat: number][]): ShieldsPayload {
  const now = Math.floor(Date.now() / 1000);
  return {
    v: 1,
    generatedAt: new Date(now * 1000).toISOString(),
    tipHeight: 3_719_445,
    windowDays: 30,
    baseTime: now,
    pools: ["ironwood"],
    rows: deposits.map(([age, amount], i) => [-age, amount, 0, i.toString(16).padStart(12, "0")]),
  };
}

async function check(amount: string, deposits: [number, number][]) {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => snapshot(deposits) }) as unknown as typeof fetch;
  render(<LinkabilityCheck />);
  fireEvent.change(screen.getByLabelText("Amount you plan to withdraw"), { target: { value: amount } });
  const button = await screen.findByRole("button", { name: "Check linkability" });
  await act(async () => {
    fireEvent.click(button);
  });
}

/** The tips under "To blend in", in order. */
const tips = () => Array.from(screen.getByText("To blend in").parentElement!.querySelectorAll("li"), (li) => li.textContent);

afterEach(() => {
  global.fetch = realFetch;
});

describe("LinkabilityCheck result", () => {
  it("warns when one deposit fits exactly, however many are close", async () => {
    await check("4.99985", [...crowd, [HOUR / 2, FIVE_ZEC]]);

    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(screen.getByText("Matching").nextSibling).toHaveTextContent("1");
    expect(screen.getByText("Close, but no match").nextSibling).toHaveTextContent("39");
    expect(screen.getByText("Newest match").nextSibling).toHaveTextContent("30 minutes ago");
  });

  it("tells people to leave some behind and to wait", async () => {
    await check("4.99985", [...crowd, [HOUR / 2, FIVE_ZEC]]);

    expect(tips()[0]).toMatch(/Don't take out the exact amount you put in\. Leave at least 0\.25 ZEC shielded/);
    expect(tips().at(-1)).toBe("Wait at least 1 day: the risk drops to medium. After 7 days it is low.");
  });

  it("puts the amount before the wait for a rare amount two days after the deposit", async () => {
    await check("7.41805", [[2 * DAY, 741_820_000]]);

    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(tips()).toHaveLength(2);
    expect(tips()[0]).toMatch(/Leave at least 0\.38 ZEC shielded/);
    expect(tips()[1]).toBe("Wait at least 7 days: the risk drops to medium.");
  });

  it.each([
    [1, "An older deposit matches this amount, but that says little."],
    [3, "Older deposits match this amount, but that says little."],
  ])("does not call older matches in a crowd many recent deposits (%i)", async (count, headline) => {
    await check("4.99985", [...crowd, ...Array.from({ length: count }, (_, i): [number, number] => [(8 + i) * DAY, FIVE_ZEC])]);

    expect(screen.getByText("Low risk")).toBeInTheDocument();
    expect(screen.getByText(headline)).toBeInTheDocument();
  });

  it("does not say only older ones match when newer ones fit another usual fee", async () => {
    const newer = Array.from({ length: 12 }, (_, i): [number, number] => [(i + 1) * 5 * HOUR, FIVE_ZEC]);
    await check("4.99985", [...newer, [8 * DAY, FIVE_ZEC - 12_000]]);

    expect(screen.getByText("Newest match").nextSibling).toHaveTextContent("8 days ago");
    expect(screen.getByText("An older deposit matches this amount, but that says little.")).toBeInTheDocument();
  });

  it("does not call close deposits a match", async () => {
    await check("4.99985", crowd);

    expect(screen.getByText("Low risk")).toBeInTheDocument();
    expect(screen.getByText("No recent deposit matches this amount.")).toBeInTheDocument();
    expect(screen.queryByText("To blend in")).not.toBeInTheDocument();
  });
});
