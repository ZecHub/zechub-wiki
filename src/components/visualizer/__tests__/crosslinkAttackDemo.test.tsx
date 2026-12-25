import { act, fireEvent, render, screen } from "@testing-library/react";
import { ProblemStage } from "../CrosslinkProtocol/CrosslinkProtocolContent";

const attackerChain = () => screen.queryByText(/Attacker's private chain/);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("Crosslink 51% attack demo", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the attacker's chain and the reorg once the attack is launched", () => {
    render(<ProblemStage />);
    expect(attackerChain()).not.toBeInTheDocument();

    press("Launch 51% attack");
    act(() => jest.advanceTimersByTime(600));

    expect(attackerChain()).toBeInTheDocument();
    expect(screen.getByText(/Heaviest-chain rule swaps to attacker/)).toBeInTheDocument();
  });

  it("stays quiet when the attack is stopped before the chain appears", () => {
    render(<ProblemStage />);

    press("Launch 51% attack");
    act(() => jest.advanceTimersByTime(300));
    press("Attack running");
    act(() => jest.advanceTimersByTime(600));

    expect(attackerChain()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Launch 51% attack" })).toBeInTheDocument();
  });
});
