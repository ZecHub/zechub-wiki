import { Milestone } from "@/types/grants";

interface Props {
  milestone: Milestone;
}

export function MilestoneItem(props: Props) {
  const milestone = props.milestone;
  // Show the label as the sheet has it; numericOrder only sorts. A number
  // ("3.5", "2-3") follows "Milestone", a name ("Startup Funding") stands alone.
  const label = milestone.label?.trim();
  const title = !label ? "Milestone" : /^\d/.test(label) ? `Milestone ${label}` : label;

  return (
    <div className="border rounded p-2 text-sm dark:bg-gray-700">
      <div className="flex justify-between gap-3">
        <span>{title}</span>
        {milestone.amountUSD !== null && (
          <span>Amount: ${milestone.amountUSD.toLocaleString()}</span>
        )}

        {milestone.paidOutDate && <span>Paid: {milestone.paidOutDate}</span>}
      </div>
    </div>
  );
}
