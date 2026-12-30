import { createRef, type ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ShieldedCard from "../Charts/Zcash/Shielded/CardContent";
import SupplyCard from "../Charts/Zcash/Supply/CardContentSupply";
import TransparentCard from "../Charts/Zcash/Transparent/CardContent";
import ZcashEmbedPage from "@/app/[locale]/embed/zcash/page";

jest.mock("@/components/UI/shadcn/card", () => {
  const Children = ({ children }: { children: ReactNode }) => children;
  return { Card: Children, CardHeader: Children, CardTitle: Children, CardContent: Children };
});
jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ t: {} }) }));
jest.mock("@/hooks/useExportDashboardAsPNG", () => () => ({}));
jest.mock("../Charts/Zcash/ShieldedSupplyChart", () => () => null);
jest.mock("../Charts/Zcash/DifficultyChart", () => () => null);
jest.mock("../Charts/Zcash/Supply/TotalSupplyChart", () => () => null);
jest.mock("../Charts/Zcash/Transparent/TransparentSupplyChart", () => () => null);
jest.mock("../Charts/Zcash/Transparent/TransparentSplitChart", () => () => null);

// The last row of each file, as published on 29 December 2026.
const lastRow: Record<string, object> = {
  "/data/zcash/shielded_supply.json": { close: "12/28/2026" },
  "/data/zcash/total_supply.json": { close: "12/29/2026" },
  "/data/zcash/transparent_supply.json": { close: "12/28/2026" },
  "/data/zcash/transparent_split_series.json": { close: "12/29/2026" },
  "/data/zcash/difficulty.json": { Date: "12/29/2026" },
  "/data/zcash/testnet/sapling_supply.json": { close: "12/02/2026" },
  "/data/zcash/testnet/total_supply.json": { close: "12/08/2026" },
  "/data/zcash/testnet/transparent_supply.json": { close: "12/02/2026" },
  "/data/zcash/testnet/transparent_split_series.json": { close: "12/20/2026" },
};

const lastUpdated = (month: number, day: number) =>
  `Last updated: ${new Date(2026, month - 1, day).toLocaleDateString()}`;

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

const cardProps = { divChartRef: createRef<HTMLDivElement>(), handleSaveToPng: jest.fn() };
const shielded = (tab: string) => (
  <ShieldedCard {...cardProps} activeTab={tab} onTabChange={jest.fn()} />
);

const serve = (rows: Record<string, object>) => {
  global.fetch = jest.fn(async (url: string) => {
    if (url.startsWith("/api/data-updated")) {
      return { ok: true, json: async () => [{ commit: { committer: { date: "2026-12-28T12:00:00Z" } } }] };
    }
    return rows[url] ? { ok: true, json: async () => [rows[url]] } : { ok: false, status: 404 };
  }) as unknown as typeof fetch;
};

const realFetch = global.fetch;
beforeEach(() => {
  jest.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 29, 12));
  serve(lastRow);
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  window.history.replaceState(null, "", "/");
});

it("follows the Transparent card's network and PQ / TU switches", async () => {
  render(<TransparentCard {...cardProps} />);
  expect(await screen.findByText(lastUpdated(12, 28))).toBeInTheDocument();

  click("Testnet");
  expect(screen.queryByText(/Last updated/)).not.toBeInTheDocument();
  expect(await screen.findByText(lastUpdated(12, 2))).toBeInTheDocument();

  click("Show PQ / TU");
  expect(await screen.findByText(lastUpdated(12, 20))).toBeInTheDocument();

  click("Mainnet");
  expect(await screen.findByText(lastUpdated(12, 29))).toBeInTheDocument();
});

it.each([
  ["Shielded Supply", shielded("supply"), lastUpdated(12, 2)],
  ["Total Supply", <SupplyCard key="total" {...cardProps} />, lastUpdated(12, 8)],
  ["the embed page", <ZcashEmbedPage key="embed" />, lastUpdated(12, 2)],
  ["Difficulty, which only has mainnet data,", shielded("difficulty"), lastUpdated(12, 29)],
])("dates %s from the file on screen when the link says testnet", async (_, card, expected) => {
  window.history.replaceState(null, "", "/dashboard?network=testnet");
  render(card);
  expect(await screen.findByText(expected)).toBeInTheDocument();
});

it("shows no date, not mainnet's commit date, when the testnet file cannot be read", async () => {
  serve({});
  window.history.replaceState(null, "", "/dashboard?network=testnet");
  render(<SupplyCard {...cardProps} />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(global.fetch).toHaveBeenCalledWith("/data/zcash/testnet/total_supply.json", expect.anything());
  expect(screen.queryByText(/Last updated/)).not.toBeInTheDocument();
});
