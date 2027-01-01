import { fireEvent, render, screen } from "@testing-library/react";
import { ProposalCard } from "@/components/Proposals/proposal-card";
import type { FlatProposal } from "@/components/Proposals/proposals-list-client";

// Two real votes from public/data/juno/zechub.json. The quorum is the share of
// members who have to vote; the share who did vote is the participation.
const votes = [
  {
    id: 2,
    title: "Increase Quorum to 50%",
    status: "executed",
    votes: { yes: "6", no: "0", abstain: "0" },
    members: "11",
    quorum: "0.01",
    needed: "1%",
    voted: "55%",
  },
  {
    id: 203,
    title: "Zcash, Explained",
    status: "closed",
    votes: { yes: "1", no: "8", abstain: "0" },
    members: "24",
    quorum: "0.4",
    needed: "40%",
    voted: "38%",
  },
];

describe("DAO proposal quorum", () => {
  it.each(votes)("shows the quorum that #$id needed, not its participation", (vote) => {
    const data = {
      id: vote.id,
      createdAt: "2026-07-01T00:00:00.000Z",
      coreAddress: "juno1core",
      proposalModuleAddress: "juno1module",
      daoName: "ZecHub",
      proposal: {
        title: vote.title,
        description: "",
        status: vote.status,
        proposer: "juno1proposer",
        votes: vote.votes,
        total_power: vote.members,
        threshold: {
          threshold_quorum: {
            quorum: { percent: vote.quorum },
            threshold: { percent: "0.67" },
          },
        },
      },
    } as unknown as FlatProposal;

    render(<ProposalCard data={data} />);
    fireEvent.click(screen.getByText(vote.title));

    expect(screen.getByText(/^Quorum:/)).toHaveTextContent(`Quorum: ${vote.needed}`);
    expect(screen.getByText("Participation").parentElement).toHaveTextContent(vote.voted);
  });
});
