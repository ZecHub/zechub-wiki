import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STAGES, StageContent } from "../PrivacyUsecases/PrivacyUsecasesContent";

// Since NU6.3 the shielded ZEC sits in Ironwood, and Orchard only shrinks.
describe("Privacy use cases: pool size on the comparison step", () => {
  it("names the Ironwood pool with a figure its own chart data supports", () => {
    const stage = STAGES.find((s) => s.type === "risk-comparison")!;
    render(<StageContent stage={stage} isAnimating={false} />);

    const label = screen.getByText("Ironwood Pool");
    const claim = label.parentElement!.textContent!.match(/>(\d+)M ZEC/);
    const data = JSON.parse(
      readFileSync(join(process.cwd(), "public/data/zcash/ironwood_supply.json"), "utf8"),
    );
    expect(Number(data.at(-1).supply)).toBeGreaterThan(Number(claim![1]) * 1e6);
    expect(screen.queryByText("Orchard Pool")).not.toBeInTheDocument();
  });
});
