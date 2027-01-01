import { fireEvent, render, screen } from "@testing-library/react";
import { ProposalCard } from "@/components/Proposals/proposal-card";
import type { FlatProposal } from "@/components/Proposals/proposals-list-client";

// Proposal 186 from public/data/juno/zechub.json, opened on October 21 with five
// days to vote. The export's createdAt repeats the deadline, not the opening day.
const card = {
  id: 186,
  createdAt: "2026-10-26T12:50:29Z",
  coreAddress: "juno1core",
  proposalModuleAddress: "juno1module",
  daoName: "ZecHub",
  proposal: {
    title: "Zcash On Campus Initiative",
    description: "",
    status: "closed",
    proposer: "juno1proposer",
    expiration: { at_time: "1793019029579325003" },
    votes: { yes: "0", no: "10", abstain: "0" },
    total_power: "23",
    threshold: {
      threshold_quorum: {
        quorum: { percent: "0.4" },
        threshold: { percent: "0.67" },
      },
    },
  },
} as unknown as FlatProposal;

describe("DAO proposal dates", () => {
  it("labels the end of voting as the deadline, not as the creation date", () => {
    render(<ProposalCard data={card} />);
    fireEvent.click(screen.getByText("Zcash On Campus Initiative"));

    const details = screen.getByText(/^Proposer:/).parentElement;
    expect(details).toHaveTextContent("Voting deadline: Oct 26, 2026");
    expect(details).not.toHaveTextContent("Created:");
  });
});
