import type { ReactElement } from "react";
import { render, screen, within } from "@testing-library/react";
import SheetTreasuryTab from "../Charts/SheetTreasuryTab";
import { parseTreasuryDashboard } from "@/lib/parseTreasurySheet";

jest.mock("@/i18n/navigation", () => ({ Link: "a" }));

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest.requireActual("react").cloneElement(children, { width: 500, height: 280 }),
}));

const treasurySheet = {
  table: {
    cols: [],
    rows: [
      { c: [{ v: "FPF" }, null, null] },
      { c: [{ v: "Category" }, null, { v: "Allocation" }] },
      { c: [{ v: "Global Ambassador Provisioning" }, { v: 0 }, { v: "0.00%" }] },
      { c: [{ v: "Hackathon" }, { v: 25 }, { v: "55.56%" }] },
      { c: [{ v: "Community Proposals" }, { v: 10 }, { v: "22.22%" }] },
      { c: [{ v: "Small Bounty Fund" }, { v: 10 }, { v: "22.22%" }] },
    ],
  },
};

describe("Treasury chart units", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("shows ZEC balances in the chart and percentages only in the allocation column", async () => {
    global.fetch = jest.fn(async (input) => {
      if (input === "/api/treasury/zec") {
        return { ok: true, json: async () => ({ rows: parseTreasuryDashboard(treasurySheet) }) };
      }
      if (String(input).startsWith("/api/prices/simple?")) {
        return { ok: true, json: async () => ({ zcash: { usd: 521 } }) };
      }
      throw new Error(`Unexpected fetch: ${input}`);
    }) as jest.Mock;

    render(<SheetTreasuryTab />);

    expect(await screen.findByText("25 ZEC")).toBeInTheDocument();
    expect(screen.getAllByText("10 ZEC")).toHaveLength(2);
    expect(screen.queryByText("55.56 ZEC")).not.toBeInTheDocument();
    expect(screen.queryByText("22.22 ZEC")).not.toBeInTheDocument();
    expect(screen.getByText("55.56%")).toBeInTheDocument();
    expect(screen.getAllByText("22.22%")).toHaveLength(2);
    expect((global.fetch as jest.Mock).mock.calls.map(([url]) => url)).toEqual([
      "/api/treasury/zec",
      expect.stringMatching(/^\/api\/prices\/simple\?/),
    ]);
  });

  it("reports a service failure instead of showing a zero balance", async () => {
    global.fetch = jest.fn(async (input) => input === "/api/treasury/zec"
      ? { ok: false, status: 502 }
      : { ok: true, json: async () => ({ zcash: { usd: 521 } }) }
    ) as jest.Mock;
    render(<SheetTreasuryTab />);

    expect(await screen.findByText("Could not load ZEC treasury data.")).toBeInTheDocument();
    expect(screen.queryByText("Treasury overview")).not.toBeInTheDocument();
  });
});

// Representative balances and obligations from the public 2026 treasury sheet.
const pricingSheet = {
  table: {
    cols: [],
    rows: [
      { c: [{ v: "Zcash Price" }, { v: 1500 }] },
      { c: [{ v: "Penumbra Price" }, { v: 0.01 }] },
      { c: [{ v: "Namada Price" }, { v: 0.0007 }] },
      { c: [{ v: "FPF" }, null] },
      { c: [{ v: "Category" }, null, { v: "Allocation" }] },
      { c: [{ v: "Total ZEC Remaining (FPF)" }, { v: 40.07 }] },
      { c: [{ v: "Total USD Value" }, { v: 60105 }] },
      { c: [{ v: "USD Reserved" }, { v: 30870 }] },
      { c: [{ v: "Current ZEC Value" }, { v: 20.58 }] },
      { c: [{ v: "ZecHub Donations" }, null] },
      { c: [{ v: "Total ZEC Remaining" }, { v: 364.78 }] },
      { c: [{ v: "Total USD Value" }, { v: 547170 }] },
      { c: [{ v: "ZecHub Treasury (ZecHub Inc)" }, null] },
      { c: [{ v: "Total ZEC Remaining" }, { v: 71.131 }] },
      { c: [{ v: "Total USD Value" }, { v: 106696.5 }] },
      { c: [{ v: "Penumbra Threshold Custody" }, null] },
      { c: [{ v: "Total UM Remaining" }, { v: 819.1 }] },
      { c: [{ v: "Total USD Value" }, { v: 8.191 }] },
      { c: [{ v: "Namada Treasury" }, null] },
      { c: [{ v: "Total NAM Remaining" }, { v: 229162 }] },
      { c: [{ v: "Total USD Value" }, { v: 160.4134 }] },
      { c: [{ v: "Total Paid Out USD | ZEC" }, { v: 17850 }] },
      { c: [{ v: "To Be Paid Out USD | ZEC" }, { v: 30870 }] },
    ],
  },
};

