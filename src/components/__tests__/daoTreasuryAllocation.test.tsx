import type { ReactElement } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import TreasuryTab from "../DAO/TreasuryTab";

jest.mock("@/i18n/navigation", () => ({ Link: "a" }));

const mockTooltip = jest.fn((_props: Record<string, unknown>) => null);

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest.requireActual("react").cloneElement(children, { width: 500, height: 300 }),
  Tooltip: (props: Record<string, unknown>) => mockTooltip(props),
}));

const NAM = "TNAM1Q9GR66CVU4HRZM0SD5KMLNJJE82GS3XLFG3V6NU7";

// Trimmed from public/data/juno/ZecHub_Treasury.json (snapshot 2026-12-21T01:08:46Z).
const treasury = {
  dao_address: "juno1dao",
  name: "ZecHub",
  timestamp: "2026-12-21T01:08:46Z",
  treasury: {
    juno_native_balances: [
      { denom: "ibc/5FBE215F", ticker: "UFLIX", amount: "95250000" },
      { denom: "ibc/C4CFF46F", ticker: "UATOM", amount: "3650000" },
      { denom: "ujuno", ticker: "JUNO", amount: "1288342459" },
    ],
    osmosis_native_balances: [
      { denom: "ibc/0954E1C2", ticker: "SCRT", amount: "86550000" },
      { denom: "ibc/0FA9232B", ticker: "PENUMBRA", amount: "8624655345" },
      { denom: "ibc/C7110DEC", ticker: NAM, amount: "116919073000" },
      { denom: "uosmo", ticker: "OSMO", amount: "580991970" },
      { denom: "ibc/1480B8FD", ticker: "AKT", amount: "12000000" },
      { denom: "ibc/D79E7D83", ticker: "TIA", amount: "5000000" },
      { denom: "ibc/6B2B19D8", ticker: "DOT-PLANCK", amount: "10000000000" },
      { denom: "ibc/D1542AA8", ticker: "WBTC-SATOSHI", amount: "1000" },
    ],
    juno_cw20_balances: [],
    osmosis_cw20_balances: [],
  },
};

// Fixed USD prices, keyed by CoinGecko id as /api/prices/simple returns them.
const PRICES = {
  cosmos: { usd: 0.924095 },
  "juno-network": { usd: 0.0049135 },
  namada: { usd: 0.00091225 },
  osmosis: { usd: 0.0217079 },
  penumbra: { usd: 0.00127324 },
};

type PriceReply = { ok: boolean; status?: number; body?: unknown } | "pending" | "reject";

