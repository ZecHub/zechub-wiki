import { render } from "@testing-library/react";
import { MilestoneList } from "../ZipsGrants/grants/MilestoneList";
import { transformGrantData } from "@/lib/zips/transformGrantData";
import type { RawGrantRow } from "@/types/grants";

// Rows go through transformGrantData, as on /zips-grants. A blank sheet cell
// reaches it as a missing key, so Milestone can be undefined at runtime.
function rowsShown(...cells: { milestone?: string; amount?: string; paid?: string }[]) {
  const [grant] = transformGrantData(
    cells.map(({ milestone, amount, paid }) => ({
      Project: "Demo grant::https://example.com",
      Grantee: "Demo team",
      "Category (as determined by ZCG)": "Infrastructure",
      Milestone: milestone,
      "Amount (USD)": amount,
      "Paid Out": paid,
      "Grant Status": "Open",
    }) as RawGrantRow),
  );
  const { container } = render(<MilestoneList milestones={grant.milestones} />);
  return Array.from(container.firstElementChild!.children, (row) =>
    Array.from(row.firstElementChild!.childNodes, (node) => node.textContent),
  );
}

describe("grant milestone rows", () => {
  it("shows the sheet's label instead of its first digits", () => {
    expect(rowsShown(
      { milestone: "3", amount: "$14,700.00" },
      { milestone: "3.5", amount: "$14,700.00" },
    )).toEqual([
      ["Milestone 3", "Amount: $14,700"],
      ["Milestone 3.5", "Amount: $14,700"],
    ]);
    expect(rowsShown({ milestone: "2-3" })).toEqual([["Milestone 2-3"]]);
  });

  it("shows a named row by its name", () => {
    expect(rowsShown(
      { milestone: "Startup Funding", amount: "$10,000.00", paid: "28 May 2026" },
    )).toEqual([["Startup Funding", "Amount: $10,000", "Paid: 28 May 2026"]]);
    expect(rowsShown({ milestone: "Start Up Funding #1" })).toEqual([["Start Up Funding #1"]]);
  });

  it("labels a zero amount instead of printing a bare 0", () => {
    expect(rowsShown({ milestone: "4", amount: "$0.00" })).toEqual([
      ["Milestone 4", "Amount: $0"],
    ]);
  });

  it("leaves the amount out when the sheet has none", () => {
    expect(rowsShown({ milestone: "5" })).toEqual([["Milestone 5"]]);
  });
});
