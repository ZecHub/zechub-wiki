import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

const mockXAxis = jest.fn((_props: { tickFormatter?: (v: unknown) => string }) => null);
const mockTooltip = jest.fn((_props: { labelFormatter?: (v: unknown) => string }) => null);

jest.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  LineChart: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Line: () => null,
  XAxis: (props: { tickFormatter?: (v: unknown) => string }) => mockXAxis(props),
  YAxis: () => null,
  Tooltip: (props: { labelFormatter?: (v: unknown) => string }) =>
    mockTooltip(props),
  CartesianGrid: () => null,
}));

import CodePulse from "@/components/CodePulse";

const radicle = [
  { date: "2026-10-20", projects: [{ name: "Radicle project", seeding: 4 }] },
];
const github = [
  { date: "2026-10-20", projects: [{ name: "GitHub project", stars: 8 }] },
];
const linkHealth = [
  {
    date: "2026-10-20",
    generatedAt: "2026-10-20T15:20:41.393Z",
    filesScanned: 10,
    serious: 2,
    totals: { broken: 1 },
  },
];

describe("CodePulse chart date formatting", () => {
  const originalFetch = global.fetch;
  let toLocaleDateStringSpy: jest.SpyInstance;

  beforeEach(() => {
    mockXAxis.mockClear();
    mockTooltip.mockClear();

    // Simulate a browser west of UTC (Americas) whenever callers omit timeZone.
    const realToLocaleDateString = Date.prototype.toLocaleDateString;
    toLocaleDateStringSpy = jest
      .spyOn(Date.prototype, "toLocaleDateString")
      .mockImplementation(function (
        this: Date,
        locales?: Intl.LocalesArgument,
        options?: Intl.DateTimeFormatOptions,
      ) {
        return realToLocaleDateString.call(this, locales ?? "en-US", {
          timeZone: "America/New_York",
          ...options,
        });
      });

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/data/radicle/")) {
        return { ok: true, json: async () => radicle };
      }
      if (url.includes("/data/github/")) {
        return { ok: true, json: async () => github };
      }
      if (url.includes("/data/link-health/history")) {
        return { ok: true, json: async () => linkHealth };
      }
      return { ok: true, json: async () => ({ findings: [] }) };
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    toLocaleDateStringSpy.mockRestore();
  });

  it("keeps Radicle, GitHub, and Link Health chart dates on the UTC snapshot day in Americas timezones", async () => {
    render(<CodePulse />);

    expect(
      await screen.findByRole("heading", { name: "Radicle project" }),
    ).toBeInTheDocument();
    const activityTickFormatter = mockXAxis.mock.calls.at(-1)?.[0]?.tickFormatter;
    const activityLabelFormatter = mockTooltip.mock.calls.at(-1)?.[0]?.labelFormatter;
    expect(activityTickFormatter?.("2026-10-20")).toBe("Oct 20");
    expect(activityLabelFormatter?.("2026-10-20")).toBe("Oct 20, 2026");

    mockXAxis.mockClear();
    mockTooltip.mockClear();
    fireEvent.click(screen.getByRole("tab", { name: /link health/i }));

    expect(await screen.findByText("10 pages scanned.")).toBeInTheDocument();
    const linkTickFormatter = mockXAxis.mock.calls.at(-1)?.[0]?.tickFormatter;
    const linkLabelFormatter = mockTooltip.mock.calls.at(-1)?.[0]?.labelFormatter;
    expect(linkTickFormatter?.("2026-10-20")).toBe("Oct 20");
    expect(linkLabelFormatter?.("2026-10-20")).toBe("Oct 20, 2026");
  });
});
