import { render, screen } from "@testing-library/react";
import { Miners } from "../blockchain-foundation/Miners";
import * as Governance from "../Governance/GovernanceContent";
import * as MiningHalo from "../MiningHalo/MiningHaloContent";
import { BLOCK_SUBSIDY_ZEC, SUBSIDY_SPLIT } from "../blockSubsidy";

// Coinbase of mainnet block 3,685,001: one output of 0.41673468 ZEC to the
// miner (0.41666668 subsidy + 40% of the fees) and no Zcash Community Grants
// output. Block 3,684,999 still had one, of 0.04166666 ZEC.
describe("visualizers show the block subsidy and split in force since NU8", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("the split adds up to the whole subsidy", () => {
    expect(Object.values(SUBSIDY_SPLIT).reduce((a, b) => a + b, 0)).toBe(100);
    expect(Number(BLOCK_SUBSIDY_ZEC)).toBeCloseTo(1.5625 / 3, 8);
  });

  it("Blockchain Foundation: miners step", () => {
    render(<Miners />);
    expect(screen.getByText(/Current: 0\.52083333 ZEC/)).toBeInTheDocument();
    expect(screen.getByText("Future Dev and Legal Defense Fund Lockbox (8%)")).toBeInTheDocument();
    expect(screen.queryByText(/Community Grants/)).not.toBeInTheDocument();
  });

  it("Governance: dev fund step", () => {
    const stage = Governance.STAGES.find((s) => s.type === "dev-fund")!;
    render(<Governance.StageContent stage={stage} isAnimating={false} />);
    expect(screen.getByText("0.52083333 ZEC")).toBeInTheDocument();
    expect(screen.getByText("Future Dev and Legal Defense Fund Lockbox")).toBeInTheDocument();
    expect(screen.queryByText("ZCG")).not.toBeInTheDocument();
  });

  it.each(["mining-process", "network-stats"])("Mining & Halo 2: %s", (type) => {
    const stage = MiningHalo.STAGES.find((s) => s.type === type)!;
    const { container } = render(<MiningHalo.StageContent stage={stage} isAnimating={false} />);
    expect(container).toHaveTextContent("0.52083333 ZEC");
    expect(container).not.toHaveTextContent("3.125");
  });
});