function mockFetch(prices: PriceReply = { ok: true, body: PRICES }) {
  const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === "/data/juno/ZecHub_Treasury.json") {
      return { ok: true, json: async () => treasury };
    }
    if (url.startsWith("/api/prices/simple?")) {
      if (prices === "pending") return new Promise(() => {});
      if (prices === "reject") throw new TypeError("network down");
      return {
        ok: prices.ok,
        status: prices.status ?? (prices.ok ? 200 : 503),
        json: async () => prices.body,
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function allocationCard() {
  return screen.getByText("Selected Asset Allocation").closest(".rounded-lg") as HTMLElement;
}

function toggleChip(label: string) {
  const filter = screen.getByText(/^Asset Filter/).closest(".rounded-lg") as HTMLElement;
  if (!within(filter).queryByText("Reset")) fireEvent.click(screen.getByText(/^Asset Filter/));
  fireEvent.click(within(filter).getByText(label));
}

describe("DAO treasury: Selected Asset Allocation", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    mockTooltip.mockClear();
    jest.restoreAllMocks();
  });

  it("weights shares by USD value, not by adding token counts of different coins", async () => {
    mockFetch();
    render(<TreasuryTab />);

    const card = await screen.findByText("Selected Asset Allocation");
    await within(card.closest(".rounded-lg") as HTMLElement).findByText(
      "76.2% · $106.66 · 116,919.07 NAM",
    );
    const rows = within(allocationCard()).getAllByText(/% · \$/).map((el) => el.textContent);
    expect(rows).toEqual([
      "76.2% · $106.66 · 116,919.07 NAM",
      "9.0% · $12.61 · 580.99 OSMO",
      "7.8% · $10.98 · 8,624.66 UM",
      "4.5% · $6.33 · 1,288.34 JUNO",
      "2.4% · $3.37 · 3.65 ATOM",
    ]);
    // The old mixed-unit shares must be gone.
    expect(screen.queryByText(/91\.8%/)).not.toBeInTheDocument();
  });

  it("charts ATOM: the default coin matches the dataset's UATOM ticker", async () => {
    mockFetch();
    render(<TreasuryTab />);

    expect(await screen.findByText("2.4% · $3.37 · 3.65 ATOM")).toBeInTheDocument();
    expect(within(allocationCard()).getByText("ATOM")).toBeInTheDocument();
    expect(screen.queryByText(/UATOM/)).not.toBeInTheDocument();
  });

  it("asks the same-origin proxy for exactly the fixed DAO id set, never CoinGecko", async () => {
    const fetchMock = mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes("coingecko.com"))).toBe(false);
    const priceCalls = urls.filter((u) => u.startsWith("/api/prices/simple?"));
    expect(priceCalls).toHaveLength(1);
    const params = new URL(priceCalls[0], "http://localhost").searchParams;
    expect(params.get("ids")).toBe("cosmos,juno-network,namada,osmosis,penumbra");
    expect(params.get("vs_currencies")).toBe("usd");
    expect(params.get("include_last_updated_at")).toBe("true");
  });

  it("shows the USD value in the chart tooltip", async () => {
    mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    const props = mockTooltip.mock.calls.at(-1)![0] as {
      formatter: (v: unknown, name: string) => unknown;
    };
    expect(props.formatter(106.6594, "NAM")).toBe("$106.66");
  });

  it("leaves selected assets this chart does not price out of the shares and names them", async () => {
    mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    toggleChip("UFLIX");
    toggleChip("SCRT");

    const card = allocationCard();
    expect(
      within(card).getByText("SCRT and UFLIX are not priced here and are left out of the shares."),
    ).toBeInTheDocument();
    // Shares are unchanged: unpriced coins are not weighted by their token count.
    expect(within(card).getByText("76.2% · $106.66 · 116,919.07 NAM")).toBeInTheDocument();
    expect(within(card).getAllByText(/% · \$/)).toHaveLength(5);
    expect(within(card).queryByText(/95\.25/)).not.toBeInTheDocument();
  });

  // CoinGecko keeps serving the last price of a coin it no longer tracks: in
  // December 2026 Namada was last updated 2026-09-26, Penumbra 2026-09-24.
  const FRESH = 1797864000; // 2026-12-21T14:40:00Z
  const NAM_FROZEN = 1790463850; // 2026-09-26T23:04:10Z (27 Sep east of UTC)
  const UM_FROZEN = 1790223120; // 2026-09-24T04:12:00Z
  const frozenReply = () => ({
    ok: true,
    body: {
      cosmos: { ...PRICES.cosmos, last_updated_at: FRESH },
      "juno-network": { ...PRICES["juno-network"], last_updated_at: FRESH },
      osmosis: { ...PRICES.osmosis, last_updated_at: FRESH },
      penumbra: { ...PRICES.penumbra, last_updated_at: UM_FROZEN },
      namada: { ...PRICES.namada, last_updated_at: NAM_FROZEN },
    },
  });

  it("keeps a frozen price in the shares, dates it in UTC and says so", async () => {
    jest.spyOn(Date, "now").mockReturnValue((FRESH + 240) * 1000);
    mockFetch(frozenReply());
    render(<TreasuryTab />);

    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM · price from 26 Sep 2026");
    const card = allocationCard();
    expect(within(card).getAllByText(/% · \$/).map((el) => el.textContent)).toEqual([
      "76.2% · $106.66 · 116,919.07 NAM · price from 26 Sep 2026",
      "9.0% · $12.61 · 580.99 OSMO",
      "7.8% · $10.98 · 8,624.66 UM · price from 24 Sep 2026",
      "4.5% · $6.33 · 1,288.34 JUNO",
      "2.4% · $3.37 · 3.65 ATOM",
    ]);
    expect(
      within(card).getByText(
        "CoinGecko no longer updates the NAM and UM prices, so their shares use the last ones.",
      ),
    ).toBeInTheDocument();
    expect(within(card).queryByText(/not priced/)).not.toBeInTheDocument();
    expect(card.textContent).not.toMatch(/\u2014/);

    // One frozen coin shown: singular wording. None shown: no sentence.
    toggleChip("UM");
    expect(
      within(allocationCard()).getByText(
        "CoinGecko no longer updates the NAM price, so its share uses the last one.",
      ),
    ).toBeInTheDocument();
    toggleChip("NAM");
    expect(within(allocationCard()).queryByText(/no longer updates/)).not.toBeInTheDocument();
    expect(within(allocationCard()).queryByText(/price from/)).not.toBeInTheDocument();
  });

  // "Old" is judged against the newest price in the same reply, so a
  // visitor's wrong clock cannot mark (or hide) anything.
  const allAt = (t: number) => ({
    ok: true,
    body: Object.fromEntries(
      Object.entries(PRICES).map(([id, p]) => [id, { ...p, last_updated_at: t }]),
    ),
  });

  it("does not mark current prices old when the visitor's clock runs a year ahead", async () => {
    jest.spyOn(Date, "now").mockReturnValue((FRESH + 365 * 86400) * 1000);
    mockFetch(allAt(FRESH));
    render(<TreasuryTab />);

    expect(await screen.findByText("76.2% · $106.66 · 116,919.07 NAM")).toBeInTheDocument();
    expect(within(allocationCard()).queryByText(/price from|no longer updates/)).not.toBeInTheDocument();
  });

  it("still marks frozen prices when the visitor's clock runs months behind", async () => {
    jest.spyOn(Date, "now").mockReturnValue((NAM_FROZEN + 3600) * 1000);
    mockFetch(frozenReply());
    render(<TreasuryTab />);

    expect(
      await screen.findByText("76.2% · $106.66 · 116,919.07 NAM · price from 26 Sep 2026"),
    ).toBeInTheDocument();
    expect(
      within(allocationCard()).getByText("7.8% · $10.98 · 8,624.66 UM · price from 24 Sep 2026"),
    ).toBeInTheDocument();
  });

  it("marks nothing when every price is equally frozen (nothing newer to compare with)", async () => {
    mockFetch(allAt(NAM_FROZEN));
    render(<TreasuryTab />);

    expect(await screen.findByText("76.2% · $106.66 · 116,919.07 NAM")).toBeInTheDocument();
    expect(within(allocationCard()).queryByText(/price from|no longer updates/)).not.toBeInTheDocument();
  });

  // The one-day rule, pinned on both sides: NAM is this far behind the
  // newest price in the reply.
  it.each<[string, number, string]>([
    ["a second under a day", 86400 - 1, "76.2% · $106.66 · 116,919.07 NAM"],
    ["exactly a day", 86400, "76.2% · $106.66 · 116,919.07 NAM"],
    ["a second over a day", 86400 + 1, "76.2% · $106.66 · 116,919.07 NAM · price from 20 Dec 2026"],
  ])("dates a price only when it is over a day behind the newest: %s", async (_case, lag, namRow) => {
    const body: Record<string, unknown> = allAt(FRESH).body;
    body.namada = { ...PRICES.namada, last_updated_at: FRESH - lag };
    mockFetch({ ok: true, body });
    render(<TreasuryTab />);

    expect(await screen.findByText(namRow)).toBeInTheDocument();
    expect(within(allocationCard()).queryAllByText(/price from/)).toHaveLength(lag > 86400 ? 1 : 0);
  });

  it("names up to five unpriced assets and counts more than five", async () => {
    mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    fireEvent.click(screen.getByText(/^Asset Filter/));
    fireEvent.click(screen.getByText("Select All"));
    let card = allocationCard();
    expect(
      within(card).getByText("6 selected assets are not priced here and are left out of the shares."),
    ).toBeInTheDocument();
    // Unpriced assets do not change the priced shares.
    expect(within(card).getAllByText(/% · \$/)).toHaveLength(5);
    expect(within(card).getByText("76.2% · $106.66 · 116,919.07 NAM")).toBeInTheDocument();

    toggleChip("WBTC");
    card = allocationCard();
    expect(
      within(card).getByText(
        "AKT, DOT, SCRT, TIA and UFLIX are not priced here and are left out of the shares.",
      ),
    ).toBeInTheDocument();
    expect(within(card).queryByText(/No current price/)).not.toBeInTheDocument();
  });

  it("re-computes shares when a coin is deselected", async () => {
    mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    toggleChip("JUNO");

    const rows = within(allocationCard()).getAllByText(/% · \$/).map((el) => el.textContent);
    expect(rows).toEqual([
      "79.8% · $106.66 · 116,919.07 NAM",
      "9.4% · $12.61 · 580.99 OSMO",
      "8.2% · $10.98 · 8,624.66 UM",
      "2.5% · $3.37 · 3.65 ATOM",
    ]);
  });

  it("shows a neutral loading state, without percentages, while prices load", async () => {
    mockFetch("pending");
    render(<TreasuryTab />);

    const card = (await screen.findByText("Selected Asset Allocation")).closest(".rounded-lg") as HTMLElement;
    expect(within(card).getByRole("status")).toHaveTextContent("Loading prices…");
    expect(within(card).queryByText(/%/)).not.toBeInTheDocument();
  });

  it.each<[string, PriceReply]>([
    ["the proxy answers with an error", { ok: false, status: 502, body: { error: "upstream unavailable" } }],
    ["the request fails", "reject"],
    ["the reply is not an object", { ok: true, body: "upstream unavailable" }],
    ["the reply is null", { ok: true, body: null }],
    ["the reply is an array", { ok: true, body: [PRICES] }],
    ["the reply prices none of the coins", { ok: true, body: {} }],
    ["no price in the reply is usable", {
      ok: true,
      body: Object.fromEntries(Object.keys(PRICES).map((id) => [id, { usd: "0.1" }])),
    }],
  ])("lists amounts without shares when %s", async (_case, reply) => {
    mockFetch(reply);
    render(<TreasuryTab />);

    const card = (await screen.findByText("Selected Asset Allocation")).closest(".rounded-lg") as HTMLElement;
    expect(
      await within(card).findByText("Shares need prices, which could not be loaded."),
    ).toBeInTheDocument();
    expect(within(card).getByRole("status")).toHaveTextContent(
      "Shares need prices, which could not be loaded.",
    );
    expect(within(card).queryByText(/%/)).not.toBeInTheDocument();
    expect(card.querySelector(".recharts-pie")).toBeNull();
    for (const amount of ["116,919.07", "8,624.66", "1,288.34", "580.99", "3.65"]) {
      expect(within(card).getByText(amount)).toBeInTheDocument();
    }
  });

  // CoinGecko has dropped namada and penumbra from its active list, so they
  // may vanish from the reply. One coin without a price must not cost the
  // other coins their shares.
  it.each<[string, Record<string, unknown>]>([
    ["is missing from the reply", { namada: undefined }],
    ["has a price that is not a number", { namada: { usd: "0.0009" } }],
    ["has no usd field", { namada: {} }],
    ["is null in the reply", { namada: null }],
    ["has a negative price", { namada: { usd: -0.00091225 } }],
    ["has a price that is not finite", { namada: { usd: Infinity } }],
  ])("charts the other coins when one coin %s", async (_case, patch) => {
    const body: Record<string, unknown> = { ...PRICES, ...patch };
    if ("namada" in patch && patch.namada === undefined) delete body.namada;
    mockFetch({ ok: true, body });
    render(<TreasuryTab />);

    await screen.findByText("37.9% · $12.61 · 580.99 OSMO");
    const card = allocationCard();
    expect(within(card).getAllByText(/% · \$/).map((el) => el.textContent)).toEqual([
      "37.9% · $12.61 · 580.99 OSMO",
      "33.0% · $10.98 · 8,624.66 UM",
      "19.0% · $6.33 · 1,288.34 JUNO",
      "10.1% · $3.37 · 3.65 ATOM",
    ]);
    expect(within(card).queryByText(/could not be loaded/)).not.toBeInTheDocument();
    expect(card.querySelector(".recharts-pie")).not.toBeNull();
    // Same wording as for a coin the chart never asks about.
    expect(
      within(card).getByText("NAM is not priced here and is left out of the shares."),
    ).toBeInTheDocument();
  });

  it("never shows NaN% when the selected total is zero", async () => {
    mockFetch();
    render(<TreasuryTab />);
    await screen.findByText("76.2% · $106.66 · 116,919.07 NAM");

    fireEvent.click(screen.getByText(/^Asset Filter/));
    fireEvent.click(screen.getByText("Clear"));
    expect(within(allocationCard()).queryByText(/%/)).not.toBeInTheDocument();

    // Only an unpriced coin selected: nothing to chart, and it is named.
    toggleChip("UFLIX");
    const card = allocationCard();
    expect(within(card).queryByText(/%/)).not.toBeInTheDocument();
    expect(
      within(card).getByText("UFLIX is not priced here and is left out of the shares."),
    ).toBeInTheDocument();
  });

  it("never shows NaN% when every price is zero", async () => {
    const zero = Object.fromEntries(Object.keys(PRICES).map((id) => [id, { usd: 0 }]));
    mockFetch({ ok: true, body: zero });
    render(<TreasuryTab />);

    const card = (await screen.findByText("Selected Asset Allocation")).closest(".rounded-lg") as HTMLElement;
    await waitFor(() => expect(within(card).queryByText("Loading prices…")).not.toBeInTheDocument());
    expect(within(card).queryByText(/NaN/)).not.toBeInTheDocument();
    expect(within(card).queryByText(/%/)).not.toBeInTheDocument();
  });
});
