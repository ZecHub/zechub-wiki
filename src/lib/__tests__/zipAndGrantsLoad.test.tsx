import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ZipAndGrantsGovernance } from "@/app/[locale]/zips-grants/ZipAndGrantsGovernance";
import { getZCGrantsData } from "@/app/[locale]/actions/google-sheets.action";
import type { Grant } from "@/types/grants";

jest.mock("@/app/[locale]/actions/google-sheets.action", () => ({
  getZCGrantsData: jest.fn(),
}));
jest.mock("@/app/[locale]/zips/ZipTracker", () => ({
  __esModule: true,
  default: () => null,
}));

const mockGetGrants = getZCGrantsData as jest.MockedFunction<typeof getZCGrantsData>;

const grant: Grant = {
  id: "alpha",
  project: "Alpha education project",
  url: "https://example.com/alpha",
  grantee: "Alpha team",
  category: "Education",
  reportingFrequency: null,
  status: "Open",
  milestones: [],
  summary: {
    totalMilestones: 0,
    totalAmountUSD: 2_000_000,
    totalUsdDisbursed: 0,
    totalZecDisbursed: 0,
    completedPercent: 0,
    completedMilestones: 0,
  },
};

function open(tab: string) {
  render(
    <ZipAndGrantsGovernance
      zipsData={{ zips: [], lastSyncedAt: "", source: "live" }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: tab }));
}

beforeAll(() => {
  // Recharts measures its container; jsdom has no ResizeObserver.
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  mockGetGrants.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("ZCG grants loading", () => {
  it("shows a failed load on the Charts tab instead of zeros, and recovers", async () => {
    // What the server action returns when Google Sheets can't be read.
    mockGetGrants.mockResolvedValueOnce(undefined);
    open("Charts");

    expect(await screen.findByText("Failed to load Grants!")).toBeInTheDocument();
    expect(screen.queryByText("$0.00M")).not.toBeInTheDocument();

    mockGetGrants.mockResolvedValueOnce([grant]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("$2.00M")).toBeInTheDocument();
    expect(screen.queryByText("Failed to load Grants!")).not.toBeInTheDocument();
  });

  it("does not show zeros on the Charts tab while grants load", async () => {
    let finish!: (grants: Grant[]) => void;
    mockGetGrants.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    open("Charts");

    expect(screen.getByText("Loading Grants...")).toBeInTheDocument();
    expect(screen.queryByText("$0.00M")).not.toBeInTheDocument();

    finish([grant]);
    expect(await screen.findByText("$2.00M")).toBeInTheDocument();
  });

  it("says the Grants tab failed instead of having no grants", async () => {
    mockGetGrants.mockResolvedValueOnce(undefined);
    open("Grants");

    expect(await screen.findByText("Failed to load Grants!")).toBeInTheDocument();
    expect(screen.queryByText("No grants available.")).not.toBeInTheDocument();
  });

  it("still reports an empty sheet as empty", async () => {
    mockGetGrants.mockResolvedValueOnce([]);
    open("Grants");

    await waitFor(() =>
      expect(screen.getByText("No grants available.")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Failed to load Grants!")).not.toBeInTheDocument();
  });
});
