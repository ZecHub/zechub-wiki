import { render, screen } from "@testing-library/react";
import ChartFooter from "../Charts/ChartFooter";

// The footer reads the newest date from the tab's data file, and falls back to
// the file's last GitHub commit when the data has none.
const serve = (dataRows: unknown[], commitDate = "N/A") => {
  global.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () =>
      url.startsWith("/api/data-updated")
        ? [{ commit: { committer: { date: commitDate } } }]
        : dataRows,
  })) as unknown as typeof fetch;
};

const renderFooter = (tab: string) =>
  render(
    <ChartFooter lastUpdatedDate={tab} handleSaveToPng={() => {}} imgLabel={tab} />,
  );

// The published day as this visitor's locale writes it.
const day = (y: number, m: number, d: number) =>
  `Last updated: ${new Date(y, m - 1, d).toLocaleDateString()}`;

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

// Run with TZ=America/Los_Angeles to catch a UTC midnight shifting to the day
// before, and with TZ=Asia/Tokyo to check the day does not move the other way.
it.each([
  ["total supply", { supply: 1, close: "11/13/2026" }, day(2026, 11, 13)],
  ["flows", { Date: "2026-03-28" }, day(2026, 3, 28)],
  ["shielded stats", { Dates: "2026/03/21" }, day(2026, 3, 21)],
])("prints the date published in the %s data", async (tab, row, expected) => {
  serve([row]);
  renderFooter(tab);
  expect(await screen.findByText(expected)).toBeInTheDocument();
});

it("prints the commit time in the visitor's own day when the data has no date", async () => {
  const commit = "2026-12-20T23:30:00Z";
  serve([{ height: 1 }], commit);
  renderFooter("tx summary");
  expect(
    await screen.findByText(`Last updated: ${new Date(commit).toLocaleDateString()}`),
  ).toBeInTheDocument();
});

it("skips an unreadable data date and uses the commit date", async () => {
  const commit = "2026-12-20T12:00:00Z";
  serve([{ Date: "not a date" }], commit);
  renderFooter("difficulty");
  expect(
    await screen.findByText(`Last updated: ${new Date(commit).toLocaleDateString()}`),
  ).toBeInTheDocument();
});
