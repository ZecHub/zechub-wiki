import { act, render, screen } from "@testing-library/react";
import ChartFooter from "../Charts/ChartFooter";
import { DATA_URL } from "@/lib/chart/data-url";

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

const footer = (tab: string) => (
  <ChartFooter lastUpdatedDate={tab} handleSaveToPng={() => {}} imgLabel={tab} />
);

const datedResponse = (date: string) => ({ ok: true, json: async () => [{ Date: date }] });

it("hides the previous tab's date until the new tab's date is known", async () => {
  const next = Promise.withResolvers<ReturnType<typeof datedResponse>>();
  global.fetch = jest.fn((url: string) =>
    url === DATA_URL.issuanceUrl ? next.promise : Promise.resolve(datedResponse("2026-03-28")),
  ) as unknown as typeof fetch;

  const { rerender } = render(footer("flows"));
  await screen.findByText(day(2026, 3, 28));
  rerender(footer("issuance"));

  expect(screen.queryByText(day(2026, 3, 28))).not.toBeInTheDocument();
  await act(async () => { next.resolve(datedResponse("2026-04-10")); });
  expect(screen.getByText(day(2026, 4, 10))).toBeInTheDocument();
});

it("ignores a superseded tab response after the new tab has loaded", async () => {
  const previous = Promise.withResolvers<ReturnType<typeof datedResponse>>();
  const fetchMock = jest.fn((url: string, _options?: RequestInit) =>
    url === DATA_URL.netInflowsOutflowsUrl
      ? previous.promise
      : Promise.resolve(datedResponse("2026-04-10")),
  );
  global.fetch = fetchMock as unknown as typeof fetch;

  const { rerender } = render(footer("flows"));
  rerender(footer("issuance"));
  await screen.findByText(day(2026, 4, 10));
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(async () => { previous.resolve(datedResponse("2026-03-28")); });

  expect(screen.getByText(day(2026, 4, 10))).toBeInTheDocument();
  expect(screen.queryByText(day(2026, 3, 28))).not.toBeInTheDocument();
});
