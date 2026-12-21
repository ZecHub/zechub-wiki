import { render, screen } from "@testing-library/react";
import {
  PowLayerStage,
  STAGES,
} from "../CrosslinkProtocol/CrosslinkProtocolContent";

// Since NU7 (ZIP 218) the Zcash mainnet target block spacing is 25 seconds.
describe("Crosslink PoW layer block time", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("describes today's PoW chain with 25-second blocks", () => {
    const step = STAGES.find((s) => s.id === "pow-layer");
    expect(step?.description).toContain("every ~25 seconds");

    render(<PowLayerStage />);
    expect(screen.getByText("~25 sec")).toBeInTheDocument();
    expect(screen.getByText("~25s")).toBeInTheDocument();
    expect(screen.queryByText(/75 ?s/)).not.toBeInTheDocument();
  });
});
