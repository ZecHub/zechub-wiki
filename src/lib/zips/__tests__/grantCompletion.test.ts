import { computeStats } from "../helpers";
import { transformGrantData } from "../transformGrantData";
import type { RawGrantRow } from "@/types/grants";

function row(project: string, status: string, paid = ""): RawGrantRow {
  return {
    Project: project,
    Grantee: "Example",
    "Category (as determined by ZCG)": "Education",
    "Grant Status": status,
    Milestone: "1",
    "Paid Out": paid,
  };
}

describe("grant completion rate", () => {
  it("counts a completed grant once even with an unused reimbursement", () => {
    const grants = transformGrantData([
      row("Meetups", "Completed", "1 Jan 2025"),
      {
        ...row("Meetups", "Completed"),
        Milestone: "Event Reimbursement",
        "Amount (USD)": "$0.00",
      },
      row("Workshop", "Open"),
    ]);

    expect(computeStats(grants).completionRate).toBe(50);
    expect(grants[0].summary.completedPercent).toBe(50);
  });

  it("keeps open and cancelled grants out of the numerator even when paid", () => {
    const grants = transformGrantData([
      row("Workshop", "Open", "1 Jan 2025"),
      row("Talk", "Cancelled", "2 Jan 2025"),
    ]);

    expect(computeStats(grants).completionRate).toBe(0);
  });

  it("returns zero when there are no grants", () => {
    expect(computeStats([]).completionRate).toBe(0);
  });
});