describe("Treasury live ZEC pricing", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function mockQuote(price: unknown, ok = true) {
    global.fetch = jest.fn(async (input) => {
      if (input === "/api/treasury/zec") {
        return { ok: true, json: async () => ({ rows: parseTreasuryDashboard(pricingSheet) }) };
      }
      if (String(input).startsWith("/api/prices/simple?")) {
        return { ok, status: ok ? 200 : 503, json: async () => ({ zcash: { usd: price } }) };
      }
      throw new Error(`Unexpected fetch: ${input}`);
    }) as jest.Mock;
  }

  function field(label: string) {
    return within(screen.getByText(label).parentElement!);
  }

  it("revalues ZEC holdings without changing other asset valuations", async () => {
    mockQuote(3000);
    render(<SheetTreasuryTab />);

    await screen.findByText("Treasury overview");
    expect(field("Zcash Price").getByText("$3,000")).toBeInTheDocument();
    expect(screen.getByText("$120,210")).toBeInTheDocument();
    expect(screen.getByText("$1,094,340")).toBeInTheDocument();
    expect(screen.getByText("$213,393")).toBeInTheDocument();
    expect(screen.getByText("$8.19")).toBeInTheDocument();
    expect(screen.getByText("$160.41")).toBeInTheDocument();
    expect(field("Penumbra Price").getByText("$0.01")).toBeInTheDocument();
    expect(field("Namada Price").getByText("$0.0007")).toBeInTheDocument();
  });

  it("preserves fixed dollar reserves and payouts when ZEC changes price", async () => {
    mockQuote(3000);
    render(<SheetTreasuryTab />);

    await screen.findByText("Treasury overview");
    expect(field("USD Reserved").getByText("$30,870")).toBeInTheDocument();
    expect(screen.getByText("$17,850")).toBeInTheDocument();
    expect(screen.getAllByText("$30,870")).toHaveLength(2);
  });

  it.each([0, -100, NaN, Infinity, undefined])(
    "keeps sheet valuations when the live quote is unavailable (%s)",
    async (price) => {
      mockQuote(price);
      render(<SheetTreasuryTab />);

      await screen.findByText("Treasury overview");
      expect(field("Zcash Price").getByText("$1,500")).toBeInTheDocument();
      expect(screen.getByText("$60,105")).toBeInTheDocument();
      expect(screen.getByText("$547,170")).toBeInTheDocument();
      expect(screen.getByText("$8.19")).toBeInTheDocument();
      expect(field("USD Reserved").getByText("$30,870")).toBeInTheDocument();
    },
  );

  it("keeps sheet valuations when the live quote request fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    mockQuote(undefined, false);
    render(<SheetTreasuryTab />);

    await screen.findByText("Treasury overview");
    expect(field("Zcash Price").getByText("$1,500")).toBeInTheDocument();
    expect(screen.getByText("$60,105")).toBeInTheDocument();
    expect(screen.getByText("$160.41")).toBeInTheDocument();
  });
});

