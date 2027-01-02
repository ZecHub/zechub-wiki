import { type ReactElement } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { AnalyticsDashboard } from "../Proposals/analytics-dashboard";
import type { FlatProposal } from "../Proposals/proposals-list-client";

// JSDOM has no layout measurements; give the real chart a fixed viewport.
jest.mock("recharts", () => ({
  ...jest.requireActual("recharts"),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    jest
      .requireActual("react")
      .cloneElement(children, { width: 800, height: 400 }),
}));

// Proposals 177 and 178 from public/data/juno/zechub.json.
const proposal = (
  id: number,
  createdAt: string,
  votes: { yes: string; no: string; abstain: string },
): FlatProposal => ({
  id,
  createdAt,
  coreAddress: "juno1core",
  proposalModuleAddress: "juno1module",
  daoName: "ZecHub",
  proposal: {
    id,
    title: `Proposal ${id}`,
    description: "",
    status: "executed",
    proposer: "juno1proposer",
    votes,
    total_power: "23",
    threshold: {
      threshold_quorum: {
        threshold: { percent: "0.67" },
        quorum: { percent: "0.4" },
      },
    },
  },
});

const proposals = [
  proposal(177, "2026-09-11T07:07:04.890Z", {
    yes: "11",
    no: "0",
    abstain: "4",
  }),
  proposal(178, "2026-09-12T20:32:29.903Z", {
    yes: "15",
    no: "0",
    abstain: "0",
  }),
];

async function openTabAndHover(tab: string, rows = proposals) {
  const { container } = render(<AnalyticsDashboard proposals={rows} />);
  fireEvent.click(screen.getByRole("button", { name: tab }));

  await act(async () => {
    fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
      clientX: 700,
      clientY: 200,
    });
  });

  return waitFor(() => {
    const el = container.querySelector(".recharts-tooltip-wrapper");
    expect(el?.textContent).toMatch(/\S/);
    return el!;
  });
}

describe("Governance analytics tooltips", () => {
  it("weights approval by votes cast across the month", async () => {
    // Vote counts from proposals 85–89 in public/data/juno/zechub.json.
    // Use mid-month dates so these stay together in every time zone.
    const may = [
      proposal(85, "2025-05-21T21:44:29Z", { yes: "13", no: "0", abstain: "1" }),
      proposal(86, "2025-05-21T22:13:01Z", { yes: "13", no: "0", abstain: "1" }),
      proposal(87, "2025-05-22T20:48:41Z", { yes: "0", no: "2", abstain: "1" }),
      proposal(88, "2025-05-22T20:50:20Z", { yes: "0", no: "0", abstain: "0" }),
      proposal(89, "2025-05-22T21:53:10Z", { yes: "0", no: "7", abstain: "3" }),
    ];
    const tooltip = await openTabAndHover("Approval Rate", may);
    // 26 yes votes out of 41 votes cast, including abstentions.
    expect(tooltip.textContent).toContain("Approval Rate: 63.4%");
  });

  it("keeps the zero fallback for a month with no votes", async () => {
    const tooltip = await openTabAndHover("Approval Rate", [
      proposal(88, "2025-05-31T20:50:20Z", { yes: "0", no: "0", abstain: "0" }),
    ]);
    expect(tooltip.textContent).toContain("Approval Rate: 0%");
  });

  it("shows voting power as a count, not a percentage", async () => {
    const tooltip = await openTabAndHover("Voting Power");

    expect(tooltip.textContent).toContain("Total Voting Power: 23");
    expect(tooltip.textContent).toContain("Votes Cast: 15");
    expect(tooltip.textContent).not.toContain("%");
  });

  it.each([
    // (11 + 15) / (15 + 15) = 86.7% of votes cast were yes
    ["Approval Rate", "Approval Rate: 86.7%"],
    // 15 of 23 voting power cast on both proposals = 65.2%
    ["Voter Turnout", "Avg Turnout: 65.2%"],
  ])("keeps the percent sign on the %s chart", async (tab, expected) => {
    const tooltip = await openTabAndHover(tab);

    expect(tooltip.textContent).toContain(expected);
  });
});

describe("Governance metrics", () => {
  it("counts executed proposals as passed and closed ones as rejected", () => {
    const votes = { yes: "0", no: "0", abstain: "0" };
    const rows = [
      "executed",
      "executed",
      "passed",
      "rejected",
      "closed",
      "closed",
      "open",
    ].map((status, i) => {
      const row = proposal(i + 1, "2026-09-11T07:07:04.890Z", votes);
      return { ...row, proposal: { ...row.proposal, status } };
    });
    render(<AnalyticsDashboard proposals={rows} />);

    const card = (label: string) =>
      screen.getByText(label).parentElement!.textContent;
    expect(card("Executed")).toBe("Executed2");
    expect(card("Passed")).toBe("Passed3");
    expect(card("Rejected")).toBe("Rejected3");
  });
});