describe("Treasury paid-out amounts", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  async function showPayments(
    total: number | null,
    items: [string, number | string | null][],
  ) {
    const rows = parseTreasuryDashboard({
      table: {
        cols: [],
        rows: [
          ["Total Paid Out USD | ZEC", total],
          ...items,
          ["To Be Paid Out USD | ZEC", 24_230],
          ["Pending", 24_230],
        ].map((cells) => ({ c: cells.map((v) => ({ v })) })),
      },
    });
    global.fetch = jest.fn(async (url) => ({
      ok: true,
      json: async () => url === "/api/treasury/zec" ? { rows } : { zcash: { usd: 650 } },
    })) as jest.Mock;
    render(<SheetTreasuryTab />);
    await screen.findByText("To Be Paid Out USD | ZEC", { selector: "td" });
  }

  function cardHeader() {
    return screen.getByText("USD Paid out to date").parentElement!;
  }

  it("distinguishes the sheet total from the listed items and leaves pending payouts alone", async () => {
    await showPayments(18_050, [["Earlier", 18_050], ["Later", 40_075]]);
    expect(screen.getByText("Reported in sheet").parentElement).toHaveTextContent(/^Reported in sheet\$18,050$/);
    expect(screen.getByText("Sum of listed items").parentElement).toHaveTextContent(/^Sum of listed items\$58,125$/);
    expect(screen.getByRole("row", { name: "Sheet total $18,050" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Pending $24,230" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "To Be Paid Out USD | ZEC $24,230" })).toBeInTheDocument();
  });

  it("keeps one total when every listed item, including negative and zero ones, adds up to it", async () => {
    await showPayments(250, [["A", 300], ["Refund", -50], ["Unused", 0]]);
    expect(cardHeader()).toHaveTextContent(/^USD Paid out to date\s*Total: \$250$/);
    expect(screen.queryByText("Reported in sheet")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Total Paid Out | ZEC $250" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Refund $-50" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Unused $0" })).toBeInTheDocument();
  });

  it("counts negative items when the reported total differs from the listed items", async () => {
    await showPayments(300, [["A", 300], ["Refund", -50]]);
    expect(screen.getByText("Reported in sheet").parentElement).toHaveTextContent(/^Reported in sheet\$300$/);
    expect(screen.getByText("Sum of listed items").parentElement).toHaveTextContent(/^Sum of listed items\$250$/);
    expect(screen.getByRole("row", { name: "Sheet total $300" })).toBeInTheDocument();
  });

  it("keeps the single total when the cents agree, even with repeated names", async () => {
    await showPayments(0.30, [["Grant", 0.1], ["Grant", 0.2], ["Blank", null], ["Empty", " "]]);
    expect(screen.getByText("Total: $0.30")).toBeInTheDocument();
    expect(screen.queryByText("Sum of listed items")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Grant.*\$0\.10/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Grant.*\$0\.20/ })).toBeInTheDocument();
    expect(screen.queryByText("Blank")).not.toBeInTheDocument();
    expect(screen.queryByText("Empty")).not.toBeInTheDocument();
  });

  it.each([1.15, 4.35, 0.07])("rounds the reported total to whole cents before comparing (%s)", async (amount) => {
    await showPayments(amount, [["Grant", amount]]);
    expect(cardHeader()).toHaveTextContent(new RegExp(`^USD Paid out to date\\s*Total: \\$${amount}$`));
    expect(screen.queryByText("Reported in sheet")).not.toBeInTheDocument();
  });

  it("compares the reported total to all listed items, down to one cent", async () => {
    await showPayments(0.01, [["Grant", 0.01], ["Adjustment", -0.01]]);
    expect(screen.getByText("Reported in sheet").parentElement).toHaveTextContent(/^Reported in sheet\$0\.01$/);
    expect(screen.getByText("Sum of listed items").parentElement).toHaveTextContent(/^Sum of listed items\$0$/);
    expect(screen.getByRole("row", { name: "Adjustment $-0.01" })).toBeInTheDocument();
  });

  it.each([0, -50])("shows no chart when every item is zero or negative (total %s)", async (total) => {
    await showPayments(total, [["Refund", -50], ["Unused", 0]]);
    expect(screen.queryByText("USD Paid out to date")).not.toBeInTheDocument();
    expect(screen.queryByText("Sheet total")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: `Total Paid Out | ZEC $${total}` })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Refund $-50" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Unused $0" })).toBeInTheDocument();
  });

  it("omits an empty paid-out section while keeping pending items", async () => {
    await showPayments(null, [["Blank", null]]);
    expect(screen.queryByText("Total Paid Out USD | ZEC")).not.toBeInTheDocument();
    expect(screen.queryByText("USD Paid out to date")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Pending $24,230" })).toBeInTheDocument();
  });

  it("shows the listed items without inventing a sheet total when the total cell is blank", async () => {
    await showPayments(null, [["Community", 40.25], ["Refund", -0.25]]);
    expect(cardHeader()).toHaveTextContent(/^USD Paid out to date\s*Sum of listed items\$40$/);
    expect(screen.queryByText("Reported in sheet")).not.toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Sheet total|Total Paid Out/ })).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Community $40.25" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Refund $-0.25" })).toBeInTheDocument();
  });
});
